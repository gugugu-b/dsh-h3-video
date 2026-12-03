/**
 * dsh-h3-video - native MiniMax-H3 video tools for DeepSeek Harness.
 *
 * No bridge process: the tools speak SGLang's H3 contract directly
 * (task / conditions / target), poll the job, download the MP4 and copy it
 * into the session workspace.
 */

import { createReadStream } from "node:fs";
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { extname, isAbsolute, join, resolve, sep } from "node:path";
import { Readable } from "node:stream";

import {
  H3_ASPECT_RATIOS,
  H3Client,
  clampSeconds,
  dataURI,
  keyframeCondition,
  normalizeJob,
  sleep,
} from "./h3.js";
import { calibratedRate, formatTime, isTerminal, progressSnapshot, updateProgress } from "./progress.js";

export const name = "dsh-h3-video";
export const inject = ["tools"];

const DEFAULTS = {
  baseURL: "",
  apiKey: "",
  apiKeyEnv: "H3_API_KEY",
  model: "",
  shortEdge: 768,
  numInferenceSteps: 50,
  pollIntervalMs: 3000,
  waitGraceMs: 90000,
  jobTimeoutMs: 1800000,
  requestTimeoutMs: 120000,
  outputDir: "",
  workspaceFolder: "videos",
  maxFirstFrameBytes: 20 * 1024 * 1024,
  progressMode: "auto",
  estimateSecondsPerOutputSecond: 137,
  estimateStartupMs: 20000,
  estimateAfterMs: 15000,
};

function plain(value) {
  if (value === null || typeof value !== "object") return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    out[key] = item !== null && typeof item === "object" && typeof item.get === "function" ? item.get() : item;
  }
  return out;
}

function readConfig(source) {
  const user = plain(source) || {};
  const cfg = { ...DEFAULTS, ...user };
  cfg.baseURL = String(cfg.baseURL || process.env.H3_BASE_URL || "").trim();
  if (!["auto", "server", "estimate"].includes(cfg.progressMode)) cfg.progressMode = "auto";
  for (const key of ["estimateSecondsPerOutputSecond", "estimateStartupMs", "estimateAfterMs"]) {
    const value = Number(cfg[key]);
    cfg[key] = Number.isFinite(value) && value >= 0 ? value : DEFAULTS[key];
  }
  cfg.estimateSecondsPerOutputSecond ||= DEFAULTS.estimateSecondsPerOutputSecond;
  cfg.client = {
    baseURL: cfg.baseURL,
    apiKey: cfg.apiKey || process.env[cfg.apiKeyEnv || "H3_API_KEY"] || "",
    model: cfg.model,
    shortEdge: cfg.shortEdge,
    numInferenceSteps: cfg.numInferenceSteps,
    pollIntervalMs: cfg.pollIntervalMs,
    jobTimeoutMs: cfg.jobTimeoutMs,
    requestTimeoutMs: cfg.requestTimeoutMs,
  };
  return cfg;
}

function outputDir(cfg) {
  return cfg.outputDir ? resolve(String(cfg.outputDir)) : join(homedir(), ".dsh", "h3-video", "videos");
}

function stamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return (
    d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" +
    pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds())
  );
}

function mediaTypeFor(file) {
  switch (extname(file).toLowerCase()) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".bmp":
      return "image/bmp";
    default:
      return "image/png";
  }
}

class JobStore {
  constructor() {
    this.file = "";
    this.jobs = new Map();
    this.ready = Promise.resolve();
    this.queue = Promise.resolve();
  }

  configure(dir) {
    if (this.file === join(dir, "jobs.json")) return;
    this.file = join(dir, "jobs.json");
    this.jobs = new Map();
    this.ready = this.load(this.file);
  }

  async load(file) {
    try {
      const raw = JSON.parse(await readFile(file, "utf8"));
      if (file !== this.file) return;
      for (const job of Array.isArray(raw) ? raw : []) {
        if (job && typeof job.id === "string") this.jobs.set(job.id, job);
      }
    } catch {
      /* first run */
    }
  }

