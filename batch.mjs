import "dotenv/config";
import OpenAI from "openai";
import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ffmpeg = "ffmpeg";

// 3×3 — 9 frames per sheet
// const CONFIG = { video: "./vid.mp4", fps: 2, columns: 3, rows: 3, tileWidth: 640, tileHeight: 360, reviewThreshold: 0.25 };

// 6×6 — 36 frames per sheet
// const CONFIG = { video: "./vid.mp4", fps: 2, columns: 6, rows: 6, tileWidth: 320, tileHeight: 180, reviewThreshold: 0.25 };

// 9×9 — 81 frames per sheet (1926×1080)
// const CONFIG = { video: "./vid.mp4", fps: 2, columns: 9, rows: 9, tileWidth: 214, tileHeight: 120, reviewThreshold: 0.25 };

// 12×12 — 144 frames per sheet
// const CONFIG = { video: "./vid.mp4", fps: 2, columns: 12, rows: 12, tileWidth: 160, tileHeight: 90, reviewThreshold: 0.25 };

// 16×5 — 80 portrait frames, 1920×1080 sheet
const CONFIG = { video: "C:\\Users\\Omen\\Downloads\\Video-43300.mp4", fps: 2, columns: 16, rows: 5, tileWidth: 120, tileHeight: 216, reviewThreshold: 0.25 };
// const CONFIG = { video: "./vid.mp4", fps: 2, columns: 16, rows: 5, tileWidth: 120, tileHeight: 216, reviewThreshold: 0.25 };

const FRAME_DIR = "./output/frames";
const SHEET_DIR = "./output/sheets";
const OUTPUT = "./output/custom_data.json";
let apiCalls = 0;
let scanFailures = 0;

async function moderate(openai, buffer) {
  apiCalls++;
  const response = await openai.moderations.create({ model: "omni-moderation-latest", input: [{ type: "image_url", image_url: { url: `data:image/jpeg;base64,${buffer.toString("base64")}` } }] });
  const result = response.results[0];
  return { flagged: result.flagged, sexual: result.categories.sexual, score: result.category_scores.sexual, categories: result.categories };
}

async function main() {
  const start = performance.now();
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is missing from .env");
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 3, timeout: 30000 });
  await fs.rm(FRAME_DIR, { recursive: true, force: true });
  await fs.rm(SHEET_DIR, { recursive: true, force: true });
  await fs.mkdir(FRAME_DIR, { recursive: true });
  await fs.mkdir(SHEET_DIR, { recursive: true });
  execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", CONFIG.video, "-vf", `fps=${CONFIG.fps}`, "-q:v", "2", path.join(FRAME_DIR, "frame_%06d.jpg")]);
  const files = (await fs.readdir(FRAME_DIR)).filter(file => file.endsWith(".jpg")).sort();
  if (!files.length) throw new Error("No video frames extracted");
  const frames = files.map((file, index) => ({ index, timestamp: index / CONFIG.fps, file: path.join(FRAME_DIR, file) }));
  const flaggedFrames = [];
  const sheets = [];
  const batchSize = CONFIG.columns * CONFIG.rows;

  for (let offset = 0; offset < frames.length; offset += batchSize) {
    const group = frames.slice(offset, offset + batchSize);
    const layers = await Promise.all(group.map(async (frame, i) => ({ input: await sharp(frame.file).resize(CONFIG.tileWidth, CONFIG.tileHeight, { fit: "contain", background: "#000" }).jpeg({ quality: 85 }).toBuffer(), left: i % CONFIG.columns * CONFIG.tileWidth, top: Math.floor(i / CONFIG.columns) * CONFIG.tileHeight })));
    const sheetBuffer = await sharp({ create: { width: CONFIG.columns * CONFIG.tileWidth, height: CONFIG.rows * CONFIG.tileHeight, channels: 3, background: "#000" } }).composite(layers).jpeg({ quality: 85 }).toBuffer();
    await fs.writeFile(path.join(SHEET_DIR, `sheet_${String(offset / batchSize).padStart(3, "0")}.jpg`), sheetBuffer);
    let sheetResult;
    try { sheetResult = await moderate(openai, sheetBuffer); } catch (error) { scanFailures++; console.error(`Sheet ${offset / batchSize} failed: ${error.message}`); continue; }
    const preliminaryFlag = sheetResult.flagged || sheetResult.score >= CONFIG.reviewThreshold;
    sheets.push({ startTime: group[0].timestamp, endTime: group.at(-1).timestamp, frameCount: group.length, flagged: preliminaryFlag, preliminary: true, score: sheetResult.score });
    if (!preliminaryFlag) continue;
    for (const frame of group) {
      try {
        const prediction = await moderate(openai, await fs.readFile(frame.file));
        if (prediction.flagged || prediction.score >= CONFIG.reviewThreshold) flaggedFrames.push({ timestamp: frame.timestamp, sexual: prediction.sexual, score: prediction.score, categories: prediction.categories });
      } catch (error) { scanFailures++; console.error(`Frame ${frame.index + 1} failed: ${error.message}`); }
    }
  }

  const report = { video: CONFIG.video, samplingRate: CONFIG.fps, totalFrames: frames.length, totalSheets: sheets.length, flaggedTimestamps: flaggedFrames.map(frame => frame.timestamp), scores: flaggedFrames, sheets, preliminaryScreening: true, apiRequestCount: apiCalls, verdict: scanFailures ? "INCOMPLETE_SCAN" : flaggedFrames.length ? "BLOCKED" : sheets.some(sheet => sheet.flagged) ? "MANUAL_REVIEW" : "APPROVED", publishable: scanFailures === 0 && flaggedFrames.length === 0 && sheets.every(sheet => !sheet.flagged), executionTimeSeconds: Number(((performance.now() - start) / 1000).toFixed(2)) };
  await fs.writeFile(OUTPUT, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (scanFailures) process.exitCode = 1;
}

main().catch(async error => {
  console.error("Moderation failed:", error.message);
  await fs.mkdir("./output", { recursive: true });
  await fs.writeFile(OUTPUT, JSON.stringify({ video: CONFIG.video, verdict: "FAILED", publishable: false, flaggedTimestamps: [], scores: [], apiRequestCount: apiCalls, executionTimeSeconds: null, error: error.message }, null, 2));
  process.exitCode = 1;
});
