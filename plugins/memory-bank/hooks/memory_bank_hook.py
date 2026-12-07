"""Codex Stop hook that reminds users when their project memory bank is stale."""

import json
import os
import stat
import subprocess
import sys
from itertools import chain
from pathlib import Path


EXCLUDED_DIRS = {
    ".git",
    ".claude",
    ".codex",
    ".cache",
    ".next",
    "build",
    "dist",
    "memory-bank",
    "node_modules",
}
MAX_REPORTED_FILES = 5


def git(cwd, *args):
    return subprocess.run(
        ["git", "-C", str(cwd), *args],
        capture_output=True,
        timeout=2,
        check=True,
    ).stdout


def project_root(cwd):
    """Return the directory to scan and whether it is a Git root."""
    candidate = Path(cwd or os.getcwd()).expanduser()
    try:
        candidate = candidate.resolve(strict=True)
    except OSError:
        return Path.cwd().resolve(), False
    if not candidate.is_dir():
        candidate = candidate.parent

    try:
        top = git(candidate, "rev-parse", "--show-toplevel")
        root = Path(os.fsdecode(top.rstrip(b"\r\n"))).resolve(strict=True)
        if candidate.is_relative_to(root):
            return root, True
    except (OSError, subprocess.SubprocessError):
        pass
    return candidate, False


def walk_markdown_mtimes(directory):
    """Yield mtimes for regular Markdown files, without following symlinks."""
    for current, dirnames, filenames in os.walk(directory, followlinks=False):
        current_path = Path(current)
        dirnames[:] = sorted(
            name
            for name in dirnames
            if not (current_path / name).is_symlink()
        )
        for filename in filenames:
            if not filename.endswith(".md"):
                continue
            path = current_path / filename
            try:
                info = path.stat(follow_symlinks=False)
            except OSError:
                continue
            if stat.S_ISREG(info.st_mode):
                yield info.st_mtime


def latest_memory_bank_mtime(root):
    directory = root / "memory-bank"
    if not directory.is_dir() or directory.is_symlink():
        return None
    return max(walk_markdown_mtimes(directory), default=None)


def working_tree_files(root):
    for current, dirnames, filenames in os.walk(root, topdown=True, followlinks=False):
        current_path = Path(current)
        dirnames[:] = sorted(
            name
            for name in dirnames
            if name not in EXCLUDED_DIRS and not (current_path / name).is_symlink()
        )
        for filename in filenames:
            yield (current_path / filename).relative_to(root)


def git_changes(root):
    status = git(root, "status", "--porcelain=v1", "--no-renames", "--untracked-files=all", "-z")
    entries = [(entry[:2], Path(os.fsdecode(entry[3:]))) for entry in status.split(b"\0") if entry]
    local = [path for _, path in entries]
    # A local update to the bank takes precedence over its committed version.
    bank_edited = any(
        path.parts[0] == "memory-bank" and path.suffix == ".md" and (root / path).is_file()
        for path in local
    )
    committed = set()
    deleted = set()
    if not bank_edited:
        # A missing file has no mtime. A local Markdown update acknowledges
        # pending deletions as well as changes from earlier commits.
        deleted = {path for status_code, path in entries if b"D" in status_code}
        # Compare with the last update on this branch, even in a fresh checkout.
        try:
            revision = git(root, "log", "-1", "--format=%H", "--", "memory-bank/").strip()
        except subprocess.CalledProcessError:
            revision = b""  # An unborn branch has no history to compare.
        if revision:
            names = git(root, "diff", "--name-only", "--no-renames", "-z", revision.decode("ascii"), "HEAD", "--")
            committed = {Path(os.fsdecode(name)) for name in names.split(b"\0") if name}
    return local, committed, deleted


def newer_project_files(root, memory_bank_mtime, is_git):
    local, committed, deleted = git_changes(root) if is_git else (working_tree_files(root), set(), set())
    found = []
    seen = set()
    for relative in chain(local, sorted(committed)):
        if relative in seen:
            continue
        seen.add(relative)
        if any(part in EXCLUDED_DIRS for part in relative.parts[:-1]):
            continue
        path = root / relative
        try:
            info = path.stat(follow_symlinks=False)
            if not stat.S_ISREG(info.st_mode) or path.resolve(strict=True) != path:
                continue
            changed = relative in committed or info.st_mtime > memory_bank_mtime
        except FileNotFoundError:
            changed = relative in deleted or relative in committed
        except (OSError, RuntimeError):
            continue
        if changed:
            found.append(relative.as_posix())
            if len(found) == MAX_REPORTED_FILES:
                break
    return found


def evaluate(payload):
    if payload.get("hook_event_name") not in (None, "Stop"):
        return {}
    if payload.get("stop_hook_active") is True:
        return {}

    root, is_git = project_root(payload.get("cwd"))
    memory_bank_mtime = latest_memory_bank_mtime(root)
    if memory_bank_mtime is None:
        return {}

    files = newer_project_files(root, memory_bank_mtime, is_git)
    if not files:
        return {}

    files_list = ", ".join(files)
    reason = (
        "Before finishing, update the memory bank to capture recent work.\n\n"
        f"Files changed since the last memory bank update: {files_list}\n\n"
        "Please update:\n"
        "- memory-bank/activeContext.md: current focus, recent changes, and next steps\n"
        "- memory-bank/progress.md: what was completed, what remains, and known issues\n\n"
        "Once updated, you can stop."
    )
    return {"decision": "block", "reason": reason}


def main():
    try:
        payload = json.load(sys.stdin)
        if not isinstance(payload, dict):
            raise ValueError("hook input must be a JSON object")
        result = evaluate(payload)
    except (OSError, ValueError, TypeError, subprocess.SubprocessError) as error:
        print(f"Memory Bank hook skipped: {type(error).__name__}", file=sys.stderr)
        result = {}
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
