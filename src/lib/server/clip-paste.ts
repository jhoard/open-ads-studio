import { execFile } from "node:child_process";
import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { ffmpegPath, ffprobePath } from "./binaries";
import { pasteGlyphs, type Alignment, type PasteOptions, type PasteSession } from "./glyph-paste";

// Glyph paste on every frame of a clip, each frame tone-matched on its own so a moving light carries
// across the label. The box must hold still in the clip (keyframed from one still).

const run = promisify(execFile);
const FRAME_CONCURRENCY = 6;
// In a clip keyframed from a finished still, the model redraws the text where the still had it, so no
// guard band is needed; pasting packshot face around the glyphs would show as a halo when the light moves.
const CLIP_PASTE = { pasteBand: 0, boundaryInset: 3 };
const timingFlags = new Map<string, Promise<string[]>>();

async function passthroughFlags(): Promise<string[]> {
  const binary = await ffmpegPath();
  let flags = timingFlags.get(binary);
  if (!flags) {
    flags = run(binary, ["-h", "full"], { maxBuffer: 8 * 1024 * 1024 }).then(({ stdout }) => {
      if (stdout.includes("-fps_mode")) return ["-fps_mode", "passthrough"];
      if (stdout.includes("-vsync")) return ["-vsync", "0"];
      throw new Error("This ffmpeg build cannot preserve individual video frames.");
    });
    timingFlags.set(binary, flags);
  }
  return flags;
}

export async function probeClip(input: string): Promise<{ width: number; height: number; rate: string }> {
  const { stdout } = await run(await ffprobePath(), ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate", "-of", "json", input]);
  const video = JSON.parse(stdout).streams?.[0];
  const rate = video?.r_frame_rate as string | undefined;
  if (!video?.width || !video.height || !rate || !/^\d+\/\d+$/.test(rate)) throw new Error("The generated video has no readable size or frame rate.");
  const [num, den] = rate.split("/").map(Number);
  if (!num || !den) throw new Error("The generated video has no usable frame rate.");
  return { width: video.width, height: video.height, rate };
}

/** Map a packshot-to-still alignment through the clip's cover-scale and center crop. */
export function alignToClip(align: Alignment, still: { width: number; height: number }, clip: { width: number; height: number }): Alignment {
  const scale = Math.max(clip.width / still.width, clip.height / still.height);
  const cropX = (still.width * scale - clip.width) / 2;
  const cropY = (still.height * scale - clip.height) / 2;
  return { ...align, scaleX: align.scaleX * scale, scaleY: align.scaleY * scale, dx: Math.round(align.dx * scale - cropX), dy: Math.round(align.dy * scale - cropY) };
}

export async function pasteClip(input: string, output: string, packshotPath: string, maskPath: string, align: Alignment, workDir: string, options: PasteOptions = {}): Promise<number[]> {
  const frames = path.join(workDir, "frames");
  const pasted = path.join(workDir, "pasted");
  await rm(workDir, { recursive: true, force: true });
  await mkdir(frames, { recursive: true });
  await mkdir(pasted, { recursive: true });
  const { rate } = await probeClip(input);
  await run(await ffmpegPath(), ["-loglevel", "error", "-i", input, ...await passthroughFlags(), path.join(frames, "%04d.png")]);

  const names = (await readdir(frames)).filter((name) => name.endsWith(".png")).sort();
  const scores: number[] = new Array(names.length);
  if (!names.length) throw new Error("The generated clip contained no frames to finish.");
  // Estimate once, then use the same exposure curve throughout the clip. Moving light remains
  // in the frames instead of being independently normalized and pumping on each frame.
  const session: PasteSession = {};
  const first = await pasteGlyphs(packshotPath, path.join(frames, names[0]), maskPath, align, path.join(pasted, names[0]), { ...CLIP_PASTE, ...options, session });
  scores[0] = first.labelMatch;
  const stable = { ...CLIP_PASTE, ...options, session, exposureGamma: options.exposureGamma ?? first.exposureGamma };
  const concurrency = options.productMattes ? 2 : FRAME_CONCURRENCY;
  for (let start = 1; start < names.length; start += concurrency) {
    await Promise.all(
      names.slice(start, start + concurrency).map(async (name, offset) => {
        const result = await pasteGlyphs(packshotPath, path.join(frames, name), maskPath, align, path.join(pasted, name), stable);
        scores[start + offset] = result.labelMatch;
      }),
    );
  }
  const [num, den] = rate.split("/").map(Number);
  // A slightly shorter audio stream must not truncate the final video frame.
  const video = path.join(workDir, "video-only.mp4"), duration = String(names.length * den / num);
  await run(await ffmpegPath(), ["-loglevel", "error", "-y", "-framerate", rate, "-i", path.join(pasted, "%04d.png"), "-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p", "-frames:v", String(names.length), video]);
  // Mux separately: older static ffmpeg builds can stop reading audio when a video encoder
  // reaches its frame limit. Stream copying preserves sound without another video encode.
  await run(await ffmpegPath(), ["-loglevel", "error", "-y", "-i", video, "-i", input, "-map", "0:v:0", "-map", "1:a?", "-c", "copy", "-t", duration, "-movflags", "+faststart", output]);
  return scores;
}
