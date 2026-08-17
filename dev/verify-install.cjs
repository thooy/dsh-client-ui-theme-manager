// Verify the installed plugin the same way dsh resolves it at boot:
//  1. client-modules: createRequire(<profile dir>) -> resolve <pkg>/package.json
//  2. clientExportOf -> exports["./client"] -> clientPath must exist
//  3. host loader anchor: profile package.json require paths must find the package
"use strict";
const { createRequire } = require("node:module");
const fs = require("node:fs");
const path = require("node:path");

const PROFILE_DIR = "file:///C:/Users/Administrator/.dsh/profiles/web/";
const PKG = "dsh-client-ui-theme-manager";

const problems = [];

// 1. Same resolution as @deepseek-ai/dsh-client-modules ClientModuleRegistry
const requireFromProfile = createRequire(PROFILE_DIR);
let pkgPath;
try {
  pkgPath = requireFromProfile.resolve(PKG + "/package.json");
} catch (error) {
  problems.push("require.resolve failed from profile dir: " + error.message);
}
if (pkgPath) {
  console.log("resolved pkg.json:", pkgPath);
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  const client = pkg.exports && pkg.exports["./client"];
  const clientRel = typeof client === "string" ? client : client && client.default;
  if (!clientRel) problems.push("no exports['./client']");
  else {
    const clientPath = path.join(path.dirname(pkgPath), clientRel);
    console.log("client bundle path:", clientPath);
    if (!fs.existsSync(clientPath)) problems.push("client bundle missing: " + clientPath);
    else {
      const bytes = fs.readFileSync(clientPath);
      const hasBom = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
      if (hasBom) problems.push("client bundle has BOM");
      const text = bytes.toString("utf8");
      if (!text.includes("window.__ModuleLoader__.load")) problems.push("client bundle lacks __ModuleLoader__.load");
      if (!text.includes('id: "' + PKG + '"')) problems.push("client bundle id mismatch");
    }
  }
  const main = pkg.main;
  const mainPath = path.join(path.dirname(pkgPath), main);
  if (!fs.existsSync(mainPath)) problems.push("main missing: " + mainPath);
  else console.log("host half path:", mainPath);
}

// 2. Host-loader anchor: resolve from the profile package.json (like resolveBundleDir's profile anchor)
try {
  const requireFromProfilePkg = createRequire("file:///C:/Users/Administrator/.dsh/profiles/web/package.json");
  const host = requireFromProfilePkg.resolve(PKG);
  console.log("host loader resolution:", host);
} catch (error) {
  problems.push("host anchor resolution failed: " + error.message);
}

if (problems.length > 0) {
  console.error("FAIL:");
  for (const p of problems) console.error(" - " + p);
  process.exit(1);
}
console.log("RESOLUTION OK");
