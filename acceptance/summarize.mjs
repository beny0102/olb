#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const resultsDir = path.join(process.cwd(), "results");
const resultsFile = path.join(resultsDir, "results.json");
const outFile = path.join(resultsDir, "summary.md");

if (!fs.existsSync(resultsFile)) {
  console.error("results/results.json is missing; run the suite first");
  process.exit(0);
}

const report = JSON.parse(fs.readFileSync(resultsFile, "utf8"));
const specs = [];
const walk = (suite) => {
  for (const child of suite.suites ?? []) walk(child);
  for (const spec of suite.specs ?? []) specs.push(spec);
};
for (const suite of report.suites ?? []) walk(suite);

const rows = [];
for (const spec of specs) {
  const match = /^\[(P-\d{2})\]/.exec(spec.title);
  if (!match) continue;
  const results = spec.tests.flatMap((test) => test.results ?? []);
  const failed = results.some((result) => result.status !== "passed");
  const durations = results.map((result) => result.duration ?? 0);
  const error = results.find((result) => result.error?.message)?.error?.message;
  rows.push({
    id: match[1],
    title: spec.title,
    status: failed ? "FAIL" : "PASS",
    durationMs: durations.reduce((sum, value) => sum + value, 0),
    error: error ? error.split("\n")[0] : "",
  });
}

rows.sort((a, b) => a.id.localeCompare(b.id));
const screenshots = fs.existsSync(path.join(resultsDir, "screenshots"))
  ? fs.readdirSync(path.join(resultsDir, "screenshots")).sort()
  : [];
const evidence = fs.existsSync(path.join(resultsDir, "evidence"))
  ? fs.readdirSync(path.join(resultsDir, "evidence")).sort()
  : [];

const lines = [
  "# Acceptance run summary",
  "",
  `Generated: ${new Date().toISOString()}`,
  `Playwright wall time: ${((report.stats?.duration ?? 0) / 1000).toFixed(1)} s`,
  "",
  "| Item | Status | Time | Test |",
  "| --- | --- | ---: | --- |",
  ...rows.map(
    (row) =>
      `| ${row.id} | ${row.status} | ${(row.durationMs / 1000).toFixed(1)} s | ${row.title.replaceAll("|", "\\|")} |`,
  ),
  "",
  "## Failures",
  "",
  ...(rows.filter((row) => row.status === "FAIL").length
    ? rows
        .filter((row) => row.status === "FAIL")
        .map((row) => `- ${row.id}: ${row.error || "see Playwright output/trace"}`)
    : ["None."]),
  "",
  "## Evidence",
  "",
  `- Screenshots: ${screenshots.length} in \`screenshots/\``,
  `- JSON evidence: ${evidence.length} in \`evidence/\``,
  "- Playwright JSON: `results.json`",
  "- Stack, API and web logs: `logs/`",
  "- Backups and bundles: `backups/`, `downloads/`",
  "",
  "Screenshots per item:",
  "",
  ...rows.map((row) => {
    const files = screenshots.filter((name) => name.startsWith(`${row.id}-`));
    return `- ${row.id}: ${files.length ? files.map((file) => `\`${file}\``).join(", ") : "none"}`;
  }),
  "",
  "Not automated: rollback to a previous release tag, a real league/guardian consent,",
  "native-language review, push notifications and production TLS/domain checks.",
  "See README.md for why each stays manual.",
  "",
];
fs.writeFileSync(outFile, lines.join("\n"));
console.log(outFile);
