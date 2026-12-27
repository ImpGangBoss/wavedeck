"""Tests of the data readers in hooks/*.py (run: python tests/readers.py). Standard library only."""
import json
import os
import re
import shutil
import sqlite3
import stat
import subprocess
import sys
import tempfile
import time
import unittest

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
HOOKS = os.path.abspath(os.path.join(ROOT, "hooks"))
sys.path.insert(0, HOOKS)
import agy_limits  # noqa: E402
import ask_limits  # noqa: E402
import asked  # noqa: E402
import codex  # noqa: E402
import computer  # noqa: E402
import gemini  # noqa: E402
import runs  # noqa: E402
import terminal  # noqa: E402
import unity  # noqa: E402

KEYS = {"ram", "commit", "cpu", "threads", "gpu", "disks", "top", "place", "unity", "codex", "gemini", "spent", "hasIcons", "error"}
PLACE_KEYS = {"root", "folder", "branch", "lastCommit", "changed", "new", "files", "ahead", "behind", "upstream", "toPush"}

MEMINFO = """MemTotal:       16384000 kB
MemFree:         1000000 kB
MemAvailable:    8192000 kB
Buffers:          100000 kB
Cached:          2000000 kB
HugePages_Total:       0
CommitLimit:    12000000 kB
Committed_AS:    5000000 kB
"""

VM_STAT = """Mach Virtual Memory Statistics: (page size of 16384 bytes)
Pages free:                               1000.
Pages active:                             9000.
Pages inactive:                           2000.
Pages speculative:                         500.
Pages wired down:                         4000.
"""

PS_PROGRAMS = """  204800 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome
  102400 /usr/sbin/syslogd
   51200 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome
"""

TEST_RESULTS = """<?xml version="1.0" encoding="utf-8"?>
<test-run id="2" testcasecount="4" result="Failed" total="4" passed="3" failed="1" inconclusive="0" skipped="0"
 duration="1,5" end-time="2026-01-01 10:00:00Z">
  <test-suite><properties><property name="platform" value="EditMode" /></properties>
  <test-case id="1" name="Broken" result="Failed" /></test-suite>
</test-run>
"""


# The scripts keep a cache in the person's own folder: here they get another, so a test never touches the real one.
SANDBOX = tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory()
os.environ.update(XDG_CACHE_HOME=SANDBOX.name, **({"LOCALAPPDATA": SANDBOX.name} if os.name == "nt" else {}))
computer.STATE_FILE = os.path.join(computer._caches(), "wavedeck", "state.json")
computer.OLD_STATE = os.path.join(SANDBOX.name, "old", "wavedeck-me")
asked.KEPT = os.path.splitext(computer.STATE_FILE)[0] + "-limits.json"


def run(args, cwd=None, env=None):
    return subprocess.run([sys.executable, "-I", *args], capture_output=True, text=True, timeout=60, cwd=cwd, env=env)


def machine(cwd, env=None, options=()):
    done = run([os.path.join(HOOKS, "machine.py"), *options], cwd=cwd, env=env)
    assert done.returncode == 0, done.stderr
    lines = done.stdout.strip().splitlines()
    assert len(lines) == 1, done.stdout
    return json.loads(lines[0])


class Parsers(unittest.TestCase):
    def test_meminfo_without_strict_overcommit_has_no_commit(self):
        ram, commit = computer.linux_memory(computer.parse_meminfo(MEMINFO), 0)
        self.assertEqual(ram, ((16384000 - 8192000) * 1024, 16384000 * 1024))
        self.assertIsNone(commit)

    def test_meminfo_with_strict_overcommit_has_commit(self):
        ram, commit = computer.linux_memory(computer.parse_meminfo(MEMINFO), 2)
        self.assertEqual(commit, (5000000 * 1024, 12000000 * 1024))

    def test_meminfo_without_available_uses_free_buffers_cache(self):
        info = computer.parse_meminfo(MEMINFO.replace("MemAvailable:    8192000 kB\n", ""))
        ram, _ = computer.linux_memory(info, None)
        self.assertEqual(ram[0], (16384000 - 1000000 - 100000 - 2000000) * 1024)

    def test_proc_stat(self):
        self.assertEqual(computer.parse_proc_stat("cpu  100 10 50 800 40 0 0 0 0 0\ncpu0 1 1 1 1 1 0 0 0 0 0\n"), (840, 1000))

    def test_vm_stat(self):
        total = 8 * 1024 ** 3
        self.assertEqual(computer.parse_vm_stat(VM_STAT, total), (total - 3500 * 16384, total))

    def test_ps_cpu_divides_by_cores_and_reads_decimal_commas(self):
        self.assertEqual(computer.parse_ps_cpu(" %CPU\n 12.5\n  0.0\n 37.5\n", 4), 12.5)
        self.assertEqual(computer.parse_ps_cpu(" %CPU\n 12,5\n 7,5\n", 2), 10.0)
        self.assertEqual(computer.parse_ps_cpu(" %CPU\n 900.0\n", 2), 100.0)

    def test_ps_programs_group_by_name_and_keep_spaces(self):
        self.assertEqual(computer.parse_ps_programs(PS_PROGRAMS), [("Google Chrome", 2, 256000 * 1024), ("syslogd", 1, 102400 * 1024)])

    def test_statm(self):
        self.assertEqual(computer.parse_statm("5000 2500 1000 10 0 100 0", 4096), 2500 * 4096)

    def test_names(self):
        self.assertEqual(computer.friendly("Code"), "VS Code")
        self.assertEqual(computer.friendly("unknown"), "unknown")
        self.assertTrue(computer.is_system("SVCHOST"))
        self.assertFalse(computer.is_system("claude"))

    def test_cpu_percent_from_two_readings(self):
        was = (computer.MAC, computer._times)
        computer.MAC, computer._times = False, lambda: (150, 1100)
        try:
            state = {"cpu": [100, 1000], "cpu_at": time.time() - 10}
            self.assertEqual(computer.cpu_percent(state), 50.0)
            self.assertEqual(state["cpu"], (150, 1100))
        finally:
            computer.MAC, computer._times = was

    def test_state_roundtrip_and_name(self):
        with tempfile.TemporaryDirectory() as tmp:
            was, computer.STATE_FILE = computer.STATE_FILE, os.path.join(tmp, "s.json")
            try:
                self.assertEqual(computer.load_state(), {})
                computer.save_state({"a": [1, 2], "b": "x"})
                self.assertEqual(computer.load_state(), {"a": [1, 2], "b": "x"})
                with open(computer.STATE_FILE, "w") as f:
                    f.write("{broken")
                self.assertEqual(computer.load_state(), {})
                self.assertEqual(os.listdir(tmp), ["s.json"])
            finally:
                computer.STATE_FILE = was


