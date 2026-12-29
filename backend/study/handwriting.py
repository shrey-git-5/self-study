"""The notes of a video as a PDF that looks written by hand on ruled paper."""

import random
import re
from functools import cache
from pathlib import Path
from typing import Any, cast

from fontTools.ttLib import TTFont
from fpdf import FPDF
from fpdf.enums import Align, MethodReturnValue

from learning.models import Language
from study.clock import written
from study.models import VideoNotes

FONTS = Path(__file__).parent / "fonts"
LATIN = "Kalam-Regular"
# One handwriting font for each script. Kalam also holds Devanagari.
SCRIPT_FONTS = {
    Language.BENGALI: "Atma-Regular",
    Language.GUJARATI: "Farsan-Regular",
    Language.KANNADA: "AkayaKanadaka-Regular",
    Language.MALAYALAM: "Chilanka-Regular",
    Language.PUNJABI: "BalooPaaji2-Regular",
    Language.TAMIL: "Kavivanar-Regular",
    Language.TELUGU: "AkayaTelivigala-Regular",
    Language.URDU: "Gulzar-Regular",
    Language.ARABIC: "Gulzar-Regular",
}
SYMBOLS = "NotoSansMath-Regular"
RIGHT_TO_LEFT = {Language.URDU, Language.ARABIC}

# Millimetres on A4. The text sits on the ruled lines, so every height is a number of lines.
LINE = 8.5
FIRST_LINE = 30.0
LINES = 29
MARGIN = 26.0
LEFT = MARGIN + 5
RIGHT = 198.0
WIDTH = RIGHT - LEFT
INDENT = 6.0

TEXT_SIZE = 14.0
HEADING_SIZE = 17.0
SMALL_SIZE = 9.5

type Colour = tuple[int, int, int]
PAPER: Colour = (253, 252, 246)
RULE: Colour = (205, 218, 232)
MARGIN_RULE: Colour = (226, 150, 150)
INK: Colour = (31, 49, 110)
HEADING: Colour = (40, 92, 70)
RED: Colour = (178, 58, 52)
HIGHLIGHT: Colour = (255, 233, 110)
GREY: Colour = (120, 124, 130)


@cache
def _characters(font: str) -> frozenset[int]:
    return frozenset(TTFont(FONTS / f"{font}.ttf").getBestCmap())


class _Sheet(FPDF):
    def header(self) -> None:
        self.set_fill_color(*PAPER)
        self.rect(0, 0, self.w, self.h, style="F")
        self.set_draw_color(*RULE)
        self.set_line_width(0.2)
        for number in range(LINES + 1):
            y = FIRST_LINE + number * LINE
            self.line(0, y, self.w, y)
        self.set_draw_color(*MARGIN_RULE)
        self.set_line_width(0.35)
        self.line(MARGIN, 0, MARGIN, self.h)


