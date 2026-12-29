# Security

The authentication, session and audit sections describe what is built. The threat model also covers
planned features, and says which controls exist.

## Threat model

### What is worth protecting

Accounts and sessions; a learner's goals, answers and questions; the Google, YouTube and Gemini
credentials; the AI budget and search quota; and the accuracy of what learners are told.

### Who and what is not trusted

- Everyone on the internet, signed in or not. A signed-in learner may try to reach another's data
  or use up the shared budget.
- YouTube titles, descriptions and spoken content. Anyone can publish instructions aimed at an AI.
- AI replies, always.
- The browser. It is never the authority on scores, completion rules or limits.

### Threats and controls

| Threat | Controls | State |
| --- | --- | --- |
| SQL injection | Django ORM only; no raw SQL | Built |
| Cross-site scripting | React escaping, no raw HTML. AI text is shown as plain text or through a Markdown renderer with HTML disabled and links limited to HTTPS | Built: all AI text is plain text |
| Cross-site request forgery | Token on every change, `SameSite=Lax` cookie | Built |
| Reading another learner's data | Every query filtered by owner, 404 otherwise. A test for each endpoint with two learners | Built for every endpoint so far |
| Session theft | HTTP-only cookie, new identifier at sign-in, learners can end sessions | Built |
| Password guessing and code abuse | Limits described below | Built |
| Finding out who has an account | Same replies for known and unknown addresses. Response time is not equalised | Built, timing untested |
| Requests to internal addresses (SSRF) | The server calls only Google's fixed hosts. A pasted link gives only a video ID in YouTube's format; the link is never fetched | Built |
| Prompt injection | The model has no tools, secrets or access to other learners' data, so a successful injection can only spoil the text of one reply. External text is passed as marked data, and replies must match a schema | Built. Whether real Gemini ignores hostile text in goals and videos is untested |
| Invented videos, answers or timestamps | IDs checked against search results, timestamps against duration, one correct option, and an answer that is not from the video says so | Built |
| One learner spoiling shared video notes | Built only from the video and fixed instructions, never from learner text | Built |
| Running up cost | Daily limit per learner, installation spending limit reserved before each call, and a limit set in Google's console | First two built. The last is for the owner to set |
| Leaked keys | Read from `.env` by the backend only, ignored by Git, sent in headers and not in URLs, removed from logs. YouTube key restricted to that API | Built |
| Vulnerable packages | Exact lock files. `pip-audit` and `npm audit` before each release | Run by hand |
| Exposure of the Mac's services | Every port bound to 127.0.0.1, with passwords on PostgreSQL and Redis | Built |

No control stops a video from being wrong, or a model from explaining something badly with a
valid schema. Labels and the learner's judgement are what remain. A faulty test
question cannot be reported yet.

### What leaves the Mac

- **Gemini** receives goals and study preferences, links of chosen videos, and questions to the helper.
  What learners say about themselves, and their own notes, are not sent. It does
  not receive the account's name or email address, unless a learner types them into a goal. On the free tier Google may use this content and people may
  review it.
- **YouTube** receives search terms from the server. Its pictures and player give Google the learner's
  IP address when a lesson is opened.

## Authentication

django-allauth 65.23 provides every flow. No password hashing, token or code generation is
custom.

| Flow | Behaviour |
| --- | --- |
| Registration | Name and password, then a six-digit code sent to the address |
| Password sign-in | Password, then a new six-digit code |
| Google | OAuth with PKCE and state. No emailed code, because Google is its own sign-in method |
| Recovery | Single-use signed link, valid for one hour. Ends all sessions and does not sign in |

Codes last five minutes and work once. Each sign-in or registration allows five attempts, which
includes attempts at a resent code. A new code can be requested after 60 seconds; it replaces
the old one and gets its own five minutes. A sign-in left unfinished for 15 minutes ends.

A request is authenticated only once every step is complete. Until then Django treats it as
anonymous, so the rule does not depend on the client.

### Decisions that differ from the library defaults

- `ACCOUNT_LOGIN_BY_CODE_REQUIRED` is `{"password"}`. `True` would also ask for a code after
  Google sign-in.
- `AccountAdapter.is_login_by_code_required` returns false during registration. Otherwise the
  login-code stage runs first and the email verification stage is never used.
- `ACCOUNT_LOGIN_BY_CODE_ENABLED` is off, because it adds sign-in without a password. That
  setting also controls the resend route, so `accounts/auth_urls.py` mounts it separately.
- `accounts/auth_urls.py` lists the endpoints in use. The library would also mount phone numbers,
  token exchange, extra addresses and an API for mobile apps.
- The library keeps the first code's start time when it resends. `accounts/views.py` resets it.
- Recovery uses a link. Recovery by six-digit code would let someone guess codes without knowing
  the password.
- The library's API skips the "password too similar to your details" check at registration.
  `accounts/forms.py` restores it.
- Google sign-in does not attach itself to an existing password account with the same address.
  The person signs in first and connects Google from the account page.

`accounts/auth_urls.py` and `accounts/views.py` import allauth's view classes and `ratelimit`
module. Run the authentication tests when upgrading it.

### Age confirmation

Self Study is for people aged 18 and over. The registration form requires the confirmation, and
people who come through Google, or whose account is older than the rule, are asked before anything
else. `accounts.permissions.IsAdult` is the default for the whole API, so a new endpoint is closed
until someone opens it on purpose, and a test lists the three that are open.

### Rate limits

Counters are in Redis and shared by all processes. allauth's own defaults apply to anything not
listed.

| Action | Limit |
| --- | --- |
| Wrong passwords | 5 per address in 5 minutes, 10 per IP address in a minute |
| Sign-in codes issued | 1 per account in 60 seconds, 10 in an hour |
| Verification codes issued | 1 per address in 60 seconds |
| Code attempts | 5 per sign-in or registration |
| Reset emails | 5 per address in an hour |
| Application API | 120 requests per user in a minute |

The 60 seconds also apply to signing in again from another browser, and end early once a code has
been used. With a stolen password, the limits on sign-in codes cap an attacker at 50 guesses an
hour against a million possible codes.

The library counts attempts in the session, and parallel requests can get past that count. The
limit is therefore also kept in Redis: of 40 simultaneous wrong guesses, 5 were evaluated.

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

- The age confirmation is only the person's word. Someone under 18 can tick the box.
- Someone who signs in with Google and does not confirm keeps an account with a name and address.
  People cannot delete their own account yet.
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
- Pillow 13.0.0, which the PDF library installs, has a flaw in `ImageMath` (CVE-2026-137940) that can
  crash a process. No fixed version existed on 29 December 2026. We never call it or open any image.
