# Architecture

Status: the parts marked *built* exist. The rest is proposed.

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
| `learning` | Defaults, goals, paths, modules, lessons, schedule. Progress and recommendations to come | Partly built |
| `videos` | YouTube client, resources, search cache, search quota | Phase 3 |
| `ai` | Provider interface, jobs, usage, limits | Built |
| `study` | Video outlines, notes, flashcards, exercises, tutor | Phase 4 |
| `assessments` | Quizzes, attempts, results by concept | Phase 4 |

The brief lists more domains than this. Preferences, paths, lessons and progress change together
and reference each other in most queries, so separate applications would only add imports in both
directions. An application is created when its first model is.

Dependencies point one way: `study` and `assessments` use `learning`, `videos` and `ai`; `learning`
uses `videos` and `ai`; those two know nothing of the others.

## Generating with AI

Built, with learning paths as the first use.

1. The API validates the request, checks limits and creates a `GenerationJob` in one transaction.
   It answers `202` with the job. A second identical request returns the job already running.
2. After the transaction commits, Celery receives the job's identifier only.
3. The worker calls the provider with a timeout and a JSON schema.
4. A Pydantic model validates the reply, then domain rules are applied: dependencies point backwards,
   one answer is correct, timestamps lie within the video, video IDs come from the list supplied.
5. Results, usage and job status are saved in one transaction.
6. The client polls the job. A few seconds' delay does not justify a WebSocket server.

An invalid reply is retried once, with the validation errors. Network errors and rate limits are
tried up to three times with increasing delays. A job unfinished after 15 minutes is marked failed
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
starts. A maximum video length joins them in Phase 4. The estimated cost is
reserved while the spending row is locked, then replaced by the actual cost, so parallel jobs cannot
together exceed the limit.

## Finding videos

1. Opening a module for the first time starts one search. The AI writes the query when it generates
   the path.
2. `search.list` returns up to 50 results; `videos.list` adds duration, language and whether
   embedding is allowed. Unsuitable results are removed by fixed rules.
3. The AI assigns results to lessons by ID and gives a reason. Unknown IDs are discarded.
4. Without AI, results are listed in YouTube's order and the reason is omitted.

The daily search quota is counted in PostgreSQL and resets at midnight Pacific time, as YouTube's
does. Identical searches reuse saved results for 14 days. YouTube metadata is refreshed or deleted
within 30 days, as its policy requires. The Explore page gives each learner 10 searches a day.

## Player

- The official IFrame API, on `youtube-nocookie.com`, at least 480 by 270 pixels where the screen
  allows. Nothing is drawn over it.
- YouTube refuses to play when the page hides its address. The client must send
  `Referrer-Policy: strict-origin-when-cross-origin`. The backend's stricter `same-origin` stays, as
  it does not serve the page.
- The client reports position every 15 seconds while playing. The server caps what each report can
  add to the elapsed time. Study time is still the browser's word, so nothing of value depends on it.

"Distraction-free" has a limit: the player's own title, links and end-of-video suggestions cannot be
removed.

## Main decisions

| Decision | Alternative | Why |
| --- | --- | --- |
| Server sessions in cookies | JWT | Can be revoked, and scripts cannot read them |
| Rules for schedule, dependencies, progress and next step | Ask the AI | Free, repeatable and testable |
| One outline per video, shared by all learners | One analysis per learner and tool | Cost. It holds nothing about a learner |
| AI chooses among real search results | AI suggests videos | Models invent links |
| Polling | WebSockets or server-sent events | No extra infrastructure |
| JSON columns for note sections, tables for questions | Everything in tables | Notes are read whole; questions are scored and counted |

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
| YouTube Data API key | Finding videos, from Phase 3 | Free, within the quota |
| Gemini API key | Paths from Phase 3, study tools from Phase 4 | Free tier, or paid by use |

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
no learner numbers, reviews or features as available before they exist. When a feature listed under
"Studying here comes next" is finished, it moves out of that section.
