"""The runs and subagents of Gemini's command line (Antigravity CLI, `agy`), read from the records it keeps of its conversations."""
import json
import os
import re
import time
from datetime import datetime, timezone

import agy_limits
import asked
from runs import ACTIONS_KEPT, KEEP_FINISHED, TITLE_CHARS, action, answer_of, note_spent, of_project, one_line, rows_of, short_path, spent_since

MOST_BYTES = 8 << 20
IDLE = "CASCADE_RUN_STATUS_IDLE"
COLUMNS = ("conversation_id", "parent_conversation_id", "title", "preview", "agent_name", "status", "workspace_uris", "last_modified_time",
           "last_user_input_time")
HOME = os.path.join(os.path.expanduser("~"), ".gemini", "antigravity-cli")


def moment(text):
    """Seconds since the epoch, in UTC as agy writes every time; 0 for its empty time, the year 1. Cut to whole seconds: Python
    before 3.11 reads no seven digits of a fraction."""
    return max(0, datetime.fromisoformat(text[:19]).replace(tzinfo=timezone.utc).timestamp())


def modified(*paths):
    """When the newest of these files was written; 0 where none is there."""
    return max((os.path.getmtime(path) for path in paths if os.path.exists(path)), default=0)


def folder_of(uris):
    """The first of a conversation's workspaces, as a path."""
    from urllib.parse import unquote, urlsplit
    first = next(iter(json.loads(uris or "[]")), "")
    path = unquote(urlsplit(first).path)
    return path[1:] if re.match(r"/[A-Za-z]:", path) else path


def conversations(summaries):
    """Every conversation agy knows. A reader that opens the records as usual leaves files beside them, so with nothing in the
    write-ahead log they are opened as files that do not change."""
    import sqlite3  # here, as it costs ~10 ms: a computer where agy has not run lately does without
    from urllib.parse import quote
    log = summaries + "-wal"
    mode = "mode=ro" if os.path.exists(log) and os.path.getsize(log) else "immutable=1"
    records = sqlite3.connect(f"file:{quote(summaries.replace(os.sep, '/'), safe='/:')}?{mode}", uri=True, timeout=1)
    try:
        rows = records.execute(f"select {', '.join(COLUMNS)} from conversation_summaries").fetchall()
    finally:
        records.close()
    return [dict(zip(COLUMNS, row)) for row in rows]


def transcript_of(name):
    return os.path.join(HOME, "brain", name, ".system_generated", "logs", "transcript.jsonl")


def steps_of(transcript):
    """The steps of a conversation, of a very long one only the last, and whether these are all. A line still being written is
    left out."""
    if not os.path.exists(transcript):
        return [], True
    with open(transcript, "rb") as file:
        size = file.seek(0, os.SEEK_END)
        file.seek(max(0, size - MOST_BYTES))
        lines = file.read().splitlines()
    steps = []
    for line in lines:
        try:
            steps.append(json.loads(line))
        except ValueError:
            continue
    return steps, size <= MOST_BYTES


def task_of(step):
    """What was asked for, without the notes agy puts around it: by the person, or by the agent that started this one."""
    given = r"<USER_REQUEST>\s*(.*?)\s*</USER_REQUEST>|<SYSTEM_MESSAGE>.*? content=(.*?)\s*</SYSTEM_MESSAGE>"
    found = re.search(given, step.get("content") or "", re.S)
    return (found[1] or found[2] or "") if found else ""


def about(arguments):
    """What a tool call is about. Each argument comes as JSON within the JSON."""
    for name in ("CommandLine", "Path", "Query", "query", "Role"):
        try:
            value = json.loads(arguments[name])
        except (KeyError, TypeError, ValueError):
            continue
        return short_path(str(value)) if name == "Path" else str(value)
    return ""


def actions_of(steps):
    """The calls in their order. The steps between two replies are the results of the calls of the first, in the same order."""
    done, waiting = [], []
    for step in steps:
        if step.get("type") == "PLANNER_RESPONSE":
            waiting = [action(call["name"], about(call.get("args") or {}), False) for call in step.get("tool_calls") or []]
            done += waiting
        elif step.get("source") == "MODEL" and waiting:
            waiting.pop(0)["isError"] = step.get("status") == "ERROR"
    return done[-ACTIONS_KEPT:]