class UnityReading(unittest.TestCase):
    def test_no_unity_project_gives_none(self):
        with tempfile.TemporaryDirectory() as tmp:
            state = {}
            self.assertIsNone(unity.reading(tmp, state))
            self.assertEqual(state, {})

    def test_closed_project(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, "ProjectSettings"))
            with open(os.path.join(tmp, "ProjectSettings", "ProjectVersion.txt"), "w") as f:
                f.write("m_EditorVersion: 6000.0.1f1\n")
            got = unity.reading(tmp, {})
        self.assertEqual((got["state"], got["version"], got["errors"], got["test"]), ("closed", "6000.0.1f1", 0, None))

    def test_paths_per_system(self):
        self.assertEqual(unity.editor_log("darwin", "/h"), os.path.join("/h", "Library", "Logs", "Unity", "Editor.log"))
        self.assertEqual(unity.editor_log("linux", "/h"), os.path.join("/h", ".config", "unity3d", "Editor.log"))
        self.assertEqual(unity.editor_log("win32", "/h", "/l"), os.path.join("/l", "Unity", "Editor", "Editor.log"))
        mac_data = os.path.join("/h", "Library", "Application Support", "C", "P")
        self.assertEqual(unity.persistent_data_path("C", "P", "darwin", "/h"), mac_data)
        self.assertEqual(unity.persistent_data_path("C", "P", "linux", "/h"), os.path.join("/h", ".config", "unity3d", "C", "P"))
        self.assertEqual(unity.persistent_data_path("C", "P", "win32", "/h"), os.path.join("/h", "AppData", "LocalLow", "C", "P"))

    def test_test_run_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "TestResults.xml")
            with open(path, "w") as f:
                f.write(TEST_RESULTS)
            got = unity.test_run(path)
        self.assertEqual((got["name"], got["passed"], got["failed"], got["seconds"], got["names"]), ("EditMode", 3, 1, 1.5, ["Broken"]))
        self.assertEqual(got["at"], 1767261600000)

    def test_dead_process_is_not_unity(self):
        child = subprocess.Popen([sys.executable, "-c", "pass"])
        child.wait()
        self.assertFalse(unity.is_unity(child.pid))


class Installed(unittest.TestCase):
    def test_a_program_is_found_in_the_path_and_looked_for_once_a_minute(self):
        with tempfile.TemporaryDirectory() as tmp:
            was = os.environ["PATH"]
            self.addCleanup(os.environ.__setitem__, "PATH", was)
            os.environ["PATH"] = tmp + os.pathsep + was
            path = os.path.join(tmp, "wavedeck-probe" + (".cmd" if os.name == "nt" else ""))
            state = {}
            self.assertFalse(computer.is_installed(state, "wavedeck-probe"))
            open(path, "w").close()
            os.chmod(path, 0o755)
            self.assertFalse(computer.is_installed(state, "wavedeck-probe"))
            self.assertTrue(computer.is_installed(state, "wavedeck-probe", keep=0))
            self.assertTrue(computer.is_installed(state, "wavedeck-probe"))


class CodexReading(unittest.TestCase):
    def test_no_codex_home_gives_none(self):
        with tempfile.TemporaryDirectory() as tmp:
            code = ("import sys; sys.path.insert(0, sys.argv[1]); import codex; "
                    "print(codex.reading(sys.argv[2], {}, False), codex.names(''))")
            env = {**os.environ, "CODEX_HOME": os.path.join(tmp, "none"), "TMPDIR": tmp}
            done = run(["-c", code, HOOKS, tmp], env=env)
        self.assertEqual((done.returncode, done.stdout.strip()), (0, "None {}"), done.stderr)


    def test_installed_codex_that_has_never_run_is_there_without_limits(self):
        with tempfile.TemporaryDirectory() as tmp:
            for owner, name, value in ((codex, "HOME", os.path.join(tmp, "none")), (asked, "KEPT", os.path.join(tmp, "asked.json"))):
                self.addCleanup(setattr, owner, name, getattr(owner, name))
                setattr(owner, name, value)
            got = codex.reading(tmp, {}, False, is_installed=True)
            self.assertEqual((got["limits"], got["runs"]), ([], []))
            self.assertIsNone(codex.reading(tmp, {}, False, is_installed=False))

    def test_limits_of_a_codex_that_was_removed_stay_for_a_week(self):
        now = 1_797_000_000
        with tempfile.TemporaryDirectory() as tmp:
            self.addCleanup(setattr, asked, "KEPT", asked.KEPT)
            asked.KEPT = os.path.join(tmp, "asked.json")
            self.addCleanup(setattr, codex, "HOME", codex.HOME)
            codex.HOME = tmp
            folder = os.path.join(tmp, "sessions", "2026", "12", "11")
            os.makedirs(folder)
            meta = {"type": "session_meta", "payload": {"id": "a", "timestamp": "2026-12-11T10:00:00Z", "cwd": tmp}}
            record = os.path.join(folder, "a.jsonl")
            with open(record, "w", encoding="utf-8") as file:
                file.write(json.dumps(meta) + "\n" + codex_line("token_count", at=now, info={}, rate_limits={
                    "primary": {"used_percent": 40, "resets_at": now + 60, "window_minutes": 300}}))
            os.utime(record, (now, now))

            def shown(later, is_installed):
                got = codex.reading(tmp, {}, False, now=now + later, is_installed=is_installed)
                return got and [limit["pct"] for limit in got["limits"]]
            day = 86_400
            self.assertEqual([shown(6 * day, False), shown(8 * day, False), shown(8 * day, True)], [[40], None, [40]])

    def test_tokens_of_codex_are_those_of_the_turns_since_the_session_began_by_model(self):
        def count(sent, cached, out, last):
            return codex_line("token_count", info={"total_token_usage": {"input_tokens": sent, "cached_input_tokens": cached, "output_tokens": out},
                                                   "last_token_usage": dict(zip(codex.TOKEN_KEYS, last))})

        def turn(model):
            return json.dumps({"type": "turn_context", "timestamp": "2026-12-11T10:00:00Z", "payload": {"model": model}}, separators=(",", ":")) + "\n"
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "a.jsonl")
            meta = {"type": "session_meta", "payload": {"id": "a", "timestamp": "2026-12-11T10:00:00Z", "cwd": tmp}}
            with open(path, "w", encoding="utf-8") as file:
                # 1000 tokens were spent before this record began; the same count told twice is spent once.
                file.write(json.dumps(meta) + "\n" + codex_line("task_started", started_at=100) + turn("old")
                           + count(1100, 1000, 10, (100, 0, 10)) * 2 + codex_line("task_started", started_at=200) + turn("new") + count(1400, 1200, 15, (300, 200, 5)))
            first = codex.session(path)
            with open(path, "a", encoding="utf-8") as file:
                file.write(count(1900, 1600, 35, (500, 400, 20)))
            both = codex.session(path, first)
            self.assertEqual(first["value"]["spent"], [[100, "old", 100, 0, 10], [200, "new", 300, 200, 5]])
            state = {"codex": {path: both}}
            new = {"model": "new", "sent": 800, "cached": 600, "out": 25}
            self.assertEqual(codex.spent(tmp, state, "", 150), [new])
            self.assertEqual(codex.spent(tmp, state, "", 50), [{"model": "old", "sent": 100, "cached": 0, "out": 10}, new])
            self.assertEqual(codex.spent(os.path.join(tmp, "other"), state, "", 50), [])

    def test_a_launchers_logs_give_runs_their_names(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, "review-1"))
            with open(os.path.join(tmp, "review-1", "out.log"), "w", encoding="utf-8") as file:
                file.write("model: some\nsession id: abc-1\n")
            self.assertEqual(codex.names(tmp), {"abc-1": "review-1"})


