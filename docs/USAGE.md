# Usage guide

## Choosing a workflow

| Script | Processing | API requests | Best for |
| --- | --- | ---: | --- |
| `local.mjs` | NSFWJS and TensorFlow locally | 0 | Private, offline-first checks |
| `cloud.mjs` | OpenAI moderation per frame | One per frame | Detailed cloud moderation |
| `batch.mjs` | OpenAI moderation on contact sheets | Depends on configuration | Reviewing many frames efficiently |

## Typical workflow

1. Install dependencies with `npm install`.
2. Install `ffmpeg` and confirm `ffmpeg -version` works.
3. Copy the source video to `vid.mp4`.
4. Run `node local.mjs` for a local check, or configure `.env` and run a cloud script.
5. Inspect `output/custom_data.json`.
6. Review timestamps marked `FLAGGED` or `BLOCKED` before publishing.

## Report fields

Reports commonly include:

- `video`: source video path
- `samplingRate`: frames sampled per second
- `totalFrames`: number of extracted frames
- `flaggedTimestamps`: timestamps requiring review
- `scores`: per-frame moderation details
- `verdict`: overall result
- `publishable`: whether no frame crossed the configured thresholds
- `apiRequestCount`: number of cloud API requests
- `executionTimeSeconds`: elapsed processing time

## Troubleshooting

### `ffmpeg` is not recognized

Install FFmpeg and add its `bin` directory to `PATH`, then open a new terminal and run `ffmpeg -version`.

### `vid.mp4` cannot be found

The scripts use the relative path `./vid.mp4`, so run them from the project directory and make sure the file is named exactly `vid.mp4`.

### Cloud script reports a missing API key

Create `.env` in the project root with:

```env
OPENAI_API_KEY=your_api_key_here
```

Do not commit this file.

### A run fails partway through

Check the error in the terminal and the generated failure report in `output/custom_data.json`. Temporary extracted frames are created under the system temporary directory and cleaned up when the scripts finish.

## Configuration

Sampling rate, source path, output path, and moderation thresholds are defined near the top of each script. Adjust them there when a different workflow is needed.
