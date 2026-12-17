"""What a Unity project's editor is doing and how its last test run ended. Only reads: files, window titles (Windows only) and, through
Unity MCP where the project has it, the editor's own state."""
import glob
import json
import os
import re
import socket
import struct
import sys
import time
from collections import namedtuple
from datetime import datetime, timezone

from computer import attempt

BUSY_TITLES = re.compile(r"hold on|import|compil|progress|busy|reload|building|loading|applying|saving", re.I)
WINDOWS = sys.platform == "win32"
COMPILE_ERROR = re.compile(r"^(?:.*[\\/])?([^\\/\n]+\.cs)\((\d+),\d+\): error (CS\d+): (.*)$", re.M)


def read(path, tail=None):
    with open(path, "rb") as f:
        if tail:
            f.seek(0, os.SEEK_END)
            f.seek(max(0, f.tell() - tail))
        return f.read().decode("utf-8", "replace")


def cached(state, key, path, parse):
    """`parse(path)`, done again only when the file has changed."""
    stat = os.stat(path)
    stamp = [path, stat.st_mtime, stat.st_size]
    known = state.get(key)
    if known and known["stamp"] == stamp:
        return known["value"]
    value = parse(path)
    state[key] = {"stamp": stamp, "value": value}
    return value


def is_unity(pid):
    if not WINDOWS:
        try:
            os.kill(pid, 0)
        except PermissionError:
            return True
        except OSError:
            return False
        return True
    import ctypes
    from ctypes import wintypes
    kernel = ctypes.windll.kernel32
    kernel.OpenProcess.restype = wintypes.HANDLE
    handle = kernel.OpenProcess(0x1000, False, pid)
    if not handle:
        return False
    try:
        name, size = ctypes.create_unicode_buffer(1024), wintypes.DWORD(1024)
        code = wintypes.DWORD()
        kernel.GetExitCodeProcess(wintypes.HANDLE(handle), ctypes.byref(code))
        kernel.QueryFullProcessImageNameW(wintypes.HANDLE(handle), 0, name, ctypes.byref(size))
        return code.value == 259 and os.path.basename(name.value).lower() == "unity.exe"
    finally:
        kernel.CloseHandle(wintypes.HANDLE(handle))


Window = namedtuple("Window", "title kind is_enabled is_hung")


def windows(pid):
    """The process's visible windows."""
    import ctypes
    from ctypes import wintypes
    user, out = ctypes.windll.user32, []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def each(hwnd, _):
        owner = wintypes.DWORD()
        user.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
        if owner.value == pid and user.IsWindowVisible(hwnd):
            title, kind = ctypes.create_unicode_buffer(400), ctypes.create_unicode_buffer(100)
            user.GetWindowTextW(hwnd, title, 400)
            user.GetClassNameW(hwnd, kind, 100)
            out.append(Window(title.value, kind.value, bool(user.IsWindowEnabled(hwnd)), bool(user.IsHungAppWindow(hwnd))))
        return True

    user.EnumWindows(each, 0)
    return out


def ask_editor(root, timeout=0.7):
    """Unity MCP's `get_editor_state`: (its data, whether the scripts are being reloaded), or None without Unity MCP."""
    for path in glob.glob(os.path.join(os.path.expanduser("~"), ".unity-mcp", "unity-mcp-status-*.json")):
        try:
            status = json.loads(read(path))
        except ValueError:
            continue
        project = os.path.normcase(os.path.normpath(status.get("project_path", "")))
        if project == os.path.normcase(os.path.join(root, "Assets")):
            break
    else:
        return None
    if status.get("reloading"):
        return {}, True

    def exactly(sock, count):
        data = b""
        while len(data) < count:
            chunk = sock.recv(count - len(data))
            if not chunk:
                raise ConnectionError
            data += chunk
        return data

    with socket.create_connection(("127.0.0.1", int(status["unity_port"])), timeout=timeout) as sock:
        greeting = b""
        while not greeting.endswith(b"\n"):
            greeting += exactly(sock, 1)
        payload = json.dumps({"type": "get_editor_state", "params": {}}).encode()
        sock.sendall(struct.pack(">Q", len(payload)) + payload)
        answer = json.loads(exactly(sock, struct.unpack(">Q", exactly(sock, 8))[0]))
    return answer["result"]["data"], False


def state_of(data):
    play, compilation = data["editor"]["play_mode"], data["compilation"]
    if data["tests"]["is_running"]:
        return "testing"
    if compilation["is_compiling"]:
        return "compiling"
    if compilation["is_domain_reload_pending"]:
        return "reloading"
    if data["assets"]["is_updating"] or data["assets"]["refresh"]["is_refresh_in_progress"]:
        return "importing"
    if play["is_paused"]:
        return "paused"
    return "playing" if play["is_playing"] or play["is_changing"] else "ready"


