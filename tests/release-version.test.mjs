import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";

const script = resolve("scripts/release-version.mjs");
const pluginManifests = [
  "plugins/animations/manifest.json",
  "plugins/bar/manifest.json",
  "plugins/control-center/manifest.json",
  "plugins/dock/manifest.json",
  "plugins/menu/manifest.json",
  "plugins/polkit/manifest.json",
  "plugins/switcher/manifest.json",
];

function writeFixtureFile(cwd, relPath, contents) {
  const fullPath = join(cwd, relPath);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, contents);
}

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "aresta-version-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFixtureFile(cwd, "package.json", JSON.stringify({ name: "aresta", version: "0.2.0", private: true }));
  writeFixtureFile(
    cwd,
    "app/Cargo.toml",
    '[package]\nname = "aresta-settings"\nversion = "0.1.0"\n\n[dependencies]\nother = "0.1.0"\n',
  );
  writeFixtureFile(
    cwd,
    "app/Cargo.lock",
    'version = 4\n\n[[package]]\nname = "other"\nversion = "0.1.0"\n\n[[package]]\nname = "aresta-settings"\nversion = "0.1.0"\n',
  );
  for (const relPath of pluginManifests) {
    writeFixtureFile(
      cwd,
      relPath,
      `${JSON.stringify({ schemaVersion: 1, id: relPath, version: "0.1.0" }, null, 2)}\n`,
    );
  }
  return cwd;
}

function run(cwd, ...args) {
  return spawnSync(process.execPath, [script, ...args], { cwd, encoding: "utf8" });
}

test("sync updates Cargo manifests and all 7 plugin manifests and check detects mismatches", (t) => {
  const cwd = fixture(t);
  assert.notEqual(run(cwd, "check").status, 0);
  assert.equal(run(cwd, "sync").status, 0);
  assert.equal(run(cwd, "check").status, 0);
  assert.equal(run(cwd, "check", "0.2.0").status, 0);
  assert.notEqual(run(cwd, "check", "0.3.0").status, 0);
  assert.match(readFileSync(join(cwd, "app/Cargo.toml"), "utf8"), /other = "0.1.0"/);
  assert.match(readFileSync(join(cwd, "app/Cargo.lock"), "utf8"), /name = "other"\nversion = "0.1.0"/);
  for (const relPath of pluginManifests) {
    assert.equal(JSON.parse(readFileSync(join(cwd, relPath), "utf8")).version, "0.2.0", relPath);
  }

  const dockPath = join(cwd, "plugins/dock/manifest.json");
  const dock = JSON.parse(readFileSync(dockPath, "utf8"));
  dock.version = "0.1.9";
  writeFileSync(dockPath, `${JSON.stringify(dock, null, 2)}\n`);
  assert.notEqual(run(cwd, "check").status, 0);
});

test("sync fails without partially writing when a manifest is malformed", (t) => {
  const cwd = fixture(t);
  writeFixtureFile(cwd, "plugins/switcher/manifest.json", JSON.stringify({ schemaVersion: 1, id: "switcher" }));
  assert.notEqual(run(cwd, "sync").status, 0);
  assert.match(readFileSync(join(cwd, "app/Cargo.toml"), "utf8"), /version = "0.1.0"/);
  assert.equal(JSON.parse(readFileSync(join(cwd, "plugins/bar/manifest.json"), "utf8")).version, "0.1.0");
});

test("notes extracts only the current release entry and rejects missing entries", (t) => {
  const cwd = fixture(t);
  writeFixtureFile(
    cwd,
    "CHANGELOG.md",
    "# aresta\n\n## 0.2.0\n\n### Minor Changes\n\n- Release binaries.\n\n## 0.1.0\n\n- Initial.\n",
  );
  assert.equal(run(cwd, "notes").stdout, "### Minor Changes\n\n- Release binaries.\n");
  writeFixtureFile(cwd, "CHANGELOG.md", "# aresta\n");
  assert.notEqual(run(cwd, "notes").status, 0);
});

test("the version workflow skips untagged initial state and tags a merged version PR once", (t) => {
  const cwd = fixture(t);
  for (const path of ["package.json", "package-lock.json", ".changeset/config.json", "scripts/release-version.mjs"]) {
    cpSync(resolve(path), join(cwd, path), { recursive: true });
  }
  const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8"));
  pkg.version = "0.1.0";
  writeFileSync(join(cwd, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
  symlinkSync(resolve("node_modules"), join(cwd, "node_modules"), "dir");

  const exec = (cmd, args, env = {}) => {
    const result = spawnSync(cmd, args, {
      cwd,
      encoding: "utf8",
      env: { ...process.env, npm_config_offline: "true", ...env },
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return result.stdout;
  };

  exec("git", ["init", "-b", "main"]);
  exec("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "--allow-empty", "-m", "init"]);
  exec("git", ["init", "--bare", join(cwd, "remote.git")]);
  exec("git", ["remote", "add", "origin", join(cwd, "remote.git")]);

  const workflow = readFileSync(resolve(".github/workflows/changesets.yml"), "utf8");
  const match = workflow.match(/- name: Tag the merged version[\s\S]*?run: \|\n((?: {10}[^\n]*\n)+)/);
  assert.ok(match, "The workflow must have an explicit tagging step");
  const tagStep = match[1].replace(/^ {10}/gm, "");
  const output = join(cwd, "github-output");
  const env = { GITHUB_OUTPUT: output, GIT_COMMITTER_NAME: "Test", GIT_COMMITTER_EMAIL: "test@example.com" };

  writeFileSync(output, "");
  exec("bash", ["-e", "-c", tagStep], env);
  assert.equal(readFileSync(output, "utf8"), "");
  assert.equal(exec("git", ["tag", "-l"]), "");

  writeFixtureFile(cwd, ".changeset/test.md", '---\n"aresta": minor\n---\n\nPublish Arch binary.\n');
  exec("npm", ["run", "version:packages"]);
  const version = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")).version;
  assert.equal(version, "0.2.0");
  assert.equal(run(cwd, "check", version).status, 0);
  assert.equal(run(cwd, "notes").status, 0);

  writeFileSync(output, "");
  exec("bash", ["-e", "-c", tagStep], env);
  assert.equal(readFileSync(output, "utf8"), "tag=v0.2.0\n");
  assert.match(exec("git", ["ls-remote", "--tags", "origin"]), /refs\/tags\/v0\.2\.0/);

  writeFileSync(output, "");
  exec("bash", ["-e", "-c", tagStep], env);
  assert.equal(readFileSync(output, "utf8"), "");

  exec("git", ["tag", "-d", "v0.2.0"]);
  exec("git", ["remote", "set-url", "origin", join(cwd, "missing.git")]);
  const failed = spawnSync("bash", ["-e", "-c", tagStep], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  assert.notEqual(failed.status, 0);
  assert.equal(readFileSync(output, "utf8"), "");
});
