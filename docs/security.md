# Security

## Authentication

django-allauth 65.23 provides every flow. No password hashing, token or code generation is
custom.

| Flow | Behaviour |
| --- | --- |
| Registration | Password, then a six-digit code sent to the address (15 minutes, 3 attempts) |
| Password sign-in | Password, then a six-digit code (10 minutes, 3 attempts) |
| Google | OAuth with PKCE and state. No emailed code, because Google is its own sign-in method |
| Recovery | Single-use signed link, valid for one hour. Ends all sessions and does not sign in |

A request is authenticated only once every step is complete. Until then Django treats it as
anonymous, so the rule does not depend on the client.

### Decisions that differ from the library defaults

- `ACCOUNT_LOGIN_BY_CODE_REQUIRED` is `{"password"}`. `True` would also ask for a code after
  Google sign-in.
- `AccountAdapter.is_login_by_code_required` returns false during registration. Otherwise the
  login-code stage runs first and the email verification stage is never used.
- `ACCOUNT_LOGIN_BY_CODE_ENABLED` is off, because it adds sign-in without a password. That
  setting also controls the resend route, so `accounts/auth_urls.py` mounts it separately.
- Recovery uses a link. Recovery by six-digit code would let someone guess codes without knowing
  the password.
- The library's API skips the "password too similar to email" check at registration.
  `accounts/forms.py` restores it.
- Google sign-in does not attach itself to an existing password account with the same address.
  The person signs in first and connects Google from the account page.

`accounts/auth_urls.py` and `accounts/views.py` import allauth's view classes and `ratelimit`
module. Run the authentication tests when upgrading it.

### Rate limits

Counters are in Redis and shared by all processes. allauth's own defaults apply to anything not
listed.

| Action | Limit |
| --- | --- |
| Wrong passwords | 5 per address in 5 minutes, 10 per IP address in a minute |
| Sign-in codes issued | 10 per account in an hour |
| Code submissions | 10 per browser session in 15 minutes |
| Reset emails | 5 per address in an hour |
| Application API | 120 requests per user in a minute |

With a stolen password, the first two code limits together cap an attacker at 100 guesses an hour
against a million possible codes. In normal use the 3 attempts per code apply first, but allauth
counts them in the session, and parallel requests can get past that count: 40 simultaneous wrong
guesses in one session had 10 evaluated, the limit set here, rather than 3.

## Sessions and requests

- Sessions are rows in PostgreSQL. The cookie is HTTP-only and `SameSite=Lax`, and `Secure`
  whenever `DJANGO_DEBUG` is false. Nothing is kept in browser storage.
- The session identifier changes at sign-in. People can list and end their own sessions.
- Every state-changing request needs a CSRF token.
- Emailed links are built from `FRONTEND_ORIGIN`, never from the request's `Host` header.
- The backend sends a strict Content Security Policy, and denies framing.

## Audit log

`SecurityEvent` records sign-ups, verification, sign-ins, rejected passwords and codes, resets,
sign-outs and Google connections, with IP address and browser. Records are deleted after 180
days. Attempts against unknown addresses are stored without the address. Admin can read the log
but not change it.

## Known gaps

- Anyone who controls the mailbox can reset the password and read the code. Authenticator apps or
  passkeys would be stronger.
- While a sign-in is pending, allauth keeps the code readable in the session row. Someone who can
  read the database could use it within its lifetime.
- Anyone who knows an address can use up its reset emails, or lock password sign-in to it for five
  minutes at a time. Google sign-in is unaffected.
- Real Google sign-in has not been tested; automated tests replace the two calls to Google.
- Production hosting is not designed. It needs HTTPS, one origin, `TRUSTED_PROXY_COUNT` set to the
  real number of proxies, a proxy that overwrites `X-Forwarded-Proto`, and a Content Security
  Policy on the client's own files.
- There is no account deletion or data export yet.
