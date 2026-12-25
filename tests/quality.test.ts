import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import nemiManifest from "../productions/nemi-tu-tiempo/manifest.json";
import { getReviewFrames, getTimeline } from "../src/contracts/timeline";
import { assetSchema, productionSchema } from "../src/contracts/schemas";
import { selectFrames } from "../src/rendering/selection";
import { layoutCoverage, type LayoutSample } from "../scripts/layout";
import { reviewFrames } from "../scripts/media-qa";
import { localFileDigest, localProvider } from "../providers/local";
import { capture } from "../scripts/processes";
import {
  createProduction,
  readBrand,
  readProduction,
} from "../scripts/registry";
import { instantiateTemplate } from "../templates/catalog";
import { cleanFixture } from "./fixtures/higgsfield";

const nemi = productionSchema.parse(nemiManifest);

describe("Muestreo y cobertura de Nemi sin necesitar sus imágenes privadas", () => {
  it("incluye ambos lados del corte y antes, durante y después de cada transición", () => {
    const frames = getReviewFrames(nemi);
    expect(frames).toEqual([...new Set(frames)].sort((a, b) => a - b));
    expect(frames).toEqual(expect.arrayContaining([0, 607, 608, 719]));
    for (const {
      range: [, end],
      transitionStart,
    } of getTimeline(nemi))
      if (transitionStart !== null)
        expect(frames).toEqual(
          expect.arrayContaining([
            transitionStart - 1,
            Math.round((transitionStart + end) / 2),
            end + 1,
          ]),
        );
    expect(
      reviewFrames(nemi, selectFrames(nemi, { frames: "604-611" })),
    ).toEqual([0, 3, 4, 7]);
    expect(
      reviewFrames(
        nemi,
        selectFrames(nemi, { scene: "cierre", frames: "0-0" }),
      ),
    ).toEqual([0]);
  });
  it("muestrea subtítulos con fin exclusivo y detecta el que falta", () => {
    const production = {
      ...nemi,
      captions: [{ startFrame: 9, endFrame: 13, text: "Prueba" }],
    };
    expect(getReviewFrames(production)).toEqual(
      expect.arrayContaining([9, 12]),
    );
    expect(layoutCoverage(production, nemi.id, []).issues.join(" ")).toMatch(
      /subtítulo/,
    );
  });
  it("exige títulos y copias del montaje correcto, incluso si hay plantillas medidas", () => {
    const samples: LayoutSample[] = getTimeline(nemi).map(
      ({ scene, range: [start, end] }) => ({
        id: nemi.id,
        frame: Math.floor((start + end) / 2),
        scenes: {
          [scene.id]: {
            safe: [scene.headline.join(""), scene.copy ?? ""],
            fit: scene.headline,
          },
        },
        markedElements: 3,
        caption: "",
        minFontAt360: 13,
        issues: [],
      }),
    );
    const coverage = () => layoutCoverage(nemi, nemi.id, samples);
    expect(coverage().issues).toEqual([]);
    samples[0]!.id = "otra-plantilla";
    samples[1]!.scenes = {};
    samples[2]!.scenes.agenda!.safe = ["Reserva en línea."];
    samples[3]!.scenes.abono!.fit = [];
    samples[4]!.frame = 608;
    expect(coverage().issues).toHaveLength(5);
    expect(layoutCoverage(nemi, nemi.id, []).issues).toHaveLength(6);
  });
  it("rechaza procedencia generativa incompleta o contradictoria", () => {
    const asset = nemi.assets.find((item) => item.provenance.generation)!;
    for (const patch of [
      { generation: undefined },
      { sha256: "0".repeat(64) },
    ]) {
      expect(
        assetSchema.safeParse({
          ...asset,
          provenance: { ...asset.provenance, ...patch },
        }).success,
      ).toBe(false);
    }
  });
});

it("valida bytes en importación, evita sobrescrituras y detecta sustituciones", () => {
  const id = "vf-smoke-local-" + randomUUID().slice(0, 8);
  const production = instantiateTemplate({
    id,
    template: "product-demo",
    brand: readBrand("video-factory"),
  });
  const root = join("output", "smoke", id);
  mkdirSync(root, { recursive: true });
  const input = join(root, "prueba.png");
  const options = {
    id: "prueba",
    input,
    source: "Patrón de prueba",
    kind: "image" as const,
    license: "Fixture",
  };
  const folder = join("public", "productions", id);
  try {
    writeFileSync(input, "<html>Enlace caducado</html>");
    expect(() => localProvider.import(production, options)).toThrow();
    expect(existsSync(join(folder, "prueba.png"))).toBe(false);
    capture("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc=size=32x32",
      "-frames:v",
      "1",
      "-update",
      "1",
      input,
    ]);
    const asset = localProvider.import(production, options);
    expect(asset.provenance.sha256).toBe(localFileDigest(input));
    expect(() => localProvider.import(production, options)).toThrow(
      /Ya existe/,
    );
    production.assets.push(asset);
    createProduction(production);
    expect(readProduction(id).assets).toEqual([asset]);
    appendFileSync(join(folder, "prueba.png"), "edición posterior");
    expect(() => readProduction(id)).toThrow(/cambió/);
  } finally {
    for (const parent of [
      "productions",
      join("public", "productions"),
      join("output", "smoke"),
    ]) {
      const dir = join(parent, id);
      if (existsSync(dir)) cleanFixture(dir, parent);
    }
  }
});
