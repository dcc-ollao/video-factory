import { randomUUID } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { localFileDigest } from "../providers/local";
import {
  createProduction,
  readBrand,
  readProduction,
} from "../scripts/registry";
import { getReviewFrames } from "../src/contracts/timeline";
import { instantiateTemplate } from "../templates/catalog";
import { selectFrames } from "../src/rendering/selection";
import { capture } from "../scripts/processes";
import {
  areas,
  deliver,
  recordDecision,
  releaseStatus,
} from "../scripts/release";
import { listRuns, withRun, describeFile } from "../scripts/runs";
import { validateMedia } from "../scripts/media-qa";
import { cleanFixture } from "./fixtures/higgsfield";

let id: string;
let master: string;
const status = () => releaseStatus(id);
const json = (path: string, data: unknown) =>
  writeFileSync(path, JSON.stringify(data));

beforeEach(() => {
  id = "vf-smoke-gate-" + randomUUID().slice(0, 8);
  master = join("output", id + ".mp4");
  const brand = readBrand("video-factory");
  brand.id = id;
  brand.status = "official";
  mkdirSync(join("brands", id));
  json(join("brands", id, "kit.json"), brand);
  const production = instantiateTemplate({
    id,
    template: "logo-reveal",
    brand,
    format: "square",
  });
  production.state = "approved";
  production.durationFrames = 9;
  production.scenes = production.scenes.slice(0, 1);
  production.scenes[0]!.transition = undefined;
  production.scenes[0]!.durationFrames = 9;
  production.storyboard = production.storyboard.slice(0, 1);
  createProduction(production);
});

afterEach(() => {
  rmSync(master, { force: true });
  for (const parent of [
    "productions",
    "brands",
    ...["runs", "qa", "deliveries", "approvals"].map((dir) =>
      join("output", dir),
    ),
  ]) {
    const path = join(parent, id);
    if (existsSync(path)) cleanFixture(path, parent);
  }
});

