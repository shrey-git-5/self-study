# Architecture

## Overview

A modular monolith: one Django project, one database, and one worker process running the same code.

```mermaid
flowchart LR
    B[Browser: React client] -->|one origin| P[Vite proxy in development]
    P --> D[Django and DRF]
    D --> PG[(PostgreSQL)]
    D --> R[(Redis)]
    R --> W[Celery worker]
    W --> PG
    W --> Y[YouTube Data API]
    W --> G[Gemini API]
    D --> M[Mailpit or SMTP]
    B -->|embedded player| YT[YouTube]
```

All rules, credentials and external calls are in Python. The browser talks to Django and to
YouTube's own player, and to nothing else. Every published port is bound to 127.0.0.1.

## Django applications

| Application | Responsibility | State |
| --- | --- | --- |
| `accounts` | User, django-allauth customisation | Built |
| `security` | Authentication log and clean-up | Built |
| `learning` | Defaults, goals, paths, modules, lessons, schedule, progress | Built |
| `videos` | YouTube client, suggestions for lessons, search quota | Built |
| `ai` | Provider interface, jobs, usage, limits | Built |
| `study` | The lesson page: notes, questions and tests | Built |

The brief lists more domains than this. Preferences, paths, lessons and progress change together
and reference each other in most queries, so separate applications would only add imports in both
directions. An application is created when its first model is.

Dependencies point one way: `study` uses `videos`, `learning` and `ai`; `videos` uses
`learning` and `ai`; `learning` uses `ai`, which knows nothing of the others.

## Generating with AI

1. The API validates the request, checks limits and creates a `GenerationJob` in one transaction.
   It answers `202` with the job. A second identical request returns the job already running.
2. After the transaction commits, Celery receives the job's identifier only.
3. The worker calls the provider with a timeout and a JSON schema.
4. A Pydantic model validates the reply, then domain rules are applied: dependencies point backwards,
   one answer is correct, timestamps lie within the video, video IDs come from the list supplied.
5. Results, usage and job status are saved in one transaction.
6. The client polls the job. A few seconds' delay does not justify a WebSocket server.

An invalid reply is retried once, with the validation errors. Network errors and rate limits are
tried three times over about 15 seconds, and then with `AI_FALLBACK_MODEL`, because one model can be
overloaded for an hour while another answers. Costs use the first model's prices. A job unfinished after 15 minutes is marked failed
the next time anyone starts or checks one, so a crashed worker cannot leave one pending for ever.

The worker uses threads. Jobs mostly wait for the network, and macOS can crash forked processes that
use it.

### Provider interface

```python
class AIProvider(Protocol):
    def generate(self, request: GenerationRequest, schema: type[BaseModel]) -> Reply: ...
```

One method, and one implementation, using the `google-genai` SDK. Validation happens outside it, so
every provider is held to the same rules. Tests run the real SDK against a local HTTP server.

### Limits

Jobs per learner per day and a daily spending limit for the installation are checked before a job
starts. Videos over 40 minutes are refused, because a longer one could pass the
free tier's 250,000 input tokens a minute. The highest possible cost is
reserved while the spending row is locked, then replaced by the actual cost, so parallel jobs cannot
together exceed the limit.

## Finding videos

1. Opening a lesson for the first time starts one search. The AI wrote the query with the path.
2. `search.list` returns results that can be embedded; `videos.list` adds their length, language and
   views, and `channels.list` the subscribers of their channels. Those under 3 minutes, over an hour,
   or in a language that is neither the learner's nor English are left out of suggestions.
3. We put them in order: the most viewed, then the one from the biggest channel among the rest, and so
   on in turn. The two numbers are never combined, because YouTube's policy (III.E.4.h) forbids new
   metrics made from its data.
4. The AI says of each one how it fits: teaches the lesson, teaches a part of it, or why not. The
   first five that do are shown, with a second video from the same channel only if there are too few
   channels. Asked for the best ones instead, it passed over well-known channels. It sees titles,
   channels and descriptions only, and the page says so. Other IDs are refused, and it is not told
   the numbers.
5. If the AI fails, results keep YouTube's order and have no reason.

The daily search quota is counted in PostgreSQL and resets at midnight Pacific time, as YouTube's
does. It covers the whole installation: about 95 new lessons a day. Identical searches reuse results
for 24 hours. Details are renewed or deleted within 30 days, as YouTube's policy requires.

## Notes, questions and tests

