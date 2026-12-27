# Test report

Last updated 27 December 2026. Run in a Linux container against real PostgreSQL 18, Redis 8 and
Mailpit.

| Check | Result |
| --- | --- |
| Backend tests (`make test`) | 63 passed |
| Browser tests (`make e2e`), Chromium | 9 passed |
| Ruff, mypy strict, tsc, oxlint | No problems |
| Migrations match models | Yes |
| `pip-audit`, `npm audit` | No known vulnerabilities, run earlier the same day on the same lock files |

## Section 4 of the brief

| Requirement | Evidence |
| --- | --- |
| Name, email and password, then a code | Backend and browser tests |
| New code at every password sign-in | Backend and browser tests |
| Five-minute expiry | Backend tests: both kinds of code are rejected after 5 minutes 1 second, and a resent code still works after 4 minutes 59 seconds |
| Single use, and replaced by a resent code | Backend tests |
| Five attempts | Backend and browser tests. Also 40 simultaneous wrong guesses in a real browser: 5 evaluated, 35 refused |
| 60-second cooldown | Backend tests, and a browser test that waits out the real minute |
| No route around verification | Tests that each partial sign-in stays anonymous, and that six unused endpoints do not exist |
| No unsafe account linking | Backend tests with Google's replies replaced |
| Existing addresses not revealed | Same replies for new and existing addresses at registration, resend and attempt |
| Recovery, sign-out, ending sessions | Backend and browser tests |

## Not tested

- Google sign-in with a real account. There are no credentials yet.
- Anything on macOS, or in Safari or Firefox.
- Response times. Registration sends its two kinds of email in the request, so timing could differ
  between new and existing addresses.
- Sending through a real SMTP provider.
