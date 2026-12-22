"""Draws the README's demo-desktop.gif and demo-terminal.gif: the frames of demo.tsx.in, the pane beside a sketch of a chat. The cards of the
desktop app are laid out by desktop.py, the terminal's cells are painted as make.py paints its pictures.

    python tools/media/demo.py [out-folder] [desktop | terminal]

Out folder: docs/media (default). Both are drawn, or the one named. Needs what make.py needs.
"""

from __future__ import annotations

import html
import io
import math
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageChops, ImageColor
from PIL.GifImagePlugin import getdata

from desktop import CSS, Page, shoot
from make import ROOT, Painter, run_scenes

#: 50 frames a second: browsers slow a GIF down that asks for less than 20 ms.
FRAME_MS, LAST_MS = 20, 2500
#: The light on the terminal's frame moves every 50 ms.
TERMINAL_FRAME_MS = 50
#: A frame is a whole number of the screen's pixels, or its still text would stand differently in each place of a shot and shimmer.
CHAT_WIDTH, PANE_WIDTH, HEIGHT, SCALE = 430, 510, 750, 1.4
#: Frames side by side and one under the other in one shot of Chrome.
ACROSS, DOWN = 2, 5
MOST_BYTES = 5_000_000
#: The colour of the palette that stands for a pixel left as it was.
CLEAR = 255

SHEET = "body{padding:0;width:auto}.frame{position:absolute;overflow:hidden;background:#191919}"
STYLE = """
.pane{position:absolute;right:0;top:0;padding:12px}
.chat{position:absolute;left:0;top:0;bottom:0;display:flex;flex-direction:column;padding:20px 18px 18px 22px;border-right:1px solid #ffffff14}
.lines{flex:1;display:flex;flex-direction:column;gap:9px;min-height:0}
.you{align-self:flex-end;margin:4px 0;padding:8px 14px;border-radius:14px;background:#2d2b29}
.claude{margin:4px 0}
.call{display:flex;gap:8px;align-items:center;color:#a39a91;font-size:13px}
.call b{color:#d8d0c7;font-weight:580}
.call i{flex:none;width:7px;height:7px;border-radius:4px;background:#6b645d}
.call.done i{background:#85c88a}
.box{border:1px solid #ffffff1f;border-radius:14px;padding:13px 15px;background:#232120;min-height:48px}
.box.asks{border-color:#e9c46a88}
.hint{color:#857d75}
.caret{display:inline-block;width:1.5px;height:17px;margin-left:1px;vertical-align:-3px;background:#f5f5f5}
code{display:block;margin:8px 0 12px;padding:7px 10px;border-radius:8px;background:#191817;font:13px/18px Consolas,monospace}
.buttons{display:flex;gap:8px;justify-content:flex-end}
.buttons span{padding:5px 14px;border-radius:8px;border:1px solid #ffffff26}
.buttons .yes{background:#f5f1ea;color:#1c1714;font-weight:580}
.buttons .pressed{background:#b9b2a8}
"""


def coming(age: float) -> str:
    """A line of the chat comes in within a fifth of a second."""
    left = (1 - min(1.0, max(0.0, age) / 0.2)) ** 3
    return f"opacity:{1 - left:.3f};transform:translateY({6 * left:.2f}px)"


def chat_html(chat: dict) -> str:
    lines = []
    for line in chat["lines"]:
        kind, text = line["kind"], html.escape(line["text"])
        if kind == "call":
            kind += " done" if line["isDone"] else ""
            text = f"<i></i><b>{text}</b> {html.escape(line['detail'])}"
        lines.append(f'<div class="{kind}" style="{coming(line["age"])}">{text}</div>')
    asks = chat["asks"]
    if asks:
        pressed = " pressed" if asks["isPressed"] else ""
        box = (f'<div class="box asks" style="{coming(asks["age"])}">Allow Claude to run this?<code>{html.escape(asks["text"])}</code>'
               f'<div class="buttons"><span>Deny</span><span class="yes{pressed}">Allow</span></div></div>')
    elif chat["typed"]:
        box = f'<div class="box">{html.escape(chat["typed"])}<span class="caret"></span></div>'
    else:
        box = '<div class="box hint">Reply to Claude</div>'
    return f'<div class="chat" style="width:{CHAT_WIDTH}px"><div class="lines">{"".join(lines)}</div>{box}</div>'


