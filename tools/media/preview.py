"""Draws demo.gif, the first picture of the README, which the mod galleries show on their cards: 16:9, and readable at a third
of its size.

A few scenes, each a line of text beside the real pane, close up; the session is that of demo.tsx.in.

    python tools/media/preview.py [out-folder]

Out folder: docs/media (default). Needs what make.py needs.
"""

from __future__ import annotations

import base64
import html
import io
import random
import sys
from dataclasses import dataclass
from pathlib import Path

from PIL import Image

from demo import held, is_light, palette_of, save, shots, sources_of
from desktop import PX_PER_COLUMN, Page
from make import HERE, ROOT, Painter, run_scenes

FRAME_MS = 40
WIDTH, HEIGHT = 1200, 676
#: The window the cards are seen through.
VIEW = {"left": 548, "top": 58, "width": 600, "height": 560}
PANE_BOX = (VIEW["left"], VIEW["top"], VIEW["left"] + VIEW["width"], VIEW["top"] + VIEW["height"])
VIEW_CSS = ";".join(f"{key}:{value}px" for key, value in VIEW.items())
#: How long one scene gives way to the next, in seconds, and how far its words come.
CHANGE_S = 0.32
#: Of the GIF's colours, those for the ground and the words.
GROUND_COLOURS = 100
#: The pane's own few on the dark palette that are too small on the picture to win a place: Gemini's, the computer's, and their shades.
KEPT = ("#e5a0c8", "#c08aac", "#93add6", "#7b8ca8")
DRIFT = 26


@dataclass
class Scene:
    title: str
    words: str
    #: Seconds on the screen, and the span of the session they show.
    seconds: float
    session: tuple[float, float]
    columns: int
    #: The part of the pane to show, in pixels of the app: left, top, width. None: the whole width, from the top.
    part: tuple[float, float, float] | None = None
    #: The part's height, to stand it in the middle.
    height: float = 0
    #: How much of the part's top and bottom fades out, in percent: more where a neighbour is cut.
    fade: int = 17
    ticks: tuple[str, ...] = ()
    is_terminal: bool = False
    has_mark: bool = False


SCENES = [
    Scene("Wavedeck", "A live pane beside Claude Code", 2.2, (3.4, 5.4), 64, has_mark=True),
    Scene("Will my limit last?", "The mark shows an even pace", 3.2, (2.4, 6.5), 64, (178, 81, 142), 132, fade=5),
    Scene("What are my agents doing?", "Claude, Codex, Gemini: one list", 2.8, (2.9, 6.3), 40, (10, 445, 308), 166),
    Scene("Is Claude waiting for me?", "The pane tells you, then a chime", 2.6, (6.5, 9.0), 40, (176, 4, 146), 38),
    Scene("At home in the terminal", "And as cards in the desktop app", 3.0, (3.0, 6.4), 58, is_terminal=True),
    Scene("Nothing leaves your machine", "", 2.8, (3.4, 5.4), 64, ticks=("Only watches your session", "Calls no model", "Sends nothing over the network")),
]

GROUND = """
.stage{position:absolute;inset:0;background:
  radial-gradient(520px 416px at 1185px 30px,#2bc8e4e0,#2bc8e400 72%),
  radial-gradient(640px 512px at 1115px 684px,#ec62c4d8,#ec62c400 72%),
  radial-gradient(640px 512px at 40px 0,#8a63ffe0,#8a63ff00 72%),
  linear-gradient(125deg,#3a1fae,#5930dc 60%,#6d3cf0)}
.sea,.grain{position:absolute;left:0;top:0}
.view{position:absolute;border-radius:26px;background:#191919;box-shadow:0 0 0 2px #ffffff40,0 26px 60px #1a0b52b0}
"""
STYLE = """
.stage{position:absolute;inset:0}
.view{position:absolute;overflow:hidden;border-radius:26px;background:#191919}
.soft{position:absolute;inset:0;-webkit-mask-image:linear-gradient(transparent,#000 var(--fade),#000 calc(100% - var(--fade)),transparent)}
.pane{position:absolute;left:0;top:0;padding:12px;transform-origin:0 0}
.say{position:absolute;left:56px;top:0;width:484px;height:100%;display:flex;flex-direction:column;justify-content:center;gap:22px}
.say h1{font-size:66px;line-height:70px;font-weight:700;letter-spacing:-.025em;color:#fff}
.say p{font-size:31px;line-height:40px;color:#e6dcff}
.say .mark{width:150px;margin:0 0 -10px -18px}
.say li{display:flex;gap:16px;align-items:baseline;font-size:30px;line-height:46px;color:#f3eeff;list-style:none}
.say li::before{content:"\\2713";color:#8ff0c0;font-weight:700}
.steps{position:absolute;left:58px;top:60px;display:flex;gap:10px}
.steps i{width:30px;height:5px;border-radius:3px;background:#ffffff59}
.steps i.on{background:#fff}
"""


