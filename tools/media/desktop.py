"""Draws the cards of the desktop app: the pane's tree as HTML, laid out by the rules the app follows, shot by headless Chrome.

The app has no test kit that draws, so its rules are written down here: a Box is a flex box, named steps of padding and gap are
pixels, a number is cells across and half lines down. Where the app changes them, a picture and the app part ways: look at both.
"""

from __future__ import annotations

import base64
import html
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageChops

PADDING = {"xs": 6, "sm": 8, "md": 12, "lg": 16, "xl": 24}
GAP = {"xs": 4, "sm": 6, "md": 8, "lg": 12, "xl": 16}
SIZES = {"caption": (12, 17), "footnote": (13, 17), "body": (14, 20), "heading": (15, 20), "title": (22, 28)}
WEIGHTS = {"regular": 400, "medium": 500, "semibold": 580, "bold": 600}
#: The app's ground and text, and the inks of its own that the pane names.
THEMES = {
    "dark": {"ground": "#191919", "ink": "#f5f5f5", "error": "#f7a7a7"},
    "light": {"ground": "#ffffff", "ink": "#1c1714", "error": "#a3302a"},
}
PX_PER_COLUMN, MARGIN, SCALE = 7.6, 12, 2

CSS = """
*{box-sizing:border-box;margin:0;padding:0;border:0 solid}
body{padding:%(margin)dpx;width:%(width)dpx;background:%(ground)s;color:%(ink)s;font:14px/20px "Segoe UI",system-ui,sans-serif}
button{display:flex;align-items:stretch;min-width:auto;background:none;color:inherit;font:inherit;text-align:start}
button>span{display:flex;flex:auto;flex-direction:column;min-width:0;overflow:hidden;white-space:pre-wrap}
button>span>*{max-width:100%%}
button>span>div:only-child{flex-grow:1}
.row>span,.row>button,.row>img{align-self:center}
img{display:block;max-width:100%%}
"""


