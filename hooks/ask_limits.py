"""Asks Codex and agy themselves for their limits now, and keeps the answer for the pane. They ask over the network and run no model,
so this runs only when the person says so. Prints {tool: its limits, null where it gave none}, without the tools that are not here."""
import json
import os
import queue
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import agy_limits  # noqa: E402
import asked  # noqa: E402
import computer as pc  # noqa: E402

WAIT_SECONDS = 25


def found(name):
    """A program installed while the editor was open is in the person's PATH, but not yet in the editor's."""
    path = os.environ.get("PATH", "")
    if pc.WINDOWS:
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as key:
                path += os.pathsep + os.path.expandvars(winreg.QueryValueEx(key, "Path")[0])
        except OSError:
            pass
    return shutil.which(name, path=path)


class Started:
    """A program that takes with it, when it is done, all it has started: agy leaves the MCP servers of the person running."""

    def __init__(self, *command):
        apart = {"creationflags": pc.NO_WINDOW} if pc.WINDOWS else {"start_new_session": True}
        self.process = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                        encoding="utf-8", cwd=tempfile.gettempdir(), **apart)
        if pc.WINDOWS:
            import ctypes
            self.kernel = ctypes.WinDLL("kernel32", use_last_error=True)
            self.kernel.CreateJobObjectW.restype = ctypes.c_void_p
            self.job = ctypes.c_void_p(self.kernel.CreateJobObjectW(None, None))
            self.kernel.AssignProcessToJobObject(self.job, ctypes.c_void_p(int(self.process._handle)))

    def __enter__(self):
        return self.process

    def __exit__(self, *_):
        if pc.WINDOWS:
            self.kernel.TerminateJobObject(self.job, 1)
            self.kernel.CloseHandle(self.job)
        else:
            try:
                os.killpg(self.process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
        self.process.wait()


def ask_agy(program):
    with Started(program, "usage", "--json") as process:
        told = json.loads(process.communicate(timeout=WAIT_SECONDS)[0])
    buckets = [bucket for group in told["command"]["data"]["groups"] for bucket in group["buckets"]]
    return agy_limits.limits_in({bucket["id"]: bucket for bucket in buckets}, time.time())


def ask_codex(program):
    """Over the protocol its own editors speak: one JSON message a line."""
    lines = queue.Queue()
    with Started(program, "app-server") as process:
        def listen():
            with process.stdout as told:
                for line in told:
                    lines.put(line)

        threading.Thread(target=listen, daemon=True).start()

        def say(**message):
            process.stdin.write(json.dumps(message) + "\n")
            process.stdin.flush()

        def answer_to(number):
            until = time.time() + WAIT_SECONDS
            while True:
                message = json.loads(lines.get(timeout=max(0.01, until - time.time())))
                if message.get("id") == number:
                    return message["result"]

        say(id=1, method="initialize", params={"clientInfo": {"name": "wavedeck", "version": "1"}})
        answer_to(1)
        say(method="initialized")
        say(id=2, method="account/rateLimits/read", params={})
        told = answer_to(2)["rateLimits"]
        process.stdin.close()  # this ends it; only one that does not listen is stopped
        try:
            process.wait(5)
        except subprocess.TimeoutExpired:
            pass
    windows = [window for window in (told.get("primary"), told.get("secondary")) if window and window.get("windowDurationMins")]
    return [{"pct": window["usedPercent"], "resetsAt": window.get("resetsAt") and window["resetsAt"] * 1000,
             "minutes": window["windowDurationMins"], "at": int(time.time() * 1000)} for window in windows]


def ask_all():
    """Both at once. A tool that fails keeps the answer it gave before."""
    told = {}

    def ask(tool, how, program):
        told[tool] = pc.attempt(how, program) or None

    here = [(tool, how, found(name)) for tool, how, name in (("codex", ask_codex, "codex"), ("gemini", ask_agy, "agy"))]
    threads = [threading.Thread(target=ask, args=one) for one in here if one[2]]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    now = time.time()
    agy_limits.replace(asked.KEPT, json.dumps({tool: told.get(tool) or asked.kept(tool, now) for tool in ("codex", "gemini")}))
    return {tool: told[tool] for tool in ("codex", "gemini") if tool in told}


if __name__ == "__main__":
    print(json.dumps(ask_all()))
