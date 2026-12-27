# Test report

Last updated 27 December 2026. Run in a Linux container against real PostgreSQL 18, Redis 8 and
Mailpit.

| Check | Result |
| --- | --- |
| Backend tests (`make test`) | 163 passed |
| Browser tests (`make e2e`), Chromium | 25 passed |
| Ruff, mypy strict, tsc, oxlint | No problems |
| Migrations match models | Yes |
| `pip-audit`, `npm audit` | No known vulnerabilities |

## Section 4 of the brief

| Requirement | Evidence |
| --- | --- |
| Name, email and password, then a code | Backend and browser tests |
| New code at every password sign-in | Backend and browser tests |
| Five-minute expiry | Backend tests: both kinds of code are rejected after 5 minutes 1 second, and a resent code still works after 4 minutes 59 seconds |
| Single use, and replaced by a resent code | Backend tests |
| Five attempts | Backend and browser tests. Also 40 simultaneous wrong guesses in a real browser: 5 evaluated, 35 refused |
| 60-second cooldown | Backend tests, and a browser test that waits out the real minute |
| No route around verification | Tests that each partial sign-in stays anonymous, and that six unused endpoints do not exist |
| No unsafe account linking | Backend tests with Google's replies replaced |
| Existing addresses not revealed | Same replies for new and existing addresses at registration, resend and attempt |
| Recovery, sign-out, ending sessions | Backend and browser tests |

## Age confirmation and first-time questions

| Requirement | Evidence |
| --- | --- |
| No account without the 18+ confirmation | Backend and browser tests |
| Study data and AI closed until confirmed | Backend tests, including one that lists every endpoint open without it. The page for existing accounts was checked by hand in Chromium |
| Finish, skip, resume and edit later | One browser test through all of it |
| A topic chosen on the public site is kept through sign-up | Browser test |
| The purpose decides the size of the plan | Backend tests |
| Old goals keep their level and outcome | Migration run forwards and backwards on sample rows. Going back turns both old middle levels into "basic" |
| Older answers move to the new questions | Migrations run forwards and backwards on sample rows |
| Layout | Every new screen looked at in Chromium at 1360, 820 and 390 pixels wide |
| Works without a mouse | Checked for the earlier questions only, not since they changed |

## Goals and learning paths

In the automated tests Gemini was replaced by a local HTTP server, `backend/gemini_stub.py`, so the real SDK ran but no real
model answered.

| Requirement | Evidence |
| --- | --- |
| A goal becomes a reviewed, accepted path | Browser test through the API, queue and worker |
| Answers that break the rules are never saved | Backend tests: forward and self dependencies, missing searches, unknown fields, zero minutes, text that is not JSON |
| Service refusing, overloaded or unreachable | Backend tests. The reserved money is released |
| A path that finishes while its goal is being read is not missed | Backend test, which failed before the fix |
| A new version leaves the accepted path alone | Backend and browser tests |
| Limits hold under parallel requests | Six learners at once, with money for two: two jobs started |
| One learner cannot reach another's data | 18 method and address pairs answer 404 |
| Name and email are not sent to Gemini | Backend test on the request itself |

## Studying a lesson

Gemini and YouTube were replaced by the same local server, and YouTube's player by a small script.

| Requirement | Evidence |
| --- | --- |
| Only videos that YouTube returned are shown or can be chosen | Backend tests. A reply with an invented ID is refused |
| Search limit and YouTube errors are explained | Backend tests. A pasted link still works when the searches are used up |
| Notes point into the video | Backend tests: a time after the end is refused. Browser test: clicking a time moves the player |
| An answer cannot claim that an unread video says something | Backend test |
| Answers of a test stay on the server until it is submitted, and it is marked once | Backend tests |
| Background is not sent, and paths go from basic to advanced | Backend tests on the request and on refused plans |
| Videos, summary, note, question, test and result | One browser test through all of it |
| One learner cannot reach another's lesson, notes or tests | 15 method and address pairs |

## With the real services

On macOS, in Chrome, with real Gemini and YouTube keys, 27 December 2026. One learner went from a new
account to a marked test, and another only as far as a path. "Trading" gave a path called "Trading"
for both, with Basic, Medium and Advanced and 9 lessons.

| Step | Time | Cost at paid prices |
| --- | --- | --- |
| Learning path | 4 to 7 s | ₹0.26 |
| Videos for a lesson | 8 s | ₹0.14 |
| Summary and notes of a 17-minute video | 26 s | ₹3.40 |
| One answer | 17 s | ₹0.08 |
| Test of 5 questions | 6 s | ₹0.24 |

A suggested video was also played inside a lesson page, in the Claude desktop app's browser. It
started at the first press of play.

## Not tested

- Safari and Firefox.
- Google sign-in with a real account. There are no credentials yet.
- Response times. Registration sends its two kinds of email in the request, so timing could differ
  between new and existing addresses.
- Sending through a real SMTP provider.
