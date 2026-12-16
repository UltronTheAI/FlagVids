import * as tf from "@tensorflow/tfjs";
import sharp from "sharp";
import * as nsfw from "nsfwjs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ffmpeg = "ffmpeg";
const VIDEO = "./vid.mp4";
const FPS = 2;
const OUTPUT = "./output/custom_data.json";
const start = performance.now();
const dir = await fs.mkdtemp(path.join(os.tmpdir(), "nsfw-local-"));

try {
  await fs.mkdir("./output", { recursive: true });
  execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", VIDEO, "-vf", `fps=${FPS},scale=640:-2`, path.join(dir, "frame_%06d.jpg")]);
  const frames = (await fs.readdir(dir)).filter(file => file.endsWith(".jpg")).sort();
  if (!frames.length) throw new Error("No frames extracted");
  const model = await nsfw.load();
  let blocked = 0;
  let flagged = 0;
  const scores = [];

  for (let i = 0; i < frames.length; i++) {
    const buffer = await fs.readFile(path.join(dir, frames[i]));
    const { data, info } = await sharp(buffer)
      .resize(224, 224, { fit: "contain" })
      .toColourspace("srgb")
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const image = tf.tensor3d(
      new Uint8Array(data),
      [info.height, info.width, 3],
      "int32"
    );
    try {
      const values = Object.fromEntries((await model.classify(image)).map(item => [item.className, item.probability]));
      const explicit = (values.Porn ?? 0) + (values.Hentai ?? 0);
      const sexy = values.Sexy ?? 0;
      const verdict = explicit >= 0.7 ? "BLOCKED" : explicit >= 0.3 || sexy >= 0.6 ? "FLAGGED" : "SAFE";
      if (verdict === "BLOCKED") blocked++;
      if (verdict === "FLAGGED") flagged++;
      if (verdict !== "SAFE") scores.push({ timestamp: i / FPS, verdict, scores: values });
      console.log(`[${(i / FPS).toFixed(2)}s] ${verdict}`);
    } finally {
      image.dispose();
    }
  }

  const report = { video: VIDEO, samplingRate: FPS, totalFrames: frames.length, flaggedTimestamps: scores.map(item => item.timestamp), scores, verdict: blocked ? "BLOCKED" : flagged ? "MANUAL_REVIEW" : "APPROVED", publishable: blocked === 0 && flagged === 0, apiRequestCount: 0, executionTimeSeconds: Number(((performance.now() - start) / 1000).toFixed(2)) };
  await fs.writeFile(OUTPUT, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error("MODERATION FAILED:", error.message);
  await fs.mkdir("./output", { recursive: true });
  await fs.writeFile(OUTPUT, JSON.stringify({ video: VIDEO, verdict: "FAILED", publishable: false, flaggedTimestamps: [], scores: [], apiRequestCount: 0, executionTimeSeconds: Number(((performance.now() - start) / 1000).toFixed(2)), error: error.message }, null, 2));
  process.exitCode = 1;
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}
