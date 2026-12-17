"""Starts Claude Code with this mod in a terminal of its own and waits until the pane stands there with a reading of the computer.

macOS and Linux only. The settings are thrown away afterwards, and without a login no model is called.
"""
import fcntl
import json
import os
import pty
import re
import select
import signal
import struct
import sys
import tempfile
import termios
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROWS, COLUMNS = 60, 200
WAIT_SECONDS = 60
ESCAPES = re.compile(r"\x1b\[[0-9;?<>=]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-_]")
EXPECTED = ("Wavedeck", "Project", "Computer", "RAM")


def write_settings(folder):
    trusted = {os.path.realpath(ROOT): {"hasTrustDialogAccepted": True, "hasCompletedProjectOnboarding": True}}
    with open(os.path.join(folder, ".claude.json"), "w", encoding="utf-8") as file:
        json.dump({"hasCompletedOnboarding": True, "theme": "dark", "projects": trusted}, file)


def start(folder):
    pid, terminal = pty.fork()
    if pid == 0:
        os.chdir(ROOT)
        # NO_FLICKER is the fullscreen layout, the one that docks the pane
        os.environ.update(CLAUDE_CONFIG_DIR=folder, CLAUDE_CODE_NO_FLICKER="1", TERM="xterm-256color", COLORTERM="truecolor")
        time.sleep(1)  # until the terminal has its size
        os.execvp("claude", ["claude", "--plugin-dir", "."])
    fcntl.ioctl(terminal, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLUMNS, 0, 0))
    return pid, terminal


def screen_text(terminal):
    """What was drawn until everything expected has been there, or until the time is up."""
    raw, until = b"", time.time() + WAIT_SECONDS
    while time.time() < until:
        if select.select([terminal], [], [], 1)[0]:
            try:
                raw += os.read(terminal, 65536)
            except OSError:  # the session has ended
                break
        text = ESCAPES.sub(" ", raw.decode("utf-8", "replace"))
        if all(word in text for word in EXPECTED) or "hook skipped" in text:
            return text
    return ESCAPES.sub(" ", raw.decode("utf-8", "replace"))


def main():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        write_settings(folder)
        pid, terminal = start(folder)
        try:
            text = screen_text(terminal)
        finally:
            os.kill(pid, signal.SIGKILL)
            os.waitpid(pid, 0)
    missing = [word for word in EXPECTED if word not in text]
    if missing or "hook skipped" in text:
        print(re.sub(r"\s{2,}", "\n", text)[-4000:])
        sys.exit(f"The pane did not draw; missing: {missing}")
    print("The pane stands with", ", ".join(EXPECTED))


if __name__ == "__main__":
    main()
