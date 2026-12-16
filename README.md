# 🎬 flag-vids

![A typing cat](https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif)

> **A tiny video bouncer that checks every frame so your content can party responsibly.** 🕶️

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-local%20AI-FF6F00?logo=tensorflow&logoColor=white)](https://www.tensorflow.org/js)
[![OpenAI](https://img.shields.io/badge/OpenAI-cloud%20moderation-412991?logo=openai&logoColor=white)](https://platform.openai.com/)
[![License](https://img.shields.io/badge/license-ISC-blue)](package.json)

## ✨ What does it do?

`flag-vids` samples a video, inspects its frames, and writes a JSON report. It can use:

- 🧠 **Local NSFWJS/TensorFlow** processing with zero API calls
- ☁️ **OpenAI moderation** for cloud-based frame checks
- 🧩 **Contact-sheet batching** for reviewing lots of frames at once

In other words: it watches the video so you do not have to stare at every frame like a suspicious security guard. 👀

## 🚀 Quick start

### 1. Install dependencies

```bash
npm install
```

### 2. Install FFmpeg

Make sure `ffmpeg` is available on your `PATH`:

```bash
ffmpeg -version
```

### 3. Add a video

Put the video you want to scan at:

```text
./vid.mp4
```

This file is ignored by Git because giant videos do not belong in tiny repositories. 🐘

### 4. Run a scan

For private, local processing:

```bash
node local.mjs
```

For OpenAI cloud moderation, create `.env` first:

```env
OPENAI_API_KEY=your_api_key_here
```

Then run:

```bash
node cloud.mjs
```

For contact-sheet batching:

```bash
node batch.mjs
```

## 📦 Where is the result?

Every script writes its report to:

```text
./output/custom_data.json
```

The output directory is ignored by Git, because generated files are the project's little footprints. 🐾

## 🚦 Verdicts

The local workflow uses these thresholds:

| Verdict | Meaning |
| --- | --- |
| ✅ `SAFE` | Nothing crossed the configured review thresholds. |
| 🟡 `FLAGGED` | Something deserves a human look. Bring snacks. |
| 🔴 `BLOCKED` | The frame crossed the explicit-content threshold. The bouncer says no. |

The final report also includes timestamps, frame scores, API request counts, and whether the video is publishable.

## 🧪 Local processing details

`local.mjs`:

1. Extracts frames with FFmpeg at 2 FPS.
2. Resizes each frame to `224×224` with Sharp.
3. Converts the pixels into a TensorFlow.js tensor.
4. Classifies the frame with NSFWJS.
5. Disposes the tensor so memory does not wander off into the woods. 🌲

## 🔐 Privacy and cost

- 🏠 `local.mjs` processes frames on your machine and makes no API requests.
- ☁️ `cloud.mjs` and `batch.mjs` send image data to OpenAI.
- 💳 Cloud moderation may incur API charges.
- 🔒 Never commit `.env`, API keys, source videos, or generated reports.

## 🛠️ Troubleshooting

### `ffmpeg` is not recognized

Install FFmpeg, add it to `PATH`, open a new terminal, and try `ffmpeg -version` again. FFmpeg is shy until properly introduced.

### `vid.mp4` cannot be found

Run the command from the project directory and make sure the file is named exactly `vid.mp4`.

### The cloud script complains about the API key

Create `.env` in the project root:

```env
OPENAI_API_KEY=your_api_key_here
```

Do not share or commit that file. Your API key is not a personality test. 🔑

## 📚 More documentation

See [docs/USAGE.md](docs/USAGE.md) for workflow details, report fields, configuration, and troubleshooting.

![Party parrot](https://media.giphy.com/media/5xaOcLGvzHxDKjufnLW/giphy.gif)

*Made for videos, powered by JavaScript, supervised by an extremely judgmental imaginary parrot.* 🦜
