import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { normalizeJob } from "../lib/h3.js";
import { apply } from "../lib/index.js";
import { calibratedRate, progressSnapshot, updateProgress } from "../lib/progress.js";

function assertLossless(value) {
  for (const [key, item] of Object.entries(value)) {
    assert.notEqual(item, undefined, key);
    if (typeof item === "number") assert.ok(Number.isFinite(item), key);
  }
}

const auto = { progressMode: "auto", estimateStartupMs: 0, estimateAfterMs: 15_000 };

test("queue shows waiting and only actual generation starts the estimate clock", () => {
  const row = { id: "queued", seconds: 4, createdAt: 1000 };
  updateProgress(row, { status: "queued", progress: 0 }, auto, 100, 81_000);
  assert.equal(row.startedAt, undefined);
  assert.equal(row.progressSource, "queued");
  assert.equal(progressSnapshot(row, 81_000).elapsedMs, 80_000);
  assert.equal(progressSnapshot(row, 81_000).etaMs, undefined);

  const running = { status: "in_progress", progress: 0 };
  updateProgress(row, running, auto, 100, 85_000);
  updateProgress(row, running, auto, 100, 99_999);
  assert.equal(row.progress, 0);
  assert.equal(row.progressSource, undefined);
  updateProgress(row, running, auto, 100, 101_000);
  assert.equal(row.progress, 4);
  assert.equal(row.progressSource, "estimate");

  updateProgress(row, { ...running, progress: 40 }, auto, 100, 103_000);
  assert.equal(row.progressSource, "server");
  assert.equal(row.progress, 40);
  updateProgress(row, { status: "queued", progress: 0 }, auto, 100, 104_000);
  assert.equal(row.status, "in_progress");
  assert.equal(row.progress, 40);
});

test("a late exact value is exposed without raising a frozen estimate or lowering the bar", () => {
  const row = { seconds: 4, createdAt: 1000 };
  const running = { status: "in_progress", progress: 0 };
  updateProgress(row, running, auto, 100, 2_000);
  updateProgress(row, running, auto, 100, 202_000);
  assert.equal(row.progress, 50);
  updateProgress(row, { ...running, progress: 43 }, auto, 100, 222_000);
  assert.equal(row.progress, 50);
  assert.equal(row.progressSource, "estimate");
  assert.equal(progressSnapshot(row, 222_000).serverProgress, 43);
  updateProgress(row, { ...running, progress: 55 }, auto, 100, 232_000);
  assert.equal(row.progress, 55);
  assert.equal(row.progressSource, "server");
  updateProgress(row, normalizeJob({ status: "completed", completed_at: 240, inference_time_s: 225 }), auto, 100, 241_000);
  assert.equal(row.progress, 100);
  assert.equal(row.progressSource, "completed");
  assert.equal(progressSnapshot(row, 241_000).elapsedMs, 225_000);
});

test("server mode leaves zero indeterminate and recent completed durations calibrate estimates", () => {
  const row = { seconds: 4, startedAt: 1000 };
  updateProgress(row, { status: "in_progress", progress: 0 }, { ...auto, progressMode: "server" }, 100, 100_000);
  assert.equal(row.progress, 0);
  assert.equal(row.progressSource, undefined);
  assert.equal(calibratedRate([], 137), 137);
  assert.equal(calibratedRate([
    { status: "completed", seconds: 5, inferenceTimeS: 50, completedAt: 500 },
    { status: "completed", seconds: 5, inferenceTimeS: 600, completedAt: 400 },
    { status: "completed", seconds: 5, inferenceTimeS: 2000, completedAt: 300 },
    { status: "failed", seconds: 5, inferenceTimeS: 900, completedAt: 100 },
  ], 137), 120);
});

test("non-finite progress inputs are normalized instead of leaking NaN", () => {
  const snap = progressSnapshot({
    status: "in_progress",
    progress: NaN,
    expectedMs: Infinity,
    startedAt: NaN,
    lastServerProgress: Infinity,
    inferenceTimeS: Infinity,
  }, 1_000);
  assert.equal(snap.progress, 0);
  assert.ok(Number.isFinite(snap.elapsedMs));
  assert.equal(snap.etaMs, undefined);
  assert.equal(snap.serverProgress, undefined);
  assert.equal(snap.inferenceTimeS, undefined);
});

