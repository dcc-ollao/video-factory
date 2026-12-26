import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const sampleRate = 48_000;
const custom = process.argv[2];
const seconds = custom ? Number(process.argv[3]) : 25;
if (!Number.isFinite(seconds) || seconds < 1 || seconds > 300)
  throw new Error("Duración de partitura entre 1 y 300 segundos.");
if (custom && existsSync(custom))
  throw new Error("Ya existe la pista de salida.");
const ending = seconds - 3.95;
const count = Math.round(sampleRate * seconds);
const tau = 2 * Math.PI;
const sine = (hz, t) => Math.sin(tau * hz * t);
const beatsPerSecond = 2;
const editPoints = [122, 265, 439, 596, 632].map((frame) => frame / 30);
const notes = [65.406, 77.782, 97.999, 73.416];
const motif = [
  130.813, 155.563, 195.998, 233.082, 146.832, 174.614, 207.652, 261.626,
];
const mix = new Float32Array(count * 2);
let seed = 271;
let peak = 0;

for (let index = 0; index < count; index++) {
  const t = index / sampleRate;
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  const noise = (seed >>> 0) / 2 ** 31 - 1;
  const beat = t * beatsPerSecond;
  const order = Math.floor(beat);
  const phase = (beat - order) / beatsPerSecond;
  const offBeat = (beat - 0.5 - Math.floor(beat - 0.5)) / beatsPerSecond;
  const bar = Math.floor(order / 8) % notes.length;
  const root = notes[bar];
  const accent = Math.min(
    ...editPoints.filter((point) => point <= t).map((point) => t - point),
  );
  const kick =
    order % 4 !== 3 || t > 14
      ? sine(44, phase + 0.019 * (1 - Math.exp(-35 * phase))) *
        Math.exp(-15 * phase) *
        0.38
      : 0;
  const snare = order % 4 === 2 ? noise * Math.exp(-42 * phase) * 0.12 : 0;
  const tick = noise * Math.exp(-89 * offBeat) * 0.064;
  const bass =
    (sine(root * 0.5, phase) + 0.3 * sine(root, phase)) *
    Math.exp(-4.1 * phase) *
    Math.min(1, phase * 145) *
    (t > 3.9 ? 0.21 : 0.13);
  const arp = motif[(Math.floor(beat * 2) + bar * 2) % motif.length];
  const pluckTime = (beat * 2 - Math.floor(beat * 2)) / 4;
  const pluck =
    (sine(arp, pluckTime) + 0.16 * sine(arp * 3, pluckTime)) *
    Math.min(1, pluckTime * 260) *
    Math.exp(-11 * pluckTime) *
    (t > 8.8 ? 0.105 : 0.066);
  const pulse = Number.isFinite(accent)
    ? 0.095 *
      sine(208, accent) *
      Math.exp(-6.9 * accent) *
      Math.min(1, accent * 190)
    : 0;
  const close =
    t > ending
      ? (1 - Math.exp(-11 * (t - ending))) * Math.exp(-0.68 * (t - ending))
      : 0;
  const rhythm = Math.min(1, Math.max(0, (seconds - 0.4 - t) * 1.2));
  const envelope = Math.min(1, t * 33, (seconds - t) * 4);
  const center = (kick + snare + tick + bass + pluck + pulse) * rhythm;

  for (let channel = 0; channel < 2; channel++) {
    const detune = channel ? 1.002 : 0.998;
    const pad =
      (sine(root * 4 * detune, t) + sine(root * 6 * detune, t) * 0.43) *
      0.032 *
      (0.58 + 0.42 * sine(0.24, t));
    const coda =
      (sine(130.813 * detune, t) +
        sine(195.998 * detune, t) * 0.54 +
        sine(311.127 * detune, t) * 0.3) *
      0.17 *
      close;
    const value = (center + pad + coda) * envelope;
    mix[index * 2 + channel] = value;
    peak = Math.max(peak, Math.abs(value));
  }
}

const input = Buffer.alloc(mix.length * 2);
for (let index = 0; index < mix.length; index++)
  input.writeInt16LE(
    Math.round(((mix[index] * 0.83) / peak) * 32767),
    index * 2,
  );
const output =
  custom ??
  fileURLToPath(
    new URL(
      "../public/productions/video-factory-showreel/score.mp3",
      import.meta.url,
    ),
  );
mkdirSync(dirname(output), { recursive: true });
const result = spawnSync(
  "ffmpeg",
  [
    "-hide_banner",
    "-loglevel",
    "error",
    custom ? "-n" : "-y",
    "-f",
    "s16le",
    "-ar",
    String(sampleRate),
    "-ac",
    "2",
    "-i",
    "pipe:0",
    "-c:a",
    "libmp3lame",
    "-b:a",
    "128k",
    "-map_metadata",
    "-1",
    output,
  ],
  { input, stdio: ["pipe", "inherit", "inherit"] },
);
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(output);
