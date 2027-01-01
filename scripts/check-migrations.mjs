// Offline comparison only. Never connects to a datasource or executes the SQL.
import { readFileSync, readdirSync, mkdtempSync, unlinkSync, rmdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const path = (...parts) => resolve(root, ...parts);
const history = path("prisma", "migrations");
const directories = readdirSync(history, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort();
const tmp = mkdtempSync(path(".migration-review-"));
const output = resolve(tmp, "target.sql");
let desired;
try {
  execFileSync(process.execPath, [
  path("node_modules/prisma/build/index.js"), "migrate", "diff", "--from-empty",
  "--to-schema", path("prisma/schema.prisma"), "--script", "--output", output,
], { cwd: root, encoding: "utf8", stdio: ["ignore","pipe","inherit"] });

  desired = readFileSync(output, "utf8");
  if (!desired.includes("CREATE TABLE")) throw Error("No schema SQL was generated.");
} finally {
  try { unlinkSync(output); } catch (e) { if (e.code !== "ENOENT") throw e; }
  rmdirSync(tmp);
}

function manifest(files) {
  const tables = new Map(), enums = new Map(), indexes = new Set(), constraints = new Set();
  const issues = [];
  for (const [name, sql] of files) {
    const clean = sql.replace(/^--.*$/gm, "").replaceAll('"public".', "");
    for (const statement of clean.split(";").map(s => s.trim()).filter(Boolean)) {
      const line = statement.replace(/\s+/g," ");
      let match;
      if (/^CREATE SCHEMA IF NOT EXISTS "public"$/.test(line)) continue;
      if ((match = /^CREATE TYPE "([^"]+)" AS ENUM \((.*)\)$/.exec(line))) {
        enums.set(match[1], new Set(match[2].match(/'[^']*'/g)));
      } else if ((match = /^ALTER TYPE "([^"]+)" ADD VALUE ('[^']+')$/.exec(line))) {
        if (!enums.has(match[1])) issues.push(name + " alters absent enum " + match[1]);
        else enums.get(match[1]).add(match[2]);
      } else if ((match = /^ALTER TABLE "([^"]+)" ADD COLUMN "([^"]+)" (.+)$/.exec(line))) {
        const columns = tables.get(match[1]);
        if (!columns || columns.has(match[2])) issues.push(name + " invalid column addition " + match[2]);
        else columns.set(match[2],match[3]);
      } else if ((match = /^CREATE TABLE "([^"]+)" \((.*)\)$/.exec(line))) {
        const table = match[1], columns = new Map();
        if (tables.has(table)) issues.push(name + " duplicates " + table);
        tables.set(table, columns);
        for (const field of match[2].trim().split(/,\s*(?="[^"]+" [A-Z"]|CONSTRAINT )/)) {
          const column = /^"([^"]+)" (.+)$/.exec(field.trim());
          if (column) columns.set(column[1],column[2]);
          else if (field.includes("PRIMARY KEY")) constraints.add(table + "." + field.trim());
          else if (!field.includes(" CHECK ")) issues.push(name + " unrecognized column in " + table);
        }
      } else if ((match = /^CREATE (?:UNIQUE )?INDEX "[^"]+" ON "([^"]+)"/.exec(line))) {
        indexes.add(line);
        if (!tables.has(match[1])) issues.push(name + " indexes absent table " + match[1]);
      } else if ((match = /^ALTER TABLE "([^"]+)" ADD CONSTRAINT .+ REFERENCES "([^"]+)"/.exec(line))) {
        constraints.add(line);
        for (const table of match.slice(1))
          if (!tables.has(table)) issues.push(name + " references absent table " + table);
      } else {
        issues.push(name + " requires manual SQL review (" + line.split(" ").slice(0,2).join(" ") + ")");
      }
    }
  }
  return { tables, enums, indexes, constraints, issues };
}
const fresh = !process.argv.includes("--legacy");
const releases = path("prisma", "release-migrations");
const releaseDirs = readdirSync(releases, {withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort();
const baseline = fresh ? readFileSync(resolve(releases, "0_threadline", "migration.sql"), "utf8") : "";
const actual = fresh ? manifest(releaseDirs.map(n=>[n,readFileSync(resolve(releases,n,"migration.sql"),"utf8").replace(/^(BEGIN|COMMIT);\s*$/gm, "")])) : manifest(directories.map(n => [n, readFileSync(resolve(history,n,"migration.sql"),"utf8")]));
if (fresh) {
  const checks = sql => [...sql.matchAll(/CONSTRAINT "[^"]+" CHECK \([\s\S]*?\),\s*\n/g)].map(m => m[0].trim().replace(/\s+/g," "));
  const recorded = directories.flatMap(n => checks(readFileSync(resolve(history,n,"migration.sql"),"utf8")));
  const included = checks(baseline);
  if (recorded.length < 4 || included.length !== recorded.length || recorded.some(c => !included.includes(c)))
    actual.issues.push("SQL-only check constraints differ from the historical migrations");
}
const target = manifest([["schema",desired]]);
const difference = (a,b) => [...a.keys()].filter(k => !b.has(k));
const changes = [];
for (const [name, columns] of target.tables) {
  const old = actual.tables.get(name);
  if (!old) continue;
  for (const key of new Set([...columns.keys(), ...old.keys()])) {
    if (columns.get(key) !== old.get(key)) changes.push(name+"."+key);
  }
}
const report = {
  migrationCount: fresh ? releaseDirs.length : directories.length, declaredTables: target.tables.size, historyTables: actual.tables.size,
  missingTables: difference(target.tables, actual.tables), obsoleteTables: difference(actual.tables, target.tables),
  changedColumnsOnSharedTables: changes, missingEnums: difference(target.enums,actual.enums),
  obsoleteEnums: difference(actual.enums,target.enums),
  changedEnums: [...target.enums].filter(([name,values]) => actual.enums.has(name) &&
    String([...values]) !== String([...actual.enums.get(name)])).map(([name]) => name),
  missingIndexes: difference(target.indexes, actual.indexes).length,
  obsoleteIndexes: difference(actual.indexes, target.indexes).length,
  missingKeys: difference(target.constraints,actual.constraints).length,
  obsoleteKeys: difference(actual.constraints,target.constraints).length,
  review: [...new Set([...actual.issues,...target.issues])],
};
console.log(JSON.stringify(report, null, 2));
if (Object.entries(report).slice(3).some(([,v]) => Array.isArray(v) ? v.length : v)) process.exitCode = 1;
