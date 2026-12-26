import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { atomicJson } from "../providers/higgsfield/ledger";
import { localFileDigest, productionAssetDirectory } from "../providers/local";
import { slug, type Production } from "../src/contracts/schemas";
import { cached } from "./cache";
import { capture } from "./processes";
const frame = z.int().nonnegative();
const word = z
  .strictObject({
    text: z.string().trim().min(1).max(200),
    start: frame,
    end: frame,
  })
  .refine((w) => w.end > w.start);
const interval = z
  .strictObject({ start: frame, end: frame })
  .refine((r) => r.start < r.end);
export const editSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    production: slug,
    source: slug,
    fps: z.int().positive(),
    frames: z.int().positive(),
    sourceHash: z.string().regex(/^[a-f0-9]{64}$/),
    words: z.array(word),
    takes: z.array(interval).min(1).max(250),
    broll: z
      .array(
        z.strictObject({
          asset: slug,
          at: frame,
          duration: z.int().positive(),
          trimBefore: frame.default(0),
        }),
      )
      .max(25),
    music: z
      .strictObject({ asset: slug, volume: z.number().min(0).max(1) })
      .nullable(),
  })
  .superRefine((plan, ctx) => {
    const duration = plan.takes.reduce((sum, t) => sum + t.end - t.start, 0);
    if (
      plan.takes.some((t) => t.end > plan.frames) ||
      plan.words.some(
        (w, i) =>
          w.end > plan.frames || w.start < (plan.words[i - 1]?.end ?? 0),
      ) ||
      plan.broll.some(
        (b, i) =>
          b.at + b.duration > duration ||
          b.at < (i ? plan.broll[i - 1]!.at + plan.broll[i - 1]!.duration : 0),
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "Toma, palabras o B-roll fuera de rango o solapados.",
      });
  });
export type Edit = z.infer<typeof editSchema>;
export type Word = z.infer<typeof word>;
export function assetPath(p: Production, id: string, kinds: string[]) {
  const asset = p.assets.find((a) => a.id === id);
  if (!asset || !kinds.includes(asset.kind))
    throw new Error("Tipo o recurso inválido para " + id);
  return join(productionAssetDirectory(p.id), asset.file);
}
export const ff = (args: string[]) =>
  capture("ffmpeg", ["-nostdin", "-hide_banner", "-v", "error", "-y", ...args]);
const ffVersion = () => capture("ffmpeg", ["-version"]).stdout.split("\n")[0];
const local = ["-protocol_whitelist", "file"];
export function probe(file: string) {
  const { streams, format } = JSON.parse(
    capture("ffprobe", [
      "-v",
      "error",
      ...local,
      "-show_streams",
      "-show_format",
      "-of",
      "json",
      file,
    ]).stdout,
  );
  const video = streams.find(
    (s: { codec_type: string }) => s.codec_type === "video",
  );
  const duration = Number(video?.duration ?? format.duration);
  if (!Number.isFinite(duration) || duration <= 0)
    throw new Error("Duración inválida.");
  return {
    duration,
    width: Number(video?.width),
    height: Number(video?.height),
    audio: streams.some(
      (s: { codec_type: string }) => s.codec_type === "audio",
    ),
  };
}
export function proxy(file: string) {
  return cached(
    "proxy",
    "mp4",
    { source: localFileDigest(file), ffmpeg: ffVersion(), recipe: 1 },
    (path) =>
      ff([
        ...local,
        "-i",
        file,
        "-vf",
        "scale=640:640:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1",
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "24",
        "-c:a",
        "aac",
        "-movflags",
        "+faststart",
        path,
      ]),
  );
}
export function transcribe(
  file: string,
  language: string,
  fps: number,
  range?: { start: number; end: number },
) {
  const model = resolve(
    process.env.VF_WHISPER_MODEL ?? ".cache/vf-tools/ggml-base.bin",
  );
  const binary = resolve(
    process.env.VF_WHISPER_BIN ??
      ".cache/vf-tools/whisper-cli" +
        (process.platform === "win32" ? ".exe" : ""),
  );
  const frames = range
    ? range.end - range.start
    : Math.floor(probe(file).duration * fps + 0.001);
  const deps = {
    source: localFileDigest(file),
    model: localFileDigest(model),
    engine: localFileDigest(binary),
    range,
    language: z
      .string()
      .regex(/^(auto|[a-z]{2,3})$/)
      .parse(language),
    fps,
    recipe: 1,
    ffmpeg: ffVersion(),
  };
  return cached("transcript", "json", deps, (path) => {
    const wav = path + ".wav",
      raw = path + ".raw";
    try {
      ff([
        ...local,
        "-i",
        file,
        ...(range
          ? ["-ss", String(range.start / fps), "-t", String(frames / fps)]
          : []),
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        wav,
      ]);
      capture(binary, [
        "-m",
        model,
        "-f",
        wav,
        "-l",
        language,
        "-ml",
        "1",
        "-sow",
        "-ojf",
        "-of",
        raw,
      ]);
      const transcript = z
        .object({
          transcription: z.array(
            z.object({
              text: z.string(),
              offsets: z.object({ from: z.number(), to: z.number() }),
            }),
          ),
        })
        .parse(JSON.parse(readFileSync(raw + ".json", "utf8")));
      const words: Word[] = [];
      for (const item of transcript.transcription) {
        const text = item.text.trim();
        if (!text) continue;
        const start = Math.max(
          words.at(-1)?.end ?? 0,
          Math.round((item.offsets.from * fps) / 1000),
        );
        const end = Math.min(
          frames,
          Math.max(start + 1, Math.round((item.offsets.to * fps) / 1000)),
        );
        if (end > start) words.push({ text, start, end });
      }
      if (!words.length) throw new Error("No se detectaron palabras.");
      atomicJson(path, { ...deps, words });
    } finally {
      for (const name of [wav, raw + ".json"]) rmSync(name, { force: true });
    }
  });
}

