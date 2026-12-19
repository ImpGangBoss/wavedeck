"""Draws the pictures of the README from the pane itself.

    python tools/media/make.py [out-folder]

A copy of the repository's working tree gets the scenes of scenes.tsx.in appended to its tests/wavedeck.test.tsx; Claude Code's
own test kit draws each scene with motion off and lays it out in terminal cells; this script reads those cells from the test
output and draws them in JetBrains Mono Nerd Font, as a terminal would. The scenes of the desktop app come as trees, which
desktop.py draws. Out folder: docs/media (default).
Needs: Claude Code 2.1.352 or later on the PATH, Chrome, Pillow, fontTools, and JetBrains Mono Nerd Font (Mono) installed for the user or the system;
Chinese is drawn in Microsoft YaHei where it is installed.
"""

from __future__ import annotations

import base64
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

from desktop import Page, shoot

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent

CELL_W, CELL_H, FONT_SIZE, PAD = 12, 27, 20, 6
#: As in scenes.tsx.in.
DESKTOP_COLUMNS, COVER_COLUMNS = 66, 58
GROUNDS = {"dark": ("#262626", "#f7efe5"), "light": ("#f5f5f5", "#1c1714")}


def font_path(name: str) -> str:
    for folder in (Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft/Windows/Fonts", Path("C:/Windows/Fonts"),
                   Path.home() / ".local/share/fonts", Path.home() / "Library/Fonts", Path("/usr/share/fonts")):
        for found in folder.rglob(name) if folder.exists() else []:
            return str(found)
    sys.exit(f"font not found: {name}")


def run_scenes(draws: str = "pictures", frame_ms: int = 0) -> tuple[dict[str, list[list]], dict[str, dict]]:
    """The terminal scenes as lines, each a list of runs [text, fg, bg, bold], where a wide character's second cell is NUL;
    and the scenes of the desktop app as trees. `draws` is "pictures", or for the frames of
    demo.tsx.in, one every `frame_ms`, "demo" (the desktop app) or "demo-terminal"."""
    with tempfile.TemporaryDirectory(prefix="wavedeck-media-") as tmp:
        copy = Path(tmp) / "copy"
        files = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=ROOT, capture_output=True, check=True).stdout.decode().split("\0")
        for name in filter(None, files):
            if not (ROOT / name).is_file():
                continue
            (copy / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / name, copy / name)
        shutil.copytree(ROOT / ".claude-plugin/types", copy / ".claude-plugin/types", dirs_exist_ok=True)
        for test in (copy / "tests").glob("*.test.ts*"):
            if test.name != "wavedeck.test.tsx":
                test.unlink()
        target = copy / "tests/wavedeck.test.tsx"
        text = target.read_text(encoding="utf-8")
        text = re.sub(r"(import \{[^}]*)\bwidthOf\b([^}]*\} from '\.\./hooks/row')", r"\1widthOf, clustersOf\2", text, count=1)
        text += f"\nconst DRAWS: string = {json.dumps(draws)}\nconst FRAME_MS = {frame_ms}\n"
        for name in ("scenes.tsx.in", "demo.tsx.in"):
            text += "\n" + (HERE / name).read_text(encoding="utf-8")
        target.write_text(text, encoding="utf-8")
        claude = shutil.which("claude") or "claude"
        out = subprocess.run([claude, "plugin", "test", str(copy)], capture_output=True, text=True, encoding="utf-8", errors="replace")
    parts: dict[str, list[str]] = {}
    current = None
    for line in (out.stdout + out.stderr).splitlines():
        match = re.match(r'\s*"MEDIA (\S+)",?$', line)
        if match:
            current = match.group(1)
            parts[current] = []
            continue
        if current is None:
            continue
        match = re.match(r'\s*"([A-Za-z0-9+/=]+)",?$', line)
        if match:
            parts[current].append(match.group(1))
        else:
            current = None
    if not parts or any(not found for found in parts.values()):
        sys.exit("a scene came back empty:\n" + (out.stdout + out.stderr)[-3000:])
    read = lambda text: json.loads(base64.b64decode(text).decode("utf-8"))
    trees = {name: read("".join(found)) for name, found in parts.items() if name.startswith("desktop")}
    return {name: [read(line) for line in found] for name, found in parts.items() if name not in trees}, trees


