const TERMINAL = new Set(["completed", "failed", "cancelled", "canceled", "deleted", "expired"]);

function finite(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function isTerminal(status) {
  return TERMINAL.has(status);
}

export function calibratedRate(records, fallback) {
  const rates = [...records]
    .filter(({ status, seconds, inferenceTimeS }) => status === "completed" && seconds > 0 && inferenceTimeS > 0)
    .sort((a, b) => (b.completedAt || b.createdAt) - (a.completedAt || a.createdAt))
    .slice(0, 5)
    .map(({ seconds, inferenceTimeS }) => Math.max(60, Math.min(300, inferenceTimeS / seconds)))
    .sort((a, b) => a - b);
  if (!rates.length) return fallback;
  return (rates[Math.floor((rates.length - 1) / 2)] + rates[Math.floor(rates.length / 2)]) / 2;
}

export function updateProgress(record, job, cfg, rate, now = Date.now()) {
  if (!finite(record.createdAt, 0)) record.createdAt = finite(job.createdAt, 0) || now;
  record.model ||= job.model;
  const seconds = Number(job.seconds);
  record.seconds = finite(seconds, 0) > 0 ? seconds : finite(record.seconds, 0);
  record.status = job.status === "queued" && record.startedAt ? "in_progress" : job.status;
  record.rawError = job.error;

  if (isTerminal(record.status)) {
    record.completedAt = finite(job.completedAt, 0) || now;
    record.inferenceTimeS = finite(job.inferenceTimeS, undefined);
    record.progress = record.status === "completed" ? 100 : 0;
    record.progressSource = record.status === "completed" ? "completed" : undefined;
    return;
  }

  if (record.status !== "in_progress") {
    record.progress = 0;
    record.progressSource = record.status === "queued" ? "queued" : undefined;
    return;
  }

  if (!finite(record.startedAt, 0)) record.startedAt = finite(job.startedAt, 0) || now;
  const startup = finite(cfg.estimateStartupMs, 20000);
  const rateValue = Math.max(60, Math.min(300, finite(rate, 137)));
  if (!(finite(record.expectedMs, 0) > 0)) {
    record.expectedMs = Math.max(1, (record.seconds || 5) * rateValue * 1000 + startup);
  }

  // Records written by 0.1.1 can contain a real value without a source field.
  const priorServer = finite(record.lastServerProgress, 0) || (record.progressSource == null ? finite(record.progress, 0) : 0);
  const server = finite(job.progress, 0) > 0 && job.progress < 100 ? job.progress : 0;
  record.lastServerProgress = Math.max(priorServer, server);
  const displayedEstimate = cfg.progressMode !== "server" && record.progressSource === "estimate" ? Math.max(0, Math.min(99, finite(record.progress, 0))) : 0;
  const elapsed = Math.max(0, finite(now - record.startedAt, 0));

  if (cfg.progressMode !== "estimate" && record.lastServerProgress > 0) {
    // Freeze an estimate that ran ahead. The exact server value is available
    // immediately, and the bar becomes live when it reaches the same value.
    record.progress = Math.max(0, Math.min(99, Math.max(displayedEstimate, record.lastServerProgress)));
    record.progressSource = displayedEstimate > record.lastServerProgress ? "estimate" : "server";
  } else if (cfg.progressMode !== "server" && elapsed >= finite(cfg.estimateAfterMs, 15000)) {
    const estimate = Math.max(1, Math.min(99, Math.floor(finite(elapsed / record.expectedMs * 100, 1))));
    record.progress = Math.max(0, Math.min(99, Math.max(displayedEstimate, estimate)));
    record.progressSource = "estimate";
  } else {
    record.progress = 0;
    record.progressSource = undefined;
  }
}

export function progressSnapshot(record, now = Date.now()) {
  const { status, progressSource: source } = record;
  const rawProgress = status === "completed" ? 100 : finite(record.progress, 0);
  const progress = Math.max(0, Math.min(100, rawProgress));
  const startedAt = finite(record.startedAt, 0) || undefined;
  const createdAt = finite(record.createdAt, 0) || undefined;
  const completedAt = finite(record.completedAt, 0) || undefined;
  const inferenceTimeS = finite(record.inferenceTimeS, undefined);
  const expectedMs = finite(record.expectedMs, 0);
  const displayStart = createdAt || startedAt || now;
  const elapsedMs = isTerminal(status) && finite(inferenceTimeS, 0) > 0
    ? Math.round(finite(inferenceTimeS, 0) * 1000)
    : Math.max(0, finite((completedAt || now) - displayStart, 0));
  const estimateElapsed = Math.max(0, finite((completedAt || now) - (startedAt || createdAt || now), 0));
  const serverProgress = finite(record.lastServerProgress, 0) > 0 ? record.lastServerProgress : undefined;
  let etaMs;
  if (status === "in_progress" && expectedMs > 0) {
    const fraction = source === "server" ? progress / 100 : estimateElapsed / expectedMs;
    const eta = expectedMs * (1 - fraction);
    if (Number.isFinite(eta) && eta >= 0) etaMs = Math.round(eta);
  }
  return { progress, source, elapsedMs, etaMs, serverProgress, inferenceTimeS };
}

export function formatTime(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return seconds + "s";
  if (minutes < 60) return minutes + "m" + String(seconds % 60).padStart(2, "0") + "s";
  return Math.floor(minutes / 60) + "h" + String(minutes % 60).padStart(2, "0") + "m";
}
