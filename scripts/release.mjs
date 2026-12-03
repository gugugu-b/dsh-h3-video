#!/usr/bin/env node
/**
 * dsh-h3-video 发布助手。
 *
 *   node scripts/release.mjs check    校验版本一致性（版本号 / CHANGELOG / tag / 归档）
 *   node scripts/release.mjs archive  为当前版本生成 archive 快照、清单与校验和
 *   node scripts/release.mjs tag      为当前版本打 annotated tag
 *   node scripts/release.mjs notes    打印当前版本的 CHANGELOG 段落（用于 GitHub Release）
 *
 * 约定（详见 docs/RELEASING.md）：
 *   - 版本号唯一来源是 package.json 的 version
 *   - CHANGELOG.md 顶部小节标题必须与之一致
 *   - 每个版本一个 tag：vX.Y.Z
 *   - 每个版本一份快照：archive/dsh-h3-video-<版本>-source.tar.gz + manifest-<版本>.json
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const rel = (...parts) => join(root, ...parts);

/** 快照不收录的路径：归档自身与随版本滚动的台账。 */
const EXCLUDES = ["archive/", "ARCHIVE.md"];

const problems = [];
const lines = [];
const ok = (message) => lines.push("  ok   " + message);
const warn = (message) => lines.push("  warn " + message);
const fail = (message) => {
  problems.push(message);
  lines.push("  FAIL " + message);
};