class _Writer:
    """Writes line by line, keeping text on the rules."""

    def __init__(self, language: str, title: str) -> None:
        self.main = SCRIPT_FONTS.get(Language(language), LATIN)
        self.align = Align.R if language in RIGHT_TO_LEFT else Align.L
        families = list(dict.fromkeys([self.main, LATIN, SYMBOLS]))
        self.known = frozenset[int]().union(*(_characters(family) for family in families))
        self.pdf = _Sheet(format="A4")
        self.pdf.set_auto_page_break(False)
        self.pdf.set_title(self._clean(title))
        self.pdf.set_creator("Self Study")
        for family in families:
            self.pdf.add_font(family, "", FONTS / f"{family}.ttf")
        self.pdf.add_font(LATIN, "B", FONTS / "Kalam-Bold.ttf")
        self.pdf.set_fallback_fonts([family for family in families if family != self.main])
        self.pdf.set_text_shaping(True)
        # The strokes are uneven, but the same each time the notes are opened.
        self.hand = random.Random(title)  # noqa: S311
        self.row = 0
        self.pdf.add_page()

    def _clean(self, text: str) -> str:
        """Without the characters, such as emoji, that no font here can draw."""
        known = "".join(char for char in text if ord(char) in self.known or char.isspace())
        return re.sub(r"\s+", " ", known).strip()

    def _font(self, size: float, bold: bool = False) -> None:
        # Only Kalam has a bold weight.
        self.pdf.set_font(self.main, "B" if bold and self.main == LATIN else "", size)

    def _baseline(self) -> float:
        return FIRST_LINE + self.row * LINE

    def need(self, rows: int) -> None:
        """Start a new page unless this many lines still fit."""
        if self.row + rows > LINES + 1:
            self.pdf.add_page()
            self.row = 0

    def skip(self, rows: int = 1) -> None:
        if self.row:
            self.row += rows

    def wrap(self, text: str, width: float, size: float, bold: bool = False) -> list[str]:
        self._font(size, bold)
        lines = self.pdf.multi_cell(
            width, LINE, self._clean(text), dry_run=True, output=MethodReturnValue.LINES
        )
        return cast(list[str], lines)

    def _put(self, text: str, x: float, width: float, size: float, align: Align) -> None:
        # A cell puts the baseline at half its height plus 0.3 of the letter size.
        letter = size / self.pdf.k
        self.pdf.set_xy(x, self._baseline() - 0.8 - LINE / 2 - 0.3 * letter)
        self.pdf.cell(width, LINE, text, align=align)

    def write(
        self,
        text: str,
        *,
        size: float = TEXT_SIZE,
        colour: Colour = INK,
        bold: bool = False,
        indent: float = 0,
        bullet: str = "",
        highlighted: bool = False,
        at: tuple[str, str] | None = None,
        keep: int = 0,
    ) -> None:
        """One paragraph. `at` is a time and its link, for the margin. `keep` more lines must fit
        below it."""
        from_right = self.align == Align.R
        x = LEFT if from_right else LEFT + indent
        width = WIDTH - indent
        lines = self.wrap(text, width, size, bold)
        self.need(min(len(lines), LINES) + keep)
        for number, line in enumerate(lines):
            self.need(1)
            if highlighted:
                self._mark(line, x, width, size, bold)
            if number == 0:
                self.pdf.set_text_color(*colour)
                if bullet:
                    self._font(size)
                    self._put(bullet, RIGHT - indent if from_right else LEFT, indent, size, Align.C)
                if at:
                    self._time(*at)
            self._font(size, bold)
            self.pdf.set_text_color(*colour)
            self._put(line, x, width, size, self.align)
            self.row += 1

    def _mark(self, line: str, x: float, width: float, size: float, bold: bool) -> None:
        self._font(size, bold)
        length = min(self.pdf.get_string_width(line) + 3, width)
        start = x + width - length if self.align == Align.R else x
        y = self._baseline()
        self.pdf.set_fill_color(*HIGHLIGHT)
        points = [
            (start - 0.5, y - 5.6 + self._shake()),
            (start + length, y - 5.8 + self._shake()),
            (start + length + 1, y + 0.6 + self._shake()),
            (start, y + 0.8 + self._shake()),
        ]
        self.pdf.polygon(points, style="F")

    def _time(self, time: str, link: str) -> None:
        self.pdf.set_font(LATIN, "", SMALL_SIZE)
        self.pdf.set_text_color(*GREY)
        y = self._baseline()
        self.pdf.set_xy(MARGIN - 16, y - 6)
        self.pdf.cell(14, 6, time, align=Align.R, link=link)

    def _shake(self) -> float:
        return self.hand.uniform(-0.35, 0.35)

    def _stroke(self, x1: float, y1: float, x2: float, y2: float) -> None:
        """A line that is not quite straight."""
        middle = ((x1 + x2) / 2 + self._shake(), (y1 + y2) / 2 + self._shake())
        self.pdf.line(x1, y1, *middle)
        self.pdf.line(*middle, x2, y2)

    def underline(self, text: str, size: float) -> None:
        """Below the last line written."""
        self._font(size, bold=True)
        length = min(self.pdf.get_string_width(self._clean(text)) + 2, WIDTH)
        start = RIGHT - length if self.align == Align.R else LEFT
        self.pdf.set_draw_color(*HEADING)
        self.pdf.set_line_width(0.5)
        y = self._baseline() - LINE + 1.1
        self._stroke(start, y, start + length, y + self._shake())

    def heading(self, text: str, keep: int) -> None:
        self.skip()
        self.write(text, size=HEADING_SIZE, colour=HEADING, bold=True, keep=keep)
        self.underline(self.wrap(text, WIDTH, HEADING_SIZE, bold=True)[-1], HEADING_SIZE)

    def steps(self, steps: list[str]) -> None:
        """Boxes joined by arrows, from top to bottom."""
        width = 110.0
        x = LEFT + (WIDTH - width) / 2
        boxes = [self.wrap(step, width - 10, TEXT_SIZE) for step in steps]
        # All on one page if they fit on one, with an arrow before each but the first.
        rows = sum(len(lines) for lines in boxes) + len(boxes) - 1
        if rows <= LINES + 1:
            self.need(rows)
        for number, lines in enumerate(boxes):
            self.need(len(lines) + (1 if number else 0))
            if number and self.row:
                self._arrow(x + width / 2)
                self.row += 1
            top = self._baseline() - LINE + 1.6
            bottom = top + len(lines) * LINE
            self.pdf.set_text_color(*INK)
            self._font(TEXT_SIZE)
            for line in lines:
                self._put(line, x + 5, width - 10, TEXT_SIZE, Align.C)
                self.row += 1
            self.pdf.set_draw_color(*HEADING)
            self.pdf.set_line_width(0.45)
            self._stroke(x, top + self._shake(), x + width, top + self._shake())
            self._stroke(x + width, top, x + width + self._shake(), bottom)
            self._stroke(x + width, bottom + self._shake(), x, bottom + self._shake())
            self._stroke(x + self._shake(), bottom, x, top)

    def _arrow(self, x: float) -> None:
        top = self._baseline() - LINE + 2.2
        end = top + LINE - 1.4
        self.pdf.set_draw_color(*RED)
        self.pdf.set_line_width(0.45)
        self._stroke(x, top, x, end)
        self._stroke(x - 1.8, end - 2.2, x, end)
        self._stroke(x + 1.8, end - 2.2, x, end)


