import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { needsReelStyle, StyleError } from "../src/contracts/reel-style";
import { instantiateTemplate } from "../templates/catalog";
import {
  createProduction,
  readBrand,
  readProduction,
} from "../scripts/registry";
import {
  checkStyle,
  confirmGuide,
  openGuide,
  stylePaths,
  styleTarget,
} from "../scripts/reel-style";
import { requireCreative, buildBoard } from "../scripts/board";
import { queue } from "../scripts/workers";
import { snapshot, withRun } from "../scripts/runs";
import { releaseStatus } from "../scripts/release";

const source =
  "# Marca de prueba\n\nAbrir con una pregunta visual.\nUsar un gesto para el cierre.\n";
const evidence = {
  by: "Pruebas",
  reference: "Abrir con una pregunta visual.",
  application:
    "La primera escena enfrenta dos opciones con una pregunta sobre el precio.",
};
let id: string;
const target = () => ({ id, brandId: id });
const recipe = () =>
  instantiateTemplate({ id, brand: readBrand(id), template: "instagram-reel" });
const review = () => confirmGuide(target(), openGuide(target()).key, evidence);
const folder = () => join("productions", id);
beforeEach(() => {
  id = "vf-smoke-style-" + randomUUID().slice(0, 12);
  mkdirSync(join("brands", id));
  writeFileSync(
    join("brands", id, "kit.json"),
    JSON.stringify({ ...readBrand("video-factory"), id }),
  );
  writeFileSync(stylePaths(target()).guide, source);
});
afterEach(() => {
  for (const parent of [
    "brands",
    "productions",
    "output/runs",
    "output/boards",
  ])
    rmSync(join(parent, id), { recursive: true, force: true });
  rmSync(stylePaths(target()).ticket, { force: true });
});

describe("Revisión obligatoria de reels", () => {
  it("cubre Instagram sin plantilla, plantilla adaptada y verticales sociales", () => {
    expect(needsReelStyle({ format: "square", platform: "instagram" })).toBe(
      true,
    );
    expect(
      needsReelStyle({
        format: "horizontal",
        platform: "multi",
        template: "instagram-reel",
      }),
    ).toBe(true);
    for (const platform of ["tiktok", "youtube", "multi"] as const)
      expect(needsReelStyle({ format: "vertical", platform })).toBe(true);
    expect(needsReelStyle({ format: "horizontal", platform: "website" })).toBe(
      false,
    );
    expect(needsReelStyle({ format: "feed", platform: "multi" })).toBe(false);
  });
  it("frena la creación sin guía, con guía vacía o con lectura sin confirmar", () => {
    const p = recipe();
    expect(() => createProduction(p)).toThrow(/Reel bloqueado/);
    openGuide(p);
    expect(() => createProduction(p)).toThrow(StyleError);
    expect(existsSync(folder())).toBe(false);
    writeFileSync(stylePaths(p).guide, "   \n");
    expect(() => openGuide(p)).toThrow(/vacía/);
    rmSync(stylePaths(p).guide);
    expect(() => createProduction(p)).toThrow(/guía de marca/);
  });
  it("exige una lectura vigente, una cita literal y una decisión propia", () => {
    const p = target();
    expect(() => confirmGuide(p, randomUUID(), evidence)).toThrow(/Abre/);
    const { key } = openGuide(p);
    expect(() =>
      confirmGuide(p, key, { ...evidence, application: "OK" }),
    ).toThrow(/aplicación/);
    expect(() =>
      confirmGuide(p, key, {
        ...evidence,
        reference: "Frase que no está en la guía.",
      }),
    ).toThrow(/literal/);
    writeFileSync(stylePaths(p).guide, source + "Nuevo tono.");
    expect(() => confirmGuide(p, key, evidence)).toThrow(/Abre/);
    const next = openGuide(p);
    confirmGuide(p, next.key, evidence);
    expect(() => confirmGuide(p, next.key, evidence)).toThrow(/Abre/);
    expect(checkStyle(p).application).toBe(evidence.application);
  });
  it("vincula la marca y el ID y detecta una decisión editada fuera del control", () => {
    const p = recipe();
    const r = review();
    createProduction(p);
    expect(readFileSync(join(folder(), "brief.md"), "utf8")).toContain(
      evidence.application,
    );
    expect(() => createProduction(p)).toThrow(/Ya existe/);
    expect(() => styleTarget(id, "nemi")).toThrow(/marca/);
    for (const override of [
      { id: "otra-pieza" },
      { brandId: "otra-marca" },
      { by: "Otro revisor" },
      { application: evidence.application + " Cambio." },
    ]) {
      writeFileSync(
        stylePaths(p).record,
        JSON.stringify({ ...r, ...override }),
      );
      expect(() => checkStyle(p)).toThrow(StyleError);
    }
    writeFileSync(stylePaths(p).record, "{}");
    expect(() => checkStyle(p)).toThrow(StyleError);
  });
  it("frena render, cola, storyboard y proveedor si se modifica la guía", async () => {
    const p = recipe();
    review();
    createProduction(p);
    const version = snapshot(p).version;
    writeFileSync(stylePaths(p).guide, source.replace(/\n/g, "\r\n"));
    expect(checkStyle(p).id).toBe(id);
    writeFileSync(stylePaths(p).guide, source + "Se cambió la dirección.");
    expect(snapshot(p).version).not.toBe(version);
    const generate = vi.fn();
    for (const op of [
      "preview",
      "render",
      "studio",
      "edit",
      "score",
      "screen",
      "proxy",
      "matte",
      "asset",
    ] as const)
      await expect(withRun(id, op, false, generate)).rejects.toThrow(
        StyleError,
      );
    expect(generate).not.toHaveBeenCalled();
    await expect(buildBoard(id, true)).rejects.toThrow(StyleError);
    await expect(queue(id, "collect", "local")).rejects.toThrow(StyleError);
    expect(() => requireCreative(id)).toThrow(StyleError);
    expect(releaseStatus(id).prerequisites.join(" ")).toContain(
      "Reel bloqueado",
    );
    expect(readProduction(id).id).toBe(id);
    review();
    await withRun(id, "render", false, generate);
    expect(generate).toHaveBeenCalledTimes(1);
  }, 20000);
  it("detecta cambios mientras se ejecuta el proceso", async () => {
    review();
    createProduction(recipe());
    await expect(
      withRun(id, "render", false, () => {
        rmSync(stylePaths(target()).record);
      }),
    ).rejects.toThrow(StyleError);
  });
});
