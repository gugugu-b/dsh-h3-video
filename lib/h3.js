/**
 * MiniMax-H3 client for the SGLang Diffusion server.
 *
 * Speaks the model's canonical contract, not the generic OpenAI video shape:
 *   POST   /v1/videos              {task, conditions, target, ...}
 *   GET    /v1/videos/{id}
 *   GET    /v1/videos/{id}/content
 *   DELETE /v1/videos/{id}
 *   GET    /v1/models
 *
 * Reference: sglang/multimodal_gen/.../minimax_h3/{video_adapter,request_validation}.py
 */

import { isTerminal } from "./progress.js";

export const H3_ASPECT_RATIOS = ["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"];
export const H3_MIN_SECONDS = 4;
export const H3_MAX_SECONDS = 15;

export function normalizeBaseURL(value) {
  let base = String(value || "").trim().replace(/\/+$/, "");
  if (!base) throw new Error("H3 base URL is not configured (config.baseURL or H3_BASE_URL)");
  if (!/^https?:\/\//i.test(base)) base = "http://" + base;
  if (!/\/v1$/i.test(base)) base += "/v1";
  return base;
}

export function clampSeconds(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 5;
  return Math.min(H3_MAX_SECONDS, Math.max(H3_MIN_SECONDS, n));
}

export function inferAspectRatio(width, height) {
  const target = width / Math.max(1, height);
  let best = "16:9";
  let bestDelta = Infinity;
  for (const label of H3_ASPECT_RATIOS) {
    const [a, b] = label.split(":").map(Number);
    const delta = Math.abs(target - a / b);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = label;
    }
  }
  return best;
}

/** Build one H3 conditions entry for a first/last frame. */
export function keyframeCondition(uri, frameIndex = 0) {
  return { type: "image", uri, role: "keyframe", frame_index: frameIndex };
}

export function dataURI(buffer, mediaType = "image/png") {
  return "data:" + mediaType + ";base64," + Buffer.from(buffer).toString("base64");
}

function upstreamError(status, payload) {
  const message =
    (payload && payload.error && (payload.error.message || payload.error.code)) ||
    (typeof payload === "string" ? payload : JSON.stringify(payload));
  const error = new Error("H3 " + status + ": " + (message || "request failed"));
  error.status = status;
  error.payload = payload;
  return error;
}

export class H3Client {
  constructor(options = {}) {
    this.baseURL = normalizeBaseURL(options.baseURL);
    this.apiKey = options.apiKey || "";
    this.model = options.model || "";
    this.shortEdge = Number(options.shortEdge) || 768;
    this.steps = Number(options.numInferenceSteps) || 50;
    this.pollIntervalMs = Number(options.pollIntervalMs) || 3000;
    this.jobTimeoutMs = Number(options.jobTimeoutMs) || 30 * 60 * 1000;
    this.requestTimeoutMs = Number(options.requestTimeoutMs) || 120000;
    this.fetch = options.fetch || globalThis.fetch;
    this._models = undefined;
    this._modelsAt = 0;
  }

  headers(extra = {}) {
    const headers = { ...extra };
    if (this.apiKey) headers.Authorization = "Bearer " + this.apiKey;
    return headers;
  }

  async json(method, path, body, signal) {
    const init = { method, headers: this.headers() };
    if (body !== undefined) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    init.signal = signal || AbortSignal.timeout(this.requestTimeoutMs);
    const response = await this.fetch(this.baseURL + path, init);
    const text = await response.text();
    let payload;
    try {
      payload = text ? JSON.parse(text) : {};
    } catch {
      payload = text;
    }
    if (!response.ok) throw upstreamError(response.status, payload);
    return payload;
  }

  /** Served model id plus the task types this deployment advertises. */
  async describe(signal) {
    const now = Date.now();
    if (this._models && now - this._modelsAt < 60000) return this._models;
    const payload = await this.json("GET", "/models", undefined, signal);
    const first = Array.isArray(payload.data) ? payload.data[0] : undefined;
    if (!first) throw new Error("H3 server returned no models");
    const advertised = Array.isArray(first.supported_task_types)
      ? first.supported_task_types.map((task) => String(task).toLowerCase())
      : [];
    this._models = {
      id: this.model || first.id,
      taskType: String(first.task_type || "").toLowerCase(),
      supported: advertised,
      advertisesTasks: advertised.length > 0,
    };
    this._modelsAt = now;
    return this._models;
  }

