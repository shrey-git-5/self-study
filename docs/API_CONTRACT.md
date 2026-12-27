# API contract

Everything here is built. The OpenAPI document at `/api/schema/` is generated from the code and is the
authority.

## Conventions

- JSON over one origin. Application endpoints start with `/api/v1`.
- The session cookie authenticates. `POST`, `PATCH`, `PUT` and `DELETE` need `X-CSRFToken`.
- Another person's object answers `404`, the same as one that does not exist.
- Lists return `count`, `next`, `previous` and `results`, with 20 to a page.
- Unknown fields are ignored. Invalid fields are errors, given as `{"field": ["message"]}`. Other errors are
  `{"detail": "message", "code": "machine_code"}`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid input |
| 403 | Not signed in, CSRF token missing, or 18+ not confirmed |
| 404 | Not found, or not yours |
| 409 | Conflicts with the current state, such as submitting a finished attempt |
| 429 | Limit reached. `code` is `rate_limited`, `daily_generation_limit`, `spending_limit` or `youtube_limit` |
| 503 | A required service is not configured or not responding |

## Authentication (built)

Provided by django-allauth under `/_allauth/browser/v1`. Only these are available.

| Method and path | Purpose |
| --- | --- |
| `GET /config` | Whether Google is available |
| `GET, DELETE /auth/session` | Current state, sign out |
| `POST /auth/signup` | `name`, `email`, `password`, `is_adult`, which must be true |
| `POST /auth/email/verify`, `POST /auth/email/verify/resend` | Registration code |
| `POST /auth/login` | `email`, `password` |
| `POST /auth/code/confirm`, `POST /auth/code/resend` | Sign-in code |
| `POST /auth/password/request`, `GET, POST /auth/password/reset` | Recovery |
| `POST /auth/provider/redirect` | Start Google sign-in |
| `GET, DELETE /account/providers` | Connected Google account |
| `GET, DELETE /auth/sessions` | Signed-in browsers |

`user.is_adult` in the session says whether 18+ is confirmed. An unfinished sign-in answers `401` and names the pending step.

## Account

| Method and path | Purpose | State |
| --- | --- | --- |
| `GET /health/` | Liveness | Built |
| `GET /account/security-events/` | Recent activity | Built |
| `GET, PATCH /account/profile/` | Name | Built |
| `POST /account/adult-confirmation/` | Records that the person says they are 18 or older | Built |
| `GET, PATCH /account/onboarding/` | First-time answers and the step reached. `status` can only be set to `skipped`; creating a goal finishes it | Built |
| `GET, PATCH /account/defaults/` | Time, language, style | Built |
| `GET /account/usage/` | Generations used today, the limit, and whether AI is set up | Built |

Only `profile`, `adult-confirmation` and `security-events` answer before 18+ is confirmed.

## Jobs

| Method and path | Purpose |
| --- | --- |
| `GET /jobs/{id}/` | `status`, `error_code` and a message for the learner |

Endpoints marked **job** below answer `202` with a job. A second request while the job
is running answers with the same job.

## Learning

| Method and path | Purpose |
| --- | --- |
| `GET, POST /goals/` | List with each goal's current paths, how many lessons are done, the next one, and the latest job. Create |
| `GET, PATCH, DELETE /goals/{id}/` | One goal, change its `daily_minutes`, delete it with its paths |
| `POST /goals/{id}/paths/` | **job** Generates a path, with an optional `change_request`. The first is active at once. A later one is a draft and replaces any earlier draft |
| `GET, PATCH, DELETE /paths/{id}/` | Whole path with modules, their `level`, and lessons with `completed` |
| `POST /paths/{id}/accept/` | Makes a draft the active path |
| `GET /paths/{id}/schedule/?start=` | Study days calculated from the learner's own date |
| `POST /paths/{id}/modules/`, `GET, PATCH, DELETE /modules/{id}/` | Edit modules |
| `POST /modules/{id}/lessons/`, `GET, PATCH, DELETE /lessons/{id}/` | Edit lessons |
| `PUT /paths/{id}/order/` | Complete order of modules and lessons. Lists broken dependencies in the reply |

## Studying a lesson

| Method and path | Purpose |
| --- | --- |
| `GET /lessons/{id}/study/` | Everything on the lesson page, with the state of each job. The page polls only this |
| `PUT /lessons/{id}/progress/` | `position_seconds`, `completed`. An empty body records that the lesson was opened |
| `POST /lessons/{id}/videos/` | **job** Finds up to five videos, best fit first |
| `GET /lessons/{id}/videos/search/?q=` | The learner's own search or a pasted link, in YouTube's order, without AI |
| `PUT /lessons/{id}/video/` | `youtube_id` of a video found before |
| `POST /lessons/{id}/notes/` | **job** Summary and notes of the chosen video, up to 40 minutes long. `200` if they exist |
| `POST /lessons/{id}/own-notes/`, `DELETE /own-notes/{id}/` | `text`, `at_seconds` |
| `POST /lessons/{id}/questions/` | **job** `text`. One at a time |
| `POST /lessons/{id}/test/` | Opens the unfinished test, or starts writing one of five questions |
| `POST /paths/{id}/tests/` | The same for a whole path, with ten. `kind` is `start` or `final` |
| `GET /tests/`, `GET /tests/{id}/` | Finished tests. One test, without its answers until it is submitted |
| `POST /tests/{id}/answers/` | One option index for each question, or null for "I don't know yet". Marked once |
| `GET /notes/` | Lessons with a summary or the learner's own notes |