  get(id) {
    return this.jobs.get(id);
  }

  findByCallId(callId) {
    if (!callId) return undefined;
    return [...this.jobs.values()]
      .filter((job) => job.callId === callId)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];
  }

  async set(record) {
    this.jobs.set(record.id, record);
    const keep = [...this.jobs.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 50);
    this.jobs = new Map(keep.map((job) => [job.id, job]));
    await this.save();
  }

  save() {
    const file = this.file;
    const rows = [...this.jobs.values()];
    this.queue = this.queue.then(async () => {
      await mkdir(join(file, ".."), { recursive: true });
      const tmp = file + ".tmp";
      await writeFile(tmp, JSON.stringify(rows, null, 2));
      await rename(tmp, file);
    }).catch(() => {});
    return this.queue;
  }
}

function parameterSchema(spec) {
  const properties = {};
  const required = [];
  for (const [key, definition] of Object.entries(spec)) {
    const { required: isRequired, ...rest } = definition;
    properties[key] = rest;
    if (isRequired) required.push(key);
  }
  return required.length > 0 ? { type: "object", properties, required } : { type: "object", properties };
}

const OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    job_id: { type: "string" },
    status: { type: "string" },
    progress: { type: "number" },
    progress_source: { type: "string" },
    server_progress: { type: "number" },
    elapsed_ms: { type: "number" },
    eta_ms: { type: "number" },
    inference_time_s: { type: "number" },
    error: { type: "string" },
    task: { type: "string" },
    model: { type: "string" },
    seconds: { type: "number" },
    aspect_ratio: { type: "string" },
    path: { type: "string" },
    workspace_path: { type: "string" },
    size_bytes: { type: "number" },
    note: { type: "string" },
  },
};

function renderResult(_args, value) {
  if (value.status === "list") return [{ type: "text", text: value.note || "no local H3 jobs" }];
  let summary = "H3 " + value.task + " job " + value.job_id + " - " + value.status;
  if (value.status === "queued") {
    summary += ", waiting " + formatTime(value.elapsed_ms);
  } else if (value.status === "completed" || (value.status === "in_progress" && value.progress > 0)) {
    const filled = Math.floor(value.progress / 10);
    const label = value.progress_source === "estimate" ? "est. " : "";
    summary += " (" + label + value.progress + "%) [" + "█".repeat(filled) + "░".repeat(10 - filled) + "]";
    if (label && value.server_progress && value.server_progress < value.progress) {
      summary += " · live " + value.server_progress + "%";
    }
    summary += " " + formatTime(value.elapsed_ms);
    if (value.eta_ms != null) summary += " · ~" + formatTime(value.eta_ms) + " left";
  } else if (value.status === "in_progress") {
    summary += " · " + formatTime(value.elapsed_ms);
  }
  const lines = [summary];
  if (value.model) lines.push("model: " + value.model);
  if (value.seconds) lines.push("duration: " + value.seconds + "s, short edge 768, audio included");
  if (value.path) lines.push("file: " + value.path);
  if (value.workspace_path && value.workspace_path !== value.path) lines.push("workspace copy: " + value.workspace_path);
  if (value.note) lines.push(value.note);
  return [{ type: "text", text: lines.join("\n") }];
}

function presentationMeta(_args, value) {
  if (!value.job_id) return {};
  return { h3Video: publicStatus(value) };
}

function publicStatus(value) {
  const data = {
    jobId: value.job_id,
    status: value.status,
    progress: value.progress,
    source: value.progress_source,
    serverProgress: value.server_progress,
    seconds: value.seconds,
    task: value.task,
    aspectRatio: value.aspect_ratio,
    sizeBytes: value.size_bytes,
    elapsedMs: value.elapsed_ms,
    etaMs: value.eta_ms,
    path: value.path,
    workspacePath: value.workspace_path,
    error: value.error,
  };
  return Object.fromEntries(Object.entries(data).filter(([, entry]) => entry !== undefined));
}