def editor_state(root, pid, state):
    shown = windows(pid) if WINDOWS else []
    main = next((window for window in shown if " - Unity " in window.title), None)
    over = next((window for window in shown if window is not main and window.is_enabled and window.title), None)
    is_hung = bool(main and main.is_hung)
    if main and not main.is_enabled and over:
        return ("busy" if BUSY_TITLES.search(over.title) else "dialog"), over.title, main
    link, now = state.setdefault("unityLink", {}), time.time()
    # An editor that did not answer is asked again only after a pause: every question waits in its queue.
    if now - link.get("failed", 0) > 9:
        try:
            answer = ask_editor(root)
            if answer is None:
                return ("not responding" if is_hung else "ready"), "", main
            word = "reloading" if answer[1] else state_of(answer[0])
            link.update(answered=now, failed=0, word=word)
            return word, "", main
        except (OSError, ValueError, KeyError, TypeError):
            link["failed"] = now
    quiet = int(now - link["answered"]) if link.get("answered") else 0
    if link.get("word") and quiet < 15 and not is_hung:
        return link["word"], "", main
    waited = f"{quiet // 60}:{quiet % 60:02d}" if quiet else ""
    return ("not responding" if is_hung else "busy"), waited, main


def editor_log(platform=sys.platform, home=None, local=None):
    home = home or os.path.expanduser("~")
    if platform == "win32":
        return os.path.join(local if local is not None else os.environ.get("LOCALAPPDATA", ""), "Unity", "Editor", "Editor.log")
    if platform == "darwin":
        return os.path.join(home, "Library", "Logs", "Unity", "Editor.log")
    return os.path.join(home, ".config", "unity3d", "Editor.log")


def persistent_data_path(company, product, platform=sys.platform, home=None):
    """Unity's Application.persistentDataPath for the editor."""
    home = home or os.path.expanduser("~")
    if platform == "win32":
        return os.path.join(home, "AppData", "LocalLow", company, product)
    if platform == "darwin":
        return os.path.join(home, "Library", "Application Support", company, product)
    return os.path.join(home, ".config", "unity3d", company, product)


def compile_errors(path):
    """Errors of the last script build: none once a build has passed."""
    text = read(path, 4 << 20)
    builds = list(re.finditer(r"\*\*\* Tundra build (\w+)", text))
    if not builds or builds[-1][1] != "failed":
        return [0, ""]
    found = list(dict.fromkeys(COMPILE_ERROR.findall(text[builds[-2].end() if len(builds) > 1 else 0:])))
    return [len(found), "{}:{} {} {}".format(*found[0]) if found else "the build failed"]


def stamp_ms(text):
    return int(datetime.strptime(text, "%Y-%m-%d %H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp() * 1000)


def test_run(path):
    text = read(path)
    head = dict(re.findall(r'([\w-]+)="([^"]*)"', re.search(r"<test-run [^>]*>", text)[0]))
    mode = re.search(r'name="platform" value="(\w+)"', text[:4000])
    failed = re.findall(r'<test-case [^>]*?\bname="([^"]*)"[^>]*?\bresult="Failed"', text) if int(head["failed"]) else []
    return {
        "name": mode[1] if mode else "Unity",
        "passed": int(head["passed"]),
        "failed": int(head["failed"]),
        "skipped": int(head["skipped"]) + int(head.get("inconclusive", 0)),
        "seconds": float(head["duration"].replace(",", ".")),
        "at": stamp_ms(head["end-time"]),
        "names": failed[:3],
    }


def project_names(root):
    settings = attempt(read, os.path.join(root, "ProjectSettings", "ProjectSettings.asset")) or ""
    return dict(re.findall(r"^  (companyName|productName): (.+?)\s*$", settings, re.M))


def reading(root, state):
    version = re.search(r"m_EditorVersion: (\S+)", attempt(read, os.path.join(root, "ProjectSettings", "ProjectVersion.txt")) or "")
    if not version:
        return None
    out = {
        "state": "closed", "detail": "", "scene": "", "isDirty": False, "version": version[1], "errors": 0, "firstError": "", "test": None,
    }
    pid = (attempt(lambda: json.loads(read(os.path.join(root, "Library", "EditorInstance.json")))) or {}).get("process_id")
    if pid and is_unity(pid):
        out["state"], out["detail"], main = editor_state(root, pid, state)
        if main:
            parts = main.title.split(" - ")
            out["scene"], out["isDirty"] = (parts[1] if len(parts) > 3 else ""), bool(re.search(r"\)\*", main.title))
        log = os.path.join(root, "Logs", "Editor.log")
        if not os.path.exists(log):
            log = editor_log()
        out["errors"], out["firstError"] = attempt(cached, state, "unityErrors", log, compile_errors) or (0, "")
    names = project_names(root)
    if len(names) == 2:
        results = os.path.join(persistent_data_path(names["companyName"], names["productName"]), "TestResults.xml")
        out["test"] = attempt(cached, state, "unityTest", results, test_run)
    return out
