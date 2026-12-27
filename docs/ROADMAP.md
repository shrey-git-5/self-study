# Roadmap

The plan approved on 27 December 2026 sets the order of work: a trial with real keys; first questions,
movement and the public page; videos and the lesson page; summary and notes; questions; tests; My
learning and Explore. All of these are built. The phases below come from the project brief.

Phases follow the project brief. A phase ends when its exit conditions are met and the owner has
tried it on their own Mac.

| Phase | State |
| --- | --- |
| 1. Product and architecture | Done |
| 2. Application foundation | Built. Its exit conditions need the owner's Mac and a Google account |
| 3. Core learning | Built. Study time by day is not recorded |
| 4. AI study tools | Summary, notes, questions and tests are built. Flashcards, exercises and reporting a faulty question are not |
| 5. Testing and security | Not started as a phase. Tests are written with each feature |
| 6. Local release | Not started |

Phase 2 was started before the full brief arrived, so it ran ahead of Phase 1. Sign-in has since
been changed to match the brief.

## Phase 2: application foundation

**Needs:** Docker and Node.js on the Mac. A Google OAuth client to finish testing Google sign-in.
**Exit:** setup from a clean clone works on the Mac, and a real Google account can sign in.

## Phase 3: core learning

Built as one complete route first, then widened:

1. AI provider, jobs, usage and limits. *Built.*
2. First-time questions, goals and path generation, review, editing, new versions and acceptance. *Built.*
3. Video search for a lesson, with quota and cache. *Built.*
4. Lesson page: player, resume, complete. *Built.*
5. Explore, dashboard and progress. *Built.*

After step 4 the owner should use it for a real subject. If paths or videos are poor, that is the
problem to solve before building Phase 4 on them.

**Needs:** YouTube and Gemini keys before step 2 can be verified.
**Exit:** a stated goal becomes an accepted path with real videos, and progress survives sign-out.

## Phase 4: study tools

1. Summary and notes with times. *Built.* Checked against four videos by hand; the plan was ten.
2. Tests of a lesson, and of a path before and after it. *Built.*
3. Questions about a lesson. *Built.*
4. Notes library and test results. *Built.*
5. Flashcards and exercises.

**Exit:** each tool works from a real video, and says so clearly when a video cannot be analysed.

## Phase 5: testing and security

Data-isolation tests for every endpoint with two learners, hostile video descriptions and prompts,
quota and spending limits under parallel requests, dependency audit, accessibility check, and a
review against `SECURITY.md`. Serious faults are fixed and tested again.

## Phase 6: local release

A clean install on the Mac, and the full journey with real services, recorded in `TEST_REPORT.md`.

## Decisions needed from the owner

1. **Who will use it.** Google's Gemini terms bar products likely to be used by people under 18.
   Decided: adults only, confirmed at registration.
2. **Gemini free or paid.** The free tier is enough to start and costs nothing, but Google may use and
   review what is sent. The paid tier does not, and costs a few rupees a lesson. The plan starts
   free, with the owner's own test data.
