# Database schema

Status: `accounts`, `security`, `ai`, and `learning` up to `Lesson` are built. The rest is proposed,
and each table is created by the work that first uses it.

PostgreSQL 18 through the Django ORM. Primary keys are 64-bit integers, except for
`GenerationJob`, which uses a UUID. Times are stored in UTC.

## Ownership

Every private table that an endpoint can address by ID has its own `user_id`, even where the owner
could be reached through a parent. Every query filters on it directly, and no endpoint depends on a chain of joins being right. The service
that creates a child row copies the owner from its parent, and tests check that they match. `Concept`, `Option` and `Answer` are only ever
read through their parent, so they have none.

`Resource`, `VideoSearch` and `VideoOutline` are shared. They hold public YouTube data and analysis
of it, and nothing about who asked.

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
    PATH ||--o{ CONCEPT : covers
    LESSON ||--o| LESSON_PROGRESS : tracks
    LESSON ||--o{ LESSON_RESOURCE : suggests
    LESSON_RESOURCE }o--|| RESOURCE : is
```

| Table | Main columns | Rules |
| --- | --- | --- |
| `LearnerProfile` | user, stage, background, topics, purpose, details, step, status | One per user. The first-time questions, saved after each step. `background` is a course, a role or the learner's own words. `topics` is JSON, at most 10, each a name and an area, and holds what has no goal yet. Status is open, skipped or finished |
| `LearnerDefaults` | user, daily_minutes, language, style | One per user. Minutes from 10 to 720, or null for flexible. Updated by each new goal |
| `Goal` | user, statement, area, level, purpose, details, daily_minutes, language, style, target_date | A snapshot, so changing the defaults does not alter old goals. Only `daily_minutes` can change afterwards. Flexible goals have no schedule |
| `Path` | user, goal, title, overview, prerequisites, objectives, status, job | Status is draft, active or archived. At most one draft and one active path per goal (partial unique indexes) |
| `Module` | user, path, position, title, summary, objectives, requires | Position unique in the path, checked at commit so that reordering works |
| `Lesson` | user, module, position, title, kind, description, estimated_minutes, video_query | Kind is lesson, practice, project or assessment. Position unique in the module |
| `Concept` | path, name | Unique in the path regardless of case. Links questions to topics |
| `LessonProgress` | user, lesson, position_seconds, opened_at, completed_at | One per lesson |
| `StudySession` | user, lesson, started_at, last_seen_at, active_seconds | Active time cannot exceed elapsed time. Index on user and start |

Path, module and lesson belong to one learner, so there is no separate enrolment table.

## Videos

| Table | Main columns | Rules |
| --- | --- | --- |
| `Resource` | kind, youtube_id, title, channel_id, channel_title, thumbnail_url, duration_seconds, item_count, published_at, language, embeddable, available, fetched_at | Kind and YouTube ID unique together. Metadata refreshed or cleared within 30 days |
| `VideoSearch` | parameters_hash, parameters, resource_ids, fetched_at | Hash unique. Reused for 14 days |
| `LessonResource` | user, lesson, resource, rank, reason, estimated_level, selected | Resource unique in the lesson. At most one selected |
| `SavedResource` | user, resource, created_at | Unique together |
| `SearchQuota` | day, used | One row per Pacific day. Increased only while below the limit, in one statement |

View counts are not stored.

## Study tools

| Table | Main columns | Rules |
| --- | --- | --- |
| `VideoOutline` | resource, model, prompt_version, language, content | Unique across the first four |
| `Note` | user, lesson, resource, sections, source, job | Source is video or topic. Sections are JSON, validated before saving, each marked as from the video or supplementary |
| `Flashcard` | user, lesson, front, back, box, due_at | Box from 1 to 5. Index on user and due time |
| `FlashcardReview` | user, card, remembered, reviewed_at | Append-only |
| `Exercise` | user, lesson, kind, prompt, sample_input, expected_output, explanation, response, completed_at | Response is plain text and is never run |
| `TutorMessage` | user, lesson, role, content, basis, created_at | Basis is video, lesson topic or unsure. Index on user, lesson and time |

## Assessments

| Table | Main columns | Rules |
| --- | --- | --- |
| `Quiz` | user, lesson, source, job, created_at | |
| `Question` | user, quiz, position, text, difficulty, concept, explanation, reported_at | Position unique in the quiz. Reported questions leave the score |
| `Option` | question, position, text, is_correct | At most one correct per question (partial unique index). The service checks that there is one |
| `Attempt` | user, quiz, started_at, submitted_at, correct_count, question_count | Index on user and submission time. Cannot change after submission |
| `Answer` | attempt, question, option | Question unique in the attempt. The service checks that the option belongs to the question |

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

- Creating a goal also finishes the first-time questions and takes its topic off the saved list.
- Accepting a draft path archives the current one in the same transaction.
- Submitting an attempt locks it, scores it and saves the result together. A second submission gets
  the first result.
- A generated path is saved whole or not at all.
