# Self Study

A self-study portal with a Django backend and a React client. All application logic runs in
Python; the client is static files.

Built so far: accounts and sign-in, learning goals, and AI-generated learning paths that can be
reviewed, edited and scheduled. Each lesson has YouTube videos, a summary, notes as a
handwritten-style PDF, answers to questions, and a test that shows what to study next.

## Requirements

- Docker with Compose
- [uv](https://docs.astral.sh/uv/), which also installs Python 3.13 if it is missing
- Node.js 22.22 or newer, for the client's build tools only

On a Mac with [Homebrew](https://brew.sh/):

```sh
brew install uv node
brew install --cask docker-desktop
open -a Docker   # accept the terms, then wait until it says the engine is running
```

## First run

```sh
git clone https://github.com/shrey-git-5/self-study.git
cd self-study
make setup     # creates .env with generated secrets, the virtual environment and node_modules
make infra     # PostgreSQL, Redis and Mailpit, on loopback ports
make migrate
```

On a Mac, one command does all of this from then on. It gets the newest version, prepares it, and opens
the three servers in Terminal windows of their own:

```sh
bash scripts/start.sh
```

Otherwise keep these running, each in its own terminal in this folder:

```sh
make backend
make frontend
make worker    # generates learning paths
```

Open <http://localhost:5173>. Next time without the script, open Docker, then run `make infra` and these three again.
After pulling changes, run `make setup` and `make migrate` first.

The daily clean-up of old sessions and log entries also needs `make beat`.

Verification codes and reset links arrive in Mailpit at <http://127.0.0.1:8025>.

If a port is already in use, change it in `.env`. To delete all local data, run
`docker compose down --volumes`.

## Configuration

Every variable is described in [.env.example](.env.example). `.env` is ignored by Git.

### Google sign-in

The Google button is unavailable until credentials are set.

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project, then set up
   the OAuth consent screen as **External** and add your address as a test user.
2. Create an OAuth client ID of type **Web application**.
3. Add the authorised JavaScript origin `http://localhost:5173`.
4. Add the authorised redirect URI
   `http://localhost:5173/accounts/google/login/callback/`, including the final slash.
5. Put the client ID and secret in `.env` and restart the backend.

### Gemini and YouTube

Paths, notes, answers and tests need a Gemini API key, and videos need a YouTube one. Without them the
application says so.

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey). The free tier is enough
   to start. Google may use and review what is sent on it, so use test data only.
2. Put it in `.env` as `GEMINI_API_KEY`.
3. In [Google Cloud Console](https://console.cloud.google.com/), enable **YouTube Data API v3** and
   create an API key restricted to it. Put it in `.env` as `YOUTUBE_API_KEY`. It is free, with 100
   searches a day.
4. Restart the backend and the worker.

`.env` also sets the model, its prices, and daily limits for each learner and for the server. If you
set up `.env` before these existed, copy the AI section from `.env.example`.

### Django admin

Admin is not mounted unless `DJANGO_ADMIN_ENABLED=true`. Create a staff account with
`cd backend && uv run python manage.py createsuperuser`, sign in through the client, then open
<http://localhost:8000/admin/>. The client does not proxy it. Use `localhost`, not `127.0.0.1`,
so that the browser sends the session cookie.

## Documentation

- [Product requirements](docs/PRD.md), with feasibility and estimated costs
- [Roadmap](docs/ROADMAP.md), with what each phase needs
- [Architecture](docs/ARCHITECTURE.md), [database schema](docs/DATABASE_SCHEMA.md) and
  [API contract](docs/API_CONTRACT.md)
- [Security](docs/SECURITY.md): threat model, controls and known gaps
- [Test report](docs/TEST_REPORT.md)

## Structure

| Path | Purpose |
| --- | --- |
| `backend/config` | Settings, routes, Celery |
| `backend/accounts` | User model, django-allauth customisation |
| `backend/security` | Authentication activity log and clean-up jobs |
| `backend/ai` | Gemini client, background jobs, usage and limits |
| `backend/learning` | Goals, paths, modules, lessons and schedule |
| `backend/videos` | YouTube search and the videos of a lesson |
| `backend/study` | Notes, questions and tests |
| `backend/gemini_stub.py` | Stands in for Gemini and YouTube in automated tests |
| `frontend/src` | React client |
| `frontend/e2e` | Playwright tests against the real stack |

In development, Vite serves the client and forwards `/api/v1`, `/_allauth` and `/accounts` to
Django. The browser therefore sees one origin, and session cookies and CSRF checks need no
cross-origin configuration. Production needs the same arrangement behind one reverse proxy.

## API

- Application endpoints are under `/api/v1/`. While `DJANGO_DEBUG=true`, the OpenAPI document is
  at <http://127.0.0.1:8000/api/schema/>.
- Authentication endpoints are django-allauth's
  [headless browser API](https://docs.allauth.org/en/latest/headless/openapi-specification/),
  under `/_allauth/browser/v1/`.

## Checks

```sh
make lint
make test      # needs make infra
make e2e       # needs make infra and make migrate; starts its own servers on other ports
```

The first `make e2e` on a machine needs `cd frontend && npx playwright install chromium`.
