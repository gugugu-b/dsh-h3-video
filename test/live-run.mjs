import { apply } from "../lib/index.js";

const tools = {};
const ctx = {
  tools: { register: (tool) => { tools[tool.name] = tool; } },
  logger: { info: console.log, warn: console.warn },
};

apply(ctx, {
  baseURL: process.env.H3_BASE_URL,
  apiKey: process.env.H3_API_KEY,
  outputDir: process.env.H3_OUT,
  pollIntervalMs: 5000,
  waitGraceMs: 600000,
  jobTimeoutMs: 1800000,
});

const prompt = process.env.H3_PROMPT ||
  "A calico cat walks through a neon-lit rainy alley at night, low-angle tracking shot, rain and distant traffic ambience.";
const firstFrame = process.env.H3_FIRST_FRAME;

console.log("submitting", JSON.stringify({ prompt: prompt.slice(0, 60), firstFrame: firstFrame || null }));
const started = Date.now();
const value = await tools.h3_generate_video.execute(
  firstFrame
    ? { prompt, first_frame: firstFrame, seconds: 5, wait: "until_done" }
    : { prompt, seconds: 5, aspect_ratio: "16:9", wait: "until_done" },
  { signal: AbortSignal.timeout(1800000), agent: { session: { header: { cwd: process.cwd() } } } },
);
console.log("elapsed_s", Math.round((Date.now() - started) / 1000));
console.log(JSON.stringify(value, null, 2));