test("Web route reports the job, coalesces polling and delivers the workspace MP4 once", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "h3-web-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const id = randomUUID();
  const prompt = "private video prompt";
  const apiKey = "private-h3-key";
  const mp4 = Buffer.from("test mp4 content");
  let gets = 0;
  let downloads = 0;
  let state = { id, status: "queued", progress: 0, seconds: "4" };
  const upstream = createServer((req, res) => {
    assert.equal(req.headers.authorization, "Bearer " + apiKey);
    if (req.url === "/v1/videos/" + id + "/content") {
      downloads++;
      return res.end(mp4);
    }
    let data;
    if (req.url === "/v1/models") {
      data = { data: [{ id: "test-model" }] };
    } else if (req.url === "/v1/videos" && req.method === "POST") {
      data = state;
    } else if (req.url === "/v1/videos/" + id) {
      gets++;
      data = { ...state, prompt, apiKey };
    } else {
      res.writeHead(404);
      return res.end("{}");
    }
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  });
  await new Promise((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => upstream.close(resolve)));

  const tools = new Map();
  const routes = new Map();
  apply({
    tools: { register: (tool) => tools.set(tool.name, tool) },
    inject(keys, setup) {
      assert.deepEqual(keys, ["webServer", "connection"]);
      setup({ connection: { fetch: { register: (value) => { routes.set(value.path, value); } } } });
    },
  }, {
    baseURL: "http://127.0.0.1:" + upstream.address().port,
    apiKey,
    outputDir: join(dir, "out"),
  });
  const execute = { agent: { session: { header: { cwd: dir } } }, callId: "call-test" };
  const generate = tools.get("h3_generate_video");
  const submitted = await generate.execute({ prompt, wait: "none", seconds: 4 }, execute);
  assertLossless(submitted);
  assert.equal(submitted.progress_source, "queued");
  assert.match(generate.output.render({}, submitted)[0].text, /queued, waiting /);
  assert.doesNotMatch(generate.output.render({}, submitted)[0].text, /0%/);
  assert.equal(generate.output.presentationMeta({}, submitted).h3Video.jobId, id);
  const route = routes.get("/api/h3-video/jobs");
  assert.ok(route);
  const url = "http://localhost" + route.path + "?id=" + id;
  assert.equal((await route.fetch(new Request(url + "-unknown"))).status, 404);

  state = { ...state, status: "in_progress", progress: 32 };
  const results = await Promise.all([route.fetch(new Request(url)), route.fetch(new Request(url))]);
  for (const response of results) {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.text();
    assert.doesNotMatch(body, /private video prompt|private-h3-key/);
    assert.equal(JSON.parse(body).progress, 32);
    assert.equal(JSON.parse(body).source, "server");
  }
  assert.equal(gets, 1);

  const byCall = await route.fetch(new Request("http://localhost" + route.path + "?callId=call-test"));
  assert.equal(byCall.status, 200);
  const byCallBody = await byCall.json();
  assert.equal(byCallBody.jobId, id);
  assert.equal(byCallBody.progress, 32);
  assert.equal(gets, 1);

  state = { ...state, status: "completed", progress: 100, inference_time_s: 80 };
  const check = tools.get("h3_check_video");
  const values = await Promise.all([
    check.execute({ job_id: id }, execute),
    check.execute({ job_id: id }, execute),
  ]);
  assert.equal(downloads, 1);
  assert.equal(values[0].path, values[1].path);
  values.forEach(assertLossless);
  const listed = await check.execute({}, execute);
  assert.equal(listed.status, "list");
  assert.equal(listed.job_id, "");
  assert.equal(check.output.presentationMeta({}, listed).h3Video, undefined);
  const listedText = check.output.render({}, listed)[0].text;
  assert.match(listedText, new RegExp(id));
  assert.doesNotMatch(listedText, /- list/);
  const final = await (await route.fetch(new Request(url))).json();
  assert.equal(final.source, "completed");
  assert.equal(final.progress, 100);
  assert.equal(final.elapsedMs, 80_000);
  assert.equal(gets, 2);
  assert.deepEqual(await readFile(final.workspacePath), mp4);
  assert.equal(final.task, "t2va");
  assert.equal(final.sizeBytes, mp4.length);

  const fileRoute = routes.get("/api/h3-video/file");
  assert.ok(fileRoute);
  const fileUrl = "http://localhost/api/h3-video/file?id=" + id;
  const full = await fileRoute.fetch(new Request(fileUrl));
  assert.equal(full.status, 200);
  assert.equal(full.headers.get("content-type"), "video/mp4");
  assert.equal(full.headers.get("accept-ranges"), "bytes");
  assert.equal(full.headers.get("content-length"), String(mp4.length));
  assert.deepEqual(Buffer.from(await full.arrayBuffer()), mp4);
  const partial = await fileRoute.fetch(new Request(fileUrl, { headers: { range: "bytes=0-3" } }));
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get("content-range"), "bytes 0-3/" + mp4.length);
  assert.deepEqual(Buffer.from(await partial.arrayBuffer()), mp4.subarray(0, 4));
  const head = await fileRoute.fetch(new Request(fileUrl, { method: "HEAD" }));
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("content-length"), String(mp4.length));
  assert.equal(await head.text(), "");
  assert.equal((await fileRoute.fetch(new Request("http://localhost/api/h3-video/file?id=missing"))).status, 404);
});
