"""Checking that a text is in the script of a language."""

from learning.models import Language

# First and last character of each script. The other languages use Latin letters.
SCRIPTS = {
    Language.HINDI: (0x0900, 0x097F),
    Language.MARATHI: (0x0900, 0x097F),
    Language.BENGALI: (0x0980, 0x09FF),
    Language.PUNJABI: (0x0A00, 0x0A7F),
    Language.GUJARATI: (0x0A80, 0x0AFF),
    Language.TAMIL: (0x0B80, 0x0BFF),
    Language.TELUGU: (0x0C00, 0x0C7F),
    Language.KANNADA: (0x0C80, 0x0CFF),
    Language.MALAYALAM: (0x0D00, 0x0D7F),
    Language.URDU: (0x0600, 0x06FF),
    Language.ARABIC: (0x0600, 0x06FF),
}
# Technical terms may stay in English, so half of a good text can be in Latin letters.
LEAST_SHARE = 0.3


def in_script(text: str, language: str) -> bool:
    letters = [char for char in text if char.isalpha()]
    script = SCRIPTS.get(Language(language))
    if not script or not letters:
        return True
    first, last = script
    return sum(first <= ord(char) <= last for char in letters) >= LEAST_SHARE * len(letters)
