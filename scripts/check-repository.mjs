import { access, readFile } from "node:fs/promises";

const required = ["README.md", "AGENTS.md", "LICENSE", "package.json"];
for (const file of required) await access(file);
const pkg = JSON.parse(await readFile("package.json", "utf8"));
if (pkg.name !== "agentoria" || pkg.license !== "MIT") process.exitCode = 1;
console.log(`Agentoria repository check passed (${required.length} files).`);