def codex_line(kind, at=1_797_000_000, **body):
    stamp = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(at))
    record = {"timestamp": stamp, "type": "event_msg", "payload": {"type": kind, **body}}
    return json.dumps(record, separators=(",", ":")) + "\n"


def codex_item(**item):
    return codex_line("item_completed", thread_id="t", turn_id="u", item=item)


CODEX_COUNT = codex_line("token_count", info={
    "total_token_usage": {"input_tokens": 400, "cached_input_tokens": 300, "output_tokens": 20},
    "last_token_usage": {"total_tokens": 120}, "model_context_window": 1000})


class CodexRecord(unittest.TestCase):
    """One record file, written and read as Codex adds to it."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = os.path.join(folder.name, "r.jsonl")
        meta = {"id": "r", "timestamp": "2026-12-11T10:00:00.000Z", "cwd": folder.name}
        self.write(json.dumps({"timestamp": meta["timestamp"], "type": "session_meta", "payload": meta}) + "\n")

    def write(self, *lines):
        with open(self.path, "a", encoding="utf-8", newline="\n") as file:
            file.write("".join(lines))

    def test_a_run_is_named_by_its_task_and_keeps_its_last_actions(self):
        self.write(
            codex_line("task_started", started_at=5),
            codex_item(type="UserMessage", content=[{"type": "local_image", "path": "a.png"}, {"type": "text", "text": "Check\nthe lamps"}]),
            *[codex_item(type="CommandExecution", status="completed", parsed_cmd=[{"cmd": f"run {i}"}]) for i in range(6)],
            codex_item(type="CommandExecution", status="failed", command=["sh", "-c", "npm test"]),
            codex_item(type="FileChange", status="completed", changes={"C:\\code\\lamp\\a.py": {}}),
            CODEX_COUNT)
        got = codex.session(self.path)["value"]
        self.assertEqual((got["asked"], got["isOpen"], got["start"]), ("Check the lamps", True, 5))
        self.assertEqual([tool["text"] for tool in got["tools"]],
                         ["Shell → run 3", "Shell → run 4", "Shell → run 5", "Shell → npm test", "Edit → lamp/a.py"])
        self.assertEqual([tool["isError"] for tool in got["tools"]], [False, False, False, True, False])
        self.assertEqual([got[key] for key in ("ctx", "window", "sent", "cached", "out")], [120, 1000, 400, 300, 20])

    def test_a_turn_longer_than_what_is_read_first_still_runs(self):
        was = codex.FIRST_BYTES
        codex.FIRST_BYTES = 2000
        self.addCleanup(setattr, codex, "FIRST_BYTES", was)
        self.write(codex_line("task_started", started_at=5), codex_line("picture", data="x" * 5000), CODEX_COUNT)
        self.assertTrue(codex.session(self.path)["value"]["isOpen"])
        self.write(codex_line("task_complete", completed_at=9))
        self.assertFalse(codex.session(self.path)["value"]["isOpen"])

    def test_only_what_was_added_is_read_and_a_line_half_written_waits(self):
        self.write(codex_line("task_started", started_at=5))
        first = codex.session(self.path)
        end = codex_line("task_complete", completed_at=9, last_agent_message="All good")
        self.write(end[:40])
        half = codex.session(self.path, first)
        self.assertEqual((half["offset"], half["value"]["isOpen"]), (first["offset"], True))
        self.write(end[40:])
        whole = codex.session(self.path, half)
        self.assertEqual((whole["value"]["isOpen"], whole["value"]["answer"], whole["offset"]), (False, "All good", os.path.getsize(self.path)))
        self.assertEqual(whole, codex.session(self.path))

    def test_a_turn_that_ended_in_an_error_has_failed_and_says_why(self):
        self.write(codex_line("task_started", started_at=5),
                   codex_line("task_complete", completed_at=9, last_agent_message=None,
                              error={"message": "You hit your limit.", "codex_error_info": "usage_limit_exceeded"}))
        item = codex.session(self.path)["value"]
        rows = runs.rows_of([{**item, "title": "t", "touched": 9}], item["cwd"], True, 10)
        self.assertEqual([(row["status"], row["answer"]) for row in rows], [("failed", "You hit your limit.")])
        self.write(codex_line("task_started", started_at=20))
        self.assertFalse(codex.session(self.path)["value"]["hasFailed"])

    def test_a_limit_of_another_kind_does_not_replace_the_one_shown(self):
        def count(**limits):
            return codex_line("token_count", info=None, rate_limits=limits)
        self.write(count(limit_id="codex", primary={"used_percent": 40}), count(limit_id="premium", primary={"used_percent": 3}))
        self.assertEqual(codex.session(self.path)["value"]["limits"][0], {"used_percent": 40})

    def test_an_aborted_turn_is_stopped_not_done(self):
        self.write(codex_line("task_started", started_at=5), codex_line("turn_aborted", completed_at=9))
        value = {**codex.session(self.path)["value"], "title": "t", "touched": 9}
        [row] = runs.rows_of([value], value["cwd"], True, 10)
        self.assertEqual((row["status"], row["endedAt"]), ("stopped", 9000))


class AgyLimits(unittest.TestCase):
    """What agy 1.6.1 gives the command of its status line, and the switch that asks for it, in a made-up home folder."""
    NOW = 1_797_000_000
    WEEK = {"gemini-weekly": {"remaining_fraction": 0.8875, "reset_time": "2026-12-27T10:04:17Z", "reset_in_seconds": 603024}}
    RESET = 1_798_365_857

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.user = os.path.join(folder.name, "my ага home")
        self.addCleanup(setattr, agy_limits, "HOME", agy_limits.HOME)
        agy_limits.HOME = os.path.join(self.user, ".gemini", "antigravity-cli")
        os.makedirs(agy_limits.HOME)
        self.settings = os.path.join(agy_limits.HOME, "settings.json")

    def write(self, text):
        with open(self.settings, "w", encoding="utf-8") as file:
            file.write(text)

    def read(self):
        with open(self.settings, encoding="utf-8") as file:
            return json.load(file)

    def test_the_limits_the_plan_and_the_models_window_are_kept_and_nothing_else(self):
        given = {"quota": self.WEEK, "email": "me@example.com", "cwd": "/secret", "plan_tier": "Starter",
                 "model": {"id": "Gemini Helium (High)"}, "context_window": {"context_window_size": 1048576}}
        agy_limits.note(given, self.NOW)
        week = {"pct": 11.25, "resetsAt": self.RESET * 1000, "minutes": 10080, "at": self.NOW * 1000}
        whole = {"limits": [week], "plan": "Starter", "windows": {"gemini-helium-high": 1048576}}
        self.assertEqual(agy_limits.told(), whole)
        agy_limits.note({"agent_state": "initializing"}, self.NOW + 60)  # its first moments: nothing is known yet
        self.assertEqual(agy_limits.told(), whole)

    def test_a_paid_account_has_four_windows_gemini_first_then_those_of_other_models(self):
        left = {"remaining_fraction": 0.5, "reset_time": "2026-12-27T10:04:17Z"}
        unused = {"remaining_fraction": 1, "reset_time": "1970-01-01T00:00:00Z"}
        quota = {"3p-weekly": left, "3p-5h": unused, "gemini-weekly": left, "gemini-5h": left, "gemini-argon-weekly": left}
        self.assertEqual([(limit["minutes"], limit.get("isOther", False), limit["resetsAt"]) for limit in agy_limits.limits_in(quota, self.NOW)],
                         [(300, False, self.RESET * 1000), (10080, False, self.RESET * 1000), (300, True, None), (10080, True, self.RESET * 1000)])

    def test_the_switch_adds_its_line_to_the_settings_and_takes_it_away(self):
        self.write('\ufeff{"theme": "тема"}')
        self.assertEqual(agy_limits.switch(True, "python3"), "on")
        got = self.read()
        self.assertEqual((got["theme"], got["statusLine"]["stack_with_default"]), ("тема", True))
        self.assertTrue(os.path.exists(os.path.join(agy_limits.HOME, agy_limits.SCRIPT)))
        agy_limits.note({"quota": self.WEEK}, self.NOW)
        self.assertEqual(agy_limits.switch(False), "off")
        self.assertEqual((self.read(), os.listdir(agy_limits.HOME)), ({"theme": "тема"}, ["settings.json"]))

    def test_a_status_line_of_the_persons_own_and_broken_settings_stay(self):
        for text in ('{"statusLine": {"type": "command", "command": "~/mine.sh"}}', "{ // a note\n}"):
            self.write(text)
            for word in ("on", "off"):
                try:
                    said = agy_limits.switch(word == "on", "python3")
                except ValueError:
                    said = "failed"
                self.assertEqual(said, "taken" if "mine" in text else "failed")
            with open(self.settings, encoding="utf-8") as file:
                self.assertEqual((file.read(), os.listdir(agy_limits.HOME)), (text, ["settings.json"]))

    def test_the_command_runs_as_agy_runs_it_also_where_the_folder_has_a_space(self):
        python = "python" if os.name == "nt" else "python3"
        if not shutil.which(python):
            self.fail(f"no {python} to run the command with")
        agy_limits.switch(True, python)
        shell = ["cmd", "/c"] if os.name == "nt" else ["sh", "-c"]
        ran = subprocess.run([*shell, self.read()["statusLine"]["command"]], input=json.dumps({"quota": self.WEEK}).encode(),
                             capture_output=True, timeout=20, env={**os.environ, "HOME": self.user, "USERPROFILE": self.user})
        self.assertEqual((ran.returncode, ran.stdout, ran.stderr), (0, b"", b""))
        self.assertEqual([limit["pct"] for limit in agy_limits.told()["limits"]], [11.25])


class AskLimits(unittest.TestCase):
    """The question for limits, put to stand-ins that speak as codex 0.174.0 and agy 1.6.1 do."""
    AGY = """import json, subprocess, sys
left = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"], stdout=subprocess.DEVNULL)
open(sys.argv[1], "w").write(str(left.pid))
bucket = {"id": "gemini-weekly", "window": "weekly", "remaining_fraction": 0.75, "reset_time": "2026-12-27T10:04:17Z"}
print(json.dumps({"command": {"data": {"groups": [{"buckets": [bucket]}]}}}))
"""
    CODEX = """import json, sys
for line in sys.stdin:
    asked = json.loads(line)
    if asked["method"] == "account/rateLimits/read":
        print(json.dumps({"method": "remoteControl/status/changed"}), flush=True)
        windows = {"primary": {"usedPercent": 7, "windowDurationMins": 300, "resetsAt": 50}, "secondary": None}
        print(json.dumps({"id": asked["id"], "result": {"rateLimits": windows}}), flush=True)
    elif "id" in asked:
        print(json.dumps({"id": asked["id"], "result": {}}), flush=True)
"""

    def stand_in(self, text, *more):
        """Asks the stand-in as if it were the tool: its first word is Python, the rest goes before the words of the question."""
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path = os.path.join(folder.name, "tool.py")
        with open(path, "w", encoding="utf-8") as file:
            file.write(text)
        was = ask_limits.Started
        self.addCleanup(setattr, ask_limits, "Started", was)
        ask_limits.Started = lambda program, *words: was(program, path, *more, *words)
        return folder.name

    def test_agy_is_asked_and_what_it_leaves_running_is_stopped(self):
        left = os.path.join(tempfile.mkdtemp(), "pid")
        self.addCleanup(shutil.rmtree, os.path.dirname(left))
        self.stand_in(self.AGY, left)
        self.assertEqual([(limit["pct"], limit["minutes"], limit["resetsAt"]) for limit in ask_limits.ask_agy(sys.executable)],
                         [(25, 10080, 1_798_365_857_000)])
        with open(left, encoding="utf-8") as file:
            number = int(file.read())
        for _ in range(50):
            if not is_alive(number):
                return
            time.sleep(0.1)
        self.fail("the program it started still runs")

    def test_codex_is_asked_past_its_other_messages(self):
        self.stand_in(self.CODEX)
        self.assertEqual([(limit["pct"], limit["minutes"], limit["resetsAt"]) for limit in ask_limits.ask_codex(sys.executable)],
                         [(7, 300, 50_000)])

    def test_a_tool_that_fails_keeps_its_last_answer_and_one_that_is_missing_is_not_named(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        for owner, name in ((asked, "KEPT"), (ask_limits, "found"), (ask_limits, "ask_codex")):
            self.addCleanup(setattr, owner, name, getattr(owner, name))
        asked.KEPT = os.path.join(folder.name, "asked.json")
        limit = {"pct": 5, "resetsAt": None, "minutes": 300, "at": int(time.time() * 1000)}
        ask_limits.found = lambda name: name if name == "codex" else None
        ask_limits.ask_codex = lambda program: [limit]
        self.assertEqual(ask_limits.ask_all(), {"codex": [limit]})
        ask_limits.ask_codex = lambda program: 1 / 0
        self.assertEqual(ask_limits.ask_all(), {"codex": None})
        self.assertEqual(asked.kept("codex", time.time()), [limit])


def is_alive(number):
    if os.name == "nt":
        listed = subprocess.run(["tasklist", "/FI", f"PID eq {number}", "/NH"], capture_output=True, text=True).stdout
        return str(number) in listed
    ran = subprocess.run(["ps", "-o", "stat=", "-p", str(number)], capture_output=True, text=True).stdout.strip()
    return bool(ran) and not ran.startswith("Z")


class GeminiReading(unittest.TestCase):
    """The records of Antigravity CLI 1.6.1, made up in a temporary folder."""
    NOW = 1_797_000_000
    NEVER = "0001-01-01 00:00:00+00:00"

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        was = gemini.HOME
        self.addCleanup(setattr, gemini, "HOME", was)
        gemini.HOME = os.path.join(folder.name, "ага home #1")  # a person's folder may have any name
        self.addCleanup(setattr, agy_limits, "HOME", agy_limits.HOME)
        agy_limits.HOME = gemini.HOME
        self.addCleanup(setattr, asked, "KEPT", asked.KEPT)
        asked.KEPT = os.path.join(folder.name, "asked.json")
        self.root = os.path.join(folder.name, "my proj")
        os.makedirs(os.path.join(gemini.HOME, "conversations"))
        self.summaries = os.path.join(gemini.HOME, "conversation_summaries.db")
        self.sql(f"create table conversation_summaries ({', '.join(gemini.COLUMNS)})")

    def sql(self, text, values=()):
        records = sqlite3.connect(self.summaries)
        records.execute(text, values)
        records.commit()
        records.close()
        os.utime(self.summaries, (self.NOW, self.NOW))

    def day(self, at, between=" "):
        return time.strftime(f"%Y-%m-%d{between}%H:%M:%S", time.gmtime(at))

    def talk(self, name, steps, status=gemini.IDLE, ended=None, parent="", agent="", folder=None, touched=None):
        uri = "file:///" + (folder or self.root).replace(os.sep, "/").lstrip("/").replace(" ", "%20")
        ended_at = self.day(ended) + ".3385681+00:00" if ended else self.NEVER
        self.sql("insert into conversation_summaries values (?,?,?,?,?,?,?,?,?)",
                 (name, parent, "", "", agent, status, json.dumps([uri]), ended_at, self.NEVER))
        transcript = gemini.transcript_of(name)
        os.makedirs(os.path.dirname(transcript))
        with open(transcript, "w", encoding="utf-8") as file:
            file.write("".join(json.dumps(step) + "\n" for step in steps))
        record = os.path.join(gemini.HOME, "conversations", name + ".db")
        open(record, "w").close()
        for path in (transcript, record):
            os.utime(path, (touched or self.NOW,) * 2)

    def asked(self, at, text):
        return {"type": "USER_INPUT", "source": "USER_EXPLICIT", "created_at": self.day(at, "T") + "Z",
                "content": f"<USER_REQUEST>\n{text}\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nnoise\n</ADDITIONAL_METADATA>"}

    def reply(self, at, text="", calls=(), tokens=(100, 50, 5)):
        fresh, cached, out = tokens
        return {"type": "PLANNER_RESPONSE", "source": "MODEL", "status": "DONE", "created_at": self.day(at, "T") + "Z",
                "model": "gemini-helium-high", "input_tokens": fresh, "cache_read_tokens": cached, "output_tokens": out,
                "content": text, "tool_calls": [{"name": name, "args": args} for name, args in calls]}

    def result(self, at, status="DONE"):
        return {"type": "GENERIC", "source": "MODEL", "status": status, "created_at": self.day(at, "T") + "Z", "content": "…"}

    def read(self, is_running=False):
        got = gemini.reading(self.root, is_running, now=self.NOW)
        return got and {row["id"]: row for row in got["runs"]}

    def test_a_finished_run_has_its_task_tokens_actions_and_answer(self):
        calls = [("read_file", {"Path": json.dumps("C:\\code\\lamp\\a.txt")}), ("run_command", {"CommandLine": json.dumps("npm test")})]
        self.talk("a", [self.asked(self.NOW - 60, "Check\nthe lamps"), self.reply(self.NOW - 50, calls=calls), self.result(self.NOW - 49),
                        self.result(self.NOW - 48, "ERROR"), self.reply(self.NOW - 40, "**All** good, see [a.txt](file:///C:/code/lamp/a.txt)", tokens=(10, 150, 7))], ended=self.NOW - 30)
        got = self.read()["a"]
        self.assertEqual((got["title"], got["status"], got["answer"], got["model"]), ("Check the lamps", "done", "All good, see a.txt", "gemini-helium-high"))
        self.assertEqual((got["startedAt"], got["endedAt"]), ((self.NOW - 60) * 1000, (self.NOW - 30) * 1000))
        self.assertEqual([got[key] for key in ("ctx", "sent", "cached", "out")], [167, 310, 200, 12])
        self.assertEqual([(tool["text"], tool["isError"]) for tool in got["tools"]],
                         [("read_file → lamp/a.txt", False), ("run_command → npm test", True)])

    def test_an_open_run_runs_only_while_agy_does(self):
        self.talk("a", [self.asked(self.NOW - 60, "Check")], status="CASCADE_RUN_STATUS_RUNNING")
        self.assertEqual([self.read(is_running)["a"]["status"] for is_running in (True, False)], ["running", "stopped"])
        self.assertEqual(self.read(True)["a"]["startedAt"], (self.NOW - 60) * 1000)

    def test_a_subagent_stands_under_its_run_by_its_kind_and_task(self):
        order = {"type": "SYSTEM_MESSAGE", "source": "SYSTEM", "created_at": self.day(self.NOW - 50, "T") + "Z",
                 "content": "note\n<SYSTEM_MESSAGE>\n[Message] sender=a priority=HIGH content=Count the lamps\n</SYSTEM_MESSAGE>"}
        self.talk("a", [self.asked(self.NOW - 60, "Check")], ended=self.NOW - 30)
        self.talk("b", [order, self.reply(self.NOW - 45, "7")], ended=self.NOW - 40, parent="a", agent="research", folder=self.root + " elsewhere")
        got = self.read()["b"]
        self.assertEqual((got["parent"], got["title"], got["startedAt"]), ("a", "research: Count the lamps", (self.NOW - 50) * 1000))

    def test_other_projects_old_runs_and_broken_records_are_left_out(self):
        steps = [self.asked(self.NOW - 60, "Check")]
        self.talk("other", steps, ended=self.NOW - 30, folder=self.root + "-2")
        self.assertIsNone(self.read())
        self.talk("old", steps, ended=self.NOW - 9000, touched=self.NOW - 9000)
        self.talk("broken", [{"type": "USER_INPUT"}], ended=self.NOW - 30)
        self.talk("good", steps, ended=self.NOW - 30)
        self.assertEqual(list(self.read()), ["good"])

    def test_reading_leaves_no_files_behind(self):
        records = sqlite3.connect(self.summaries)
        records.execute("pragma journal_mode=wal")
        records.close()
        self.talk("a", [self.asked(self.NOW - 60, "Check")], ended=self.NOW - 30)
        before = sorted(os.listdir(gemini.HOME))
        self.assertEqual(list(self.read()), ["a"])
        self.assertEqual(sorted(os.listdir(gemini.HOME)), before)

    def test_what_agy_has_not_yet_moved_out_of_its_log_is_read(self):
        writer = sqlite3.connect(self.summaries)
        self.addCleanup(writer.close)
        writer.execute("pragma journal_mode=wal")
        writer.execute("select * from conversation_summaries").fetchall()  # from here on the log stays while this one is open
        self.talk("a", [self.asked(self.NOW - 60, "Check")], ended=self.NOW - 30)
        self.assertGreater(os.path.getsize(self.summaries + "-wal"), 0)
        self.assertEqual(list(self.read()), ["a"])

    def test_a_text_that_is_cut_says_so(self):
        self.talk("a", [self.asked(self.NOW - 60, "lamp " * 200)], ended=self.NOW - 30)
        title = self.read()["a"]["title"]
        self.assertEqual((len(title), title[-1]), (runs.TITLE_CHARS, "…"))

    def test_limits_make_a_section_without_any_run_until_they_are_a_week_old(self):
        agy_limits.note({"quota": {"gemini-weekly": {"remaining_fraction": 0.5}}}, self.NOW - 3600)
        got = gemini.reading(self.root, False, now=self.NOW)
        self.assertEqual(([limit["pct"] for limit in got["limits"]], got["runs"]), ([50], []))
        self.assertIsNone(gemini.reading(self.root, False, now=self.NOW + 7 * 86_400))

    def test_tokens_of_agy_are_those_of_the_turns_since_the_session_began_read_on_where_they_grow(self):
        self.talk("a", [self.asked(self.NOW - 900, "Old"), self.reply(self.NOW - 890), self.asked(self.NOW - 60, "New"), self.reply(self.NOW - 50)])
        self.talk("b", [self.asked(self.NOW - 60, "Elsewhere"), self.reply(self.NOW - 50)], folder=self.root + "-2")
        state = {}
        one = {"model": "gemini-helium-high", "sent": 150, "cached": 50, "out": 5}
        self.assertEqual(gemini.spent(self.root, state, self.NOW - 100), [one])
        self.assertEqual(gemini.spent(self.root, state, self.NOW - 1000), [{**one, "sent": 300, "cached": 100, "out": 10}])
        self.assertNotIn("New", json.dumps(state))
        with open(gemini.transcript_of("a"), "a", encoding="utf-8") as file:
            file.write(json.dumps(self.reply(self.NOW - 40)) + "\n" + json.dumps(self.reply(self.NOW - 30)))  # the last is still being written
        os.utime(gemini.transcript_of("a"), (self.NOW, self.NOW))
        self.assertEqual(gemini.spent(self.root, state, self.NOW - 100), [{**one, "sent": 300, "cached": 100, "out": 10}])
        self.assertEqual(gemini.spent(self.root, state, self.NOW + 1), [])

    def test_installed_agy_is_there_without_limits_and_runs(self):
        self.assertIsNone(gemini.reading(self.root, False, now=self.NOW))
        self.assertEqual(gemini.reading(self.root, False, now=self.NOW, is_installed=True), {"plan": "", "limits": [], "runs": []})

    def test_the_limits_reported_last_are_shown_asked_for_or_not(self):
        def shown():
            return gemini.reading(self.root, False, now=self.NOW)["limits"][0]["pct"]
        agy_limits.note({"quota": {"gemini-weekly": {"remaining_fraction": 0.5}}}, self.NOW - 3600)
        with open(asked.KEPT, "w", encoding="utf-8") as file:
            json.dump({"gemini": [{"pct": 60, "resetsAt": None, "minutes": 10080, "at": (self.NOW - 60) * 1000}]}, file)
        self.assertEqual(shown(), 60)
        agy_limits.note({"quota": {"gemini-weekly": {"remaining_fraction": 0.3}}}, self.NOW - 5)
        self.assertEqual(shown(), 70)

    def test_a_run_has_the_window_agy_told_for_its_model(self):
        agy_limits.note({"model": {"id": "Gemini Helium (High)"}, "context_window": {"context_window_size": 1000}}, self.NOW)
        self.talk("a", [self.asked(self.NOW - 60, "Check"), self.reply(self.NOW - 50)], ended=self.NOW - 30)
        self.assertEqual(self.read()["a"]["window"], 1000)

    def test_without_agy_there_is_no_section(self):
        gemini.HOME = os.path.join(self.root, "none")
        self.assertIsNone(self.read())


class TerminalFont(unittest.TestCase):
    SETTINGS = """{
      // a comment with "quotes" and https://example.com
      "profiles": { "defaults": %s, "list": [
        { "guid": "{AAAA}", "name": "a // name", },
        { "guid": "{bbbb}", "font": { "face": "JetBrainsMono NF" } },
        { "guid": "{cccc}", "source": "Some.App" }, { "guid": "{dddd}", "source": "Git" }, /* the last */
      ] },
    }"""

    def has_icons(self, defaults="{}", preview=None, **env):
        with tempfile.TemporaryDirectory() as tmp:
            written = {os.path.join("Microsoft", "Windows Terminal"): self.SETTINGS % defaults}
            if preview:
                written[os.path.join("Packages", "Microsoft.WindowsTerminalPreview_x", "LocalState")] = preview
            for folder, text in written.items():
                os.makedirs(os.path.join(tmp, folder))
                with open(os.path.join(tmp, folder, "settings.json"), "w", encoding="utf-8") as file:
                    file.write(text)
            return terminal.has_icons({"LOCALAPPDATA": tmp, "WT_PROFILE_ID": "{aaaa}", **env})

    def test_the_default_font_and_those_of_windows_have_none(self):
        self.assertIs(self.has_icons(), False)
        self.assertIs(self.has_icons('{ "font": { "face": "Consolas" } }'), False)
        self.assertIs(self.has_icons('{ "fontFace": "Cascadia Code, Consolas" }'), False)
        self.assertIs(self.has_icons(WT_PROFILE_ID="{dddd}"), False)

    def test_a_profile_made_for_one_command_has_the_font_of_all(self):
        self.assertIs(self.has_icons(WT_PROFILE_ID="{eeee}"), False)
        self.assertIsNone(self.has_icons('{ "font": { "face": "Hack NF" } }', WT_PROFILE_ID="{eeee}"))

    def test_of_two_windows_terminals_the_one_that_lists_the_profile_is_meant(self):
        preview = '{ "profiles": { "defaults": { "font": { "face": "Hack NF" } }, "list": [{ "guid": "{ffff}" }] } }'
        self.assertIs(self.has_icons(preview=preview), False)
        self.assertIsNone(self.has_icons(preview=preview, WT_PROFILE_ID="{ffff}"))
        self.assertIsNone(self.has_icons(preview=preview, WT_PROFILE_ID="{eeee}"))

    def test_of_any_other_font_nothing_is_claimed(self):
        self.assertIsNone(self.has_icons('{ "font": { "face": "Cascadia Mono NF" } }'))
        self.assertIsNone(self.has_icons('{ "font": { "face": "Consolas, Symbols Nerd Font" } }'))
        self.assertIsNone(self.has_icons(WT_PROFILE_ID="{bbbb}"))

    def test_nothing_is_known_outside_windows_terminal_or_without_its_settings(self):
        self.assertIsNone(self.has_icons(WT_PROFILE_ID=""))
        self.assertIsNone(self.has_icons(WT_PROFILE_ID="{cccc}"))
        self.assertIsNone(self.has_icons(TERM_PROGRAM="vscode"))
        self.assertRaises(ValueError, self.has_icons, "{ broken")  # machine.py takes a failed reading as nothing known
        self.assertIsNone(terminal.has_icons({"WT_PROFILE_ID": "{aaaa}"}))


class StateFile(unittest.TestCase):
    def setUp(self):
        for name in ("STATE_FILE", "OLD_STATE"):
            self.addCleanup(setattr, computer, name, getattr(computer, name))
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.old = os.path.join(folder.name, "temp")
        os.mkdir(self.old)
        self.folder = os.path.join(folder.name, "caches", "wavedeck")
        computer.STATE_FILE, computer.OLD_STATE = os.path.join(self.folder, "state.json"), os.path.join(self.old, "wavedeck-me")

    def write(self, *path, text="{}"):
        with open(os.path.join(*path), "w", encoding="utf-8") as file:
            file.write(text)

    def test_it_is_in_the_persons_own_folder(self):
        home = os.path.expanduser("~")
        own = {"win32": os.path.join(home, "AppData", "Local"), "darwin": os.path.join(home, "Library", "Caches")}
        was = {name: os.environ.pop(name, None) for name in ("LOCALAPPDATA", "XDG_CACHE_HOME")}
        self.addCleanup(os.environ.update, {name: value for name, value in was.items() if value})
        self.assertEqual(os.path.normpath(computer._caches()), own.get(sys.platform, os.path.join(home, ".cache")))

    @unittest.skipIf(os.name == "nt", "Windows has no such modes: the next test is for it")
    def test_only_the_person_may_open_it(self):
        computer.save_state({"a": 1})
        os.chmod(self.folder, 0o755)  # as one made by hand may be
        computer.save_state({"a": 2})
        self.assertEqual([stat.S_IMODE(os.stat(path).st_mode) for path in (self.folder, computer.STATE_FILE)], [0o700, 0o600])
        self.assertEqual(computer.load_state(), {"a": 2})

    @unittest.skipUnless(os.name == "nt", "Access lists are of Windows")
    def test_on_windows_only_the_person_the_system_and_administrators_may_open_it(self):
        parent = os.path.dirname(self.folder)
        os.mkdir(parent)
        subprocess.run(["icacls", parent, "/grant", "*S-1-1-0:(OI)(CI)F"], check=True, capture_output=True)  # everyone, handed down
        self.write(parent, "open.json")
        computer.save_state({"a": 1})
        sddl = {path: self.sddl(path) for path in (os.path.join(parent, "open.json"), self.folder, computer.STATE_FILE)}
        who = {path: set(re.findall(r";;;([^)]+)\)", text)) for path, text in sddl.items()}
        self.assertIn("WD", who[os.path.join(parent, "open.json")])  # else the test shows nothing
        for path in (self.folder, computer.STATE_FILE):
            self.assertEqual(who[path], {"SY", "BA", computer._sid()}, sddl[path])
        self.assertEqual(computer.load_state(), {"a": 1})

    def sddl(self, path):
        """The rights as Windows writes them, with short names for the groups every Windows has."""
        # Started from PowerShell 7, as on GitHub, the older one would look for Get-Acl among the modules of the newer and fail.
        env = {name: value for name, value in os.environ.items() if name.upper() != "PSMODULEPATH"}
        done = subprocess.run(["powershell", "-NoProfile", "-Command", "(Get-Acl -LiteralPath $env:ASKED).GetSecurityDescriptorSddlForm('Access')"],
                              capture_output=True, text=True, timeout=60, check=True, env={**env, "ASKED": path})
        return done.stdout.strip()

    def test_the_old_open_cache_is_removed_and_the_limits_asked_for_stay(self):
        for name in ("wavedeck-me.json", "wavedeck-me.json.123", "wavedeck-me-limits.json", "wavedeck-me.json.txt", "wavedeck-other.json"):
            self.write(self.old, name, text='{"codex": []}')
        computer.save_state({"a": 1})
        self.assertEqual(sorted(os.listdir(self.old)), ["wavedeck-me.json.txt", "wavedeck-other.json"])
        self.assertEqual(sorted(os.listdir(self.folder)), ["state-limits.json", "state.json"])

    def test_what_a_stopped_script_left_is_removed(self):
        computer.save_state({"a": 1})
        for name, age in (("state.json.1", 3600), ("state.json.2", 0)):  # the second may be of another session, right now
            self.write(self.folder, name)
            os.utime(os.path.join(self.folder, name), (time.time() - age,) * 2)
        computer.save_state({"a": 2})
        self.assertEqual(sorted(os.listdir(self.folder)), ["state.json", "state.json.2"])

    def test_nothing_is_left_where_the_file_cannot_be_replaced(self):
        computer.save_state({"a": 1})
        os.remove(computer.STATE_FILE)
        os.mkdir(computer.STATE_FILE)
        computer.save_state({"a": 2})
        self.assertEqual(os.listdir(self.folder), ["state.json"])


class WholeScript(unittest.TestCase):
    def test_real_run_has_every_key(self):
        with tempfile.TemporaryDirectory() as tmp:
            got = machine(tmp)
        self.assertEqual(set(got), KEYS)
        self.assertIsNone(got["error"])
        self.assertGreater(got["ram"][1], 1024 ** 3)
        self.assertTrue(0 <= got["ram"][0] <= got["ram"][1])
        self.assertTrue(0 <= got["cpu"] <= 100)
        self.assertGreaterEqual(got["threads"], 1)
        self.assertGreater(len(got["disks"]), 0)
        self.assertTrue(all(set(d) == {"letter", "free", "total"} for d in got["disks"]))
        self.assertGreater(len(got["top"]), 0)
        self.assertTrue(all(set(t) == {"name", "count", "bytes"} for t in got["top"]))
        self.assertIsNone(got["unity"])
        self.assertEqual(set(got["place"]), PLACE_KEYS)
        self.assertTrue(got["gpu"] is None or set(got["gpu"]) == {"pct", "temp", "watts", "vram"})

    def test_without_git_the_place_still_has_root_and_folder(self):
        with tempfile.TemporaryDirectory() as tmp, tempfile.TemporaryDirectory() as empty:
            got = machine(tmp, {**os.environ, "PATH": empty})
            place = got["place"]
            self.assertEqual(set(place), PLACE_KEYS)
            self.assertTrue(os.path.samefile(place["root"], tmp))
            self.assertEqual(place["folder"], os.path.basename(place["root"]))
            self.assertEqual((place["branch"], place["changed"], place["ahead"]), ("", None, None))
            self.assertIsNone(got["error"])

    def test_unity_is_read_only_when_asked_for(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, "ProjectSettings"))
            with open(os.path.join(tmp, "ProjectSettings", "ProjectVersion.txt"), "w", encoding="utf-8") as file:
                file.write("m_EditorVersion: 6000.0.1f1\n")
            self.assertIsNone(machine(tmp)["unity"])
            self.assertEqual(machine(tmp, options=["--unity"])["unity"]["version"], "6000.0.1f1")

    def test_options_by_hand(self):
        import machine
        got = machine.options_of(["--codex-logs", "Logs/Codex", "--unity"])
        self.assertEqual((got.unity, got.codex_logs), (True, "Logs/Codex"))
        got = machine.options_of(["--codex-logs=a b"])
        self.assertEqual((got.unity, got.codex_logs), (False, "a b"))
        got = machine.options_of(["--since", "1797000000999"])
        self.assertEqual(got.since, 1_797_000_000)
        got = machine.options_of([])
        self.assertEqual((got.unity, got.codex_logs, got.since), (False, "", 0))

    def test_the_card_is_read_once_while_its_reading_is_fresh(self):
        import machine
        reads, was = [], computer.gpu
        computer.gpu = lambda: reads.append(1) or {"pct": len(reads), "temp": 40, "watts": 0, "vram": (1, 2)}
        try:
            state = {}
            first = machine.gpu(state)
            self.assertEqual((machine.gpu(state), len(reads)), (first, 1))
            state["gpu"]["at"] -= machine.GPU_KEEP
            self.assertEqual((machine.gpu(state)["pct"], len(reads)), (2, 2))
            state["gpu"]["at"] += 3600  # a clock set back: the held reading is not trusted
            self.assertEqual((machine.gpu(state)["pct"], len(reads)), (3, 3))
            computer.gpu = lambda: reads.append(1) or 1 / 0
            state["gpu"]["at"] -= machine.GPU_KEEP
            self.assertIsNone(machine.gpu(state))
            self.assertEqual((machine.gpu(state), len(reads)), (None, 4))  # no card is held too
        finally:
            computer.gpu = was

    def test_runs_without_site(self):
        done = subprocess.run([sys.executable, "-S", os.path.join(HOOKS, "machine.py")], capture_output=True, text=True, timeout=60)
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIsNone(json.loads(done.stdout)["error"])

    def test_a_crash_still_prints_json_with_error(self):
        code = ("import sys, json; sys.path.insert(0, sys.argv[1]); import machine; "
                "sys.argv[1:] = []; machine.collect = lambda options: 1 / 0; machine.main()")
        done = run(["-c", code, HOOKS])
        got = json.loads(done.stdout)
        self.assertEqual(set(got), KEYS)
        self.assertEqual((got["disks"], got["top"]), ([], []))
        self.assertTrue(got["error"].startswith("ZeroDivisionError"), got["error"])


class Portability(unittest.TestCase):
    def test_every_module_imports_without_windows_names(self):
        code = r"""
import sys, os, ctypes, subprocess, tempfile, shutil, json, glob, socket, struct, re, getpass
from datetime import datetime
sys.platform, os.name = sys.argv[2], "posix"
if hasattr(ctypes, "windll"):
    del ctypes.windll
if hasattr(ctypes, "WINFUNCTYPE"):
    del ctypes.WINFUNCTYPE
if hasattr(subprocess, "CREATE_NO_WINDOW"):
    del subprocess.CREATE_NO_WINDOW
sys.modules["ctypes.wintypes"] = None
sys.path.insert(0, sys.argv[1])
import computer, machine, unity, codex
assert not computer.WINDOWS and not unity.WINDOWS
assert computer.MAC == (sys.argv[2] == "darwin")
assert computer.NO_WINDOW == 0
print("ok")
"""
        for system in ("linux", "darwin"):
            done = run(["-c", code, HOOKS, system])
            self.assertEqual((done.returncode, done.stdout.strip()), (0, "ok"), f"{system}: {done.stderr}")


if __name__ == "__main__":
    unittest.main()
