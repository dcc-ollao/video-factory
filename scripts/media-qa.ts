import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Production } from "../src/contracts/schemas";
import { getReviewFrames, type FrameRange } from "../src/contracts/timeline";
import type { Selection } from "../src/rendering/selection";
import { localFileDigest } from "../providers/local";
import { capture } from "./processes";

type Stream = {
  codec_name?: string;
  codec_type: "video" | "audio" | string;
  width?: number;
  height?: number;
  avg_frame_rate?: string;
  duration?: string;
  nb_read_frames?: string;
  channels?: number;
};

const mp4Input = [
  "-protocol_whitelist",
  "file",
  "-format_whitelist",
  "mov,mp4,m4a,3gp,3g2,mj2",
];

function plannedAudio(
  { audio, narration, fps }: Production,
  selection: Selection,
) {
  const start = selection.offset + selection.frames[0];
  const end = start + selection.frameCount;
  const tracks = narration?.track ? [...audio, narration.track] : audio;
  return tracks
    .filter(
      (track) =>
        track.volume > 0 &&
        track.fromFrame < end &&
        track.fromFrame + track.durationFrames > start,
    )
    .map((track): FrameRange => [
      Math.max(0, track.fromFrame - start) / fps,
      Math.min(end, track.fromFrame + track.durationFrames) / fps - start / fps,
    ]);
}

function expectedSilenceIssues(
  log: string,
  planned: FrameRange[],
  seconds: number,
) {
  const events = [...log.matchAll(/silence_(start|end):\s*([\d.-]+)/g)];
  const ranges: FrameRange[] = [];
  let start: number | null = null;
  for (const event of events) {
    if (event[1] === "start") start = Number(event[2]);
    else if (start !== null) {
      ranges.push([start, Number(event[2])]);
      start = null;
    }
  }
  if (start !== null) ranges.push([start, seconds]);
  return ranges.filter(([from, end]) =>
    planned.some(
      ([trackStart, trackEnd]) =>
        Math.min(end, trackEnd) - Math.max(from, trackStart) >= 0.8,
    ),
  );
}

export function reviewFrames(production: Production, selection: Selection) {
  const start = selection.offset + selection.frames[0];
  const end = start + selection.frameCount - 1;
  const local = getReviewFrames(production)
    .filter((frame) => frame >= start && frame <= end)
    .map((frame) => frame - start);
  return [
    ...new Set([
      0,
      ...local,
      Math.floor((selection.frameCount - 1) / 2),
      selection.frameCount - 1,
    ]),
  ].sort((a, b) => a - b);
}

export function stillName(index: number) {
  return `stills-${String(1 + Math.floor(index / 12)).padStart(2, "0")}/frame-${String(1 + (index % 12)).padStart(2, "0")}.png`;
}

function makeContactSheets(
  input: string,
  folder: string,
  frames: number[],
  production: Production,
) {
  const batchSize = 12;
  const width =
    Math.round(
      (480 *
        Math.min(
          1,
          production.resolution.width / production.resolution.height,
        )) /
        2,
    ) * 2;
  const scale = `scale=${width}:-2,setsar=1`;
  for (let offset = 0; offset < frames.length; offset += batchSize) {
    const batch = frames.slice(offset, offset + batchSize);
    const sheet = String(1 + Math.floor(offset / batchSize)).padStart(2, "0");
    const stills = join(folder, `stills-${sheet}`);
    mkdirSync(stills);
    const expression = batch.map((frame) => `eq(n\\,${frame})`).join("+");
    capture("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      ...mp4Input,
      "-i",
      input,
      "-an",
      "-vf",
      `select=${expression},${scale}`,
      "-fps_mode",
      "passthrough",
      "-frames:v",
      String(batch.length),
      join(stills, "frame-%02d.png"),
    ]);
    const columns = Math.min(
      batch.length,
      production.resolution.height > production.resolution.width ? 6 : 3,
    );
    const rows = Math.ceil(batch.length / columns);
    capture("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-framerate",
      "1",
      "-i",
      join(stills, "frame-%02d.png"),
      "-vf",
      `tile=${columns}x${rows}:nb_frames=${batch.length}:padding=8:margin=8:color=0x171918`,
      "-frames:v",
      "1",
      "-update",
      "1",
      join(folder, `contact-${sheet}.png`),
    ]);
  }
}