class Painter:
    def __init__(self, palette: str):
        self.ground, self.ink = GROUNDS[palette]
        self.regular = ImageFont.truetype(font_path("JetBrainsMonoNerdFontMono-Regular.ttf"), FONT_SIZE)
        self.bold = ImageFont.truetype(font_path("JetBrainsMonoNerdFontMono-Bold.ttf"), FONT_SIZE)
        try:
            self.wide = ImageFont.truetype(font_path("msyh.ttc"), FONT_SIZE + 1)
        except SystemExit:
            self.wide = self.regular
        # What the face lacks a terminal takes from another: here Segoe UI Symbol, else DejaVu Sans.
        self.has = set(TTFont(font_path("JetBrainsMonoNerdFontMono-Regular.ttf"), lazy=True).getBestCmap())
        for name in ("seguisym.ttf", "DejaVuSans.ttf"):
            try:
                self.other = ImageFont.truetype(font_path(name), FONT_SIZE - 2)
                break
            except SystemExit:
                self.other = self.regular

    def draw(self, lines: list[list]) -> Image.Image:
        cols = max((sum(len(run[0]) for run in line) for line in lines), default=0)
        image = Image.new("RGB", (cols * CELL_W + 2 * PAD, len(lines) * CELL_H + 2 * PAD), self.ground)
        pen = ImageDraw.Draw(image)
        # Grounds first, then glyphs: a wide character's second cell must not paint over its right half.
        glyphs = []
        for row, line in enumerate(lines):
            col = 0
            for text, fg, bg, bold in line:
                for ch in text:
                    x, y = PAD + col * CELL_W, PAD + row * CELL_H
                    if bg:
                        pen.rectangle([x, y, x + CELL_W - 1, y + CELL_H - 1], fill=bg)
                    if ch not in ("\0", " "):
                        glyphs.append((ch, x, y, fg or self.ink, bool(bold), self.is_wide(line, col)))
                    col += 1
        for glyph in glyphs:
            self.glyph(pen, *glyph)
        return image

    @staticmethod
    def is_wide(line: list, col: int) -> bool:
        """A character is wide where the cell after it is the NUL the layout leaves for its second half."""
        at = 0
        for text, *_ in line:
            if at + len(text) > col + 1:
                return text[col + 1 - at] == "\0"
            at += len(text)
        return False

    def glyph(self, pen: ImageDraw.ImageDraw, ch: str, x: int, y: int, color: str, bold: bool, wide: bool) -> None:
        code = ord(ch[0])
        # Block elements fill their cell from the bottom: drawn as boxes, so that bars of a chart touch.
        if 0x2581 <= code <= 0x2588:
            top = y + CELL_H - round(CELL_H * (code - 0x2580) / 8)
            pen.rectangle([x, top, x + CELL_W - 1, y + CELL_H - 1], fill=color)
            return
        if ch == "│":
            pen.rectangle([x + CELL_W // 2 - 1, y, x + CELL_W // 2, y + CELL_H - 1], fill=color)
            return
        if wide:
            box = self.wide.getbbox(ch)
            pen.text((x + (2 * CELL_W - (box[2] - box[0])) / 2 - box[0], y - 2), ch, font=self.wide, fill=color)
            return
        if code not in self.has:
            box = self.other.getbbox(ch)
            pen.text((x + (CELL_W - (box[2] - box[0])) / 2 - box[0], y + 1), ch, font=self.other, fill=color)
            return
        pen.text((x, y), ch, font=self.bold if bold else self.regular, fill=color)


def crop_rows(image: Image.Image, first: int, last: int, cols: int | None = None) -> Image.Image:
    width = image.width if cols is None else cols * CELL_W + 2 * PAD
    return image.crop((0, PAD + first * CELL_H - PAD, width, PAD + (last + 1) * CELL_H + PAD))


def find(lines: list[list], pattern: str, start: int = 0) -> int:
    for index in range(start, len(lines)):
        if re.search(pattern, "".join(run[0] for run in lines[index])):
            return index
    sys.exit(f"no line matches {pattern!r}")


def data_url(source: Image.Image | Path) -> str:
    """The cover's page stands in a folder of its own, so what it shows travels inside it."""
    kind = "font/ttf" if isinstance(source, Path) and source.suffix == ".ttf" else "image/png"
    if isinstance(source, Path):
        content = source.read_bytes()
    else:
        held = io.BytesIO()
        source.save(held, "PNG")
        content = held.getvalue()
    return f"data:{kind};base64,{base64.b64encode(content).decode()}"


def cover(terminal: Image.Image, desktop: Image.Image) -> Image.Image:
    page = (HERE / "cover.html").read_text(encoding="utf-8")
    parts = {
        "regular": Path(font_path("JetBrainsMonoNerdFontMono-Regular.ttf")),
        "bold": Path(font_path("JetBrainsMonoNerdFontMono-Bold.ttf")),
        "mark": HERE / "mark.png",
        "terminal": terminal,
        "desktop": desktop,
    }
    for name, source in parts.items():
        page = page.replace("{" + name + "}", data_url(source))
    return shoot(page, 1600, 900, 1)


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs/media"
    out.mkdir(parents=True, exist_ok=True)
    scenes, trees = run_scenes()
    dark, light = Painter("dark"), Painter("light")
    pictures = {name: (light if name == "light" else dark).draw(lines) for name, lines in scenes.items()}
    for name in ("docked", "light", "narrow", "uk", "zh"):
        pictures[name].save(out / f"{name}.png", optimize=True)
    unfolded = scenes["unfolded"]
    crop_rows(pictures["unfolded"], find(unfolded, r"Context"), find(unfolded, r"Allowed")).save(out / "unfolded.png", optimize=True)
    crop_rows(pictures["waiting"], 0, 1).save(out / "waits.png", optimize=True)
    lines = scenes["docked"]
    # Pieces of the docked pane for the sections of the README.
    session = find(lines, r"Context")
    agents, codex = find(lines, r"Claude agents"), find(lines, r"Codex")
    computer, log = find(lines, r"Computer"), find(lines, r"Log")
    allowed = find(lines, r"Allowed")
    crop_rows(pictures["docked"], session, session + 2, 41).save(out / "limits.png", optimize=True)
    crop_rows(pictures["docked"], agents, find(lines, r"Tests") - 2).save(out / "agents.png", optimize=True)
    crop_rows(pictures["docked"], allowed, allowed).save(out / "checks.png", optimize=True)
    crop_rows(pictures["docked"], computer, log - 2).save(out / "computer.png", optimize=True)
    plain = scenes["plain"]
    first = find(plain, r"Context")
    crop_rows(pictures["plain"], first, first + 3, 41).save(out / "icons-plain.png", optimize=True)
    crop_rows(pictures["docked"], session, session + 3, 41).save(out / "icons-nerd.png", optimize=True)
    Page("dark").picture(trees["desktop"], DESKTOP_COLUMNS).save(out / "desktop.png", optimize=True)
    Page("light").picture(trees["desktop-light"], DESKTOP_COLUMNS).save(out / "desktop-light.png", optimize=True)
    front = cover(pictures["cover"], Page("dark").picture(trees["desktop-cover"], COVER_COLUMNS))
    front.save(out / "cover.png", optimize=True)
    # GitHub's preview of a shared link: 1280 x 640, the cover without its last lines.
    front.crop((0, 0, 1600, 800)).resize((1280, 640), Image.LANCZOS).save(out / "social.png", optimize=True)
    print("drew:", ", ".join(sorted([*pictures, *trees])), "->", out)


if __name__ == "__main__":
    main()
