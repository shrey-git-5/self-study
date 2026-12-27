from collections.abc import Callable
from functools import wraps
from http import HTTPStatus
from typing import Any

from allauth.core import ratelimit
from django.http import HttpRequest, HttpResponseBase, JsonResponse
from django.views.decorators.http import require_POST

type View = Callable[..., HttpResponseBase]


def limit_code_attempts(view: View) -> View:
    """Limit code submissions per browser session.

    allauth counts failed attempts inside the session row. Parallel requests can all read
    that count before any of them saves it, so it is not a hard limit on its own. The
    rate limiter takes a lock in Redis and is.

    Only POST is allowed because the GET variant of email verification also tests a code.
    """

    @require_POST
    @wraps(view)
    def wrapper(request: HttpRequest, *args: Any, **kwargs: Any) -> HttpResponseBase:
        session_key = request.session.session_key
        # Without a session there is no pending code, and the view answers 409 itself.
        if session_key and not ratelimit.consume(request, action="code_attempt", key=session_key):
            status = HTTPStatus.TOO_MANY_REQUESTS
            return JsonResponse({"status": status}, status=status)
        return view(request, *args, **kwargs)

    return wrapper
