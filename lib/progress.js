const TERMINAL = new Set(["completed", "failed", "cancelled", "canceled", "deleted", "expired"]);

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
  record.createdAt ||= job.createdAt || now;
  record.model ||= job.model;
  record.seconds = Number(job.seconds) || record.seconds || 0;
  record.status = job.status === "queued" && record.startedAt ? "in_progress" : job.status;
  record.rawError = job.error;

  if (isTerminal(record.status)) {
    record.completedAt = job.completedAt || now;
    record.inferenceTimeS = job.inferenceTimeS;
    record.progress = record.status === "completed" ? 100 : 0;
    record.progressSource = record.status === "completed" ? "completed" : undefined;
    return;
  }

  if (record.status !== "in_progress") {
    record.progress = 0;
    record.progressSource = record.status === "queued" ? "queued" : undefined;
    return;
  }

  record.startedAt ||= job.startedAt || now;
  record.expectedMs ||= (record.seconds || 5) * rate * 1000 + cfg.estimateStartupMs;

  // Records written by 0.1.1 can contain a real value without a source field.
  const priorServer = record.lastServerProgress ?? (record.progressSource == null ? record.progress : 0);
  const server = job.progress > 0 && job.progress < 100 ? job.progress : 0;
  record.lastServerProgress = Math.max(priorServer || 0, server);
  const displayedEstimate = cfg.progressMode !== "server" && record.progressSource === "estimate" ? record.progress : 0;
  const elapsed = Math.max(0, now - record.startedAt);

  if (cfg.progressMode !== "estimate" && record.lastServerProgress > 0) {
    // Freeze an estimate that ran ahead. The exact server value is available
    // immediately, and the bar becomes live when it reaches the same value.
    record.progress = Math.max(displayedEstimate, record.lastServerProgress);
    record.progressSource = displayedEstimate > record.lastServerProgress ? "estimate" : "server";
  } else if (cfg.progressMode !== "server" && elapsed >= cfg.estimateAfterMs) {
    const estimate = Math.max(1, Math.min(99, Math.floor(elapsed / record.expectedMs * 100)));
    record.progress = Math.max(displayedEstimate, estimate);
    record.progressSource = "estimate";
  } else {
    record.progress = 0;
    record.progressSource = undefined;
  }
}

export function progressSnapshot(record, now = Date.now()) {
  const { status, progressSource: source, startedAt, createdAt, completedAt, inferenceTimeS, expectedMs } = record;
  const progress = status === "completed" ? 100 : record.progress || 0;
  const elapsedMs = isTerminal(status) && inferenceTimeS > 0
    ? Math.round(inferenceTimeS * 1000)
    : Math.max(0, (completedAt || now) - (startedAt || createdAt || now));
  const serverProgress = record.lastServerProgress || undefined;
  let etaMs;
  if (status === "in_progress" && expectedMs) {
    const fraction = source === "server" ? progress / 100 : elapsedMs / expectedMs;
    etaMs = Math.round(Math.max(0, expectedMs * (1 - fraction)));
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
