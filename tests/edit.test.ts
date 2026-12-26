import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import {
  editSchema,
  spokenTakes,
  subtitles,
  cues,
  lengthOf,
} from "../scripts/edit";
import { cached } from "../scripts/cache";
import { collectFrame, jobs } from "../scripts/workers";
import { localFileDigest } from "../providers/local";
import { sceneExtension } from "../src/extensions";
import showreel from "../productions/video-factory-showreel/manifest.json";
import { productionSchema } from "../src/contracts/schemas";

const plan = editSchema.parse({
  schemaVersion: 1,
  production: "test",
  source: "camera",
  sourceHash: "a".repeat(64),
  fps: 30,
  frames: 300,
  takes: [
    { start: 120, end: 180 },
    { start: 0, end: 30 },
  ],
  words: [
    { text: "Primera.", start: 0, end: 30 },
    { text: "Eliminar.", start: 70, end: 86 },
    { text: "Segunda.", start: 120, end: 180 },
  ],
  broll: [],
  music: null,
});
describe("Edición no destructiva", () => {
  it("reordena palabras, omite tomas descartadas y retima ambos formatos", () => {
    expect(lengthOf(plan)).toBe(90);
    expect(cues(plan)).toEqual([
      { text: "Segunda.", start: 0, end: 60 },
      { text: "Primera.", start: 60, end: 90 },
    ]);
    expect(subtitles(plan, true)).toContain("00:00:02.000 --> 00:00:03.000");
    expect(subtitles(plan, false)).toContain("00:00:00,000 --> 00:00:02,000");
    expect(subtitles(plan, true)).not.toContain("Eliminar.");
  });
  it("propone cortes con margen y conserva una pista completamente silenciosa", () => {
    expect(spokenTakes("silence_start: 1.0 silence_end: 2.0", 90, 30)).toEqual([
      { start: 0, end: 34 },
      { start: 56, end: 90 },
    ]);
    expect(spokenTakes("silence_start: 0 silence_end: 3", 90, 30)).toEqual([
      { start: 0, end: 90 },
    ]);
  });
  it("rechaza intervalos invertidos, desbordes y B-roll solapado", () => {
    for (const patch of [
      { takes: [{ start: 1, end: 0 }] },
      { takes: [{ start: 0, end: 301 }] },
      { broll: [{ asset: "demo", at: 30, duration: 66 }] },
      {
        broll: [
          { asset: "demo", at: 5, duration: 10 },
          { asset: "demo", at: 10, duration: 2 },
        ],
      },
    ]) {
      expect(editSchema.safeParse({ ...plan, ...patch }).success).toBe(false);
    }
  });
});
it("reutiliza solo medios íntegros y reacciona al cambio de dependencias", () => {
  const seed = randomUUID();
  const build = (value: string) =>
    cached("asset", "png", { seed, value }, (path) =>
      writeFileSync(path, value),
    );
  const one = build("a"),
    two = build("b");
  try {
    expect(one.hit).toBe(false);
    expect(two.path).not.toBe(one.path);
    expect(build("a").hit).toBe(true);
    writeFileSync(one.path, "sustituido");
    expect(build("a").hit).toBe(false);
    expect(readFileSync(one.path, "utf8")).toBe("a");
  } finally {
    for (const path of [one.path, two.path])
      rmSync(dirname(path), { recursive: true });
  }
});
it("asigna un encargo por escena y cambia la clave al cambiar la versión", () => {
  const p = productionSchema.parse(showreel);
  const first = jobs(p, "a");
  expect(new Set(first.map((j) => j.id)).size).toBe(p.scenes.length);
  expect(first[0]!.id).not.toBe(jobs(p, "b")[0]!.id);
  expect(first).toEqual(jobs(p, "a"));
});
it("el cubo es exclusivo de escenas de producto sin imagen", () => {
  const p = productionSchema.parse(showreel);
  const product = p.scenes.find((s) => s.kind === "product")!;
  product.display = "cube";
  expect(productionSchema.safeParse(p).success).toBe(true);
  p.scenes[0]!.display = "cube";
  expect(productionSchema.safeParse(p).success).toBe(false);
  expect(sceneExtension("video-factory-showreel", "cierre")).toBeUndefined();
  expect(sceneExtension("nemi-tu-tiempo", "cierre")).toBeDefined();
});

it("solo incorpora a la revisión encargos íntegros de la versión solicitada y de costo cero", () => {
  const p = productionSchema.parse(showreel);
  const job = jobs(p, "actual")[0]!;
  const dir = join("output", "vf-smoke-" + randomUUID());
  const out = join(dir, "board");
  mkdirSync(out, { recursive: true });
  try {
    const frame = join(dir, job.id + ".png");
    writeFileSync(frame, "imagen");
    const receipt = {
      job: job.id,
      scene: job.scene,
      version: job.version,
      frame: job.frame,
      sha256: localFileDigest(frame),
      credits: 0,
    };
    expect(() => collectFrame(job, dir, out)).toThrow(/Falta/);
    for (const changes of [
      { version: "vieja" },
      { frame: job.frame + 1 },
      { credits: 1 },
    ]) {
      writeFileSync(
        frame + ".json",
        JSON.stringify({ ...receipt, ...changes }),
      );
      expect(() => collectFrame(job, dir, out)).toThrow(/alterado/);
    }
    writeFileSync(frame + ".json", JSON.stringify(receipt));
    expect(collectFrame(job, dir, out)).toEqual(receipt);
    writeFileSync(frame, "alterada");
    expect(() => collectFrame(job, dir, out)).toThrow(/alterado/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
