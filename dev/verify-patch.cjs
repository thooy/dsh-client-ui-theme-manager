// Parse the profile patch with the same js-yaml dsh uses, and simulate the
// patch application shape: the insert must be a top-level array of patch rows.
"use strict";
const { createRequire } = require("node:module");
const fs = require("node:fs");

const requireFromDsh = createRequire("file:///C:/Users/Administrator/AppData/Local/npm-cache/_npx/1e7f6d9597241db0/node_modules/@deepseek-ai/dsh/package.json");
const yaml = requireFromDsh("js-yaml");

const patchPath = "C:/Users/Administrator/.dsh/profiles/web/cordis.patch.yml";
const raw = fs.readFileSync(patchPath, "utf8");
const doc = yaml.load(raw);

if (!Array.isArray(doc)) {
  console.error("FAIL: patch root is not an array");
  process.exit(1);
}
const insert = doc.find((row) => row && typeof row === "object" && Array.isArray(row.insert));
if (!insert) {
  console.error("FAIL: no insert row found");
  process.exit(1);
}
const entry = insert.insert.find((e) => e && e.id === "ui-theme-manager");
if (!entry || entry.name !== "dsh-client-ui-theme-manager") {
  console.error("FAIL: ui-theme-manager entry wrong", entry);
  process.exit(1);
}
console.log("YAML OK — patch rows:", doc.length, "| entry:", JSON.stringify(entry));
