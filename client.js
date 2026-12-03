window.__ModuleLoader__.load({
  id: "dsh-h3-video",
  factory(require) {
    const { createElement: h, useEffect, useState } = require("react");
    const slot = "tool.call.toolview";
    const tools = ["h3_generate_video", "h3_check_video", "h3_cancel_video"];
    const terminal = new Set(["completed", "failed", "cancelled", "canceled", "deleted", "expired"]);
    const cancelled = new Set(["cancelled", "canceled", "deleted"]);
    const pollMs = 2000;
    const styleId = "dsh-h3-video-style";

    const en = {
      title: "MiniMax-H3 video",
      preparing: "Preparing", queued: "Queued", in_progress: "Generating", completed: "Completed",
      failed: "Failed", aborted: "Interrupted", cancelled: "Cancelled", expired: "Expired",
      waiting: "Waiting", elapsed: "Elapsed", total: "Total", eta: "Remaining",
      live: "Live", estimate: "est.", done: "Done",
      open: "Open MP4", error: "Video generation failed",
      list: "Recent jobs", listLoading: "Reading recent jobs…", noJobs: "No local jobs",
      label: "Video generation progress", video: "Generated video",
      noPreview: "Preview unavailable", noFile: "Video file is not available",
      taskT2va: "Text to video", taskFl2va: "First-frame animation", taskOther: "Video",
      seconds: "s", queuedHint: "Waiting for a GPU slot",
      expiredHint: "The server no longer keeps this job.", cancelledHint: "Generation was cancelled.",
      abortedHint: "The tool call was aborted by the outer timeout. The job may still be running; check it with h3_check_video.",
      preparingHint: "Submitting to the H3 server",
    };
    const zh = {
      title: "MiniMax-H3 视频",
      preparing: "准备中", queued: "排队中", in_progress: "生成中", completed: "已完成",
      failed: "失败", aborted: "已中断", cancelled: "已取消", expired: "已失效",
      waiting: "已等待", elapsed: "已用", total: "总用时", eta: "预计剩余",
      live: "实时", estimate: "估算", done: "完成",
      open: "打开 MP4", error: "视频生成失败",
      list: "最近任务", listLoading: "正在读取最近任务…", noJobs: "没有本地任务",
      label: "视频生成进度", video: "生成的视频",
      noPreview: "暂无预览", noFile: "视频文件不可用",
      taskT2va: "文生视频", taskFl2va: "首帧动画", taskOther: "视频",
      seconds: " 秒", queuedHint: "等待 GPU 空闲",
      expiredHint: "服务端已不保留这个任务。", cancelledHint: "生成已取消。",
      abortedHint: "工具调用被外层超时中断。任务可能仍在服务端运行，可用 h3_check_video 续查。",
      preparingHint: "正在提交到 H3 服务",
    };

    const STYLE = [
      ".h3v-card{box-sizing:border-box;width:100%;min-width:0;display:grid;gap:10px;padding:13px 14px;border:1px solid var(--dsw-alias-border-l2,#e6e9ef);border-radius:12px;background:linear-gradient(180deg,rgba(79,124,255,.055),rgba(79,124,255,0) 46%),var(--dsw-alias-bg-layer-3,#fff);color:var(--dsw-alias-label-primary,#111827);font-size:13px;line-height:1.45}",
      ".h3v-card,.h3v-card *{box-sizing:border-box}",
      ".h3v-head{display:flex;align-items:flex-start;gap:10px;min-width:0}",
      ".h3v-icon{flex:none;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#4f7cff 0%,#7c5cff 100%);box-shadow:0 3px 10px rgba(79,124,255,.28)}",
      ".h3v-icon svg{width:20px;height:20px;display:block}",
      ".h3v-heading{flex:1;min-width:0;display:grid;gap:2px}",
      ".h3v-eyebrow{font-size:10px;font-weight:650;letter-spacing:.09em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,#7b818b);line-height:1.4}",
      ".h3v-title-row{display:flex;align-items:center;gap:7px;flex-wrap:wrap;min-width:0}",
      ".h3v-title{font-size:14px;font-weight:650;line-height:1.35;letter-spacing:-.005em;color:var(--dsw-alias-label-primary,#111827)}",
      ".h3v-pill{display:inline-flex;align-items:center;gap:5px;padding:1px 7px;border-radius:999px;border:1px solid transparent;font-size:10.5px;font-weight:600;line-height:18px;white-space:nowrap;color:var(--dsw-alias-label-secondary,#5b6472);background:var(--dsw-alias-bg-layer-2,#f1f3f7)}",
      ".h3v-dot{width:5px;height:5px;border-radius:50%;background:currentColor;flex:none}",
      ".h3v-prompt{font-size:11.5px;line-height:1.45;color:var(--dsw-alias-label-tertiary,#7b818b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}",
      ".h3v-percent{flex:none;text-align:right;min-width:44px;font-variant-numeric:tabular-nums;display:grid;gap:1px;align-content:start}",
      ".h3v-percent b{font-size:19px;line-height:1.15;font-weight:650;letter-spacing:-.02em;color:var(--h3v-accent,#2563eb)}",
      ".h3v-percent span{font-size:10px;font-weight:600;color:var(--dsw-alias-label-tertiary,#7b818b);letter-spacing:.02em}",
      ".h3v-progress{position:relative;height:7px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#edf0f5);overflow:hidden}",
      ".h3v-progress-fill{height:100%;width:0;border-radius:inherit;background:linear-gradient(90deg,#4f7cff,#7c5cff);transition:width .4s ease;position:relative;overflow:hidden}",
      ".h3v-progress.is-running .h3v-progress-fill::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);transform:translateX(-100%);animation:h3v-shine 1.6s ease-in-out infinite}",
      ".h3v-progress.is-indeterminate .h3v-progress-fill{width:34%;animation:h3v-slide 1.5s ease-in-out infinite}",
      ".h3v-progress.is-queued .h3v-progress-fill{background:linear-gradient(90deg,#f59e0b,#d97706)}",
      ".h3v-progress.is-failed .h3v-progress-fill{background:linear-gradient(90deg,#ef4444,#dc2626)}",
      ".h3v-progress.is-done .h3v-progress-fill{background:linear-gradient(90deg,#22c55e,#16a34a)}",
      ".h3v-progress.is-muted .h3v-progress-fill{background:var(--dsw-alias-label-dimmed,#94a3b8)}",
      ".h3v-skeleton{height:7px;border-radius:999px;background:linear-gradient(90deg,var(--dsw-alias-bg-layer-2,#edf0f5) 25%,var(--dsw-alias-bg-layer-1,#f7f8fa) 37%,var(--dsw-alias-bg-layer-2,#edf0f5) 63%);background-size:400% 100%;animation:h3v-skeleton 1.4s ease infinite}",
      ".h3v-foot{display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:wrap;min-width:0}",
      ".h3v-stats{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#7b818b);font-variant-numeric:tabular-nums}",
      ".h3v-stats b{font-weight:600;color:var(--dsw-alias-label-secondary,#5b6472)}",
      ".h3v-chips{display:flex;align-items:center;gap:5px;flex-wrap:wrap}",
      ".h3v-chip{display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:5px;background:var(--dsw-alias-bg-layer-2,#f1f3f7);color:var(--dsw-alias-label-secondary,#5b6472);font-size:10.5px;line-height:17px;white-space:nowrap}",
      ".h3v-chip.is-live{color:#1d4ed8;background:rgba(37,99,235,.08)}",
      ".h3v-chip.is-est{color:#b45309;background:rgba(217,119,6,.09)}",
      ".h3v-media-wrap{display:grid;gap:8px;min-width:0}",
      ".h3v-media{position:relative;border-radius:9px;overflow:hidden;background:radial-gradient(120% 140% at 20% 0%,#1e3a8a 0%,#0b1220 70%);line-height:0}",
      ".h3v-media video{display:block;width:100%;max-height:280px;background:#000;object-fit:contain}",
      ".h3v-fallback{appearance:none;width:100%;min-height:112px;display:grid;place-items:center;gap:7px;padding:18px;border:0;border-radius:9px;background:radial-gradient(120% 130% at 20% 0%,#3357c9 0%,#1b2a5b 55%,#0b1220 100%);color:#fff;cursor:pointer;font:inherit}",
      ".h3v-fallback:hover{filter:brightness(1.06)}",
      ".h3v-fallback:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4c78ff);outline-offset:2px}",
      ".h3v-fallback.is-static{cursor:default}",
      ".h3v-play{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.35);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}",
      ".h3v-play svg{width:16px;height:16px;margin-left:2px}",
      ".h3v-fallback-text{font-size:11.5px;color:rgba(255,255,255,.82)}",
      ".h3v-actions{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;min-width:0}",
      ".h3v-file{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#7b818b)}",
      ".h3v-button{appearance:none;flex:none;display:inline-flex;align-items:center;gap:6px;border:0;border-radius:8px;padding:6px 12px;background:linear-gradient(135deg,#4f7cff,#6d5cff);color:#fff;font:inherit;font-size:12px;font-weight:600;line-height:1.2;cursor:pointer;box-shadow:0 2px 6px rgba(79,124,255,.22);transition:filter .15s,transform .15s}",
      ".h3v-button:hover{filter:brightness(1.06)}",
      ".h3v-button:active{transform:translateY(1px)}",
      ".h3v-button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4c78ff);outline-offset:2px}",
      ".h3v-button svg{width:13px;height:13px}",
      ".h3v-error{padding:8px 10px;border:1px solid rgba(239,68,68,.2);border-radius:8px;background:rgba(239,68,68,.07);color:var(--dsw-alias-label-error,#b91c1c);font-size:11.5px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;max-height:96px;overflow:auto}",
      ".h3v-error.is-aborted{border-color:rgba(217,119,6,.24);background:rgba(217,119,6,.07);color:var(--dsw-alias-state-warn-label,#b45309)}",
      ".h3v-hint{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#7b818b)}",
      ".h3v-compact{box-sizing:border-box;display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;padding:7px 10px;border:1px solid var(--dsw-alias-border-l2,#e6e9ef);border-radius:9px;background:var(--dsw-alias-bg-layer-3,#fff);color:var(--dsw-alias-label-primary,#111827);font-size:11.5px;line-height:1.4}",
      ".h3v-compact .h3v-icon{width:24px;height:24px;border-radius:7px;box-shadow:none;animation:none}",
      ".h3v-compact .h3v-icon svg{width:14px;height:14px}",
      ".h3v-compact-title{font-weight:650;font-size:12px;white-space:nowrap}",
      ".h3v-compact-pct{font-weight:650;font-variant-numeric:tabular-nums;color:var(--h3v-accent,#2563eb)}",
      ".h3v-compact-meta{color:var(--dsw-alias-label-tertiary,#7b818b);font-variant-numeric:tabular-nums;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}",
      ".h3v-compact-meta.is-error{color:var(--dsw-alias-label-error,#b91c1c)}",
      ".h3v-compact-meta.is-warn{color:var(--dsw-alias-state-warn-label,#b45309)}",
      ".h3v-compact-bar{flex:none;width:56px;height:4px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#edf0f5);overflow:hidden}",
      ".h3v-compact-bar span{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#4f7cff,#7c5cff)}",
      ".h3v-compact[data-status='in_progress']{--h3v-accent:#2563eb}",
      ".h3v-compact[data-status='queued']{--h3v-accent:#b45309}",
      ".h3v-compact[data-status='completed']{--h3v-accent:#15803d}",
      ".h3v-compact[data-status='failed']{--h3v-accent:#b91c1c}",
      ".h3v-compact[data-status='cancelled'],.h3v-compact[data-status='expired']{--h3v-accent:#64748b}",
      ".h3v-compact[data-status='completed'] .h3v-pill{color:#15803d;background:rgba(34,197,94,.1);border-color:rgba(34,197,94,.18)}",
      ".h3v-compact[data-status='failed'] .h3v-pill{color:#b91c1c;background:rgba(239,68,68,.08);border-color:rgba(239,68,68,.18)}",
      ".h3v-compact[data-status='queued'] .h3v-pill{color:#b45309;background:rgba(217,119,6,.09);border-color:rgba(217,119,6,.16)}",
      ".h3v-compact[data-status='in_progress'] .h3v-pill{color:#2563eb;background:rgba(37,99,235,.08);border-color:rgba(37,99,235,.14)}",
      ".h3v-compact[data-status='cancelled'] .h3v-pill,.h3v-compact[data-status='expired'] .h3v-pill{color:#64748b;background:rgba(100,116,139,.1);border-color:rgba(100,116,139,.16)}",
      ".h3v-compact[data-status='completed'] .h3v-compact-bar span{background:linear-gradient(90deg,#22c55e,#16a34a)}",
      ".h3v-compact[data-status='queued'] .h3v-compact-bar span{background:linear-gradient(90deg,#f59e0b,#d97706)}",
      ".h3v-compact[data-status='failed'] .h3v-compact-bar span{background:linear-gradient(90deg,#ef4444,#dc2626)}",
      ".h3v-compact[data-status='cancelled'] .h3v-compact-bar span,.h3v-compact[data-status='expired'] .h3v-compact-bar span{background:var(--dsw-alias-label-dimmed,#94a3b8)}",
      ".h3v-compact .h3v-button{padding:4px 8px;font-size:11px;border-radius:6px}",
      ".h3v-list-text{margin:0;flex:1 0 100%;max-height:140px;overflow:auto;padding:4px 0 0;font:11px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--dsw-alias-label-secondary,#5b6472);white-space:pre-wrap;overflow-wrap:anywhere}",
      ".h3v-compact[data-status='aborted']{--h3v-accent:var(--dsw-alias-state-warn-label,#b45309)}",
      ".h3v-compact[data-status='aborted'] .h3v-pill{color:var(--dsw-alias-state-warn-label,#b45309);background:rgba(217,119,6,.09);border-color:rgba(217,119,6,.16)}",
      ".h3v-card[data-status='in_progress']{--h3v-accent:#2563eb}",
      ".h3v-card[data-status='queued']{--h3v-accent:#b45309}",
      ".h3v-card[data-status='completed']{--h3v-accent:#15803d}",
      ".h3v-card[data-status='failed']{--h3v-accent:#b91c1c}",
      ".h3v-card[data-status='cancelled']{--h3v-accent:#64748b}",
      ".h3v-card[data-status='expired']{--h3v-accent:#64748b}",
      ".h3v-card[data-status='in_progress'] .h3v-pill,.h3v-card[data-status='queued'] .h3v-pill{color:var(--h3v-accent);background:rgba(37,99,235,.08);border-color:rgba(37,99,235,.14)}",
      ".h3v-card[data-status='queued'] .h3v-pill{background:rgba(217,119,6,.09);border-color:rgba(217,119,6,.16)}",
      ".h3v-card[data-status='completed'] .h3v-pill{color:#15803d;background:rgba(34,197,94,.1);border-color:rgba(34,197,94,.18)}",
      ".h3v-card[data-status='failed'] .h3v-pill{color:#b91c1c;background:rgba(239,68,68,.08);border-color:rgba(239,68,68,.18)}",
      ".h3v-card[data-status='cancelled'] .h3v-pill,.h3v-card[data-status='expired'] .h3v-pill{color:#64748b;background:rgba(100,116,139,.1);border-color:rgba(100,116,139,.16)}",
      ".h3v-card[data-status='aborted']{--h3v-accent:var(--dsw-alias-state-warn-label,#b45309)}",
      ".h3v-card[data-status='aborted'] .h3v-pill{color:var(--dsw-alias-state-warn-label,#b45309);background:rgba(217,119,6,.09);border-color:rgba(217,119,6,.16)}",
      ".h3v-card[data-status='in_progress'] .h3v-icon,.h3v-card[data-status='preparing'] .h3v-icon{animation:h3v-breathe 2.4s ease-in-out infinite}",
      ".h3v-card[data-status='in_progress'] .h3v-dot,.h3v-card[data-status='queued'] .h3v-dot{animation:h3v-pulse 1.2s ease-in-out infinite}",
      "@keyframes h3v-shine{0%{transform:translateX(-100%)}60%,100%{transform:translateX(100%)}}",
      "@keyframes h3v-slide{0%{transform:translateX(-110%)}50%{transform:translateX(180%)}100%{transform:translateX(320%)}}",
      "@keyframes h3v-skeleton{0%{background-position:100% 0}100%{background-position:0 0}}",
      "@keyframes h3v-pulse{50%{opacity:.25}}",
      "@keyframes h3v-breathe{50%{box-shadow:0 3px 16px rgba(79,124,255,.45)}}",
      "@media (max-width: 420px){.h3v-card{padding:11px 12px;gap:9px;border-radius:11px}.h3v-head{gap:9px}.h3v-icon{width:32px;height:32px;border-radius:9px}.h3v-icon svg{width:18px;height:18px}.h3v-title{font-size:13.5px}.h3v-pill{font-size:10px;padding:0 6px;line-height:17px}.h3v-percent{min-width:40px}.h3v-percent b{font-size:17px}.h3v-media video{max-height:220px}.h3v-fallback{min-height:96px}}",
      "@media (prefers-reduced-motion: reduce){.h3v-card *{animation:none!important;transition:none!important}}",
    ].join("\n");

    const filmIcon = h("svg", { viewBox: "0 0 24 24", fill: "none", "aria-hidden": "true" },
      h("rect", { x: 3, y: 5, width: 18, height: 14, rx: 3.2, stroke: "currentColor", strokeWidth: 1.6 }),
      h("path", { d: "M10.2 9.4v5.2l4.6-2.6-4.6-2.6Z", fill: "currentColor" }));
    const playIcon = h("svg", { viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true" },
      h("path", { d: "M8 5.5v13l10-6.5-10-6.5Z" }));
    const openIcon = h("svg", { viewBox: "0 0 24 24", fill: "none", "aria-hidden": "true" },
      h("path", { d: "M14 5h5v5M19 5l-8 8", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }),
      h("path", { d: "M19 14v4.2A1.8 1.8 0 0 1 17.2 20H5.8A1.8 1.8 0 0 1 4 18.2V6.8A1.8 1.8 0 0 1 5.8 5H10", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" }));

    function ensureStyle() {
      let style = document.getElementById(styleId);
      if (style === null) {
        style = document.createElement("style");
        style.id = styleId;
        document.head.appendChild(style);
      }
      style.textContent = STYLE;
    }

    function duration(ms) {
      const seconds = Math.max(0, Math.floor(ms / 1000));
      const minutes = Math.floor(seconds / 60);
      if (minutes < 1) return seconds + "s";
      if (minutes < 60) return minutes + "m " + seconds % 60 + "s";
      return Math.floor(minutes / 60) + "h " + minutes % 60 + "m";
    }

    function secondsLabel(value, t) {
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) return undefined;
      return (Number.isInteger(n) ? String(n) : n.toFixed(1)) + t.seconds;
    }

    function bytesLabel(value) {
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) return undefined;
      if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + " KB";
      return (n / (1024 * 1024)).toFixed(1) + " MB";
    }

    function baseName(path) {
      if (!path) return "";
      const parts = String(path).split(/[\\/]/);
      return parts[parts.length - 1] || String(path);
    }

    function useJobStatus(jobId, callId, stopped, phase) {
      const [loaded, setLoaded] = useState(null);
      const key = jobId || callId;
      useEffect(() => {
        if (!key || stopped) return;
        const query = jobId ? "id=" + encodeURIComponent(jobId) : "callId=" + encodeURIComponent(callId);
        const controller = new AbortController();
        let timer;
        async function poll() {
          let again = false;
          try {
            const response = await fetch("/api/h3-video/jobs?" + query, {
              credentials: "same-origin", signal: controller.signal,
            });
            if (response.status === 503) {
              again = true;
              return;
            }
            if (!response.headers.get("content-type")?.includes("application/json")) return;
            const data = await response.json();
            if (controller.signal.aborted) return;
            if (response.status === 404 && data.error === "unknown_job") {
              if (phase === "result") {
                setLoaded({ key, phase, data: { status: "expired", error: "expired" } });
                return;
              }
              again = true;
              return;
            }
            if (!response.ok || !data.jobId) return;
            setLoaded({ key, phase, data });
            again = !terminal.has(data.status);
          } catch {
            again = !controller.signal.aborted;
          } finally {
            if (again && !controller.signal.aborted) timer = setTimeout(poll, pollMs);
          }
        }
        void poll();
        return () => {
          clearTimeout(timer);
          controller.abort();
        };
      }, [jobId, callId, key, stopped, phase]);
      return loaded?.key === key && loaded.phase === phase ? loaded.data : undefined;
    }

    function usePreparingElapsed(preparing, startedAt) {
      const [now, setNow] = useState(Date.now);
      useEffect(() => {
        if (!preparing) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
      }, [preparing]);
      return preparing && startedAt ? Math.max(0, now - startedAt) : undefined;
    }

    const fullCards = new Set();
    const latestChecks = new Map();
    const visibilityListeners = new Set();

    function notifyVisibility() {
      for (const listener of [...visibilityListeners]) listener();
    }

    function registerFullCard(jobId) {
      if (!jobId || fullCards.has(jobId)) return;
      fullCards.add(jobId);
      notifyVisibility();
    }

    function registerLatestCheck(jobId, callId, time) {
      if (!jobId || !callId) return;
      const at = Number(time) || 0;
      const previous = latestChecks.get(jobId);
      if (previous && previous.time > at) return;
      if (previous && previous.callId === callId) return;
      latestChecks.set(jobId, { callId, time: at });
      notifyVisibility();
    }

    function cardVisible(jobId, callId, fullCard) {
      if (fullCard || !jobId) return true;
      if (fullCards.has(jobId)) return false;
      const latest = latestChecks.get(jobId);
      return latest === undefined || latest.callId === callId;
    }

    function useCardVisibility(jobId, callId, time, fullCard) {
      const [visible, setVisible] = useState(() => cardVisible(jobId, callId, fullCard));
      useEffect(() => {
        if (fullCard) {
          registerFullCard(jobId);
          return;
        }
        registerLatestCheck(jobId, callId, time);
        const update = () => setVisible(cardVisible(jobId, callId, fullCard));
        visibilityListeners.add(update);
        update();
        return () => { visibilityListeners.delete(update); };
      }, [jobId, callId, time, fullCard]);
      return visible;
    }

    function VideoCard({ block, phase, openFile, callId, toolName }) {
      const t = document.documentElement.lang.toLowerCase().startsWith("zh") ? zh : en;
      const isResult = phase === "result";
      const initial = isResult ? block.meta?.h3Video : undefined;
      const argumentIdRaw = block.args?.complete?.("job_id") ? block.args.text("job_id") : undefined;
      const argumentId = argumentIdRaw && argumentIdRaw.trim() ? argumentIdRaw.trim() : undefined;
      const jobId = initial?.jobId || argumentId;
      const listCall = toolName === "h3_check_video" && !jobId && !(isResult && block.isError);
      const stopped = listCall || terminal.has(initial?.status) || (isResult && block.isError);
      const loaded = useJobStatus(jobId, listCall ? undefined : callId, stopped, phase);
      const preparingElapsed = usePreparingElapsed(!listCall && !isResult && !loaded && !initial, block.time);
      const [videoFailed, setVideoFailed] = useState(false);

      useEffect(() => {
        setVideoFailed(false);
      }, [jobId]);

      const fullCard = toolName === "h3_generate_video";
      const visible = useCardVisibility(jobId, callId, block.time, fullCard);
      const contentText = block.content?.filter((part) => part.type === "text").map((part) => part.text).join("\n").trim();
      if (!visible) return null;

      if (listCall) {
        const rawList = contentText || (isResult ? "" : t.listLoading);
        const listText = rawList.replace(/^H3\s+job\s+- list\s*\n?/, "") || (isResult ? t.noJobs : t.listLoading);
        return h("section", { className: "h3v-compact h3v-list", "data-status": "list", "aria-label": t.list },
          h("span", { className: "h3v-icon", "aria-hidden": "true" }, filmIcon),
          h("span", { className: "h3v-compact-title" }, t.title),
          h("span", { className: "h3v-pill" }, h("span", { className: "h3v-dot" }), t.list),
          h("pre", { className: "h3v-list-text" }, listText),
        );
      }

      const state = loaded || initial;
      const aborted = !state && isResult && block.isError
        && /aborted|abort|timeout|timed out|interrupted|中断|超时/i.test(contentText || "");
      let status = "preparing";
      if (aborted) status = "aborted";
      else if (!state && isResult && block.isError) status = "failed";
      else if (state?.error === "cancelled" || cancelled.has(state?.status)) status = "cancelled";
      else if (state?.status === "expired") status = "expired";
      else if (state?.status === "failed") status = "failed";
      else if (state?.status === "completed") status = "completed";
      else if (state?.status === "queued") status = "queued";
      else if (state?.status === "in_progress") status = "in_progress";

      const progress = status === "completed" ? 100 : (Number.isFinite(state?.progress) ? state.progress : undefined);
      const showPercent = progress !== undefined && (status === "completed" || (status === "in_progress" && progress > 0));
      const source = state?.source;
      const sourceText = status === "completed" ? t.done : source === "estimate" ? t.estimate : source === "server" ? t.live : "";
      const estimateAhead = source === "estimate" && Number.isFinite(state?.serverProgress)
        && state.serverProgress > 0 && (progress ?? 0) > state.serverProgress;
      const reason = state?.error && !["failed", "expired", "cancelled"].includes(state.error) ? state.error : "";
      const errorText = aborted
        ? t.abortedHint + (contentText ? "\n" + contentText : "")
        : contentText || reason || t.error;
      const file = status === "completed" ? state?.workspacePath || state?.path : undefined;
      const videoJobId = state?.jobId || jobId;
      const prompt = block.args?.complete?.("prompt") ? block.args.text("prompt") : undefined;
      const argumentTask = block.args?.complete?.("task") ? block.args.text("task") : undefined;
      const task = state?.task || argumentTask || "";
      const argumentSeconds = block.args?.complete?.("seconds") ? Number(block.args.text("seconds")) : undefined;
      const seconds = Number.isFinite(state?.seconds) ? state.seconds : (Number.isFinite(argumentSeconds) ? argumentSeconds : undefined);
      const argumentRatio = block.args?.complete?.("aspect_ratio") ? block.args.text("aspect_ratio") : undefined;
      const ratio = state?.aspectRatio || argumentRatio;
      const size = status === "completed" ? state?.sizeBytes : undefined;
      const elapsed = state?.elapsedMs ?? preparingElapsed;
      const eta = status === "in_progress" ? state?.etaMs : undefined;
      const taskLabel = task === "t2va" ? t.taskT2va : task === "fl2va" ? t.taskFl2va : task && task !== "unknown" ? t.taskOther : "";
      const statLabel = status === "queued" || status === "preparing" ? t.waiting : status === "completed" ? t.total : t.elapsed;

      const chips = [];
      if (taskLabel) chips.push({ text: taskLabel });
      const secondsText = secondsLabel(seconds, t);
      if (secondsText) chips.push({ text: secondsText });
      if (ratio && ratio !== "auto") chips.push({ text: ratio });
      const sizeText = bytesLabel(size);
      if (sizeText) chips.push({ text: sizeText });
      if (estimateAhead) chips.push({ text: t.live + " " + state.serverProgress + "%", cls: "is-live" });

      let progressRow = null;
      if (status === "preparing") {
        progressRow = h("div", { className: "h3v-skeleton", "aria-hidden": "true" });
      } else if (status === "queued" || (status === "in_progress" && !(progress > 0))) {
        progressRow = h("div", {
          className: "h3v-progress is-indeterminate" + (status === "queued" ? " is-queued" : " is-running"),
          role: "progressbar", "aria-label": t.label, "aria-valuetext": t[status],
        }, h("div", { className: "h3v-progress-fill" }));
      } else if (status === "failed") {
        if (progress !== undefined && progress > 0) {
          progressRow = h("div", {
            className: "h3v-progress is-failed", role: "progressbar", "aria-label": t.label,
            "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": progress,
          }, h("div", { className: "h3v-progress-fill", style: { width: progress + "%" } }));
        }
      } else if (status === "in_progress" || status === "completed" || status === "cancelled" || status === "expired") {
        const width = status === "completed" ? 100 : (progress ?? 0);
        const cls = "h3v-progress"
          + (status === "completed" ? " is-done" : status === "in_progress" ? " is-running" : " is-muted");
        progressRow = h("div", {
          className: cls, role: "progressbar", "aria-label": t.label,
          "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": width,
        }, h("div", { className: "h3v-progress-fill", style: { width: width + "%" } }));
      }

      if (!fullCard) {
        const compactWidth = status === "completed" ? 100 : status === "failed" ? (progress ?? 0) : status === "queued" ? 34 : (progress ?? 0);
        const compactMeta = status === "failed"
          ? errorText
          : status === "aborted"
          ? t.abortedHint
          : [
              status === "cancelled" ? t.cancelledHint : status === "expired" ? t.expiredHint : "",
              elapsed !== undefined ? statLabel + " " + duration(elapsed) : "",
              eta !== undefined ? t.eta + " ~" + duration(eta) : "",
            ].filter(Boolean).join(" · ") || (status === "preparing" ? t.preparingHint : t[status] || status);
        return h("section", { className: "h3v-compact", "data-status": status, "aria-label": status === "completed" ? t.video : t.label },
          h("span", { className: "h3v-icon", "aria-hidden": "true" }, filmIcon),
          h("span", { className: "h3v-compact-title" }, t.title),
          h("span", { className: "h3v-pill" }, h("span", { className: "h3v-dot" }), t[status] || status),
          showPercent ? h("b", { className: "h3v-compact-pct" }, progress + "%") : null,
          (status === "in_progress" || status === "completed" || status === "queued" || (status === "failed" && progress > 0))
            ? h("span", { className: "h3v-compact-bar", "aria-hidden": "true" }, h("span", { style: { width: compactWidth + "%" } }))
            : null,
          h("span", { className: "h3v-compact-meta" + (status === "failed" ? " is-error" : status === "aborted" ? " is-warn" : ""), title: compactMeta }, compactMeta),
          file ? h("button", { type: "button", className: "h3v-button", onClick: () => openFile?.(file) }, openIcon, t.open) : null,
        );
      }

      const media = status === "completed"
        ? h("div", { className: "h3v-media-wrap" },
            h("div", { className: "h3v-media" },
              file && videoJobId && !videoFailed
                ? h("video", {
                    className: "h3v-video",
                    src: "/api/h3-video/file?id=" + encodeURIComponent(videoJobId),
                    controls: true, preload: "metadata", playsInline: true,
                    "aria-label": t.video,
                    onError: () => setVideoFailed(true),
                  })
                : file
                  ? h("button", { type: "button", className: "h3v-fallback", onClick: () => openFile?.(file), "aria-label": t.open },
                      h("span", { className: "h3v-play" }, playIcon),
                      h("span", { className: "h3v-fallback-text" }, t.noPreview + " · " + t.open))
                  : h("div", { className: "h3v-fallback is-static" },
                      h("span", { className: "h3v-play" }, playIcon),
                      h("span", { className: "h3v-fallback-text" }, t.noFile)),
            ),
            h("div", { className: "h3v-actions" },
              h("span", { className: "h3v-file", title: file || undefined }, baseName(file) || (file ? "" : t.noFile)),
              file ? h("button", { type: "button", className: "h3v-button", onClick: () => openFile?.(file) }, openIcon, t.open) : null,
            ),
          )
        : null;

      return h("section", { className: "h3v-card", "data-status": status, "aria-label": status === "completed" ? t.video : t.label },
        h("header", { className: "h3v-head" },
          h("span", { className: "h3v-icon", "aria-hidden": "true" }, filmIcon),
          h("div", { className: "h3v-heading" },
            h("div", { className: "h3v-eyebrow" }, "MiniMax-H3"),
            h("div", { className: "h3v-title-row" },
              h("span", { className: "h3v-title" }, t.title),
              h("span", { className: "h3v-pill" }, h("span", { className: "h3v-dot" }), t[status] || status),
            ),
            prompt ? h("div", { className: "h3v-prompt", title: prompt }, prompt) : null,
          ),
          showPercent
            ? h("div", { className: "h3v-percent" },
                h("b", null, progress + "%"),
                sourceText ? h("span", null, sourceText) : null,
              )
            : null,
        ),
        progressRow,
        h("div", { className: "h3v-foot" },
          h("div", { className: "h3v-stats" },
            elapsed !== undefined ? h("span", null, statLabel + " ", h("b", null, duration(elapsed))) : null,
            eta !== undefined ? h("span", null, t.eta + " ", h("b", null, "~" + duration(eta))) : null,
            status === "preparing" ? h("span", { className: "h3v-hint" }, t.preparingHint) : null,
            status === "queued" ? h("span", { className: "h3v-hint" }, t.queuedHint) : null,
          ),
          chips.length > 0
            ? h("div", { className: "h3v-chips" }, chips.map((chip, index) => h("span", {
                className: "h3v-chip" + (chip.cls ? " " + chip.cls : ""), key: index,
              }, chip.text)))
            : null,
        ),
        media,
        status === "failed" || status === "aborted" ? h("div", { className: "h3v-error" + (status === "aborted" ? " is-aborted" : "") }, errorText) : null,
        status === "cancelled" ? h("div", { className: "h3v-hint" }, t.cancelledHint) : null,
        status === "expired" ? h("div", { className: "h3v-hint" }, t.expiredHint) : null,
      );
    }

    return {
      name: "dsh-h3-video",
      inject: ["slots"],
      apply(ctx) {
        ensureStyle();
        for (const key of tools) {
          const Card = (props) => h(VideoCard, { ...props, toolName: key });
          ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, key }, Card));
        }
      },
    };
  },
});
