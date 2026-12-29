# Product requirements

Status: proposed on 27 December 2026, approved to build on the same day. Accounts, goals (GO)
and learning paths (LP) are built. Everything else describes work to be done.

## Problem and purpose

Free lessons on almost any subject exist on YouTube. A learner still has to work out what to
study, in which order, which video suits them, and whether they have understood it. Self Study
turns a stated goal into an ordered curriculum, attaches real videos to it, and checks
understanding with practice.

The first version runs on one Mac for its owner. It is not a public service.

## Users

- **Learner.** Anyone aged 18 or over: students, working people, homemakers, business owners, retired people. Has something to learn and limited time. May be a beginner who cannot judge a syllabus.
- **Administrator.** The owner. Reads the security log and usage totals. Cannot see that AI
  output was "good", only what it cost.

## Main journey

1. Register or sign in.
2. Name a topic, then give purpose, level, time per day, language, target date
   and preference for theory or practice.
3. Review the proposed path. Edit it, regenerate it, or accept it.
4. Open a module. The application finds suitable videos for its lessons.
5. Study a lesson: watch, then generate notes, questions, cards or exercises as needed.
6. Mark the lesson complete. The dashboard shows what to do next and what to revise.

## Functional requirements

Each requirement has an identifier that tests and pull requests refer to.

### Accounts (built)

| ID | Requirement |
| --- | --- |
| AC-1 | Registration takes a name, email and password, then a six-digit emailed code |
| AC-2 | Every password sign-in needs a new six-digit emailed code |
| AC-3 | Codes last 5 minutes, work once, allow 5 attempts per sign-in, and can be resent after 60 seconds |
| AC-4 | Google sign-in never attaches itself to an existing password account |
| AC-5 | A person can recover the account, see and end sessions, and see recent security activity |
| AC-6 | Everyone confirms once that they are 18 or older. Until then no study data is taken and nothing goes to the AI service |

### Goals and preferences

| ID | Requirement |
| --- | --- |
| GO-0 | A new learner is asked five questions, one to a page: who they are, what they want from this, a category, a topic, and what they know with their daily time. A typed topic skips the fourth. They can go back, skip, and continue later. The stage can be edited in Settings |
| GO-1 | A learner names any topic, by typing or from suggestions, and gives a purpose, their level, a daily time or flexible, optional details, language, style and an optional end date. The purpose sets the size: one lesson today, a short course or a full path |
| GO-2 | Daily time, language and learning style are remembered as defaults for the next goal |
| GO-3 | If the target date cannot be met with the stated daily time, the application says so with the arithmetic and offers a later date or a smaller scope |

### Learning paths

| ID | Requirement |
| --- | --- |
| LP-1 | A path has an overview, prerequisites, objectives, ordered modules, lessons, durations, exercises and, where it fits, a final project or assessment |
| LP-2 | A module may depend only on earlier modules. The server rejects a generated path that breaks this |
| LP-3 | Weekly and daily schedules are calculated from durations and available time, not generated |
| LP-4 | A learner can rename, reorder, add and remove modules and lessons. Reordering that breaks a dependency gives a warning |
| LP-5 | Regenerating creates a new draft. The current path and its progress remain until the learner accepts the draft |
| LP-6 | No subject has a built-in curriculum |
| LP-7 | A path goes from basic to medium to advanced, and the page shows which is which |
| LP-8 | A path is about the topic as it was typed. What a learner says about themselves never narrows it, and is not sent to the AI |
| LP-9 | The first path of a goal can be used at once. Only later versions wait to be accepted |

### Videos

| ID | Requirement |
| --- | --- |
| VI-1 | Every video and playlist comes from a YouTube Data API response. The AI may choose among returned IDs and cannot supply one |
| VI-2 | Each result shows its thumbnail, title, channel, duration, publication date, language where YouTube gives one, a YouTube link and the reason it was suggested |
| VI-3 | A learner can search in their own words or paste a link. Filters and playlists are not built |
| VI-4 | Only videos that teach the lesson are suggested. Among them, the most viewed and the ones from the biggest channels come first, in turn (changed on 29 December 2026). YouTube's own numbers are shown. No score is made from them |
| VI-5 | A level shown on a video is labelled as this application's estimate |
| VI-6 | Removed, private or non-embeddable videos are detected and a replacement is offered |

### Lesson workspace

| ID | Requirement |
| --- | --- |
| WS-1 | Official YouTube player with module navigation, lesson information and progress |
| WS-2 | The position is saved and the lesson resumes there |
| WS-3 | The learner marks a lesson complete. Watching alone does not |
| WS-4 | Summary, notes, questions and the test are always beside the video, not over it |

### Study tools

Built: ST-1 to ST-4 and ST-7, without choosing to regenerate, a difficulty for each question, or material
for a video that cannot be analysed. ST-5 and ST-6 are not built.

| ID | Requirement |
| --- | --- |
| ST-1 | Material is generated only when asked for, and saved. Asking again returns the saved copy unless the learner chooses to regenerate |
| ST-2 | Notes separate what the video says from supplementary explanation. Only the former can have timestamps |
| ST-3 | If the video cannot be analysed, the application says so and offers material based on the lesson topic, labelled as such |
| ST-4 | Quiz questions have options, difficulty, concept, answer and explanation. The last two are not sent to the browser until submission |
| ST-5 | Flashcards are scheduled for review from the learner's own ratings |
| ST-6 | Programming exercises include sample input, expected output and an explanation. Submitted code is never run |
| ST-7 | The tutor answers about the selected lesson, says when it is unsure, and says when the answer is not from the video |

