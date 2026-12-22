import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const test = spawn(process.execPath, [resolve(root, "packages/model-gateway/tests/smoke.test.mjs")], { stdio: "inherit" });
const exitCode = await new Promise((resolveExit) => test.on("exit", (code, signal) => resolveExit(code ?? (signal ? 1 : 0))));
process.exit(exitCode);
