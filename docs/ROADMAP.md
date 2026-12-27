# Roadmap

The revised design brief of 27 December 2026 adds its own order for the look and the pages: new
design and onboarding (built), dashboard and Explore, lesson workspace, practice and assistant,
polish. The phases below still describe the features.

Phases follow the project brief. A phase ends when its exit conditions are met and the owner has
tried it on their own Mac.

| Phase | State |
| --- | --- |
| 1. Product and architecture | Done |
| 2. Application foundation | Built. Its exit conditions need the owner's Mac and a Google account |
| 3. Core learning | In progress. Steps 1, 2 and path editing are built, not yet tried with real Gemini |
| 4. AI study tools | Not started |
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
3. Video search for a module, with quota and cache.
4. Lesson workspace: player, resume, complete.
5. Explore, dashboard and progress.

After step 4 the owner should use it for a real subject. If paths or videos are poor, that is the
problem to solve before building Phase 4 on them.

**Needs:** YouTube and Gemini keys before step 2 can be verified.
**Exit:** a stated goal becomes an accepted path with real videos, and progress survives sign-out.

## Phase 4: study tools

1. Video outline, with a measured check of timestamps and facts on at least ten videos.
2. Notes, then quizzes and results by concept.
3. Flashcards and exercises.
4. Tutor.
5. Notes library, practice centre, flashcards page, and knowledge gaps.

**Exit:** each tool works from a real video, and says so clearly when a video cannot be analysed.

## Phase 5: testing and security

Data-isolation tests for every endpoint with two learners, hostile video descriptions and prompts,
quota and spending limits under parallel requests, dependency audit, accessibility check, and a
review against `SECURITY.md`. Serious faults are fixed and tested again.

## Phase 6: local release

A clean install on the Mac, and the full journey with real services, recorded in `TEST_REPORT.md`.

## Decisions needed from the owner

1. **Who will use it.** Google's Gemini terms bar products likely to be used by people under 18.
   Local use by an adult owner is unaffected. If school students are the intended market, the AI
   provider has to be reconsidered before Phase 3, not after.
2. **Gemini free or paid.** The free tier is enough to start and costs nothing, but Google may use and
   review what is sent. The paid tier does not, and costs a few rupees a lesson. The plan starts
   free, with the owner's own test data.
