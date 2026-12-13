import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const [command, expectedVersion] = process.argv.slice(2);
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
assert.match(version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/, "Invalid release version");

const cargoManifests = [
  ["app/Cargo.toml", /(\[package\](?:(?!\n\[)[\s\S])*?\nversion = ")([^"]+)(")/],
  ["app/Cargo.lock", /(\[\[package\]\]\nname = "aresta-settings"\nversion = ")([^"]+)(")/],
];

const pluginManifests = [
  "plugins/animations/manifest.json",
  "plugins/bar/manifest.json",
  "plugins/control-center/manifest.json",
  "plugins/dock/manifest.json",
  "plugins/menu/manifest.json",
  "plugins/polkit/manifest.json",
  "plugins/switcher/manifest.json",
];

if (command === "sync" || command === "check") {
  if (expectedVersion) assert.equal(version, expectedVersion, "Tag and package version differ");
  const updates = [];
  for (const [path, pattern] of cargoManifests) {
    const contents = readFileSync(path, "utf8");
    const match = contents.match(pattern);
    assert.ok(match, `Cannot find the aresta-settings version in ${path}`);
    if (command === "check") assert.equal(match[2], version, `${path} version differs`);
    updates.push([path, contents.replace(pattern, `$1${version}$3`)]);
  }
  for (const path of pluginManifests) {
    const manifest = JSON.parse(readFileSync(path, "utf8"));
    assert.equal(typeof manifest.version, "string", `Cannot find version in ${path}`);
    if (command === "check") assert.equal(manifest.version, version, `${path} version differs`);
    manifest.version = version;
    updates.push([path, `${JSON.stringify(manifest, null, 2)}\n`]);
  }
  if (command === "sync") {
    for (const [path, contents] of updates) writeFileSync(path, contents);
  }
} else if (command === "notes") {
  const changelog = readFileSync("CHANGELOG.md", "utf8");
  const heading = `## ${version}\n`;
  const start = changelog.indexOf(heading);
  assert.ok(start >= 0, `Missing changelog entry for ${version}`);
  const rest = changelog.slice(start + heading.length);
  const end = rest.indexOf("\n## ");
  const notes = (end < 0 ? rest : rest.slice(0, end)).trim();
  assert.ok(notes, `Empty changelog entry for ${version}`);
  console.log(notes);
} else {
  throw new Error("Usage: release-version.mjs sync | check [version] | notes");
}
