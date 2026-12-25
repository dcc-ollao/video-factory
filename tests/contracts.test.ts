import { describe, expect, it } from "vitest";
import demoBrand from "../brands/video-factory/kit.json";
import demoProduction from "../productions/video-factory-showreel/manifest.json";
import { formatNames, formats, frameRates } from "../src/contracts/presets";
import {
  assetSchema,
  brandSchema,
  productionPropsSchema,
  productionSchema,
  templateNames,
} from "../src/contracts/schemas";
import {
  getReviewFrames,
  getTimeline,
  templateCompositionId,
} from "../src/contracts/timeline";
import { selectFrames } from "../src/rendering/selection";
import { instantiateTemplate } from "../templates/catalog";

const production = productionSchema.parse(demoProduction);
const brand = brandSchema.parse(demoBrand);

describe("Contratos y plantillas", () => {
  it("valida el showreel, los 750 fotogramas y los cuatro solapamientos", () => {
    expect(productionPropsSchema.safeParse({ production, brand }).success).toBe(
      true,
    );
    expect(getTimeline(production).map(({ range }) => range)).toEqual([
      [0, 133],
      [122, 276],
      [265, 452],
      [439, 607],
      [596, 749],
    ]);
    expect(production.durationFrames / production.fps).toBe(25);
    const review = getReviewFrames(production);
    for (const frame of [0, 128, 271, 446, 602, 749])
      expect(review).toContain(frame);
  });

  it.each(templateNames)(
    "crea %s en las 20 combinaciones de preset y FPS",
    (template) => {
      for (const format of formatNames) {
        for (const fps of frameRates) {
          const result = instantiateTemplate({
            id: template,
            template,
            brand,
            format,
            fps,
          });
          expect(result.resolution).toEqual({
            width: formats[format].width,
            height: formats[format].height,
          });
          expect(result.fps).toBe(fps);
          expect(getTimeline(result).at(-1)?.range[1]).toBe(
            result.durationFrames - 1,
          );
        }
      }
    },
  );

  it("permite una escena con el slug de una plantilla dentro de la producción example", () => {
    const example = instantiateTemplate({
      id: "example",
      template: "saas-launch",
      brand,
    });
    const [scene, ...scenes] = example.scenes;
    const [beat, ...storyboard] = example.storyboard;
    if (!scene || !beat)
      throw new Error("La plantilla no tiene escena inicial.");
    const parsed = productionSchema.parse({
      ...example,
      scenes: [{ ...scene, id: "saas-launch" }, ...scenes],
      storyboard: [{ ...beat, sceneId: "saas-launch" }, ...storyboard],
    });
    const isolated = selectFrames(parsed, { scene: "saas-launch" }).composition;
    expect(isolated).toBe("example--saas-launch");
    const ids = [
      parsed.id,
      isolated,
      ...templateNames.map(templateCompositionId),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("rechaza duraciones, resolución y referencias que se contradicen", () => {
    const bad = structuredClone(production);
    bad.resolution.width = 720;
    bad.durationFrames = 1;
    const first = bad.scenes[0];
    if (!first || !first.transition)
      throw new Error("Falta la primera transición.");
    first.transition.durationFrames = 700;
    first.assetIds = ["no-existe"];
    const parsed = productionSchema.safeParse(bad);
    expect(parsed.success).toBe(false);
    if (!parsed.success)
      expect(parsed.error.issues.map(({ path }) => path.join("."))).toEqual(
        expect.arrayContaining([
          "resolution",
          "durationFrames",
          "scenes.0.transition",
          "scenes.0.assetIds.0",
          "audio.0",
        ]),
      );
  });

  it("rechaza subtítulos solapados y audio que apunta a una imagen", () => {
    const bad = structuredClone(production);
    bad.captions = [
      { startFrame: 12, endFrame: 30, text: "Uno" },
      { startFrame: 28, endFrame: 42, text: "Dos" },
    ];
    bad.assets = [
      {
        id: "score",
        kind: "image",
        file: "clip.png",
        provenance: { provider: "local", source: "prueba", license: "prueba" },
      },
    ];
    const parsed = productionSchema.safeParse(bad);
    expect(parsed.success).toBe(false);
    if (!parsed.success)
      expect(parsed.error.issues.map(({ path }) => path.join("."))).toEqual(
        expect.arrayContaining(["captions.1", "audio.0.assetId"]),
      );
  });

  it("exige la declaración de fuentes locales y valida rutas relativas", () => {
    const tokens = { ...brand.tokens, displayFont: "Fuente propia" };
    expect(brandSchema.safeParse({ ...brand, tokens }).success).toBe(false);
    expect(
      brandSchema.safeParse({
        ...brand,
        tokens,
        fontFiles: [
          {
            family: "Fuente propia",
            file: "fuentes/Regular.woff2",
            weight: "100 900",
            license: "Licencia interna",
          },
        ],
      }).success,
    ).toBe(true);
    const asset = production.assets[0];
    for (const file of [
      "../score.mp3",
      "C:/score.mp3",
      "/score.mp3",
      "folder\\score.mp3",
      "score.png",
      "https://example.com/score.mp3",
    ]) {
      expect(assetSchema.safeParse({ ...asset, file }).success).toBe(false);
    }
  });
});

describe("Render parcial", () => {
  it("mantiene el tiempo local de la escena y su relación con el montaje", () => {
    expect(
      selectFrames(production, { scene: "interfaz", frames: "34-69" }),
    ).toMatchObject({
      composition: "video-factory-showreel--interfaz",
      offset: 265,
      frameCount: 36,
      frames: [34, 69],
    });
    expect(selectFrames(production, { frames: "122-133" })).toMatchObject({
      composition: "video-factory-showreel",
      offset: 0,
      frameCount: 12,
    });
  });

  it("rechaza escenas, límites invertidos, negativos y fin fuera de rango", () => {
    for (const options of [
      { scene: "no-existe" },
      { frames: "30-29" },
      { frames: "-4-2" },
      { frames: "0-750" },
    ]) {
      expect(() => selectFrames(production, options)).toThrow();
    }
  });
});
