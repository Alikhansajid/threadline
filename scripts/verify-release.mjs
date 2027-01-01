// Run all local checks even after a failure. This command never deploys.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

const root = fileURLToPath(new URL("../", import.meta.url));
const results = [];
function check(name, args) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
  results.push({ name, passed: result.status === 0 });
}
check("Regression tests", ["--test", "tests/access.test.mjs"]);
check("Runtime", ["--conditions=react-server","--import","tsx","scripts/test-runtime.mjs"]);
check("TypeScript", ["node_modules/typescript/bin/tsc", "--noEmit", "--incremental", "false"]);
check("Schema validation", ["node_modules/prisma/build/index.js", "validate"]);
check("Offline migration history", ["scripts/check-migrations.mjs"]);
const lint = new ESLint({ cwd: root });
const reports = await lint.lintFiles(["src", "tests", "scripts"]);
const errors = reports.reduce((n,r) => n+r.errorCount, 0);
const warnings = reports.reduce((n,r) => n+r.warningCount, 0);
console.log("ESLint", { files: reports.length, errors, warnings });
results.push({ name: "Application lint", passed: errors === 0 && warnings === 0 });
console.table(results);
if (results.some(r => !r.passed)) process.exitCode = 1;
console.log("Build and authenticated staging checks are separate. See docs/PHASE_11_12_13.md.");
