"""Gemini's limits. Its command line (Antigravity CLI, `agy`) keeps them nowhere, but gives them to the command of its status line.

`on PYTHON` copies this file into agy's folder, as the plugin's own folder has another name in every version, and names the copy in
agy's settings; `off` takes both away. Without a word it is that command: it keeps the limits, the plan and the size
of the model's context of all that agy gives it, and prints nothing, so agy's own status line stays as it is.
"""
import json
import os
import re
import sys
import time
from datetime import datetime, timezone

HOME = os.path.join(os.path.expanduser("~"), ".gemini", "antigravity-cli")
SCRIPT = "wavedeck_limits.py"
KEPT = "wavedeck_limits.json"
# agy's names for the windows: their minutes, and whether they are for the models of others, Claude and GPT. A free account has the
# week of Gemini alone.
WINDOWS = {"gemini-5h": (300, False), "gemini-weekly": (10_080, False), "3p-5h": (300, True), "3p-weekly": (10_080, True)}


def replace(path, text):
    """Whole or not at all: agy or the pane may read the file at this moment."""
    path = os.path.realpath(path)
    temp = f"{path}.{os.getpid()}"
    try:
        with open(temp, "w", encoding="utf-8") as file:
            file.write(text)
        os.replace(temp, path)
    except OSError:
        if os.path.exists(temp):
            os.remove(temp)
        raise


def limits_in(quota, now):
    """The windows known by name, in the order of WINDOWS. One nothing was used of may come with the year 1970 for its reset."""
    limits = []
    for bucket, (minutes, is_other) in WINDOWS.items():
        window = quota.get(bucket) or {}
        left = window.get("remaining_fraction")
        if left is None or window.get("disabled"):
            continue
        resets = moment(window["reset_time"]) if window.get("reset_time") else 0
        limits.append({"pct": round((1 - left) * 100, 2), "resetsAt": int(resets * 1000) if resets > 0 else None, "minutes": minutes,
                       "at": int(now * 1000), **({"isOther": True} if is_other else {})})
    return limits


def moment(text):
    return datetime.fromisoformat(text[:19]).replace(tzinfo=timezone.utc).timestamp()


def model_id(name):
    """The status line calls a model `Gemini Helium (High)`, the records of the same conversation `gemini-helium-high`."""
    return re.sub(r"[^a-z0-9.]+", "-", name.lower()).strip("-")


def note(given, now):
    """In its first moments agy does not know all of this yet: what was kept before stays."""
    was = told()
    windows = dict(was.get("windows") or {})
    size = (given.get("context_window") or {}).get("context_window_size")
    if size:
        windows[model_id(given["model"]["id"])] = size
    fresh = {"limits": limits_in(given.get("quota") or {}, now) or was.get("limits") or [],
             "plan": given.get("plan_tier") or was.get("plan") or "", "windows": windows}
    replace(os.path.join(HOME, KEPT), json.dumps(fresh))


def told():
    """What agy has told so far: its limits, the plan, and how much each model's context holds. Empty where it was never asked to."""
    try:
        with open(os.path.join(HOME, KEPT), encoding="utf-8") as file:
            known = json.load(file)
    except (OSError, ValueError):
        return {}
    return known if isinstance(known, dict) else {}


def command_of(python, is_windows):
    """`cd` first: agy spoils the quotes a path with a space would need on Windows, and `cd` there takes it without."""
    go = r"cd /d %USERPROFILE%\.gemini\antigravity-cli" if is_windows else "cd ~/.gemini/antigravity-cli"
    return f"{go} && {python} -I -S {SCRIPT}"


def switch(is_on, python=""):
    """Says in one word what came of it. A status line of the person's own is never touched."""
    if not os.path.isdir(HOME):
        return "absent"
    path = os.path.join(HOME, "settings.json")
    settings = {}
    if os.path.exists(path):
        with open(path, encoding="utf-8-sig") as file:
            settings = json.load(file)
    line = settings.get("statusLine")
    command = line.get("command") or "" if isinstance(line, dict) else ""
    if command and SCRIPT not in command:
        return "taken"
    if is_on:
        with open(os.path.abspath(__file__), encoding="utf-8") as file:
            replace(os.path.join(HOME, SCRIPT), file.read())
        settings["statusLine"] = {"type": "command", "command": command_of(python, os.name == "nt"), "stack_with_default": True}
        replace(path, json.dumps(settings, indent=2, ensure_ascii=False) + "\n")
        return "on"
    if command:
        del settings["statusLine"]
        replace(path, json.dumps(settings, indent=2, ensure_ascii=False) + "\n")
    for name in (SCRIPT, KEPT):
        if os.path.exists(os.path.join(HOME, name)):
            os.remove(os.path.join(HOME, name))
    return "off"


def main(arguments):
    if not arguments:
        try:
            note(json.loads(sys.stdin.buffer.read()), time.time())
        except OSError:  # the pane reads the file at this moment: agy gives the limits again soon
            pass
        return
    try:
        print(switch(arguments[0] == "on", *arguments[1:2]))
    except (OSError, ValueError, AttributeError):  # settings that are no plain JSON, or not ours to write
        print("failed")


if __name__ == "__main__":
    main(sys.argv[1:])