def chrome() -> str:
    for name in ("chrome", "google-chrome", "chromium", "msedge"):
        if found := shutil.which(name):
            return found
    for path in (Path(os.environ.get("PROGRAMFILES", "")) / "Google/Chrome/Application/chrome.exe",
                 Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")):
        if path.is_file():
            return str(path)
    sys.exit("Chrome not found: it draws the pictures of the desktop app")


def shoot(page: str, width: int, height: int, scale: int) -> Image.Image:
    with tempfile.TemporaryDirectory(prefix="wavedeck-shot-", ignore_cleanup_errors=True) as tmp:
        source, shot = Path(tmp) / "page.html", Path(tmp) / "page.png"
        source.write_text(page, encoding="utf-8")
        subprocess.run([chrome(), "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--force-device-scale-factor={scale}",
                        f"--user-data-dir={Path(tmp) / 'profile'}", f"--window-size={width},{height}", f"--screenshot={shot}", source.as_uri()],
                       capture_output=True, check=True)
        return Image.open(shot).convert("RGB")


def length(value: object, unit: str) -> str:
    return f"{value}{unit}" if isinstance(value, (int, float)) else str(value)


def step(value: object, axis: str, names: dict[str, int]) -> str:
    if isinstance(value, str):
        return f"{names[value]}px"
    return f"{value}ch" if axis == "x" else f"calc({value} * .5lh)"


def is_absolute(node: object) -> bool:
    return isinstance(node, dict) and node["type"] == "Box" and node["props"].get("position") == "absolute"


class Page:
    def __init__(self, theme: str):
        self.theme = THEMES[theme]

    def color(self, name: str) -> str:
        return name if name.startswith("#") else self.theme.get(name, "currentColor")

    def box(self, props: dict, children: list) -> str:
        css = ["display:flex", f"flex-direction:{props.get('flexDirection', 'row')}"]
        if props.get("position") == "absolute":
            css.append("position:absolute")
        elif any(is_absolute(child) for child in children):
            css.append("position:relative")
        for key in ("flexGrow", "flexShrink", "flexWrap", "alignItems", "alignSelf", "justifyContent", "overflow"):
            if props.get(key) is not None:
                css.append(f"{re.sub('([A-Z])', lambda m: '-' + m[1].lower(), key)}:{props[key]}")
        for key, axis in (("columnGap", "x"), ("rowGap", "y")):
            gap = props.get(key, props.get("gap"))
            if gap is not None:
                css.append(f"{'column' if axis == 'x' else 'row'}-gap:{step(gap, axis, GAP)}")
        for key, unit in (("width", "ch"), ("height", "lh"), ("minWidth", "ch"), ("top", "lh"), ("left", "ch"), ("right", "ch")):
            if props.get(key) is not None:
                css.append(f"{'min-width' if key == 'minWidth' else key}:{length(props[key], unit)}")
        for kind, names in (("margin", GAP), ("padding", PADDING)):
            for side, axis in (("Top", "y"), ("Bottom", "y"), ("Left", "x"), ("Right", "x")):
                value = props.get(kind + side, props.get(kind + axis.upper(), props.get(kind)))
                if value is not None:
                    css.append(f"{kind}-{side.lower()}:{step(value, axis, names)}")
        if props.get("borderStyle"):
            css.append(f"border:1px solid {self.color(props['borderColor'])};border-radius:{12 if props['borderStyle'] == 'round' else 8}px")
        if props.get("backgroundColor"):
            css.append(f"background-color:{self.color(props['backgroundColor'])}")
        return ";".join(css)

    def text(self, props: dict, is_nested: bool) -> str:
        css = ["font-variant-numeric:tabular-nums"] if props.get("tabular") else []
        if props.get("color"):
            css.append(f"color:{self.color(props['color'])}")
        if props.get("dimColor"):
            css.append("opacity:.6")
        if props.get("size"):
            css.append("font-size:%dpx;line-height:%dpx" % SIZES[props["size"]])
        if props.get("weight"):
            css.append(f"font-weight:{WEIGHTS[props['weight']]}")
        if not is_nested and props.get("wrap") in ("clip", "truncate-end"):
            css.append("display:inline-block;max-width:100%;min-width:0;white-space:pre;overflow:hidden")
            css.append("text-overflow:ellipsis" if props["wrap"] == "truncate-end" else "")
        elif not is_nested:
            css.append("white-space:pre-wrap;overflow-wrap:anywhere")
        return ";".join(filter(None, css))

    def element(self, node: object, is_nested: bool = False) -> str:
        if not isinstance(node, dict):
            return "" if node is None or isinstance(node, bool) else html.escape(str(node))
        kind, props = node["type"], node.get("props") or {}
        children = [child for child in node.get("children") or [] if child is not None]
        inner = "".join(self.element(child, kind == "Text") for child in children)
        if kind == "Box":
            is_row = props.get("flexDirection", "row") == "row" and props.get("alignItems") is None
            return f'<div{" class=row" if is_row else ""} style="{html.escape(self.box(props, children))}">{inner}</div>'
        if kind == "Text":
            return f'<span style="{html.escape(self.text(props, is_nested))}">{inner}</span>'
        if kind == "Button":
            return f"<button><span>{inner}</span></button>"
        if kind == "Client":
            size = f"width:{length(props['width'], 'ch')};height:{length(props['height'], 'lh')}"
            return f'<div style="display:flex;flex-direction:column;flex-shrink:0;overflow:hidden;{size}">{inner}</div>'
        if kind == "Svg":
            size = "".join(f"{key}:{props[key]}px;" for key in ("width", "height") if props.get(key))
            return f'<img style="{size}" src="data:image/svg+xml;base64,{base64.b64encode(props["source"].encode()).decode()}">'
        sys.exit(f"the desktop pane has a part this cannot draw: {kind}")

    def picture(self, tree: dict, columns: int) -> Image.Image:
        width = round(columns * PX_PER_COLUMN) + 2 * MARGIN
        style = CSS % {"margin": MARGIN, "width": width, "ground": self.theme["ground"], "ink": self.theme["ink"]}
        page = f"<!doctype html><meta charset=utf-8><style>{style}</style>{self.element(tree)}"
        image = shoot(page, width, 2400, SCALE)
        return image.crop((0, 0, image.width, self.bottom(image) + MARGIN * SCALE))

    @staticmethod
    def bottom(image: Image.Image) -> int:
        ground = Image.new("RGB", image.size, image.getpixel((1, 1)))
        drawn = ImageChops.difference(image, ground).getbbox()
        if drawn is None:
            sys.exit("Chrome drew an empty pane")
        return drawn[3]
