"""Checking that a text is in the script of a language."""

import unicodedata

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


def strays(text: str, language: str, source: str) -> set[str]:
    """Letters and marks of other scripts than the language's and Latin that the source lacks.

    The model sometimes slips a Bengali or Chinese character into a Hindi word.
    """
    allowed = {"LATIN", "COMBINING"}
    if script := SCRIPTS.get(Language(language)):
        # Such as "DEVANAGARI LETTER KA".
        allowed.add(unicodedata.name(chr(script[0] + 0x15)).split()[0])
    # Turns forms such as a raised "o" into plain letters.
    known = set(unicodedata.normalize("NFKC", source))
    return {
        char
        for char in set(unicodedata.normalize("NFKC", text)) - known
        if unicodedata.category(char)[0] in "LM"
        and unicodedata.name(char, "UNKNOWN").split()[0] not in allowed
    }