async function fixture() {
  // Patrón FFmpeg y reporte de Studio simulado en una producción desechable.
  await withRun(id, "render", true, (production, run) => {
    run.selection = selectFrames(production, {});
    capture("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=1080x1080:rate=30",
      "-frames:v",
      "9",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      master,
    ]);
    run.artifact = describeFile(master);
  });
  await withRun(id, "qa", true, (production, run) => {
    run.selection = selectFrames(production, {});
    run.inputSha256 = localFileDigest(master);
    const report = validateMedia(production, run.selection, master, {
      runId: run.runId,
      version: run.version,
      inputSha256: run.inputSha256,
    });
    expect(report.issues).toEqual([]);
    run.artifact = describeFile(report.path);
  });
  await withRun(id, "studio", true, (production, run, folder) => {
    const path = join(folder, "studio-layout.json");
    json(path, {
      production: id,
      version: run.version,
      runId: run.runId,
      result: "passed",
      errors: [],
      findings: [],
      coverage: [
        { id, scenes: [{ scene: production.scenes[0]!.id, frames: [4] }] },
      ],
      sampled: getReviewFrames(production).map((frame) => ({ frame, id })),
    });
    run.artifact = describeFile(path);
  });
  const candidate = status().candidate;
  if (!candidate) throw new Error(status().technical.join(", "));
  return candidate;
}
describe("Entrega local", () => {
  it("impide usar un rango, un archivo externo o un intento fallido como evidencia completa", async () => {
    await withRun(id, "render", false, (production, run) => {
      run.selection = selectFrames(production, { frames: "0-8" });
    });
    await withRun(id, "qa", false, () => {});
    expect(status().candidate).toBeNull();
    await expect(
      withRun(id, "render", true, () => {
        throw new Error("argumento privado");
      }),
    ).rejects.toThrow();
    const latest = listRuns(id)[0]!;
    expect(latest).toMatchObject({
      operation: "render",
      status: "failed",
      cost: { higgsfieldCredits: 0, externalCents: 0 },
    });
    expect(
      readFileSync(
        join("output", "runs", id, latest.runId, "run.json"),
        "utf8",
      ),
    ).not.toContain("argumento privado");
    expect(() => deliver(id, undefined, true)).toThrow(/bloqueada/);
  });

  it("detecta cambios durante una ejecución y conserva el fallo", async () => {
    await expect(
      withRun(id, "studio", true, () => {
        appendFileSync(join("productions", id, "brief.md"), "Cambio de oferta");
      }),
    ).rejects.toThrow(/Cambió la versión/);
    expect(listRuns(id)[0]?.status).toBe("failed");
  });

  it("bloquea la firma temprana, permite entrega verificada y exige renovar la firma tras un rechazo", async () => {
    const candidate = await fixture();
    const decide = (
      area: (typeof areas)[number],
      decision: "approved" | "rejected" = "approved",
    ) =>
      recordDecision(id, {
        area,
        decision,
        by: "Operador sintético",
        evidence: "Fixture desechable",
        candidate,
      });
    expect(() => decide("delivery")).toThrow(/revisiones/);
    expect(() =>
      recordDecision(id, {
        candidate,
        area: "rights",
        decision: "approved",
        by: " ",
        evidence: "",
      }),
    ).toThrow();
    for (const area of areas) decide(area);
    expect(status().ready).toBe(true);
    expect(() => deliver(id, "f".repeat(64))).toThrow(/candidato/);
    expect(deliver(id, candidate, true)).toContain("Simulación");
    expect(existsSync(join("output", "deliveries", id))).toBe(false);
    const folder = deliver(id, candidate);
    expect(localFileDigest(join(folder, id + ".mp4"))).toBe(
      localFileDigest(master),
    );
    expect(
      JSON.parse(readFileSync(join(folder, "receipt.json"), "utf8")).approval
        .latest,
    ).toHaveLength(6);
    expect(() => deliver(id, candidate)).toThrow(/Ya existe/);
    decide("rights", "rejected");
    expect(status().approval.pending).toEqual(["rights", "delivery"]);
    decide("rights");
    expect(status().approval.pending).toEqual(["delivery"]);
    const receipt = decide("delivery");
    expect(status().ready).toBe(true);
    json(receipt, {
      ...JSON.parse(readFileSync(receipt, "utf8")),
      by: "Otra persona",
    });
    expect(status).toThrow(/alterado/);
  }, 20000);

  it("invalida el candidato tras sustitución de MP4, informe, código, manifest o kit", async () => {
    const candidate = await fixture();
    const { qa, studio } = status().evidence;
    for (const path of [
      master,
      qa!.artifact!.path,
      join(dirname(qa!.artifact!.path), "stills-01", "frame-01.png"),
      studio!.artifact!.path,
      join("productions", id, "manifest.json"),
      join("brands", id, "kit.json"),
    ]) {
      const saved = readFileSync(path);
      appendFileSync(path, " ");
      expect(status().candidate).toBeNull();
      writeFileSync(path, saved);
      expect(status().candidate).toBe(candidate);
    }
    const custom = join("productions", id, "Custom.tsx");
    writeFileSync(custom, "export const title = 1;");
    expect(status().candidate).toBeNull();
    rmSync(custom);
    await expect(
      withRun(id, "qa", true, () => {
        throw new Error("nueva QA fallida");
      }),
    ).rejects.toThrow();
    expect(status().candidate).toBeNull();
  }, 20000);

  it("mantiene el bloqueo ante marca provisional y estado de revisión", async () => {
    const production = readProduction(id);
    json(join("productions", id, "manifest.json"), {
      ...production,
      state: "preview",
    });
    json(join("brands", id, "kit.json"), {
      ...readBrand(id),
      status: "provisional",
    });
    const candidate = await fixture();
    expect(status().prerequisites).toHaveLength(2);
    expect(() =>
      recordDecision(id, {
        candidate,
        by: "Fixture",
        area: "content",
        decision: "approved",
        evidence: "Fixture",
      }),
    ).toThrow(/provisional/);
    expect(() => deliver(id, candidate, true)).toThrow(/preview/);
  }, 20000);
});
