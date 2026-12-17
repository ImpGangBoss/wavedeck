"""Tests of the data readers in hooks/*.py (run: python tests/readers.py). Standard library only."""
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
HOOKS = os.path.abspath(os.path.join(ROOT, "hooks"))
sys.path.insert(0, HOOKS)
import codex  # noqa: E402
import computer  # noqa: E402
import unity  # noqa: E402

KEYS = {"ram", "commit", "cpu", "threads", "gpu", "disks", "top", "place", "unity", "codex", "error"}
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
        self.assertRegex(os.path.basename(computer.STATE_FILE), r"^wavedeck-[\w.-]+\.json$")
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


class CodexReading(unittest.TestCase):
    def test_no_codex_home_gives_none(self):
        with tempfile.TemporaryDirectory() as tmp:
            code = ("import sys; sys.path.insert(0, sys.argv[1]); import codex; "
                    "print(codex.reading(sys.argv[2], {}, False), codex.names(''))")
            env = {**os.environ, "CODEX_HOME": os.path.join(tmp, "none")}
            done = run(["-c", code, HOOKS, tmp], env=env)
        self.assertEqual((done.returncode, done.stdout.strip()), (0, "None {}"), done.stderr)


    def test_a_launchers_logs_give_runs_their_names(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, "review-1"))
            with open(os.path.join(tmp, "review-1", "out.log"), "w", encoding="utf-8") as file:
                file.write("model: some\nsession id: abc-1\n")
            self.assertEqual(codex.names(tmp), {"abc-1": "review-1"})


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
        got = machine.options_of([])
        self.assertEqual((got.unity, got.codex_logs), (False, ""))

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