### Progress

Built: completed lessons, the next lesson in order, and test results with the score by level, the weak
points of that test, and the notes to go over again. PR-2 is not built: a weak point in a result comes
from one or two questions, so it says what to revise and is not a measure of ability.

| ID | Requirement |
| --- | --- |
| PR-1 | Every number is calculated from stored activity. With no activity, the page says so |
| PR-2 | A knowledge gap needs at least 4 answered questions on a concept, and shows the count |
| PR-3 | "Next" is chosen by fixed rules: due cards, then weak concepts, then the next lesson |

## Pages

| Page | Phase | Page | Phase |
| --- | --- | --- | --- |
| Landing | Built | Learning path details | Built |
| Registration | Built | Video workspace | Built |
| Sign in | Built | My courses | Built |
| Email verification | Built | Explore resources | Built |
| Sign-in code | Built | Notes library | Built |
| Password recovery | Built | Tests | Built |
| Profile and settings | 2, extended in 3 | Flashcards | 4 |
| Onboarding | Built | Progress analytics | 3, extended in 4 |
| Dashboard | Built | Create learning path | Built |

Onboarding and "create learning path" share one form. Onboarding is its first use.

## Quality requirements

- Usable by keyboard and screen reader, with WCAG 2.2 AA contrast, from 360 px wide upwards.
- Pages respond without waiting for AI. Generation runs in the background and can be left.
- One learner cannot read or change another's data. Requests for it answer 404.
- AI use has a daily limit per learner and a spending limit for the installation.

## Not in the first version

Payments, subscriptions, mobile apps, public deployment, AI agents, running submitted code, SMS,
uploading documents, sharing paths, and typed personal notes.

## Feasibility

Checked against published documentation on 27 December 2026. No API calls have been made yet,
because there are no keys.

| Area | Finding | Consequence |
| --- | --- | --- |
| Finding videos | Feasible, with a hard limit. YouTube allows 100 searches a day for the whole project | Search once per module when it is opened, not once per lesson when the path is created. A six-module path costs 6 searches, so about 16 full paths a day |
| Judging videos | Only partly feasible. The API gives title, description, duration and sometimes language. It gives no transcript and no teaching quality | Suitability is an estimate from metadata, and the interface says so |
| Understanding videos | Feasible. Gemini accepts public YouTube links. The feature is a preview and may change or start to cost more | It sits behind one interface, and topic-based material is the fallback |
| Timestamps | Uncertain. The documentation makes no promise about accuracy | Reject those outside the video's length, label the rest approximate, and measure accuracy on real videos in Phase 4 before relying on them |
| Transcripts | Not feasible. The API gives captions only to a video's owner | No transcript is shown or implied |
| Filtering by level | YouTube has no such field | An AI estimate, labelled as ours |
| Rewatching for each tool | Wasteful. Five tools would pay for the same video five times | Analyse a video once into a timestamped outline, and build every tool from that |

### Estimated AI cost

Estimates at ₹92.89 to the US dollar and 100 tokens per second of video.
Tax is not included. The prices,
$0.30 and $2.50 for each million tokens in and out for Flash-Lite, and $0.75 and $3.75 for Flash, come
from price comparison sites, because the copy of Google's price page that was available did not list
these two models. Check them in Google AI Studio before paying. The free tier costs nothing, within limits that Google can change.

| Operation | Assumed tokens in / out | gemini-3.5-flash-lite | gemini-3.8-flash |
| --- | --- | --- | --- |
| Generate a path | 3,000 / 6,000 | ₹1.48 | ₹2.30 |
| Analyse a 30-minute video once | 180,000 / 4,000 | ₹5.94 | ₹13.93 |
| Notes, quiz, cards and exercises from the outline | 20,000 / 10,000 | ₹2.88 | ₹4.88 |
| One tutor answer | 6,000 / 600 | ₹0.31 | ₹0.63 |

Flash-Lite is the default. Whether it is good enough is unknown until both are tried on real goals.
The earlier candidate, gemini-3.1-flash-lite, may be withdrawn from 7 May 2027.

## Risks to the product itself

These are the assumptions most likely to be wrong.

1. **A generated path may be plausible but poor.** Structure can be checked automatically. Whether
   it is a good way to learn the subject cannot. The review step and editing are the safeguard, but
   a beginner is the person least able to judge.
2. **AI quizzes can mark a right answer wrong.** Each question needs a "report this question"
   control that removes it from scores.
3. **Completion is not learning.** Progress shows lessons completed and quiz results separately, and
   never combines them into one "mastery" figure.
4. **Google's rules limit who may use it.** The Gemini API terms effective 23 March 2026 bar
   products directed at, or likely to be used by, people under 18. That matters for a learning
   product. It does not affect local use by an adult owner, but it must be settled before anyone
   else uses it.
5. **YouTube's rules limit the product.** They restrict scores that replace YouTube's own data, and
   anything placed over the player. A public version needs a policy review first.

## Sources

- [YouTube developer policies](https://developers.google.com/youtube/terms/developer-policies),
  [derived metrics](https://developers.google.com/youtube/terms/derived-metrics-policy),
  [player requirements](https://developers.google.com/youtube/terms/required-minimum-functionality)
- [Gemini video understanding](https://ai.google.dev/gemini-api/docs/video-understanding),
  [prices](https://ai.google.dev/gemini-api/docs/pricing),
  [terms](https://ai.google.dev/gemini-api/terms)
