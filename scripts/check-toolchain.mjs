import { spawnSync } from "node:child_process";

if (Number(process.versions.node.split(".")[0]) < 22) {
  console.error("Node.js 22 or newer is required; found " + process.version + ".");
  process.exit(1);
}

const python = process.platform === "win32" ? "python" : "python3";
const result = spawnSync(python, ["--version"], {
  encoding: "utf8",
  timeout: 5000,
  windowsHide: true,
});
if (result.status !== 0 || !/^Python 3\./m.test(result.stdout + result.stderr)) {
  console.error("Python 3 is required for the repository's Python tests. Make " + python + " available on PATH.");
  process.exitCode = 1;
}
