# API contract

Status: everything up to and including Learning is built, except lesson completion and activity. The
rest is proposed. Once an endpoint is
built, the OpenAPI document at `/api/schema/` is generated from its code and is the authority.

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
| 429 | Limit reached. `code` is `rate_limited`, `daily_generation_limit`, `spending_limit` or `search_quota` |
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
| `GET, PATCH /account/onboarding/` | First-time answers, the step reached, and saved topics. `status` can only be set to `skipped`; creating a goal finishes it | Built |
| `GET, PATCH /account/defaults/` | Time, language, style | Built |
| `GET /account/usage/` | Generations used today, the limit, and whether AI is set up | Built |

Only `profile`, `adult-confirmation` and `security-events` answer before 18+ is confirmed.

## Jobs

| Method and path | Purpose |
| --- | --- |
| `GET /jobs/{id}/` | `status`, `error_code` and a message for the learner |

Endpoints marked **job** below answer `202` with a job. Where a saved result already exists, they
answer `200` with it, unless the request has `"regenerate": true`.

## Learning (Phase 3)

| Method and path | Purpose |
| --- | --- |
| `GET, POST /goals/` | List with each goal's current paths, the title and minutes of their modules, and the latest job. Create |
| `GET, PATCH, DELETE /goals/{id}/` | One goal, change its `daily_minutes`, delete it with its paths |
| `POST /goals/{id}/paths/` | **job** Generates a draft path, with an optional `change_request`. Replaces any earlier draft |
| `GET, PATCH, DELETE /paths/{id}/` | Whole path with modules and lessons |
| `POST /paths/{id}/accept/` | Makes a draft the active path |
| `GET /paths/{id}/schedule/?start=` | Study days calculated from the learner's own date |
| `POST /paths/{id}/modules/`, `GET, PATCH, DELETE /modules/{id}/` | Edit modules |
| `POST /modules/{id}/lessons/`, `GET, PATCH, DELETE /lessons/{id}/` | Edit lessons |
| `PUT /paths/{id}/order/` | Complete order of modules and lessons. Lists broken dependencies in the reply |
| `PUT /lessons/{id}/completion/`, `DELETE` the same | Mark complete or not |
| `POST /lessons/{id}/activity/` | `position_seconds`, `playing` |

## Videos (Phase 3)

| Method and path | Purpose |
| --- | --- |
| `POST /modules/{id}/resources/` | **job** Finds videos for each lesson of the module |
| `GET /lessons/{id}/resources/` | Suggestions, filtered by `level`, `language`, `duration`, `kind`, `order` |
| `PUT /lessons/{id}/selected-resource/` | Choose one |
| `GET /explore/?q=` | Search, with the same filters |
| `GET, POST /saved-resources/`, `DELETE /saved-resources/{id}/` | Saved resources |

`duration` is `short` (under 4 minutes), `medium` (4 to 20) or `long`, as YouTube defines them.

## Study tools and assessments (Phase 4)

| Method and path | Purpose |
| --- | --- |
| `POST /lessons/{id}/notes/` | **job** |
| `GET /notes/`, `GET, DELETE /notes/{id}/` | Notes library |
| `POST /lessons/{id}/flashcards/` | **job** |
| `GET /flashcards/?due=true`, `POST /flashcards/{id}/reviews/` | Review, with `remembered` |
| `POST /lessons/{id}/exercises/` | **job** |
| `GET /exercises/`, `PATCH /exercises/{id}/` | Save a response, mark complete |
| `POST /lessons/{id}/quizzes/` | **job** |
| `GET /quizzes/`, `GET /quizzes/{id}/` | Questions without answers |
| `POST /quizzes/{id}/attempts/` | Start |
| `POST /attempts/{id}/submit/` | All answers together. Returns score, correct answers and explanations |
| `GET /attempts/` | Past attempts |
| `POST /questions/{id}/report/` | Remove a faulty question from scores |
| `GET /lessons/{id}/tutor/`, `POST` the same | Conversation; **job** to ask |

## Progress (Phase 3, assessment figures in Phase 4)

| Method and path | Purpose |
| --- | --- |
| `GET /dashboard/` | Active paths, next step, cards due, last seven days |
| `GET /progress/` | Completion, study time by day, results by concept, gaps, history |
