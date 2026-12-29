# Database schema

Everything here is built.

PostgreSQL 18 through the Django ORM. Primary keys are 64-bit integers, except for
`GenerationJob`, which uses a UUID. Times are stored in UTC.

## Ownership

Every private table that an endpoint can address by ID has its own `user_id`, even where the owner
could be reached through a parent. Every query filters on it directly, and no endpoint depends on a chain of joins being right. The service
that creates a child row copies the owner from its parent. `LessonVideo` is only ever read through its
lesson, so it has none.

`Video` and `VideoNotes` are shared. They hold public YouTube data and analysis of it, and nothing
about who asked.

## Accounts and security (built)

| Table | Main columns | Rules |
| --- | --- | --- |
| `accounts_user` | name, email, password, adult_confirmed_at | Email unique regardless of case. The time the person said they are 18 or older; no date of birth is held |
| allauth tables | email addresses, Google accounts, sessions | Library-defined |
| `security_event` | user, kind, ip_address, user_agent, created_at | Index on user and time. Kept 180 days. Survives deletion of the user, without the link |

## Learning

```mermaid
erDiagram
    USER ||--o| LEARNER_PROFILE : has
    USER ||--o| LEARNER_DEFAULTS : has
    USER ||--o{ GOAL : sets
    GOAL ||--o{ PATH : "is planned as"
    PATH ||--|{ MODULE : contains
    MODULE ||--|{ LESSON : contains
    MODULE }o--o{ MODULE : requires
    LESSON ||--o| LESSON_PROGRESS : tracks
    LESSON ||--o{ LESSON_VIDEO : suggests
    LESSON_VIDEO }o--|| VIDEO : is
    VIDEO ||--o{ VIDEO_NOTES : "is explained in"
    LESSON ||--o{ QUESTION : "is asked about"
    PATH ||--o{ KNOWLEDGE_TEST : "is tested by"
```

| Table | Main columns | Rules |
| --- | --- | --- |
| `LearnerProfile` | user, stage, background, purpose, area, topic, step, status | One per user. The first-time questions, saved after each step. `background` is a course, a role or the learner's own words. `purpose`, `area` and `topic` are cleared once they have become a goal. Status is open, skipped or finished |
| `LearnerDefaults` | user, daily_minutes, language, style | One per user. Minutes from 10 to 720, or null for flexible. Updated by each new goal |
| `Goal` | user, statement, area, level, purpose, details, daily_minutes, language, style, target_date | A snapshot, so changing the defaults does not alter old goals. Only `daily_minutes` can change afterwards. Flexible goals have no schedule |
| `Path` | user, goal, title, overview, prerequisites, objectives, status, job | Status is draft, active or archived. At most one draft and one active path per goal (partial unique indexes) |
| `Module` | user, path, position, level, title, summary, objectives, requires | Position unique in the path, checked at commit so that reordering works |
| `Lesson` | user, module, position, title, kind, description, estimated_minutes, video_query | Kind is lesson, practice, project or assessment. Position unique in the module |
| `LessonProgress` | user, lesson, position_seconds, opened_at, completed_at | One per lesson |

Path, module and lesson belong to one learner, so there is no separate enrolment table.

## Videos and studying

| Table | Main columns | Rules |
| --- | --- | --- |
| `Video` | youtube_id, title, channel, description, published_on, seconds, language, view_count, subscriber_count, fetched_at | YouTube ID unique. Details are renewed before they are 30 days old, and deleted when the video is gone |
| `LessonVideo` | lesson, video, position, why, is_chosen | Video unique in the lesson. At most one chosen |
| `SearchQuota` | day, used | One row per Pacific day. Increased only while below the limit, in one statement |
| `VideoNotes` | video, language, model, summary, summary_parts, sections, terms, key_points, unclear | One per video and language, shared by all learners. JSON, validated before saving. Times in seconds |
| `OwnNote` | user, lesson, video, at_seconds, text | The learner's own words |
| `Question` | user, lesson, video, text, answer, from_video, times | An unanswered question is replaced when the learner asks again |
| `KnowledgeTest` | user, path, lesson, kind, video, questions, answers, correct_count, submitted_at | Kind is lesson, start or final; only a lesson test has a lesson (check constraint). Questions are JSON, because a test is always read and marked whole. Cannot change after submission |

View and subscriber counts are stored with a video and renewed with it, after 25 days. Search results are reused for 24 hours from the cache.

## Jobs and usage

| Table | Main columns | Rules |
| --- | --- | --- |
| `GenerationJob` | id, user, kind, target_id, parameters, status, error_code, spend, reserved_usd, created_at, finished_at | At most one queued or running job per user, kind and target (partial unique index). Index on status and start |
| `AIUsage` | user, job, model, input_tokens, output_tokens, cost_usd, created_at | Append-only, one row per answered call, including unusable answers. Survives deletion of the user, without the link |
| `DailySpend` | day, reserved_usd, spent_usd | One per day, locked while reserving |

Google bills in dollars, so cost is stored in dollars and shown in rupees at a configured rate.

## Deleting

Deleting a user deletes everything they own in one transaction, apart from the two logs above.
Deleting a lesson deletes its materials and results, so the interface asks first and says what will
be lost.

## Transactions

- Creating a goal also finishes the first-time questions and clears what they said about the topic.
- Accepting a draft path archives the current one in the same transaction.
- Submitting a test locks it, marks it and saves the result together. A second submission gets the
  first result.
- A generated path is saved whole or not at all.
