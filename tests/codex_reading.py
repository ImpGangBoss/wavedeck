"""Makes up Codex session files in a temporary folder and checks what hooks/codex.py reads from them (run: python -I tests/codex_reading.py;
the test runner of the mod cannot start processes). HOOKS_DIR names another folder with a codex.py to check."""
import json
import os
import sys
import tempfile
from datetime import datetime, timezone

HOOKS = os.environ.get("HOOKS_DIR") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "hooks")
T = 1_797_000_000


def stamp(seconds):
    return datetime.fromtimestamp(seconds, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


with tempfile.TemporaryDirectory() as tmp:
    root, home = os.path.join(tmp, "proj"), os.path.join(tmp, "home")
    os.mkdir(root)
    os.environ["CODEX_HOME"] = home
    sys.path.insert(0, HOOKS)
    import asked
    import codex
    asked.KEPT = os.path.join(tmp, "asked.json")  # the person's own stays out of this

    def file(day, name, at, window):
        folder = os.path.join(home, "sessions", "2026", "12", day)
        os.makedirs(folder, exist_ok=True)
        meta = {"id": name, "timestamp": stamp(at - 5), "cwd": root}
        rows = [{"timestamp": stamp(at - 5), "type": "session_meta", "payload": meta}]
        if window is not None:
            count = {"type": "token_count", "info": {"last_token_usage": {"total_tokens": 1000}}, "rate_limits": window}
            rows.append({"timestamp": stamp(at), "type": "event_msg", "payload": count})
        path = os.path.join(folder, name + ".jsonl")
        with open(path, "w", encoding="utf-8") as record:
            record.write("".join(json.dumps(row) + "\n" for row in rows))
        os.utime(path, (at, at))

    def window_of(used, ends, minutes=300):
        return {"used_percent": used, "resets_at": ends, "window_minutes": minutes}

    def win(used, ends):
        return {"primary": window_of(used, ends), "secondary": window_of(9, T + 86400, 10080)}

    def read():
        out = codex.reading(root, {}, True, now=T)
        return out and out["limits"]

    # The newest record stands in a file of an old day folder; newer files hold older records, or none.
    file("04", "newest", T - 60, win(70, T + 600))
    for i, day in enumerate(["03", "04", "05", "06", "07", "08", "09", "10", "11", "12"]):
        file(day, "s%d" % i, T - 7200 + i, win(10 + i, T + 600))
    file("12", "quiet", T - 30, None)
    first = read()
    # A newer record whose first window is broken keeps the other window and does not stop the reading.
    file("12", "broken", T - 10, {"primary": window_of(5, None), "secondary": window_of(33, T + 86400, 10080)})
    broken = read()
    # A window that ended since the report is given as reported, with the time of the report.
    file("12", "ended", T - 5, win(80, T - 100))
    ended = read()
    got = {"first": {"pcts": [limit["pct"] for limit in first], "at": first[0]["at"]},
           "broken": [limit["pct"] for limit in broken], "ended": ended[0]}
    ended_limit = {"pct": 80, "resetsAt": (T - 100) * 1000, "minutes": 300, "at": (T - 5) * 1000}
    want = {"first": {"pcts": [70, 9], "at": (T - 60) * 1000}, "broken": [33], "ended": ended_limit}
    print(json.dumps(got))
    sys.exit(0 if got == want else 1)