def conversation(row, touched):
    steps, is_whole = steps_of(transcript_of(row["conversation_id"]))
    asked = [moment(step["created_at"]) for step in steps if step.get("type") == "USER_INPUT"]
    replies = [step for step in steps if step.get("type") == "PLANNER_RESPONSE"]
    last = replies[-1] if replies else {}

    def total(*parts):
        return sum(reply.get(part) or 0 for reply in replies for part in parts) if is_whole else 0

    is_open = row["status"] != IDLE
    folder = folder_of(row["workspace_uris"])
    task = row["title"] or row["preview"] or (task_of(steps[0]) if steps else "")
    began = moment(steps[0]["created_at"]) if steps else touched
    return {
        "id": row["conversation_id"],
        "parent": row["parent_conversation_id"] or None,
        "title": one_line(f"{row['agent_name']}: {task}" if row["agent_name"] else task, TITLE_CHARS),
        "cwd": folder,
        "start": max([moment(row["last_user_input_time"]), *asked]) or began,
        "end": None if is_open else moment(row["last_modified_time"]),
        "isOpen": is_open,
        "isCut": False,
        "hasFailed": False,
        "touched": touched,
        "ctx": sum(last.get(part) or 0 for part in ("input_tokens", "cache_read_tokens", "output_tokens")),
        "window": 0,
        "sent": total("input_tokens", "cache_read_tokens"),
        "cached": total("cache_read_tokens"),
        "out": total("output_tokens"),
        "model": last.get("model") or "",
        "effort": "",
        "tools": actions_of(steps),
        "answer": "" if is_open else answer_of(last.get("content") or ""),
    }


def reading(root, is_running, now=None, is_installed=False):
    """None where agy is not installed, its limits are not known and it has not run in this project in the last hour. Nothing of it is
    kept between two readings: what was asked stays out of the state file."""
    now = now or time.time()
    told = agy_limits.told()
    limits = asked.newest(asked.recent(told.get("limits") or [], now), asked.kept("gemini", now))
    rows = [{**row, "window": (told.get("windows") or {}).get(row["model"], 0)} for row in runs_of(root, is_running, now)]
    return {"plan": told.get("plan") or "", "limits": limits, "runs": rows} if is_installed or limits or rows else None


def runs_of(root, is_running, now):
    summaries = os.path.join(HOME, "conversation_summaries.db")
    if now - modified(summaries, summaries + "-wal") > KEEP_FINISHED:
        return []
    runs = []
    for row in conversations(summaries):
        name = row["conversation_id"]
        record = os.path.join(HOME, "conversations", name + ".db")
        touched = modified(record, record + "-wal", transcript_of(name))
        if now - touched > KEEP_FINISHED:
            continue
        try:
            runs.append(conversation(row, touched))
        except Exception:  # one record that cannot be read does not hide the others
            continue
    return rows_of(runs, root, is_running, now)


def turns_in(transcript, known):
    """What each turn of a conversation spent. `known` is what an earlier reading made of its first `offset` bytes."""
    offset, at, turns = known["offset"], known["at"], list(known["turns"])
    with open(transcript, "rb") as file:
        file.seek(offset)
        for line in file:
            if not line.endswith(b"\n"):  # still being written
                break
            offset += len(line)
            try:
                step = json.loads(line)
                if step.get("type") == "USER_INPUT" or not at:
                    at = moment(step["created_at"])
                if step.get("type") == "PLANNER_RESPONSE":
                    fresh, cached, out = (step.get(part) or 0 for part in ("input_tokens", "cache_read_tokens", "output_tokens"))
                    note_spent(turns, at, step.get("model") or "", fresh + cached, cached, out)
            except (ValueError, KeyError, TypeError):
                continue
    return {"offset": offset, "at": at, "turns": turns}


def spent(root, state, since):
    """The tokens of this project's turns since then, by model. Only the counts are kept, so that a long conversation is read once."""
    summaries = os.path.join(HOME, "conversation_summaries.db")
    if modified(summaries, summaries + "-wal") < since:
        return []
    rows = [{"id": row["conversation_id"], "parent": row["parent_conversation_id"], "cwd": folder_of(row["workspace_uris"])}
            for row in conversations(summaries)]
    known, fresh = state.get("agy") or {}, {}
    for row in of_project(rows, root):
        transcript = transcript_of(row["id"])
        if modified(transcript) >= since:
            entry = known.get(row["id"])
            if not entry or entry["offset"] > os.path.getsize(transcript):
                entry = {"offset": 0, "at": 0, "turns": []}
            fresh[row["id"]] = turns_in(transcript, entry)
    state["agy"] = fresh
    return spent_since([turn for entry in fresh.values() for turn in entry["turns"]], since)