  async create({ prompt, task, conditions, seconds, aspectRatio, seed }, signal) {
    const info = await this.describe(signal);
    // Older 0.5.x servers omit supported_task_types; only fail when the server
    // actually enumerates tasks and this one is not among them.
    if (info.supported.length > 0 && !info.supported.includes(task)) {
      const hint = info.supported.includes("t2i") || info.supported.includes("i2i")
        ? " This endpoint is an H3-Image server (T2I/I2I), not the video partition."
        : "";
      throw new Error(
        "H3 deployment does not serve task " + task + " (serves: " + info.supported.join(", ") + ")." + hint
      );
    }
    const duration = clampSeconds(seconds);
    const body = {
      model: info.id,
      prompt,
      task,
      conditions,
      target: {
        short_edge: this.shortEdge,
        // fl2va only accepts "auto"; t2va accepts auto or a finite ratio.
        aspect_ratio: task === "fl2va" ? "auto" : aspectRatio || "16:9",
        duration_seconds: duration,
      },
      num_inference_steps: this.steps,
    };
    if (Number.isInteger(seed)) body.seed = seed;
    const job = await this.json("POST", "/videos", body, signal);
    return { job, model: info.id, seconds: duration };
  }

  async get(id, signal) {
    const job = await this.json("GET", "/videos/" + encodeURIComponent(id), undefined, signal);
    return normalizeJob(job);
  }

  async content(id, signal) {
    const init = { headers: this.headers() };
    init.signal = signal || AbortSignal.timeout(this.requestTimeoutMs);
    const response = await this.fetch(this.baseURL + "/videos/" + encodeURIComponent(id) + "/content", init);
    if (!response.ok) {
      const text = await response.text();
      throw upstreamError(response.status, text);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  async cancel(id, signal) {
    const init = { method: "DELETE", headers: this.headers() };
    init.signal = signal || AbortSignal.timeout(this.requestTimeoutMs);
    const response = await this.fetch(this.baseURL + "/videos/" + encodeURIComponent(id), init);
    if (!response.ok) throw upstreamError(response.status, await response.text());
    return normalizeJob(await response.json().catch(() => ({})));
  }

  async wait(id, { signal, onProgress, timeoutMs } = {}) {
    const deadline = Date.now() + (timeoutMs || this.jobTimeoutMs);
    let last;
    while (Date.now() < deadline) {
      if (signal && signal.aborted) throw signal.reason || new Error("aborted");
      last = await this.get(id, signal);
      if (onProgress) onProgress(last);
      if (isTerminal(last.status)) return last;
      await sleep(this.pollIntervalMs, signal);
    }
    throw new Error("H3 job " + id + " did not finish within " + Math.round((timeoutMs || this.jobTimeoutMs) / 1000) + "s");
  }
}

export function normalizeJob(job) {
  const out = { ...job };
  const status = String(job.status || "queued").toLowerCase();
  out.status = status === "cancelled" || status === "canceled" ? "failed" : status;
  const progress = Number(job.progress);
  out.progress = Number.isFinite(progress) ? Math.max(0, Math.min(100, Math.round(progress))) : 0;
  if (out.status === "completed") out.progress = 100;
  out.createdAt = asEpochMs(job.created_at ?? job.created);
  out.startedAt = asEpochMs(job.started_at);
  out.completedAt = asEpochMs(job.completed_at);
  const inferenceTime = Number(job.inference_time_s);
  if (Number.isFinite(inferenceTime) && inferenceTime > 0) out.inferenceTimeS = inferenceTime;
  return out;
}

function asEpochMs(value) {
  const number = Number(value);
  if (Number.isFinite(number) && number > 0) return number < 1e12 ? number * 1000 : number;
  if (typeof value === "string") return Date.parse(value) || undefined;
}

export function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(signal.reason || new Error("aborted"));
    }
    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}
