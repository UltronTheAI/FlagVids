
import utils.transport
import utils.session
import subprocess
import tempfile
import shutil
import time
from pathlib import Path
from PIL import Image, ImageOps

# Configuration
DOWNLOADS = Path(r"C:\Users\Omen\Downloads")
OUTPUT_DIR = DOWNLOADS / "out-01-sheets"

VIDEOS = {
    "reel-0": DOWNLOADS / "reel.mp4",
    "reel-1": DOWNLOADS / "reel-1.mp4",
}

FPS = 2
COLUMNS = 16
ROWS = 5

TILE_WIDTH = 120
TILE_HEIGHT = 216

SHEET_WIDTH = COLUMNS * TILE_WIDTH
SHEET_HEIGHT = ROWS * TILE_HEIGHT

BATCH_SIZE = COLUMNS * ROWS
JPEG_QUALITY = 95


def generate_sheets(video_path, output_path):
    start = time.perf_counter()

    if not video_path.is_file():
        raise FileNotFoundError(video_path)

    output_path.mkdir(parents=True, exist_ok=True)

    print(f"\nProcessing: {video_path.name}")

    with tempfile.TemporaryDirectory() as temp:
        frame_dir = Path(temp)

        # Extract video frames
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-loglevel", "error",
                "-y",
                "-i", str(video_path),
                "-vf", f"fps={FPS}",
                "-q:v", "2",
                str(frame_dir / "frame_%06d.jpg"),
            ],
            check=True,
        )

        frames = sorted(frame_dir.glob("frame_*.jpg"))

        if not frames:
            raise RuntimeError("No frames extracted")

        total_sheets = (
            len(frames) + BATCH_SIZE - 1
        ) // BATCH_SIZE

        print(f"Extracted frames: {len(frames)}")
        print(f"Total sheets: {total_sheets}")

        # Remove previously generated sheets
        for old_sheet in output_path.glob("sheet_*.jpg"):
            old_sheet.unlink()

        # Generate contact sheets
        for offset in range(0, len(frames), BATCH_SIZE):
            group = frames[offset:offset + BATCH_SIZE]

            sheet = Image.new(
                "RGB",
                (SHEET_WIDTH, SHEET_HEIGHT),
                color="black",
            )

            for index, frame_path in enumerate(group):
                with Image.open(frame_path) as frame:
                    tile = ImageOps.pad(
                        frame.convert("RGB"),
                        (TILE_WIDTH, TILE_HEIGHT),
                        method=Image.Resampling.LANCZOS,
                        color="black",
                    )

                    x = (index % COLUMNS) * TILE_WIDTH
                    y = (index // COLUMNS) * TILE_HEIGHT

                    sheet.paste(tile, (x, y))

            sheet_index = offset // BATCH_SIZE

            destination = (
                output_path / f"sheet_{sheet_index:03d}.jpg"
            )

            sheet.save(
                destination,
                format="JPEG",
                quality=JPEG_QUALITY,
                subsampling=0,
            )

            sheet.close()

            print(
                f"[{sheet_index + 1}/{total_sheets}] "
                f"{destination.name}"
            )

    elapsed = time.perf_counter() - start

    print(f"Completed in {elapsed:.2f} seconds")
    print(f"Output: {output_path}")


def main():
    if not shutil.which("ffmpeg"):
        raise RuntimeError("FFmpeg not found in PATH")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    failures = 0

    for folder_name, video_path in VIDEOS.items():
        try:
            generate_sheets(
                video_path,
                OUTPUT_DIR / folder_name,
            )
        except Exception as error:
            failures += 1
            print(f"FAILED: {video_path.name}: {error}")

    if failures:
        raise SystemExit(1)

    print("\nAll contact sheets generated successfully!")


if __name__ == "__main__":
    main()
