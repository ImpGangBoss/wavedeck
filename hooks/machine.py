"""Prints one reading of the computer and the project as JSON."""
import argparse
import json
import os
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import codex  # noqa: E402
import computer as pc  # noqa: E402
import unity  # noqa: E402

TOP_PROGRAMS = 6


def git(*args):
    """Takes no lock, so it never gets in the way of a commit made at the same moment. Missing or too slow: a failed run."""
    try:
        return subprocess.run(["git", *args], capture_output=True, text=True, encoding="utf-8", timeout=4,
                              env={**os.environ, "GIT_OPTIONAL_LOCKS": "0"}, creationflags=pc.NO_WINDOW)
    except (OSError, subprocess.SubprocessError):
        return subprocess.CompletedProcess(args, 127, "", "")


def no_work():
    return {"changed": None, "new": 0, "files": [], "ahead": None, "behind": 0, "upstream": "", "toPush": []}


def work(limit=5):
    """What is not committed and not pushed. `changed` is None where git did not answer in time; `ahead` where nothing can be pushed."""
    found = no_work()
    status = git("status", "--porcelain=v2", "--branch", "-z")
    if status.returncode != 0:
        return found
    changed, new = [], []
    entries = iter(status.stdout.split("\0"))
    for entry in entries:
        if entry.startswith("# branch.upstream "):
            found["upstream"] = entry.split(" ", 2)[2]
        elif entry.startswith("# branch.ab "):
            ahead, behind = entry.split()[2:4]
            found["ahead"], found["behind"] = int(ahead), -int(behind)
        elif entry.startswith("1 "):
            changed.append(entry.split(" ", 8)[8])
        elif entry.startswith("2 "):
            changed.append(entry.split(" ", 9)[9])
            next(entries, None)  # the name before the rename
        elif entry.startswith("u "):
            changed.append(entry.split(" ", 10)[10])
        elif entry.startswith("? "):
            new.append(entry[2:])
    found.update(changed=len(changed), new=len(new), files=(changed + new)[:limit])
    unpushed = ["HEAD", "--not", "--remotes"] if found["ahead"] is None else ["@{upstream}..HEAD"]
    if found["ahead"] is None and git("remote").stdout.strip():  # a branch that was never pushed
        counted = git("rev-list", "--count", *unpushed)
        found["ahead"] = int(counted.stdout) if counted.returncode == 0 else None
    if found["ahead"]:
        found["toPush"] = git("log", f"-{limit}", "--format=%s", *unpushed).stdout.splitlines()
    return found


def place(state, keep=15):
    """Cached: the status of a large repository is slow and this runs every few seconds."""
    cwd = os.getcwd()
    known = state.get("place") or {}
    if known.get("cwd") == cwd and "ahead" in known["place"] and time.time() - known["at"] < keep:
        return known["place"]
    found = {"root": cwd, "folder": os.path.basename(cwd) or cwd, "branch": "", "lastCommit": "", **no_work()}
    top = git("rev-parse", "--show-toplevel")
    if top.returncode == 0:
        root = os.path.normpath(top.stdout.strip())
        branch = git("symbolic-ref", "--short", "-q", "HEAD").stdout.strip() or git("rev-parse", "--short", "HEAD").stdout.strip()
        last_commit = git("log", "-1", "--format=%s").stdout.strip()
        found = {"root": root, "folder": os.path.basename(root), "branch": branch, "lastCommit": last_commit}
        found.update(work())
    state["place"] = {"cwd": cwd, "at": time.time(), "place": found}
    return found


def collect(options):
    state = pc.load_state()
    memory = pc.attempt(pc.memory) or {}
    cpu = pc.attempt(pc.cpu_percent, state)
    gpu = pc.attempt(pc.gpu)
    where = pc.attempt(place, state)
    editor = pc.attempt(unity.reading, where["root"], state) if where and options.unity else None
    programs = pc.attempt(pc.programs) or []
    is_codex_running = any(program[0].lower().startswith("codex") for program in programs)
    helper = where and pc.attempt(codex.reading, where["root"], state, is_codex_running, options.codex_logs)
    pc.save_state(state)
    ram, commit = memory.get("ram"), memory.get("commit")
    tight = bool(commit) and commit[0] / commit[1] >= 0.85
    top = [program for program in programs if not tight or not pc.is_system(program[0])]
    return {
        "ram": ram,
        "commit": commit,
        "cpu": cpu,
        "threads": os.cpu_count(),
        "gpu": gpu,
        "disks": [{"letter": letter, "free": free, "total": total} for letter, free, total in pc.attempt(pc.disks) or []],
        "top": [{"name": pc.friendly(name), "count": count, "bytes": size} for name, count, size in top[:TOP_PROGRAMS]],
        "place": where,
        "unity": editor,
        "codex": helper,
        "error": None,
    }


def options_of(arguments):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--unity", action="store_true", help="read the Unity editor of this project too")
    parser.add_argument("--codex-logs", default="", help="the folder of this project where a launcher of `codex exec` keeps its output")
    return parser.parse_args(arguments)


def main():
    options = options_of(sys.argv[1:])
    try:
        out = collect(options)
    except Exception as error:
        out = {"ram": None, "commit": None, "cpu": None, "threads": os.cpu_count() or 0, "gpu": None, "disks": [], "top": [],
               "place": None, "unity": None, "codex": None, "error": f"{type(error).__name__}: {error}"}
    print(json.dumps(out))


if __name__ == "__main__":
    main()