function workspaceOf(exec) {
  return exec?.agent?.session?.header?.cwd;
}

const TOOL_OUTPUT = { schema: OUTPUT_SCHEMA, render: renderResult, presentationMeta };
const JOB_ROUTE = "/api/h3-video/jobs";
const FILE_ROUTE = "/api/h3-video/file";
const WEB_POLL_MS = 2000;

async function downloadTo(client, record, cfg, signal) {
  const cwd = record.workspaceCwd;
  const dir = outputDir(cfg);
  await mkdir(dir, { recursive: true });
  const name = "h3-" + stamp() + "-" + String(record.id).replace(/[^a-zA-Z0-9]+/g, "").slice(-6) + ".mp4";
  const target = join(dir, name);
  const bytes = await client.content(record.id, signal);
  const temporary = target + ".tmp";
  try {
    await writeFile(temporary, bytes);
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true }).catch(() => {});
  }
  record.path = target;
  record.sizeBytes = bytes.length;
  if (cwd) {
    try {
      const folder = join(cwd, cfg.workspaceFolder || "videos");
      await mkdir(folder, { recursive: true });
      const copy = join(folder, name);
      if (copy !== target) await copyFile(target, copy);
      record.workspace_path = copy;
    } catch {
      /* workspace copy is best effort */
    }
  }
  return record;
}

function videoHandler({ store, current }) {
  return async function serveVideo(request) {
    const headers = { "Cache-Control": "private, max-age=3600", "Accept-Ranges": "bytes" };
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return new Response("missing id", { status: 400, headers });
    const cfg = current();
    store.configure(outputDir(cfg));
    await store.ready;
    const record = store.get(id);
    if (!record?.path) return new Response("not found", { status: 404, headers });
    const root = resolve(outputDir(cfg));
    const file = resolve(record.path);
    if (file !== root && !file.startsWith(root + sep)) return new Response("forbidden", { status: 403, headers });
    let info;
    try {
      info = await stat(file);
    } catch {
      return new Response("not found", { status: 404, headers });
    }
    if (!info.isFile()) return new Response("not found", { status: 404, headers });
    const common = { ...headers, "Content-Type": "video/mp4", "Last-Modified": info.mtime.toUTCString() };
    if (info.size === 0) return new Response(null, { status: 200, headers: { ...common, "Content-Length": "0" } });
    if (request.method === "HEAD") {
      return new Response(null, { status: 200, headers: { ...common, "Content-Length": String(info.size) } });
    }
    let start = 0;
    let end = info.size - 1;
    let status = 200;
    const range = request.headers.get("range");
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (match !== null) {
        const head = match[1];
        const tail = match[2];
        if (head === "" && tail === "") {
          return new Response(null, { status: 416, headers: { ...common, "Content-Range": "bytes */" + info.size } });
        }
        if (head === "") {
          start = Math.max(0, info.size - Number(tail));
        } else {
          start = Number(head);
          if (tail !== "") end = Number(tail);
        }
        if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= info.size) {
          return new Response(null, { status: 416, headers: { ...common, "Content-Range": "bytes */" + info.size } });
        }
        end = Math.min(end, info.size - 1);
        status = 206;
      }
    }
    const length = end - start + 1;
    const responseHeaders = { ...common, "Content-Length": String(length) };
    if (status === 206) responseHeaders["Content-Range"] = "bytes " + start + "-" + end + "/" + info.size;
    return new Response(Readable.toWeb(createReadStream(file, { start, end })), { status, headers: responseHeaders });
  };
}

function lossless(value) {
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined) continue;
    if (typeof item === "number" && !Number.isFinite(item)) continue;
    out[key] = item;
  }
  return out;
}

