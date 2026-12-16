# flag-vids

Video moderation utilities that sample a video, classify frames, and write a JSON moderation report.

## Requirements

- Node.js 18 or newer
- `ffmpeg` available on your `PATH`
- A local video named `vid.mp4` for the included scripts
- An OpenAI API key for the cloud-based scripts

## Setup

```bash
npm install
```

For cloud moderation, create a `.env` file:

```env
OPENAI_API_KEY=your_api_key_here
```

Place the video to scan at `./vid.mp4`. These files are intentionally ignored by Git because videos and credentials should not be committed.

## Run

Local NSFWJS/TensorFlow moderation:

```bash
node local.mjs
```

OpenAI moderation of individual frames:

```bash
node cloud.mjs
```

Batch moderation using contact sheets:

```bash
node batch.mjs
```

All scripts write their report to `./output/custom_data.json`. The output directory is ignored by Git.

## Local processing

`local.mjs` extracts frames with `ffmpeg`, samples at 2 FPS, resizes each frame to 224×224 with Sharp, and classifies it with NSFWJS. It does not make API requests.

The local verdict is:

- `BLOCKED` when explicit probability is at least `0.7`
- `FLAGGED` when explicit probability is at least `0.3` or sexy probability is at least `0.6`
- `SAFE` otherwise

## Privacy and cost

The local script keeps frame processing on the machine. `cloud.mjs` and `batch.mjs` send image frames to the OpenAI API and may incur usage charges. Keep `.env`, source videos, and generated reports out of version control.

See [docs/USAGE.md](docs/USAGE.md) for workflow details and troubleshooting.

