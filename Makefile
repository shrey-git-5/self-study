.PHONY: setup infra migrate backend worker beat frontend test e2e lint

setup:
	python3 scripts/create_env.py
	cd backend && uv sync --locked
	cd frontend && npm ci

infra:
	docker compose up -d --wait

migrate:
	cd backend && uv run python manage.py migrate

backend:
	cd backend && uv run python manage.py runserver 127.0.0.1:8000

worker:
	cd backend && uv run celery -A config worker --pool=threads --concurrency=4 --loglevel=info

beat:
	cd backend && uv run celery -A config beat --loglevel=info

frontend:
	cd frontend && npm run dev

test:
	cd backend && uv run pytest

e2e:
	cd frontend && npm run e2e

lint:
	cd backend && uv run ruff check . && uv run ruff format --check . && uv run mypy .
	cd backend && uv run python manage.py makemigrations --check --dry-run
	cd frontend && npm run typecheck && npm run lint
