import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


HOOK = Path(__file__).resolve().parents[1] / "plugins/memory-bank/hooks/memory_bank_hook.py"


class MemoryBankTest(unittest.TestCase):
    def setUp(self):
        project = tempfile.TemporaryDirectory(prefix="memory-bank-test-")
        self.addCleanup(project.cleanup)
        self.root = Path(project.name)
        self.git("init", "--quiet")
        self.write(".gitignore", "scratch.txt\n", 1)
        self.write("main.txt", "Committed source\n", 3)
        self.write("memory-bank/activeContext.md", "Current context\n", 2)
        self.commit("Record source and memory bank together")

    def git(self, *args):
        return subprocess.run(
            ["git", "-C", str(self.root), *args],
            check=True,
            capture_output=True,
        )

    def commit(self, message):
        self.git("add", "--all")
        self.git("-c", "user.name=Memory Bank Test", "-c", "user.email=test@example.com",
                 "commit", "-qm", message)

    def write(self, name, content, mtime):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        os.utime(path, (mtime, mtime))

    def stop(self, **fields):
        result = subprocess.run(
            [sys.executable, str(HOOK)],
            input=json.dumps({"cwd": str(self.root), "hook_event_name": "Stop", **fields}),
            text=True,
            capture_output=True,
            check=True,
        )
        self.assertEqual(result.stderr, "")
        return json.loads(result.stdout)

    def test_checkout_timestamps_and_ignored_files_do_not_trigger_a_reminder(self):
        self.write("scratch.txt", "Ignored scratch output\n", 4)
        self.assertEqual(self.stop(), {})

    def test_reminds_for_local_and_committed_changes_until_memory_is_updated(self):
        self.write("main.txt", "Updated source\n", 4)
        self.assertIn("main.txt", self.stop()["reason"])
        self.assertEqual(self.stop(stop_hook_active=True), {})

        self.commit("Change source")
        self.assertIn("main.txt", self.stop()["reason"])
        self.write("memory-bank/activeContext.md", "Updated context\n", 5)
        self.assertEqual(self.stop(), {})

    def test_agent_state_directories_do_not_trigger_a_reminder(self):
        self.write(".codex/config.toml", "[features]\n", 4)
        self.write(".claude/settings.json", "{}\n", 4)
        self.assertEqual(self.stop(), {})

    def test_reminds_for_working_tree_staged_and_committed_deletions(self):
        (self.root / "main.txt").unlink()
        self.assertIn("main.txt", self.stop()["reason"])

        self.git("add", "--update")
        self.assertIn("main.txt", self.stop()["reason"])

        self.commit("Remove main.txt")
        self.assertIn("main.txt", self.stop()["reason"])
        self.write("memory-bank/activeContext.md", "Recorded removal\n", 5)
        self.assertEqual(self.stop(), {})

    def test_local_bank_update_acknowledges_pending_deletion(self):
        self.git("rm", "main.txt")
        self.write("memory-bank/activeContext.md", "Recorded removal\n", 5)
        self.assertEqual(self.stop(), {})

    def test_reminds_for_new_files_before_the_first_commit(self):
        self.git("checkout", "--orphan", "new-project")
        self.git("add", "--all")
        self.write("script.py", "print(1)\n", 4)
        self.assertIn("script.py", self.stop()["reason"])


if __name__ == "__main__":
    unittest.main()