def is_light(source: str) -> bool:
    return 'class="l0"' in source


def sources_of(node: object) -> list[str]:
    if not isinstance(node, dict):
        return []
    own = [node["props"]["source"]] if node["type"] == "Svg" else []
    return own + [source for child in node.get("children") or [] for source in sources_of(child)]


def held(node: object, light: float, pulse: float) -> object:
    """The tree with the pictures that move by themselves held at a moment, in seconds: the light since it came, the dots since the start."""
    if not isinstance(node, dict):
        return node
    props = node.get("props") or {}
    if node["type"] == "Svg":
        source = props["source"]
        if is_light(source):
            source = re.sub(r"animation-delay:(-?[\d.]+)s", lambda m: f"animation-delay:{float(m[1]) - light:.3f}s", source)
            source = source.replace("</style>", "rect{animation-play-state:paused!important}</style>", 1)
        elif 'class="p"' in source:
            source = source.replace("</style>", f".p{{animation-delay:-{pulse:.3f}s;animation-play-state:paused}}</style>", 1)
        props = {**props, "source": source}
    return {**node, "props": props, "children": [held(child, light, pulse) for child in node.get("children") or []]}


def frames_html(scenes: dict[str, dict]) -> list[str]:
    page, out, lit_at = Page("dark"), [], None
    for index, name in enumerate(sorted(scenes)):
        now = index * FRAME_MS / 1000
        scene = scenes[name]
        if not any(is_light(source) for source in sources_of(scene["tree"])):
            lit_at = None
        elif lit_at is None:
            lit_at = now
        tree = held(scene["tree"], now - (lit_at if lit_at is not None else now), now)
        out.append(f'{chat_html(scene["chat"])}<div class="pane" style="width:{PANE_WIDTH}px">{page.element(tree)}</div>')
    return out