def pdf(notes: VideoNotes, title: str, weak: set[tuple[str, str]] | None = None) -> bytes:
    """The notes under this title. `weak` holds the points to highlight, as heading and text."""
    weak = weak or set()
    video = notes.video

    def at(item: dict[str, Any]) -> tuple[str, str]:
        return written(item["at"]), f"{video.url}&t={item['at']}s"

    page = _Writer(notes.language, title)
    page.write(title, size=22, colour=RED, bold=True)
    page.write(f"{video.title} ({video.channel}, YouTube)", size=SMALL_SIZE + 1.5, colour=GREY)
    if weak:
        page.write("Yellow: go over this again", size=TEXT_SIZE, highlighted=True)
    for part in notes.sections:
        page.heading(part["heading"], keep=2)
        for point in part["points"]:
            page.write(
                point["text"],
                indent=INDENT,
                bullet="•",
                at=at(point),
                highlighted=(part["heading"], point["text"]) in weak,
            )
        if part.get("steps"):
            page.skip()
            page.steps(part["steps"])
    if notes.terms:
        page.heading("Words to know", keep=2)
        for item in notes.terms:
            page.write(f"{item['term']}: {item['meaning']}", at=at(item))
    page.heading("Remember", keep=2)
    for point in notes.key_points:
        page.write(point["text"], colour=RED, indent=INDENT, bullet="→", at=at(point))
    page.skip()
    page.write(
        "Written by AI from the video. Check what matters in the video itself.",
        size=SMALL_SIZE + 1.5,
        colour=GREY,
    )
    return bytes(page.pdf.output())
