"""What Codex and agy answered when the person last asked them for their limits (ask_limits.py), beside what they tell by themselves."""
import json
import os

import computer as pc

KEPT = os.path.splitext(pc.STATE_FILE)[0] + "-limits.json"
KEEP_SECONDS = 7 * 86_400  # the longest window: an older answer says nothing


def kept(tool, now):
    """The last answer of the tool."""
    try:
        with open(KEPT, encoding="utf-8") as file:
            return recent(json.load(file).get(tool) or [], now)
    except (OSError, ValueError):
        return []


def recent(limits, now):
    return [limit for limit in limits if now - limit["at"] / 1000 < KEEP_SECONDS]


def newest(*readings):
    """Of several readings of the same limits the one reported last."""
    return max(readings, key=lambda limits: max((limit["at"] for limit in limits), default=0))
