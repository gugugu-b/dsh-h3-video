window.__ModuleLoader__.load({
  id: "dsh-h3-video",
  factory(require) {
    const { createElement: h, useEffect, useState } = require("react");
    const slot = "tool.call.toolview";
    const tools = ["h3_generate_video", "h3_check_video", "h3_cancel_video"];
    const terminal = new Set(["completed", "failed", "cancelled", "canceled", "deleted", "expired"]);
    const pollMs = 2000;

    const en = {
      preparing: "Preparing", queued: "Queued", in_progress: "Generating", completed: "Completed",
      failed: "Failed", cancelled: "Cancelled", expired: "Job no longer available",
      waiting: "Waiting", elapsed: "Elapsed", eta: "Remaining", live: "Live", open: "Open MP4",
      error: "Video generation failed", label: "Video generation progress",
    };
    const zh = {
      preparing: "准备中", queued: "排队中", in_progress: "生成中", completed: "已完成",
      failed: "失败", cancelled: "已取消", expired: "任务已失效",
      waiting: "已等待", elapsed: "已用", eta: "预计剩余", live: "实时", open: "打开 MP4",
      error: "视频生成失败", label: "视频生成进度",
    };

    const colors = {
      text: "var(--dsw-alias-label-primary)",
      muted: "var(--dsw-alias-label-secondary)",
      border: "var(--dsw-alias-border-l2)",
      surface: "var(--dsw-alias-bg-base)",
      accent: "var(--dsw-alias-state-business-primary)",
      success: "var(--dsw-alias-state-success-primary)",
      error: "var(--dsw-alias-state-error-primary)",
    };
    const card = {
      boxSizing: "border-box", width: "100%", minWidth: 0, display: "grid", gap: 8,
      padding: "10px 12px", border: "1px solid " + colors.border, borderRadius: 8,
      backgroundColor: colors.surface, color: colors.text, fontSize: 13,
    };
    const row = { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "4px 10px", minWidth: 0 };
    const secondary = { color: colors.muted, fontSize: 12, overflowWrap: "anywhere" };

    function duration(ms) {
      const seconds = Math.max(0, Math.floor(ms / 1000));
      const minutes = Math.floor(seconds / 60);
      if (minutes < 1) return seconds + "s";
      if (minutes < 60) return minutes + "m " + seconds % 60 + "s";
      return Math.floor(minutes / 60) + "h " + minutes % 60 + "m";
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

    function VideoCard({ block, phase, openFile, callId }) {
      const t = document.documentElement.lang.toLowerCase().startsWith("zh") ? zh : en;
      const isResult = phase === "result";
      const initial = isResult ? block.meta?.h3Video : undefined;
      const argumentId = block.args?.complete?.("job_id") ? block.args.text("job_id") : undefined;
      const jobId = initial?.jobId || argumentId;
      const stopped = terminal.has(initial?.status) || (isResult && block.isError);
      const loaded = useJobStatus(jobId, callId, stopped, phase);
      const preparingElapsed = usePreparingElapsed(!isResult && !loaded && !initial, block.time);

      if (isResult && !initial && (block.isError || !loaded)) {
        const text = block.content?.filter((part) => part.type === "text").map((part) => part.text).join("\n");
        return h("div", { style: { ...card, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
          text || (block.isError ? t.error : t.preparing));
      }
      const state = stopped ? initial : loaded || initial;
      const status = state?.error === "cancelled" || state?.status === "deleted" || state?.status === "canceled"
        ? "cancelled" : state?.status || "preparing";
      const progress = status === "completed" ? 100 : status === "in_progress" && state.progress > 0 ? state.progress : undefined;
      const elapsed = state?.elapsedMs ?? preparingElapsed;
      const estimated = state?.source === "estimate";
      const badge = progress !== undefined && status !== "completed"
        ? (estimated ? "est. " : t.live + " ") + progress + "%"
        : progress === 100 ? "100%" : undefined;
      const estimateAhead = estimated && state?.serverProgress > 0 && state.serverProgress < progress;
      const error = status === "failed";
      const file = status === "completed" ? state?.workspacePath || state?.path : undefined;

      return h("section", { style: card, "aria-label": t.label },
        h("div", { style: row },
          h("strong", { style: { fontWeight: 600, color: error ? colors.error : colors.text } }, t[status] || status),
          badge && h("span", { style: { ...secondary, fontVariantNumeric: "tabular-nums" } },
            badge, estimateAhead ? " · " + t.live + " " + state.serverProgress + "%" : ""),
        ),
        (status === "preparing" || status === "in_progress" || progress === 100) && h("progress", {
          max: 100, value: progress, role: "progressbar", "aria-label": t.label,
          "aria-valuenow": progress, "aria-valuetext": badge,
          style: { width: "100%", height: 6, display: "block", accentColor: progress === 100 ? colors.success : colors.accent },
        }),
        h("div", { style: { ...row, ...secondary } },
          elapsed !== undefined && h("span", null, (status === "queued" ? t.waiting : t.elapsed) + " " + duration(elapsed)),
          status === "in_progress" && state?.etaMs != null && h("span", null, t.eta + " ~" + duration(state.etaMs)),
        ),
        error && h("span", { style: secondary }, t.error),
        file && h("button", {
          type: "button",
          onClick: () => openFile(file),
          style: {
            justifySelf: "start", maxWidth: "100%", color: colors.text, backgroundColor: colors.surface,
            border: "1px solid " + colors.border, borderRadius: 5, padding: "4px 8px", cursor: "pointer",
          },
        }, t.open),
      );
    }

    return {
      name: "dsh-h3-video",
      inject: ["slots"],
      apply(ctx) {
        for (const key of tools) {
          ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, key }, VideoCard));
        }
      },
    };
  },
});
