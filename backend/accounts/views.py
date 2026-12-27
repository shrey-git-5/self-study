"""Limits around django-allauth's code endpoints that its settings do not cover."""

import time
from collections.abc import Callable
from functools import wraps
from http import HTTPStatus

from allauth.account.internal.flows.email_verification_by_code import (
    EMAIL_VERIFICATION_CODE_SESSION_KEY,
)
from allauth.account.internal.stagekit import get_pending_stage, stash_login
from allauth.core import ratelimit
from django.http import HttpRequest, HttpResponseBase, JsonResponse
from django.views.decorators.http import require_POST

from accounts.adapter import may_issue_sign_in_code

type View = Callable[[HttpRequest], HttpResponseBase]


def too_many_requests() -> JsonResponse:
    return JsonResponse(
        {"status": HTTPStatus.TOO_MANY_REQUESTS}, status=HTTPStatus.TOO_MANY_REQUESTS
    )


def limit_code_attempts(view: View) -> View:
    """Make the number of attempts per sign-in or sign-up a hard limit.

    allauth counts failed attempts inside the session row. Parallel requests can all read
    that count before any of them saves it. The rate limiter takes a lock in Redis.

    Only POST is allowed because the GET variant of email verification also tests a code.
    """

    @require_POST
    @wraps(view)
    def wrapper(request: HttpRequest) -> HttpResponseBase:
        stage = get_pending_stage(request)
        # With nothing pending there is no code to guess, and the view answers 409 itself.
        if stage:
            key = f"{request.session.session_key}:{stage.login.initiated_at}"
            if not ratelimit.consume(request, action="code_attempt", key=key):
                return too_many_requests()
        return view(request)

    return wrapper


def limit_sign_in_code_resend(view: View) -> View:
    """Apply the same per-account limits to resending a code as to signing in again."""

    @require_POST
    @wraps(view)
    def wrapper(request: HttpRequest) -> HttpResponseBase:
        stage = get_pending_stage(request)
        if stage and stage.login.user and not may_issue_sign_in_code(request, stage.login.user):
            return too_many_requests()
        response = view(request)
        if response.status_code == HTTPStatus.OK and (stage := get_pending_stage(request)):
            # allauth keeps the first code's start time, so a new code could expire at once.
            stage.state["at"] = time.time()
            stash_login(request, stage.login)
        return response

    return wrapper


def renew_verification_code(view: View) -> View:
    """Give a resent verification code its full lifetime. allauth enforces the cooldown."""

    @require_POST
    @wraps(view)
    def wrapper(request: HttpRequest) -> HttpResponseBase:
        response = view(request)
        if response.status_code == HTTPStatus.OK:
            state = request.session[EMAIL_VERIFICATION_CODE_SESSION_KEY]
            request.session[EMAIL_VERIFICATION_CODE_SESSION_KEY] = {**state, "at": time.time()}
        return response

    return wrapper