def shots(frames: list[str], width: int, height: int, scale: float, style: str) -> list[Image.Image]:
    """The frames as pictures, several to a shot."""
    base = CSS % {"margin": 0, "width": width, "ground": "#191919", "ink": "#f5f5f5"}
    size = round(width * scale), round(height * scale)
    if any(abs(css * scale - whole) > 1e-6 for css, whole in zip((width, height), size)):
        sys.exit("a frame must be a whole number of pixels")

    def sheet(first: int) -> list[Image.Image]:
        some = frames[first : first + ACROSS * DOWN]
        places = [(index % ACROSS * width, index // ACROSS * height) for index in range(len(some))]
        body = "".join(f'<div class="frame" style="left:{x}px;top:{y}px;width:{width}px;height:{height}px">{frame}</div>' for frame, (x, y) in zip(some, places))
        image = shoot(f"<!doctype html><meta charset=utf-8><style>{base}{SHEET}{style}</style>{body}", width * ACROSS, height * DOWN, scale)
        return [image.crop((left := round(x * scale), top := round(y * scale), left + size[0], top + size[1])) for x, y in places]

    with ThreadPoolExecutor(6) as pool:
        return [picture for some in pool.map(sheet, range(0, len(frames), ACROSS * DOWN)) for picture in some]


def write_gif(target: Path, frames: list[Image.Image], frame_ms: int) -> None:
    """The first frame whole, then of each only what changed: Pillow writes the still pixels of a frame again, three times the bytes."""
    held = io.BytesIO()
    frames[0].save(held, "GIF", loop=0, duration=frame_ms, optimize=False)
    parts = [held.getvalue().removesuffix(b";")]
    clear = Image.new("L", frames[0].size, CLEAR)
    for index, (before, frame) in enumerate(zip(frames, frames[1:]), 1):
        is_changed = ImageChops.difference(before.convert("RGB"), frame.convert("RGB")).convert("RGB").point(lambda value: 255 if value else 0)
        mask = ImageChops.lighter(ImageChops.lighter(is_changed.getchannel(0), is_changed.getchannel(1)), is_changed.getchannel(2))
        box = mask.getbbox() or (0, 0, 1, 1)
        change = Image.composite(Image.frombytes("L", frame.size, frame.tobytes()), clear, mask).crop(box)
        ms = LAST_MS if index == len(frames) - 1 else frame_ms
        parts += getdata(change, box[:2], duration=ms, transparency=CLEAR, disposal=1)
    target.write_bytes(b"".join([*parts, b";"]))
    with Image.open(target) as written:
        if written.n_frames != len(frames):
            sys.exit(f"{target.name} has {written.n_frames} frames, not {len(frames)}")
        for index in (0, len(frames) // 2, len(frames) - 1):
            written.seek(index)
            if ImageChops.difference(written.convert("RGB"), frames[index].convert("RGB")).getbbox():
                sys.exit(f"frame {index} of {target.name} is not what was drawn")


def palette_of(pictures: list[Image.Image], pane: tuple[int, int, int, int] | None = None, around: int = 0, kept: tuple[str, ...] = ()) -> Image.Image:
    """One palette for all frames, from a sheet of some of them, so that no colour flickers. With a `pane` (its box), `around` colours
    are for what is around it and the rest for the pane alone: a large bright ground would else take the shades of the pane's signs. `kept` are
    colours it has in any case."""
    some = pictures[:: max(1, len(pictures) // 12)]

    def colours(parts: list[Image.Image], count: int, is_even: bool = False) -> list[int]:
        sheet = Image.new("RGB", (parts[0].width, parts[0].height * len(parts)))
        for index, part in enumerate(parts):
            sheet.paste(part, (0, index * part.height))
        if is_even:
            # The root of how often a colour stands there: a small sign's own colour counts beside the wide dark ground.
            drawn = [colour for often, colour in sheet.getcolors(1 << 24) for _ in range(math.isqrt(often))]
            sheet = Image.new("RGB", (len(drawn), 1))
            sheet.putdata(drawn)
        return sheet.quantize(count, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).getpalette()[: count * 3]

    if pane is None:
        found = colours(some, CLEAR)
    else:
        grounds = [picture.copy() for picture in some]
        for ground in grounds:
            ground.paste(ground.getpixel((0, 0)), pane)
        found = [part for colour in kept for part in ImageColor.getrgb(colour)]
        found += colours([picture.crop(pane) for picture in some], CLEAR - around - len(kept), is_even=True) + colours(grounds, around)
    palette = Image.new("P", (1, 1))
    # What is left of the 256 repeats the first colour, or the clear one could be taken for black.
    palette.putpalette(found + found[:3] * (256 - len(found) // 3))
    return palette


def save(target: Path, pictures: list[Image.Image], frame_ms: int, palette: Image.Image | None = None) -> None:
    if len({picture.size for picture in pictures}) != 1:
        sys.exit("the frames differ in size")
    if any(len(picture.getcolors(1 << 24) or []) < 50 for picture in pictures):
        sys.exit("a frame came out empty")
    palette = palette or palette_of(pictures)
    write_gif(target, [picture.quantize(palette=palette, dither=Image.Dither.NONE) for picture in pictures], frame_ms)
    size = target.stat().st_size
    print(f"drew {len(pictures)} frames, {pictures[0].width} x {pictures[0].height}, {size:,} bytes -> {target}")
    if size > MOST_BYTES:
        sys.exit(f"{target.name} is larger than {MOST_BYTES:,} bytes")


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs/media"
    looks = sys.argv[2:] or ["desktop", "terminal"]
    if not set(looks) <= {"desktop", "terminal"}:
        sys.exit(__doc__)
    out.mkdir(parents=True, exist_ok=True)
    if "desktop" in looks:
        _, trees = run_scenes("demo", FRAME_MS)
        save(out / "demo-desktop.gif", shots(frames_html(trees), CHAT_WIDTH + PANE_WIDTH, HEIGHT, SCALE, STYLE), FRAME_MS)
    if "terminal" in looks:
        scenes, _ = run_scenes("demo-terminal", TERMINAL_FRAME_MS)
        painter = Painter("dark")
        save(out / "demo-terminal.gif", [painter.draw(scenes[name]) for name in sorted(scenes)], TERMINAL_FRAME_MS)


if __name__ == "__main__":
    main()
