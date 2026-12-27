"""Create .env from .env.example with freshly generated local secrets."""

import os
import secrets
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GENERATED = ("DJANGO_SECRET_KEY", "POSTGRES_PASSWORD", "REDIS_PASSWORD")


def main() -> int:
    target = ROOT / ".env"
    lines = []
    for line in (ROOT / ".env.example").read_text().splitlines():
        name, separator, value = line.partition("=")
        if separator and name in GENERATED and not value:
            line = f"{name}={secrets.token_urlsafe(48)}"
        lines.append(line)
    try:
        # O_EXCL: never overwrite an existing file. 0600: readable by the owner only.
        descriptor = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        print(".env already exists; leaving it unchanged.")
        return 0
    with os.fdopen(descriptor, "w") as handle:
        handle.write("\n".join(lines) + "\n")
    print("Created .env with generated secrets.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