export function spokenTakes(log: string, frames: number, fps: number) {
  const takes: Edit["takes"] = [];
  let start = 0;
  let last: number | undefined;
  for (const [, type, seconds] of log.matchAll(
    /silence_(start|end):\s*([\d.]+)/g,
  )) {
    const point = Math.round(Number(seconds) * fps);
    if (type === "start") last = point;
    else if (last !== undefined) {
      const end = Math.min(frames, last + Math.ceil(0.13 * fps));
      if (end > start && last > 0) takes.push({ start, end });
      start = Math.max(start, point - Math.ceil(0.13 * fps));
      if (point >= frames) start = frames;
      last = undefined;
    }
  }
  if (start < frames) takes.push({ start, end: frames });
  return takes.length ? takes : [{ start: 0, end: frames }];
}

export function propose(
  p: Production,
  source: string,
  language: string,
  silent: boolean,
  skipText: boolean,
) {
  const file = assetPath(p, source, ["video"]);
  const meta = probe(file);
  const { fps } = p;
  const frames = Math.floor(meta.duration * fps + 0.001);
  const log =
    meta.audio && silent
      ? capture("ffmpeg", [
          "-hide_banner",
          "-nostats",
          ...local,
          "-i",
          file,
          "-vn",
          "-af",
          "silencedetect=n=-38dB:d=0.65",
          "-f",
          "null",
          "-",
        ]).stderr
      : "";
  const takes = spokenTakes(log, frames, fps);
  if (takes.length > 250)
    throw new Error("Divide la fuente en bloques de hasta 250 tomas.");
  const words =
    meta.audio && !skipText
      ? takes.flatMap((take) => {
          const range =
            take.start === 0 && take.end === frames ? undefined : take;
          const result = transcribe(file, language, fps, range);
          const localWords = z
            .array(word)
            .parse(JSON.parse(readFileSync(result.path, "utf8")).words);
          return localWords.map((w) => ({
            ...w,
            start: take.start + w.start,
            end: take.start + w.end,
          }));
        })
      : [];
  return editSchema.parse({
    schemaVersion: 1,
    production: p.id,
    source,
    fps,
    frames,
    sourceHash: localFileDigest(file),
    words,
    takes,
    broll: [],
    music: null,
  });
}
export const lengthOf = (plan: Edit) =>
  plan.takes.reduce((n, t) => n + t.end - t.start, 0);
