"""Codex CLI's limits, runs and agents, read from the records it keeps of its sessions."""
import glob
import json
import os
import re
import time
from datetime import datetime

KEEP_FINISHED = 3600
STALE_OPEN_SECONDS = 1800
TAIL_BYTES = 2 << 20
ANSWER_CHARS = 600
RECORD_MARKERS = ('"token_count"', '"task_started"', '"task_complete"', '"turn_aborted"', '"turn_context"')
LIMIT_KEYS = ("used_percent", "resets_at", "window_minutes")
HOME = os.environ.get("CODEX_HOME") or os.path.join(os.path.expanduser("~"), ".codex")


def moment(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp()


def spawn_of(meta):
    source = meta.get("source")
    subagent = (source if isinstance(source, dict) else {}).get("subagent") or {}
    return (subagent.get("thread_spawn") or {}) if isinstance(subagent, dict) else {}


def apply_record(out, row):
    body, kind = row["payload"], row["payload"].get("type")
    if row["type"] == "turn_context":
        out["model"], out["effort"] = body.get("model") or "", body.get("effort") or ""
    elif kind == "task_started":
        out["isOpen"], out["start"], out["end"] = True, body.get("started_at") or moment(row["timestamp"]), None
    elif kind in ("task_complete", "turn_aborted"):
        out["isOpen"], out["end"] = False, body.get("completed_at") or moment(row["timestamp"])
        out["answer"] = " ".join((body.get("last_agent_message") or "").split())[:ANSWER_CHARS]
    elif kind == "token_count":
        out["ctx"] = ((body.get("info") or {}).get("last_token_usage") or {}).get("total_tokens") or out["ctx"]
        limits = body.get("rate_limits") or {}
        if limits.get("primary"):
            out["limits"], out["seen"] = [limits.get("primary"), limits.get("secondary")], moment(row["timestamp"])


def session(path):
    """One record file: who it is, whether its last turn has ended, and its last token count."""
    with open(path, "rb") as file:
        meta = json.loads(file.readline())["payload"]
        file.seek(0, os.SEEK_END)
        size = file.tell()
        file.seek(max(0, size - TAIL_BYTES))
        lines = file.read().decode("utf-8", "replace").splitlines()
    spawn = spawn_of(meta)
    out = {
        "id": meta["id"],
        "parent": spawn.get("parent_thread_id"),
        "nick": spawn.get("agent_nickname") or "",
        "task": (spawn.get("agent_path") or "").rsplit("/", 1)[-1].replace("_", " "),
        "cwd": meta.get("cwd", ""),
        "start": moment(meta["timestamp"]),
        "end": None,
        "isOpen": False,
        "ctx": 0,
        "model": "",
        "effort": "",
        "answer": "",
        "limits": None,
        "seen": 0,
    }
    for line in lines:
        if not any(marker in line[:260] for marker in RECORD_MARKERS):
            continue
        try:
            row = json.loads(line)
        except ValueError:
            continue
        apply_record(out, row)
    return out


def names(logs):
    """{session id: folder name} for a launcher that keeps the output of each `codex exec` as <logs>/<name>/*.log."""
    if not logs:
        return {}
    out = {}
    files = glob.glob(os.path.join(glob.escape(logs), "*", "*.log"))
    for path in sorted(files, key=os.path.getmtime)[-12:]:
        with open(path, encoding="utf-8", errors="replace") as file:
            found = re.search(r"^session id:\s*(\S+)", file.read(4000), re.M)
        if found:
            out[found[1]] = os.path.basename(os.path.dirname(path))
    return out


def load_sessions(state):
    """The recent record files, parsed again only where a file has changed."""
    folders = sorted(glob.glob(os.path.join(HOME, "sessions", "*", "*", "*")))[-10:]
    files = [file for folder in folders for file in glob.glob(os.path.join(glob.escape(folder), "*.jsonl"))]
    known, fresh, sessions = state.get("codex") or {}, {}, []
    for path in sorted(files, key=os.path.getmtime)[-40:]:
        stat = os.stat(path)
        stamp = [stat.st_mtime, stat.st_size]
        entry = known.get(path)
        if not entry or entry["stamp"] != stamp or "answer" not in entry["value"]:
            try:
                entry = {"stamp": stamp, "value": session(path)}
            except Exception:
                continue
        fresh[path] = entry
        sessions.append({**entry["value"], "touched": stat.st_mtime})
    state["codex"] = fresh
    return sessions


def limits_of(sessions):
    """The limits as Codex last reported them, with the time of that report: whether a window has ended since is for the reader to say."""
    limited = max((item for item in sessions if item["limits"]), key=lambda item: item["seen"], default=None)
    windows = limited["limits"] if limited else []
    return [
        {"pct": window["used_percent"], "resetsAt": window["resets_at"] * 1000, "minutes": window["window_minutes"],
         "at": int(limited["seen"] * 1000)}
        for window in windows
        if isinstance(window, dict) and all(isinstance(window.get(key), (int, float)) for key in LIMIT_KEYS)
    ]


def reading(root, state, is_running, logs="", now=None):
    """`is_running`: whether any Codex process is alive; without one an open turn was cut short."""
    if not os.path.isdir(os.path.join(HOME, "sessions")):
        return None
    now = now or time.time()
    sessions = load_sessions(state)
    if not sessions:
        return None

    labels, by_id = names(logs and os.path.join(root, logs)), {item["id"]: item for item in sessions}
    here = os.path.normcase(os.path.normpath(root))

    def top(item):
        while item["parent"] in by_id:
            item = by_id[item["parent"]]
        return item

    def is_ours(item):
        cwd = os.path.normcase(os.path.normpath(item["cwd"]))
        return item["id"] in labels or (cwd + os.sep).startswith(here + os.sep)

    rows = []
    for item in sessions:
        live = item["isOpen"] and is_running and now - item["touched"] < STALE_OPEN_SECONDS
        end = None if live else item["end"] or item["touched"]
        if not is_ours(top(item)) or (end and now - end > KEEP_FINISHED):
            continue
        title = f"{item['nick']}: {item['task']}" if item["parent"] else labels.get(item["id"]) or os.path.basename(item["cwd"])
        status = "running" if live else "stopped" if item["isOpen"] else "done"
        rows.append({
            "id": item["id"], "parent": item["parent"], "title": title, "status": status,
            "startedAt": int(item["start"] * 1000), "endedAt": end and int(end * 1000), "ctx": item["ctx"],
            "model": item["model"], "effort": item["effort"], "cwd": item["cwd"], "answer": item["answer"],
        })
    newest = max(sessions, key=lambda item: item["touched"])
    return {"model": newest["model"], "effort": newest["effort"], "limits": limits_of(sessions), "runs": rows}