function git(...args) {
  // stderr 静音：探测型调用（rev-parse --verify）在没有对应引用时会写 fatal，
  // 但那是正常分支，由调用方按返回值处理。
  return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

function gitBuffer(...args) {
  return execFileSync("git", args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function pkg() {
  return JSON.parse(readFileSync(rel("package.json"), "utf8"));
}

function changelog() {
  return readFileSync(rel("CHANGELOG.md"), "utf8");
}

/** 抽出 CHANGELOG 里某版本的正文（到下一个 "## " 为止）。 */
function section(text, version) {
  const rows = text.split(/\r?\n/);
  const start = rows.findIndex((row) => row.trim() === "## " + version);
  if (start === -1) return null;
  let end = rows.length;
  for (let i = start + 1; i < rows.length; i += 1) {
    if (/^## /.test(rows[i])) {
      end = i;
      break;
    }
  }
  return rows.slice(start + 1, end).join("\n").trim();
}

function headVersions() {
  return [...changelog().matchAll(/^## (\S+)$/gm)].map((match) => match[1]);
}

function trackedPaths(ref = "HEAD") {
  return git("ls-tree", "-r", "--name-only", ref)
    .split("\n")
    .map((row) => row.trim())
    .filter(Boolean)
    .filter((path) => !EXCLUDES.some((prefix) => path === prefix.replace(/\/$/, "") || path.startsWith(prefix)));
}

function tagName(version) {
  return "v" + version;
}

function tagPointsAtHead(version) {
  const name = tagName(version);
  try {
    return git("rev-list", "-n", "1", name).trim() === git("rev-parse", "HEAD").trim();
  } catch {
    return null;
  }
}

function check() {
  const manifest = pkg();
  const version = manifest.version;

  if (!/^\d+\.\d+\.\d+$/.test(version)) fail("package.json version 不是 X.Y.Z：" + version);
  else ok("package.json version = " + version);

  const versions = headVersions();
  if (versions[0] === version) ok("CHANGELOG 顶部小节 = " + version);
  else fail("CHANGELOG 顶部小节是 " + (versions[0] ?? "<缺失>") + "，应为 " + version);
  if (versions.filter((item) => item === version).length > 1) fail("CHANGELOG 里 " + version + " 出现了多次");

  const fileEntries = (manifest.files ?? []).filter((entry) => !entry.includes("*"));
  const before = problems.length;
  for (const entry of fileEntries) {
    if (!existsSync(rel(entry))) fail("package.json files 指向不存在的路径：" + entry);
  }
  if (problems.length === before && fileEntries.length > 0) {
    ok("package.json files 的 " + fileEntries.length + " 条实际路径都存在");
  }

  for (const target of Object.values(manifest.exports ?? {})) {
    const file = String(target).replace(/^\.\//, "");
    if (file.includes("*")) continue;
    if (!existsSync(rel(file))) fail("package.json exports 指向不存在的文件：" + file);
  }

  const atHead = tagPointsAtHead(version);
  if (atHead === true) ok("tag " + tagName(version) + " 指向 HEAD");
  else if (atHead === false) warn("tag " + tagName(version) + " 存在，但不指向 HEAD（发布后继续提交属于正常）");
  else warn("尚未创建 tag " + tagName(version));

  const snapshot = "archive/dsh-h3-video-" + version + "-source.tar.gz";
  const manifestPath = "archive/manifest-" + version + ".json";
  if (!existsSync(rel(snapshot))) warn("尚未归档：" + snapshot + "（运行 archive 子命令）");
  else if (!existsSync(rel(manifestPath))) fail("有快照但缺清单：" + manifestPath);
  else {
    const archived = JSON.parse(readFileSync(rel(manifestPath), "utf8"));
    if (sha256(readFileSync(rel(snapshot))) !== archived.snapshot?.sha256) {
      fail("快照校验和与清单不符：" + snapshot);
    } else {
      ok("归档快照与清单一致（" + archived.files.length + " 个文件）");
    }
  }

  return problems.length === 0;
}

function archive() {
  const requested = process.argv[3];
  const version = requested ?? pkg().version;
  const tagRef = tagName(version);
  let ref = "HEAD";

  try {
    git("rev-parse", "--verify", "HEAD^{commit}");
  } catch {
    fail("当前目录还没有提交，无法归档");
    return false;
  }

  if (requested && !/^\d+\.\d+\.\d+$/.test(requested)) {
    fail("版本号格式应为 X.Y.Z：" + requested);
    return false;
  }

  try {
    git("rev-parse", "--verify", tagRef);
    ref = tagRef;
    ok("使用 tag " + tagRef + " 作为快照来源");
  } catch {
    if (requested) {
      fail("补历史归档需要已有的 tag " + tagRef);
      return false;
    }
    warn("尚未创建 tag " + tagRef + "，按 HEAD 归档");
  }

  const snapshot = "archive/dsh-h3-video-" + version + "-source.tar.gz";
  // 只打包发布内容：archive/ 是归档自身，ARCHIVE.md 是随版本更新的台账。
  gitBuffer(
    "archive",
    "--format=tar.gz",
    "--prefix=dsh-h3-video/",
    "-o",
    rel(snapshot),
    ref,
    "--",
    ".",
    ":(exclude)archive/**",
    ":(exclude)ARCHIVE.md",
  );
  const bytes = readFileSync(rel(snapshot));

  const entries = trackedPaths(ref).map((path) => {
    const blob = gitBuffer("cat-file", "blob", ref + ":" + path);
    return { path, bytes: blob.length, sha256: sha256(blob) };
  });

  const record = {
    archive: pkg().name,
    version,
    archivedAt: new Date().toISOString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    source: "git:" + ref,
    snapshot: { path: snapshot, bytes: bytes.length, sha256: sha256(bytes) },
    excludes: EXCLUDES,
    files: entries,
  };
  const patchPath = "server-patch/sglang-0.5.18-video-progress.patch";
  const patch = entries.find((entry) => entry.path === patchPath);
  if (patch) record.serverPatch = { path: patch.path, sha256: patch.sha256 };

  writeFileSync(rel("archive/manifest-" + version + ".json"), JSON.stringify(record, null, 2) + "\n");

  const sumsPath = rel("archive/SHA256SUMS");
  const kept = (existsSync(sumsPath) ? readFileSync(sumsPath, "utf8") : "")
    .split("\n")
    .filter(Boolean)
    .filter((row) => !row.endsWith("  dsh-h3-video-" + version + "-source.tar.gz"))
    .filter((row) => !row.endsWith("  manifest-" + version + ".json"));
  kept.push(record.snapshot.sha256 + "  dsh-h3-video-" + version + "-source.tar.gz");
  kept.push(sha256(readFileSync(rel("archive/manifest-" + version + ".json"))) + "  manifest-" + version + ".json");
  writeFileSync(sumsPath, kept.join("\n") + "\n");

  ok("已生成 " + snapshot + "（" + entries.length + " 个文件，" + bytes.length + " 字节）");
  ok("已生成 archive/manifest-" + version + ".json");
  ok("已更新 archive/SHA256SUMS");
  return true;
}

function tag() {
  if (!check()) return false;
  const version = pkg().version;
  const name = tagName(version);
  try {
    git("rev-parse", "--verify", name);
    fail("tag " + name + " 已存在");
    return false;
  } catch {
    // 不存在才继续
  }
  const body = section(changelog(), version) ?? "";
  git("tag", "-a", name, "-m", (pkg().name + " " + version + "\n\n" + body).trim());
  ok("已创建 annotated tag " + name + " @ " + git("rev-parse", "--short", "HEAD").trim());
  return true;
}

function printNotes() {
  const version = pkg().version;
  const body = section(changelog(), version);
  if (body === null) {
    console.error("CHANGELOG.md 里没有 ## " + version);
    return false;
  }
  process.stdout.write("## " + pkg().name + " " + version + "\n\n" + body + "\n");
  return true;
}

const commands = { check, archive, tag, notes: printNotes };
const command = process.argv[2];
const run = commands[command];

if (!run) {
  console.error("用法：node scripts/release.mjs <check|archive|tag|notes>");
  process.exit(2);
}

const passed = run();
if (command !== "notes") console.log("\ndsh-h3-video " + pkg().version + "\n" + lines.join("\n"));
if (!passed) process.exit(1);
