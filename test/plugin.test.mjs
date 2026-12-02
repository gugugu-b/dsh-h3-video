import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";

import { apply } from "../lib/index.js";

const ROOT = new URL("..", import.meta.url).pathname;
const MOCK_PORT = 39210;
const MOCK = "http://127.0.0.1:" + MOCK_PORT;

function startMock() {
  const child = spawn("python3", [join(ROOT, "test", "mock_h3.py")], {
    env: { ...process.env, PORT: String(MOCK_PORT) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  return child;
}

async function waitFor(url, timeout = 15000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((done) => setTimeout(done, 150));
  }
  throw new Error("mock did not start");
}

function fakeCtx() {
  const tools = {};
  return {
    tools: {
      register(tool) {
        tools[tool.name] = tool;
      },
    },
    logger: { info() {}, warn() {} },
    toolsMap: tools,
  };
}

const exec = (cwd) => ({ agent: { session: { header: { cwd } } }, signal: AbortSignal.timeout(60000) });

function assertLossless(value) {
  for (const [key, item] of Object.entries(value)) {
    assert.notEqual(item, undefined, key);
    if (typeof item === "number") assert.ok(Number.isFinite(item), key);
  }
}

test("t2va: submit, poll, download into workspace", async () => {
  const mock = startMock();
  const dir = join(tmpdir(), "h3-plugin-test-" + Date.now());
  await mkdir(dir, { recursive: true });
  try {
    await waitFor(MOCK + "/v1/models");
    const ctx = fakeCtx();
    apply(ctx, { baseURL: MOCK, apiKey: "test", pollIntervalMs: 150, outputDir: join(dir, "out") });
    const generate = ctx.toolsMap.h3_generate_video;
    assert.ok(generate, "h3_generate_video registered");

    const value = await generate.execute(
      { prompt: "three cats marching through a moonlit kitchen", seconds: 5, aspect_ratio: "16:9", wait: "until_done" },
      exec(dir),
    );
    assert.equal(value.status, "completed", JSON.stringify(value));
    assertLossless(value);
    assert.equal(value.task, "t2va");
    assert.ok(value.path && value.path.endsWith(".mp4"));
    const bytes = await readFile(value.path);
    assert.ok(bytes.length > 0);
    assert.ok(value.workspace_path && value.workspace_path.startsWith(dir), value.workspace_path);
    assert.ok((await readFile(value.workspace_path)).length > 0);
  } finally {
    mock.kill();
    await rm(dir, { recursive: true, force: true });
  }
});

test("fl2va: first_frame becomes a keyframe condition", async () => {
  const mock = startMock();
  const dir = join(tmpdir(), "h3-plugin-test-" + Date.now());
  const frame = join(dir, "frame.png");
  await mkdir(dir, { recursive: true });
  await writeFile(frame, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
  try {
    await waitFor(MOCK + "/v1/models");
    const ctx = fakeCtx();
    apply(ctx, { baseURL: MOCK, apiKey: "test", pollIntervalMs: 150, outputDir: join(dir, "out") });
    const value = await ctx.toolsMap.h3_generate_video.execute(
      { prompt: "the frame continues with calm motion", first_frame: "frame.png", seconds: 6, wait: "until_done" },
      exec(dir),
    );
    assert.equal(value.status, "completed", JSON.stringify(value));
    assertLossless(value);
    assert.equal(value.task, "fl2va");
    assert.ok(value.path);
  } finally {
    mock.kill();
    await rm(dir, { recursive: true, force: true });
  }
});

test("cancel and check do not throw on a live job", async () => {
  const mock = startMock();
  const dir = join(tmpdir(), "h3-plugin-test-" + Date.now());
  await mkdir(dir, { recursive: true });
  try {
    await waitFor(MOCK + "/v1/models");
    const ctx = fakeCtx();
    apply(ctx, { baseURL: MOCK, apiKey: "test", pollIntervalMs: 150, outputDir: join(dir, "out") });
    const submitted = await ctx.toolsMap.h3_generate_video.execute(
      { prompt: "a slow pan over a lake", seconds: 4, wait: "none" },
      exec(dir),
    );
    assert.equal(submitted.status, "queued", JSON.stringify(submitted));
    assertLossless(submitted);
    const checked = await ctx.toolsMap.h3_check_video.execute({ job_id: submitted.job_id }, exec(dir));
    assert.ok(["queued", "in_progress", "completed"].includes(checked.status), JSON.stringify(checked));
    assertLossless(checked);
    const cancelled = await ctx.toolsMap.h3_cancel_video.execute({ job_id: submitted.job_id }, exec(dir));
    assert.equal(cancelled.status, "failed");
    assertLossless(cancelled);
  } finally {
    mock.kill();
    await rm(dir, { recursive: true, force: true });
  }
});
