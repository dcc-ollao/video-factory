import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { capture } from "../scripts/processes";
import type { Asset } from "../src/contracts/schemas";

const formats: Record<string, string> = {
  jpg: "jpeg_pipe",
  jpeg: "jpeg_pipe",
  png: "png_pipe",
  webp: "webp_pipe",
  avif: "mov",
  mp4: "mp4",
  mov: "mov",
  webm: "webm",
  m4a: "m4a",
  wav: "wav",
  mp3: "mp3",
  aac: "aac",
  flac: "flac",
  ogg: "ogg",
};
type Stream = {
  codec_type: string;
  codec_name: string;
  width?: number;
  height?: number;
  channels?: number;
  disposition?: { attached_pic: number };
};

export function probeAsset(path: string, kind: Asset["kind"], decode = false) {
  const ext = extname(path).slice(1).toLowerCase();
  if (kind === "image" && ext === "svg") {
    // Algunas distribuciones de FFmpeg no incluyen el decodificador de SVG.
    const svg = readFileSync(path, "utf8").replace(
      /^\s*(?:<\?xml[^>]*\?>\s*)?(?:<!--[\s\S]*?-->\s*)*/,
      "",
    );
    if (
      !/^<svg\b[^>]*(?:\/>|>[\s\S]*<\/svg>)\s*$/i.test(svg) ||
      /<script\b|<foreignObject\b|\bon\w+\s*=|(?:\bhref\s*=\s*["']|url\(\s*["']?)(?!#)|@import/i.test(
        svg,
      )
    )
      throw new Error("Se requiere un SVG autónomo sin contenido activo.");
    return;
  }
  const local = [
    "-protocol_whitelist",
    "file",
    "-format_whitelist",
    [...new Set(Object.values(formats)), "matroska"].join(","),
  ];
  const probe = capture("ffprobe", [
    "-v",
    "error",
    ...local,
    "-show_entries",
    "stream=codec_type,codec_name,width,height,channels:stream_disposition=attached_pic:format=format_name,duration:format_tags=major_brand",
    "-of",
    "json",
    path,
  ]);
  const { streams, format } = JSON.parse(probe.stdout) as {
    streams: Stream[];
    format: {
      format_name: string;
      duration?: string;
      tags?: { major_brand?: string };
    };
  };
  const videos = streams.filter(
    (s) => s.codec_type === "video" && !s.disposition?.attached_pic,
  );
  const audios = streams.filter((s) => s.codec_type === "audio");
  const isAvif = ["avif", "avis"].includes(format.tags?.major_brand ?? "");
  if (
    !format.format_name.split(",").includes(formats[ext] ?? "") ||
    (ext === "avif") !== isAvif ||
    (kind !== "image" && !(Number(format.duration) > 0)) ||
    (kind === "audio"
      ? videos.length || !audios[0]?.channels
      : videos.length !== 1 || !videos[0]?.width || !videos[0].height)
  )
    throw new Error(`Los bytes no corresponden al recurso ${kind} .${ext}.`);
  if (decode)
    capture("ffmpeg", [
      "-v",
      "error",
      "-xerror",
      ...local,
      "-i",
      path,
      "-map",
      kind === "audio" ? "0:a:0" : "0:V:0",
      "-f",
      "null",
      "-",
    ]);
}