function valueOf(record, extra = {}) {
  const current = progressSnapshot(record);
  return lossless({
    job_id: record.id,
    status: record.status,
    progress: current.progress,
    progress_source: current.source ?? (record.status === "queued" ? "queued" : undefined),
    server_progress: current.serverProgress,
    elapsed_ms: current.elapsedMs,
    eta_ms: current.etaMs,
    inference_time_s: current.inferenceTimeS,
    task: record.task,
    model: record.model,
    seconds: record.seconds,
    aspect_ratio: record.aspectRatio,
    path: record.path,
    workspace_path: record.workspace_path,
    size_bytes: record.sizeBytes,
    error: record.reason ?? (record.status === "failed" ? "failed" : undefined),
    ...extra,
  });
}

export function apply(ctx, config = {}) {
  const store = new JobStore();
  const checks = new WeakMap();
  const current = () => readConfig(config);
  const serveVideo = videoHandler({ store, current });

  function clientFor(cfg) {
    if (!cfg.baseURL) {
      throw new Error(
        "dsh-h3-video is not configured: set baseURL (or H3_BASE_URL) to the SGLang H3 server root, e.g. http://10.0.0.5:30010"
      );
    }
    return new H3Client(cfg.client);
  }

  const rateFor = (cfg) => calibratedRate(store.jobs.values(), cfg.estimateSecondsPerOutputSecond);

  async function refresh(client, record, cfg, signal, cacheMs = 0) {
    const state = checks.get(record) ?? { checkedAt: 0 };
    if (state.request) return state.request;
    if (isTerminal(record.status) && (record.status !== "completed" || record.path)) return record;
    if (Date.now() - state.checkedAt < cacheMs) {
      if (state.error) throw state.error;
      return record;
    }
    checks.set(record, state);
    state.request = (async () => {
      const previous = { ...record };
      let job;
      try {
        job = await client.get(record.id, signal);
      } catch (error) {
        if (error?.status !== 404) throw error;
        job = { status: "expired", progress: 0 };
      }
      // A cancellation can finish while the upstream GET is outstanding.
      if (isTerminal(record.status) && record.status !== "completed") return record;
      updateProgress(record, job, cfg, rateFor(cfg));
      if (record.status === "expired") record.reason = "expired";
      if (record.status === "completed" && !record.path) await downloadTo(client, record, cfg, signal);
      if (!store.get(record.id) || Object.keys(record).some((key) => previous[key] !== record[key])) {
        await store.set(record);
      }
      return record;
    })();
    try {
      state.error = undefined;
      return await state.request;
    } catch (error) {
      state.error = error;
      throw error;
    } finally {
      state.checkedAt = Date.now();
      state.request = undefined;
    }
  }

  async function settle(client, record, cfg, exec, waitMode) {
    const budget = waitMode === "until_done" ? cfg.jobTimeoutMs : Math.min(cfg.waitGraceMs, cfg.jobTimeoutMs);
    const deadline = Date.now() + budget;
    const signal = exec?.signal;
    try {
      while (!signal?.aborted && Date.now() < deadline) {
        await refresh(client, record, cfg, signal);
        if (isTerminal(record.status)) return resultOf(record);
        const remaining = deadline - Date.now();
        if (remaining > 0) await sleep(Math.min(cfg.pollIntervalMs, remaining), signal);
      }
    } catch (error) {
      if (!signal?.aborted) throw error;
    }
    return isTerminal(record.status) ? resultOf(record) : valueOf(record, {
      note: "job is active; call h3_check_video with this job_id to check again",
    });
  }

  function resultOf(record) {
    if (record.status === "expired") return valueOf(record, { note: "H3 job is no longer available on the server" });
    const error = record.rawError;
    const message = error?.message || error?.code;
    return valueOf(record, message ? { note: "upstream error: " + message } : {});
  }

  // Use the installed Host connection's owner-only route so a browser never
  // receives the H3 API key or gains an arbitrary upstream job lookup.
  ctx.inject?.(["webServer", "connection"], (webCtx) => {
    webCtx.connection.fetch.register({
      path: JOB_ROUTE,
      methods: ["GET"],
      requestBody: "buffered",
      async fetch(request) {
        const headers = { "Cache-Control": "no-store" };
        const params = new URL(request.url).searchParams;
        const id = params.get("id");
        const callId = params.get("callId");
        const cfg = current();
        store.configure(outputDir(cfg));
        await store.ready;
        const record = id ? store.get(id) : store.findByCallId(callId);
        if (!record) return Response.json({ error: "unknown_job" }, { status: 404, headers });
        try {
          await refresh(clientFor(cfg), record, cfg, undefined, WEB_POLL_MS);
          return Response.json(publicStatus(valueOf(record)), { headers });
        } catch {
          return Response.json({ error: "status_unavailable" }, { status: 503, headers });
        }
      },
    });
    webCtx.connection.fetch.register({
      path: FILE_ROUTE,
      methods: ["GET", "HEAD"],
      requestBody: "buffered",
      fetch: serveVideo,
    });
  });

  ctx.tools.register({
    name: "h3_generate_video",
    description:
      "Generate a video with a local MiniMax-H3 deployment on SGLang. H3 writes picture and stereo audio together, 4-15 seconds, 768 short edge, 24 fps. " +
      "task=t2va is text-only; task=fl2va animates a first frame supplied as first_frame (a file path in the session workspace) and forces aspect_ratio=auto. " +
      "The server's --model-variant must advertise the chosen task (fl2va usually serves both t2va and fl2va, ref2va is not supported by this tool). " +
      "Long renders do not block: with wait=grace (default) the call returns a job_id after the grace window; poll it with h3_check_video. " +
      "Inside a short-lived execution (for example a 120s run_code), use wait=none and poll separately: the default grace window can hit the caller's timeout and abort the tool call.",
    parameters: parameterSchema({
      prompt: {
        type: "string",
        required: true,
        description:
          "Complete visual and audio description. H3 generates the soundtrack too, so describe ambience, music and speech. Camera movement must be stated explicitly.",
      },
      task: {
        type: "string",
        enum: ["t2va", "fl2va"],
        description:
          "OMIT to auto-select: fl2va when first_frame is given, otherwise t2va. Ask the server's /v1/models when unsure which partition is loaded.",
      },
      first_frame: {
        type: "string",
        description:
          "Optional image path used as the clip's first frame; relative paths resolve against the session workspace. Supplying it selects fl2va.",
      },
      seconds: {
        type: "number",
        description: "Clip duration in seconds, clamped to H3's 4-15 range. Default 5.",
      },
      aspect_ratio: {
        type: "string",
        enum: [...H3_ASPECT_RATIOS, "auto"],
        description:
          "t2va only: one of 21:9, 16:9, 4:3, 1:1, 3:4, 9:16 (or auto). Ignored for fl2va, which always uses auto. Default 16:9.",
      },
      seed: { type: "number", description: "Optional integer seed for reproducible sampling." },
      wait: {
        type: "string",
        enum: ["grace", "until_done", "none"],
        description:
          "grace (default) waits up to waitGraceMs then returns the job id; until_done blocks for the whole render; none submits and returns immediately. Inside a short-lived execution, prefer none + h3_check_video.",
      },
    }),
    output: TOOL_OUTPUT,
    async execute(args, exec) {
      const cfg = current();
      store.configure(outputDir(cfg));
      await store.ready;
      const client = clientFor(cfg);
      const cwd = workspaceOf(exec) || process.cwd();

      let task = args.task;
      let conditions = [];
      if (args.first_frame) {
        if (task && task !== "fl2va") throw new Error("first_frame requires task=fl2va (or omit task)");
        const file = isAbsolute(args.first_frame) ? args.first_frame : resolve(cwd, args.first_frame);
        const bytes = await readFile(file);
        if (bytes.length > cfg.maxFirstFrameBytes) throw new Error("first frame exceeds 20 MB");
        conditions = [keyframeCondition(dataURI(bytes, mediaTypeFor(file)), 0)];
        task = "fl2va";
      } else {
        if (task === "fl2va") throw new Error("task=fl2va needs first_frame");
        task = task || "t2va";
      }
      if (!String(args.prompt || "").trim()) throw new Error("prompt is required");

      const aspectRatio = args.aspect_ratio || "16:9";
      if (task === "t2va" && aspectRatio !== "auto" && !H3_ASPECT_RATIOS.includes(aspectRatio)) {
        throw new Error("aspect_ratio must be one of " + H3_ASPECT_RATIOS.join(", ") + " or auto");
      }

      const { job, model, seconds } = await client.create(
        {
          prompt: String(args.prompt).trim(),
          task,
          conditions,
          seconds: clampSeconds(args.seconds),
          aspectRatio,
          seed: args.seed,
        },
        exec && exec.signal,
      );
      const record = {
        id: job.id,
        task,
        prompt: String(args.prompt).trim().slice(0, 2000),
        model,
        seconds,
        aspectRatio: task === "fl2va" ? "auto" : aspectRatio,
        createdAt: Date.now(),
        workspaceCwd: workspaceOf(exec),
        callId: exec?.callId,
      };
      updateProgress(record, normalizeJob(job), cfg, rateFor(cfg));
      if (record.status === "completed") await downloadTo(client, record, cfg, exec?.signal);
      await store.set(record);

      if (isTerminal(record.status)) return resultOf(record);
      if (args.wait === "none") {
        return valueOf(record, { note: "submitted; poll with h3_check_video" });
      }
      return settle(client, record, cfg, exec, args.wait || "grace");
    },
  });

  ctx.tools.register({
    name: "h3_check_video",
    description:
      "Check one MiniMax-H3 job by id (or list the last few local jobs when job_id is omitted). Completed jobs are downloaded once and the local MP4 path is returned. " +
      "Use after h3_generate_video returned a job_id instead of waiting.",
    parameters: parameterSchema({
      job_id: { type: "string", description: "Job id returned by h3_generate_video. Omit to list recent jobs." },
    }),
    output: TOOL_OUTPUT,
    async execute(args, exec) {
      const cfg = current();
      store.configure(outputDir(cfg));
      await store.ready;
      if (!args.job_id) {
        const recent = [...store.jobs.values()]
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
          .slice(0, 10)
          .map((job) => job.id + " " + job.status + " " + job.task + " " + new Date(job.createdAt).toISOString());
        return lossless({
          job_id: "",
          status: "list",
          progress: 0,
          task: "",
          model: "",
          seconds: 0,
          aspect_ratio: "",
          note: recent.length ? recent.join("\n") : "no local H3 jobs",
        });
      }
      const client = clientFor(cfg);
      const record = store.get(args.job_id) || { id: args.job_id, task: "unknown" };
      record.workspaceCwd ||= workspaceOf(exec);
      await refresh(client, record, cfg, exec?.signal);
      return resultOf(record);
    },
  });

  ctx.tools.register({
    name: "h3_cancel_video",
    description:
      "Cancel a queued or running MiniMax-H3 job so the GPU is freed for other work. SGLang stops at a stage boundary; work already submitted to the GPU may finish first.",
    parameters: parameterSchema({
      job_id: { type: "string", required: true, description: "Job id to cancel." },
    }),
    output: TOOL_OUTPUT,
    async execute(args, exec) {
      const cfg = current();
      store.configure(outputDir(cfg));
      await store.ready;
      const client = clientFor(cfg);
      const record = store.get(args.job_id) || {
        id: args.job_id,
        task: "unknown",
        createdAt: Date.now(),
        status: "queued",
        progress: 0,
      };
      try {
        await client.cancel(args.job_id, exec && exec.signal);
        updateProgress(record, { status: "failed" }, cfg, rateFor(cfg));
        record.reason = "cancelled";
      } catch (error) {
        if (error && error.status === 404) {
          updateProgress(record, { status: "expired" }, cfg, rateFor(cfg));
          record.reason = "expired";
        } else {
          throw error;
        }
      }
      await store.set(record);
      return valueOf(record, { note: "cancellation requested" });
    },
  });
}
