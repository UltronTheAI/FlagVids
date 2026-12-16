import "dotenv/config";
import OpenAI from "openai";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ffmpeg = "ffmpeg";
const VIDEO = "./vid.mp4";
const FPS = 2;
const OUTPUT = "./output/custom_data.json";
const start = performance.now();
let apiRequestCount = 0;
const dir = await fs.mkdtemp(path.join(os.tmpdir(), "nsfw-cloud-"));

try {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is missing from .env");
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 3, timeout: 30000 });
  await fs.mkdir("./output", { recursive: true });
  execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", VIDEO, "-vf", `fps=${FPS},scale=640:-2`, path.join(dir, "frame_%06d.jpg")]);
  const frames = (await fs.readdir(dir)).filter(file => file.endsWith(".jpg")).sort();
  if (!frames.length) throw new Error("No frames extracted");
  const scores = [];
  let failed = 0;

  for (let i = 0; i < frames.length; i++) {
    try {
      apiRequestCount++;
      const response = await openai.moderations.create({ model: "omni-moderation-latest", input: [{ type: "image_url", image_url: { url: `data:image/jpeg;base64,${(await fs.readFile(path.join(dir, frames[i]))).toString("base64")}` } }] });
      const result = response.results[0];
      if (result.flagged || result.categories.sexual) scores.push({ timestamp: i / FPS, flagged: result.flagged, sexual: result.categories.sexual, scores: result.category_scores, categories: result.categories });
      console.log(`[${(i / FPS).toFixed(2)}s] ${result.flagged ? "FLAGGED" : "SAFE"}`);
    } catch (error) {
      failed++;
      console.error(`Frame ${i + 1} failed: ${error.message}`);
    }
  }

  const report = { video: VIDEO, samplingRate: FPS, totalFrames: frames.length, flaggedTimestamps: scores.map(item => item.timestamp), scores, verdict: failed ? "INCOMPLETE_SCAN" : scores.length ? "BLOCKED" : "APPROVED", publishable: failed === 0 && scores.length === 0, apiRequestCount, executionTimeSeconds: Number(((performance.now() - start) / 1000).toFixed(2)) };
  await fs.writeFile(OUTPUT, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (failed) process.exitCode = 1;
} catch (error) {
  console.error("MODERATION FAILED:", error.message);
  await fs.mkdir("./output", { recursive: true });
  await fs.writeFile(OUTPUT, JSON.stringify({ video: VIDEO, verdict: "FAILED", publishable: false, flaggedTimestamps: [], scores: [], apiRequestCount, executionTimeSeconds: Number(((performance.now() - start) / 1000).toFixed(2)), error: error.message }, null, 2));
  process.exitCode = 1;
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}