def sea(lines: int = 20) -> str:
    """Fine lines that swing through one point below the words, as waves do, and come out again behind the pane."""
    first, last = (0x6F, 0xE6, 0xEA), (0xFA, 0xD4, 0xFF)
    paths = []
    for line in range(lines):
        part = line / (lines - 1)
        colour = "#" + "".join(f"{round(a + (b - a) * part):02x}" for a, b in zip(first, last))
        left, knot, low, right = 520 + part * 170, 640 - part * 26, 700 - part * 330, 250 + part * 300
        way = (f"M-10 {left:.0f}C150 {left - 34:.0f} 210 {knot + 26:.0f} 390 {knot:.0f}S760 {low:.0f} 900 {low - 30:.0f}"
               f"S1120 {right + 60:.0f} 1215 {right:.0f}")
        paths.append(f'<path d="{way}" stroke="{colour}" stroke-opacity="{0.28 + 0.5 * part:.2f}" stroke-width="1.7"/>')
    return f'<svg class="sea" width="{WIDTH}" height="{HEIGHT}" fill="none">{"".join(paths)}</svg>'


def data_url(picture: Image.Image) -> str:
    held_png = io.BytesIO()
    picture.save(held_png, "PNG")
    return f"data:image/png;base64,{base64.b64encode(held_png.getvalue()).decode()}"


def style() -> str:
    """The style of the frames, with the ground as one finished picture: Chrome draws a gradient a little differently in each place
    of a shot, and a ground that changes in every frame makes the file six times larger."""
    # A still noise: with the 255 colours of a GIF the gradient would else stand in bands.
    chance = random.Random(7)
    noise = Image.new("LA", (WIDTH, HEIGHT))
    noise.putdata([(255 if chance.random() < 0.5 else 0, chance.randrange(16)) for _ in range(WIDTH * HEIGHT)])
    ground = f'<div class="stage">{sea()}<img class="grain" src="{data_url(noise)}"><div class="view" style="{VIEW_CSS}"></div></div>'
    return f"{STYLE}.stage{{background:url({data_url(shots([ground], WIDTH, HEIGHT, 1, GROUND)[0])})}}"


def terminal_html(painter: Painter, lines: list[list]) -> str:
    return f'<img style="display:block;width:100%" src="{data_url(painter.draw(lines))}">'


def eased(part: float) -> float:
    return 1 - (1 - min(1.0, max(0.0, part))) ** 3


def place(scene: Scene) -> str:
    left, top, width = scene.part or (0, 0, scene.columns * PX_PER_COLUMN + 24)
    zoom = VIEW["width"] / width
    down = (VIEW["height"] - scene.height * zoom) / 2 if scene.part else 0
    return f"transform:translate({-left * zoom:.2f}px,{down - top * zoom:.2f}px) scale({zoom:.4f})"


def shown_at(index: int, age: float) -> float:
    """How much of a scene is seen: it comes in from the right and leaves in its last moment."""
    # A still picture of the file is its first frame, and its last one stands longer than all others: both are whole.
    is_first, is_last = index == 0, index == len(SCENES) - 1
    if age < CHANGE_S:
        return 1 if is_first else eased(age / CHANGE_S)
    leaving_s = CHANGE_S / 2
    if is_last or age <= SCENES[index].seconds - leaving_s:
        return 1
    return 1 - eased((age - SCENES[index].seconds + leaving_s) / leaving_s)


def frame_html(page: Page, painter: Painter, scenes: dict[str, list[list]], trees: dict[str, dict], index: int, age: float) -> str:
    scene = SCENES[index]
    start, end = scene.session
    at = start + (end - start) * age / scene.seconds
    number = f"{int(at * 1000 / FRAME_MS + 1e-6):04d}"
    if scene.is_terminal:
        pane = terminal_html(painter, scenes[f"demo-{number}"])
    else:
        tree = trees[f"desktop-{scene.columns}-{number}"]["tree"]
        lit = at if any(is_light(source) for source in sources_of(tree)) else 0
        pane = f'<div class="pane" style="width:{scene.columns * PX_PER_COLUMN + 24}px;{place(scene)}">{page.element(held(tree, lit, at))}</div>'
    shown = shown_at(index, age)
    look = f"opacity:{shown:.3f};transform:translateX({DRIFT * (1 - shown):.2f}px)"
    mark = f'<img class="mark" src="data:image/png;base64,{base64.b64encode((HERE / "mark.png").read_bytes()).decode()}">' if scene.has_mark else ""
    words = f"<p>{html.escape(scene.words)}</p>" if scene.words else ""
    ticks = "".join(f"<li>{html.escape(tick)}</li>" for tick in scene.ticks)
    steps = "".join(f'<i{" class=on" if step == index else ""}></i>' for step in range(len(SCENES)))
    soft = f' class="soft" style="--fade:{scene.fade}%"' if scene.part else ""
    return (f'<div class="stage"><div class="say" style="{look}">{mark}<h1>{html.escape(scene.title)}</h1>{words}{f"<ul>{ticks}</ul>" if ticks else ""}</div>'
            f'<div class="view" style="{VIEW_CSS}"><div style="opacity:{shown:.3f}"><div{soft}>{pane}</div></div></div><div class="steps">{steps}</div></div>')


def frames_html(scenes: dict[str, list[list]], trees: dict[str, dict]) -> list[str]:
    page, painter = Page("dark"), Painter("dark")
    return [frame_html(page, painter, scenes, trees, index, frame * FRAME_MS / 1000)
            for index, scene in enumerate(SCENES) for frame in range(round(scene.seconds * 1000 / FRAME_MS))]


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs/media"
    out.mkdir(parents=True, exist_ok=True)
    pictures = shots(frames_html(*run_scenes("preview", FRAME_MS)), WIDTH, HEIGHT, 1, style())
    save(out / "demo.gif", pictures, FRAME_MS, palette_of(pictures, PANE_BOX, GROUND_COLOURS, KEPT))


if __name__ == "__main__":
    main()