Gemini watches the chosen video through its public link and writes a summary and notes with times.
They are written in English and then translated, because the model garbled Hindi when it had to
watch and write it at once. Times and order are copied by us, not translated, and a translation in
the wrong script is refused. A letter of a third script is asked about once. The English notes are
kept, so every other language costs one short text request. Times are asked for as minutes:seconds,
which models get right far more often than seconds, and one after the end of the video refuses the
reply. Answers and tests then work from the saved notes, not from the video, which makes them cheap.
An answer may only point to the video if there are notes.

A second request answers each new question without seeing the key. A question is left out if the two
disagree or more than one option is right, so a test can have fewer than nine.

The options of each test question are shuffled by us, because models favour some positions. Marking
is ordinary code. Questions are written in English and translated like the notes. Each has a level,
and names its topic and the numbers of the note points that teach it. We copy those points into the
question, so a result shows saved notes, never new text. The score by level and the weak points are
then worked out without AI.

The notes PDF is made with fpdf2 when it is asked for, in 0.1 to 0.5 seconds, and is not stored. Each
script has a handwriting font in `backend/study/fonts`. Characters that no font holds are left out.

## Player

- The official IFrame API, on `youtube-nocookie.com`, at least 480 by 270 pixels where the screen
  allows. Nothing is drawn over it.
- YouTube refuses to play when the page hides its address. The site's referrer policy stays
  `same-origin`, and the player's frame alone uses `strict-origin-when-cross-origin`.
- The place in the video is saved every 10 seconds while playing and when it stops. It is used only to
  resume. If YouTube's script is blocked, the video still plays and clicking a time loads it again
  from there.

"Distraction-free" has a limit: the player's own title, links and end-of-video suggestions cannot be
removed.

## Main decisions

| Decision | Alternative | Why |
| --- | --- | --- |
| Server sessions in cookies | JWT | Can be revoked, and scripts cannot read them |
| Rules for schedule, dependencies, progress and next step | Ask the AI | Free, repeatable and testable |
| One set of notes per video, shared by all learners | One analysis per learner and tool | Cost. It holds nothing about a learner |
| AI chooses among real search results | AI suggests videos | Models invent links |
| Polling | WebSockets or server-sent events | No extra infrastructure |
| JSON columns for note sections, and for the questions of a test | Everything in tables | Both are read, checked and marked whole |

## Software and accounts

Checked on the owner's Mac on 27 December 2026: Apple silicon, macOS 27.0.1, 16 GB of memory, 78 GB
free. Git, Make, Homebrew, Python 3.14 and the Xcode command line tools are present. No Docker,
Node.js or uv was found, and nothing was listening on the ports this project uses.

| Needed | Purpose | Cost |
| --- | --- | --- |
| Docker Desktop or OrbStack | PostgreSQL, Redis, Mailpit | Free for personal use |
| Node.js 22.22 or newer | Builds the client; not used by the backend | Free |
| uv | Python packages, and Python 3.13 itself | Free |
| Google OAuth client | Google sign-in | Free |
| YouTube Data API key | Finding videos | Free, within the quota |
| Gemini API key | Paths and study tools | Free tier, or paid by use |

## Public site and visual design

The landing page is at `/`, outside the session provider, so it needs no request to the server and
still opens when the server is down. Everything else waits for the session.

The look is warm cream, forest green and sage, with one recurring picture: a study courtyard.
Colours, type and motion are defined once in `frontend/src/styles.css`. Amber is for decoration,
because it is too light for text; `amber-ink` is the readable version. A module keeps its colour in
the list, the editor and the weekly plan (`learning/tints.ts`).

The picture is the owner's artwork, cut into layers so that the ivy and the water can move
(`components/Courtyard.tsx`, `src/art`). It carries across from the public site to sign-in through
the browser's view transitions. Motion is CSS only, and all of it stops when the device asks for
reduced motion. The picture stays off pages where people read or work.

The first-time questions and New path are the same screens (`questions/Questions.tsx`). First-time
answers are saved on the server after each step; a later path keeps them in the page until the end.
The step is in the address, so the browser's Back button works. Categories and
their example topics are a fixed list in `learning/areas.ts`, and anything else can be typed. A
choice made on the public site waits in the browser's session storage until the account exists.

What the learner wants decides how much is planned (`SIZES` in `learning/plans.py`): one lesson for
today, a short course, or a full path. A plan of the wrong size is refused like any other bad reply.

The public site uses paths we wrote (`landing/examples.ts`) and says that they are examples. It shows
no learner numbers, reviews or features as available before they exist.