export function cues(plan: Edit) {
  const cues: Word[] = [];
  let offset = 0;
  for (const take of plan.takes) {
    let last: Word | undefined;
    for (const word of plan.words) {
      const mid = (word.start + word.end) / 2;
      if (mid < take.start || mid >= take.end) continue;
      const start = offset + Math.max(word.start - take.start, 0);
      const end = offset + Math.min(word.end, take.end) - take.start;
      if (
        last &&
        start - last.end < plan.fps * 0.5 &&
        end - last.start < plan.fps * 3.6 &&
        last.text.length + word.text.length < 48 &&
        !/[.?!]$/.test(last.text)
      ) {
        last.text += " " + word.text;
        last.end = end;
      } else {
        last = { start, end, text: word.text };
        cues.push(last);
      }
    }
    offset += take.end - take.start;
  }
  return cues;
}
export function subtitles(plan: Edit, vtt: boolean) {
  function clock(f: number) {
    const ms = Math.round((1000 * f) / plan.fps);
    const two = (n: number) => String(Math.floor(n)).padStart(2, "0");
    return (
      two(ms / 3600000) +
      ":" +
      two((ms / 60000) % 60) +
      ":" +
      two((ms / 1000) % 60) +
      (vtt ? "." : ",") +
      String(ms % 1000).padStart(3, "0")
    );
  }
  return (
    (vtt ? "WEBVTT\n\n" : "") +
    cues(plan)
      .map(
        ({ start, end, text }, i) =>
          (vtt ? "" : i + 1 + "\n") +
          clock(start) +
          " --> " +
          clock(end) +
          "\n" +
          text
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;") +
          "\n",
      )
      .join("\n")
  );
}
export function exportEdit(plan: Edit, folder: string, file: string) {
  writeFileSync(join(folder, "subtitulos.srt"), subtitles(plan, false));
  writeFileSync(join(folder, "subtitulos.vtt"), subtitles(plan, true));
  atomicJson(
    join(folder, "captions.json"),
    cues(plan).map((w) => ({
      text: w.text,
      startFrame: w.start,
      endFrame: w.end,
    })),
  );
  atomicJson(join(folder, "edit.json"), plan);
  // FCPXML de conformado de la pista principal con su sonido vinculado.
  const meta = probe(file),
    fps = plan.fps;
  let offset = 0;
  const clips = plan.takes.map(({ start, end }) => {
    const clip = `<asset-clip ref="r2" offset="${offset}/${fps}s" name="${plan.source}" start="${start}/${fps}s" duration="${end - start}/${fps}s"/>`;
    offset += end - start;
    return clip;
  });
  const url = pathToFileURL(file)
    .href.replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;");
  writeFileSync(
    join(folder, "timeline.fcpxml"),
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE fcpxml>
<fcpxml version="1.10"><resources><format id="r1" frameDuration="1/${fps}s" width="${meta.width}" height="${meta.height}"/>
<asset id="r2" name="${plan.source}" start="0s" duration="${plan.frames}/${fps}s" hasVideo="1" format="r1" hasAudio="${meta.audio ? 1 : 0}"><media-rep kind="original-media" src="${url}"/></asset>
</resources><library><event name="Video Factory"><project name="${plan.production}"><sequence format="r1" duration="${offset}/${fps}s" tcStart="0s" tcFormat="NDF"><spine>${clips.join("\n")}</spine></sequence></project></event></library></fcpxml>`,
  );
}

export function renderEdit(p: Production, plan: Edit, target: string) {
  const input = assetPath(p, plan.source, ["video"]);
  const meta = probe(input);
  const fps = p.fps;
  const filters: string[] = [];
  const args = [...local, "-i", input];
  const duration = lengthOf(plan) / fps;
  let n = 1;
  if (!meta.audio) {
    args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo");
    n++;
  }
  const audio = meta.audio ? "0:a:0" : "1:a:0";
  // Un reloj en fotogramas para imagen y muestras de audio en cada toma.
  const segments = plan.takes.map(({ start, end }, i) => {
    const from = start / fps,
      to = end / fps;
    filters.push(
      `[0:v:0]fps=${fps},trim=start_frame=${start}:end_frame=${end},setpts=PTS-STARTPTS,setsar=1[v${i}]`,
      `[${audio}]aresample=48000:async=1:first_pts=0,aformat=channel_layouts=stereo,apad,atrim=start=${from}:end=${to},asetpts=PTS-STARTPTS[a${i}]`,
    );
    return `[v${i}][a${i}]`;
  });
  filters.push(
    segments.join("") + `concat=n=${segments.length}:v=1:a=1[base][voice]`,
  );
  let v = "base";
  for (const b of plan.broll) {
    const path = assetPath(p, b.asset, ["video", "image"]);
    const image = p.assets.find((a) => a.id === b.asset)!.kind === "image";
    if (!image && probe(path).duration * fps + 0.01 < b.duration + b.trimBefore)
      throw new Error("B-roll demasiado corto.");
    args.push(
      ...local,
      ...(image ? ["-loop", "1", "-framerate", String(fps)] : []),
      "-i",
      path,
    );
    filters.push(
      `[${n}:v:0]fps=${fps},trim=start_frame=${b.trimBefore}:end_frame=${b.trimBefore + b.duration},setpts=PTS-STARTPTS+${b.at}/${fps}/TB,scale=${meta.width}:${meta.height}:force_original_aspect_ratio=increase,crop=${meta.width}:${meta.height},setsar=1[roll${n}]`,
      `[${v}][roll${n}]overlay=eof_action=pass:repeatlast=0:enable='between(n,${b.at},${b.at + b.duration - 1})'[layer${n}]`,
    );
    v = "layer" + n++;
  }
  let sound = "voice";
  if (plan.music) {
    const path = assetPath(p, plan.music.asset, ["audio"]);
    args.push(...local, "-stream_loop", "-1", "-i", path);
    filters.push(
      `[${n}:a:0]aresample=48000,aformat=channel_layouts=stereo,atrim=duration=${duration},asetpts=PTS-STARTPTS,volume=${plan.music.volume},afade=t=out:st=${Math.max(0, duration - 0.4)}:d=0.4[bed]`,
      "[voice]asplit=2[main][control]",
      "[bed][control]sidechaincompress=threshold=0.035:ratio=6:attack=12:release=290[ducked]",
      "[main][ducked]amix=inputs=2:duration=first:normalize=0[mix]",
    );
    sound = "mix";
  }
  filters.push(`[${sound}]alimiter=limit=0.89:level=false:latency=true[out]`);
  ff([
    ...args,
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[" + v + "]",
    "-map",
    "[out]",
    "-t",
    String(duration),
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "18",
    "-c:a",
    "aac",
    "-movflags",
    "+faststart",
    target,
  ]);
  const output = probe(target);
  if (Math.abs(output.duration - duration) > 0.002 || !output.audio)
    throw new Error("El montaje no cumple la duración de la edición.");
  ff(["-xerror", "-i", target, "-f", "null", "-"]);
}
