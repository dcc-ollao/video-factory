import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it, expect } from "vitest";
import { instantiateTemplate } from "../templates/catalog";
import { createProduction, readBrand } from "../scripts/registry";
import {
  boardStatus,
  buildBoard,
  requireCreative,
  recordScene,
  boardImage,
} from "../scripts/board";
import { cleanFixture } from "./fixtures/higgsfield";
import { vi } from "vitest";

vi.mock("../scripts/processes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../scripts/processes")>()),
  run: (_cmd: string, args: string[]) =>
    writeFileSync(args[4]!, args.join("|")),
}));
it("conserva comentarios, evita escrituras obsoletas e invalida solo las escenas afectadas", async () => {
  const id = "vf-smoke-board-" + randomUUID().slice(0, 8);
  const p = instantiateTemplate({
    id,
    brand: readBrand("video-factory"),
    template: "logo-reveal",
  });
  createProduction(p);
  try {
    expect(() => requireCreative(id)).toThrow(/pendiente/);
    await buildBoard(id);
    const add = (
      scene: string,
      action: string,
      revision = boardStatus(id).revision,
    ) =>
      recordScene(id, {
        by: "Fixture",
        scene,
        action,
        text: "Toma sintética",
        revision,
      });
    const prev = boardStatus(id);
    add("gesto", "approve");
    expect(() => add("firma", "approve", prev.revision)).toThrow(
      /Otro revisor/,
    );
    add("firma", "approve");
    const key = requireCreative(id);
    add("gesto", "comment");
    expect(requireCreative(id)).toBe(key);
    await buildBoard(id);
    expect(boardStatus(id).versions).toHaveLength(1);
    const file = join("productions", id, "manifest.json");
    const original = readFileSync(file);
    p.scenes[0]!.headline = ["Otra propuesta"];
    writeFileSync(file, JSON.stringify(p));
    expect(() => requireCreative(id)).toThrow();
    expect(() => add("gesto", "approve")).toThrow(/cambió/);
    await buildBoard(id);
    const state = boardStatus(id);
    expect(state.versions).toHaveLength(2);
    expect(state.panels.map((s) => s.status)).toEqual(["reset", "approve"]);
    expect(state.panels[0]!.events[1]?.text).toBe("Toma sintética");
    writeFileSync(file, original);
    await buildBoard(id);
    expect(() => requireCreative(id)).toThrow();
    add("gesto", "approve");
    expect(requireCreative(id)).not.toEqual(key);
    add("firma", "changes");
    expect(() => requireCreative(id)).toThrow();
    add("firma", "approve");
    writeFileSync(
      boardImage(id, boardStatus(id).panels[1]!.image!),
      "alterado",
    );
    expect(() => requireCreative(id)).toThrow();
  } finally {
    for (const parent of ["productions", "output/runs", "output/boards"]) {
      const dir = join(parent, id);
      if (existsSync(dir)) cleanFixture(dir, parent);
    }
  }
}, 20000);
