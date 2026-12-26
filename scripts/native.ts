import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  readdirSync,
  openSync,
  closeSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { capture } from "./processes";
import { ff, probe } from "./edit";

type Screen = {
  probeBackend(): string;
  exportMulti: (
    clips: unknown[],
    out: string,
    scene: undefined,
    params: Record<string, number | string>,
  ) => Promise<{ frames: number; wallS: number }>;
};
function load() {
  const root = resolve(
    process.env.VF_OPENSCREEN_APP ?? ".cache/vf-tools/Openscreen.app",
  );
  if (process.platform !== "darwin" || process.arch !== "arm64")
    throw new Error("El piloto nativo requiere Apple Silicon.");
  capture("codesign", ["--verify", "--deep", "--strict", root]);
  const resources = join(root, "Contents", "Resources");
  const bin = join(resources, "electron/native/bin/darwin-arm64");

  const screen = createRequire(resolve("package.json"))(
    join(bin, "compositor_view.node"),
  ) as Screen;
  return { screen };
}
export async function composeScreen(file: string, folder: string, fps: number) {
  const { screen } = load();
  const meta = probe(file);
  const target = resolve(folder, "screen.mp4");
  const result = await screen.exportMulti(
    [
      {
        screenPath: resolve(file),
        webcamPath: "",
        sourceStartSec: 0,
        sourceEndSec: meta.duration,
        webcamOffsetSec: 0,
        hasAudio: meta.audio,
      },
    ],
    target,
    undefined,
    { width: meta.width, height: meta.height, fps, codec: "h264" },
  );
  const output = probe(target);
  if (
    Math.abs(output.duration - meta.duration) > 1 / fps ||
    (meta.audio && !output.audio)
  )
    throw new Error("OpenScreen no conservó duración o sonido.");
  return {
    file: target,
    backend: screen.probeBackend(),
    frames: result.frames,
    wallS: result.wallS,
  };
}

export async function matte(
  input: string,
  folder: string,
  fps: number,
  start: number,
  frames: number,
) {
  if (process.platform !== "darwin")
    throw new Error("La máscara precisa usa Vision en macOS.");
  const { width, height, duration } = probe(input);
  if (start + frames > Math.round(duration * fps))
    throw new Error("Segmento fuera de la fuente.");
  const ratio = Math.min(1, 768 / Math.max(width, height));
  const w = Math.max(2, Math.round((width * ratio) / 2) * 2),
    h = Math.max(2, Math.round((height * ratio) / 2) * 2);
  const scale = `fps=${fps},trim=start_frame=${start}:end_frame=${start + frames},setpts=PTS-STARTPTS`;
  const file = join(folder, "subject.mov");
  const mask = join(folder, "alpha.raw"),
    raw = join(folder, "frames.raw");
  const binary = resolve(folder, "vision");
  let fraction = 0;
  try {
    capture("xcrun", [
      "clang",
      "-O2",
      "-fobjc-arc",
      "-mmacosx-version-min=13.0",
      "-framework",
      "Foundation",
      "-framework",
      "CoreGraphics",
      "-framework",
      "CoreVideo",
      "-framework",
      "Vision",
      "scripts/person-mask.m",
      "-o",
      binary,
    ]);
    ff([
      "-i",
      input,
      "-vf",
      scale + `,scale=${w}:${h}`,
      "-an",
      "-pix_fmt",
      "rgba",
      "-f",
      "rawvideo",
      raw,
    ]);
    const source = openSync(raw, "r"),
      out = openSync(mask, "wx");
    try {
      const result = spawnSync(binary, [String(w), String(h), String(frames)], {
        stdio: [source, out, "pipe"],
      });
      if (result.status !== 0)
        throw new Error(
          "Vision no pudo segmentar el video. " +
            result.stderr?.toString().slice(-300),
        );
    } finally {
      closeSync(source);
      closeSync(out);
    }
    const pixels = readFileSync(mask);
    fraction = pixels.reduce((s, v) => s + v, 0) / (w * h * frames * 255);
    if (
      pixels.length !== w * h * frames ||
      fraction < 0.001 ||
      fraction > 0.999
    )
      throw new Error("La máscara no separó al sujeto.");
    ff([
      "-i",
      input,
      "-f",
      "rawvideo",
      "-pixel_format",
      "gray",
      "-video_size",
      `${w}x${h}`,
      "-framerate",
      String(fps),
      "-i",
      mask,
      "-filter_complex",
      `[0:v]${scale}[rgb];[1:v]crop=${w}:${h},scale=${width}:${height}:flags=bicubic[mask];[rgb][mask]alphamerge[out]`,
      "-map",
      "[out]",
      "-c:v",
      "qtrle",
      "-pix_fmt",
      "argb",
      "-frames:v",
      String(frames),
      file,
    ]);
  } finally {
    for (const temp of [raw, mask, binary]) rmSync(temp, { force: true });
  }
  if (Math.abs(probe(file).duration - frames / fps) > 0.001)
    throw new Error("Duración de máscara inválida.");
  return { file, fraction, start, frames };
}

export function hyperframesPaths() {
  const root = resolve("node_modules/.remotion/chrome-headless-shell");
  const exe =
    process.platform === "win32"
      ? "chrome-headless-shell.exe"
      : "chrome-headless-shell";
  const browser =
    process.env.HYPERFRAMES_BROWSER_PATH ||
    (existsSync(root)
      ? readdirSync(root, { recursive: true, encoding: "utf8" })
          .map((f) => join(root, f))
          .find((f) => f.endsWith("/" + exe) || f.endsWith("\\" + exe))
      : undefined);
  const cli =
    process.env.VF_HYPERFRAMES_BIN ??
    resolve(".cache/vf-tools/hyperframes/node_modules/.bin/hyperframes");
  return { cli, browser };
}