export function validateMedia(
  production: Production,
  selection: Selection,
  filename: string,
  trace: { runId: string; version?: string; inputSha256: string },
) {
  const input = resolve(filename);
  if (!existsSync(input))
    throw new Error(`No se encontró el archivo de render: ${input}.`);
  const parent = resolve("output", "qa", selection.stem);
  mkdirSync(parent, { recursive: true });
  const folder = mkdtempSync(join(parent, "run-"));
  console.log(`Evidencia QA: ${folder}`);
  const probe = capture("ffprobe", [
    "-v",
    "error",
    ...mp4Input,
    "-count_frames",
    "-show_streams",
    "-show_format",
    "-of",
    "json",
    input,
  ]);
  writeFileSync(join(folder, "ffprobe.json"), probe.stdout);
  const { streams, format } = JSON.parse(probe.stdout) as {
    streams: Stream[];
    format: { format_name?: string };
  };
  const videos = streams.filter((stream) => stream.codec_type === "video");
  const video = videos[0];
  const audios = streams.filter((stream) => stream.codec_type === "audio");
  const issues: string[] = [];
  const seconds = selection.frameCount / production.fps;
  const planned = plannedAudio(production, selection);
  if (!format.format_name?.split(",").includes("mp4") || !/\.mp4$/i.test(input))
    issues.push("Se requiere un contenedor MP4.");
  if (videos.length !== 1 || video?.codec_name !== "h264")
    issues.push("Se requiere un único stream H.264.");
  if (
    video?.width !== production.resolution.width ||
    video?.height !== production.resolution.height
  )
    issues.push("Resolución distinta al manifest.");
  const [numerator, denominator] =
    video?.avg_frame_rate?.split("/").map(Number) ?? [];
  if (
    numerator === undefined ||
    !denominator ||
    numerator / denominator !== production.fps
  )
    issues.push("FPS distintos al manifest.");
  if (Number(video?.nb_read_frames) !== selection.frameCount)
    issues.push("Cantidad de fotogramas decodificados distinta a la esperada.");
  if (!video?.duration || Math.abs(Number(video.duration) - seconds) > 0.001)
    issues.push("Duración del stream de video distinta a la esperada.");
  if ((planned.length > 0 && audios.length !== 1) || audios.length > 1)
    issues.push("Cantidad inesperada de streams de audio.");
  const audio = audios[0];
  if (audio && audio.codec_name !== "aac")
    issues.push("La pista de distribución debe usar AAC.");
  if (
    planned.length &&
    audio &&
    (!audio.duration || Math.abs(Number(audio.duration) - seconds) > 0.1)
  )
    issues.push("El audio está incompleto o excede la duración esperada.");

  const analysis = capture("ffmpeg", [
    "-hide_banner",
    "-nostats",
    "-v",
    "info",
    "-xerror",
    "-err_detect",
    "explode",
    ...mp4Input,
    "-i",
    input,
    "-map",
    "0:v:0",
    "-map",
    "0:a?",
    "-vf",
    `blackdetect=d=${(0.98 / production.fps).toFixed(6)}:pix_th=0.07:pic_th=0.98,blackframe=amount=98:threshold=24`,
    ...(audio ? ["-af", "silencedetect=n=-50dB:d=0.6,ebur128=peak=true"] : []),
    "-f",
    "null",
    "-",
  ]);
  writeFileSync(join(folder, "decode.log"), analysis.stderr);
  const black = [
    ...analysis.stderr.matchAll(
      /black_start:[^\r\n]+|frame:\d+ pblack:[^\r\n]+/g,
    ),
  ].map(([event]) => event);
  if (black.length)
    issues.push("Se detectaron fotogramas casi negros inesperados.");
  const silence = expectedSilenceIssues(analysis.stderr, planned, seconds);
  if (silence.length)
    issues.push(
      "Se detectó silencio prolongado donde el manifest declara audio audible.",
    );
  const integratedLUFS = [
    ...analysis.stderr.matchAll(/^\s*I:\s*(-?[\d.]+) LUFS/gm),
  ].at(-1)?.[1];
  const truePeak = [
    ...analysis.stderr.matchAll(/^\s*Peak:\s*(-?[\d.]+) dBFS/gm),
  ].at(-1)?.[1];
  const audioMeasure = planned.some(([from, end]) => end - from >= 0.4)
    ? { value: integratedLUFS, unit: "LUFS", threshold: -50 }
    : { value: truePeak, unit: "dBFS", threshold: -50 };
  if (
    planned.length &&
    (audioMeasure.value === undefined ||
      Number(audioMeasure.value) <= audioMeasure.threshold)
  ) {
    issues.push(
      `Audio ausente o con nivel menor a ${audioMeasure.threshold} ${audioMeasure.unit}.`,
    );
  }
  if (planned.length && !Number.isFinite(Number(truePeak)))
    issues.push("Falta la medición del pico verdadero.");
  if (Number(truePeak) > -0.1)
    issues.push("El pico verdadero está a menos de 0,1 dBFS del recorte.");
  const frames = reviewFrames(production, selection);
  if (video) makeContactSheets(input, folder, frames, production);

  const report = {
    ...trace,
    input,
    selection,
    decoded: true,
    video,
    audio,
    seconds,
    black,
    silence,
    audioLevels: { integratedLUFS, truePeakDBFS: truePeak },
    reviewFrames: frames.map((frame, index) => ({
      sourceFrame: selection.offset + selection.frames[0] + frame,
      renderFrame: frame,
      still: stillName(index),
      sha256: video ? localFileDigest(join(folder, stillName(index))) : null,
    })),
    listeningReview: "pendiente de escucha humana",
    visualReview: "pendiente de revisión humana o con visión",
    result: issues.length ? "failed" : "passed",
    issues,
  };
  writeFileSync(join(folder, "report.json"), JSON.stringify(report, null, 2));
  const evidence = { path: join(folder, "report.json"), issues };
  if (issues.length) return evidence;
  console.log(
    `QA técnico aprobado: H.264 ${video?.width}×${video?.height}, ${production.fps} FPS, ${selection.frameCount} fotogramas, ${seconds.toFixed(3)} s.`,
  );
  if (audio)
    console.log(
      `Audio AAC: ${integratedLUFS} LUFS integrados, ${truePeak} dBFS pico verdadero.`,
    );
  console.log(
    `${frames.length} fotogramas y hojas listos para revisión visual.`,
  );
  return evidence;
}
