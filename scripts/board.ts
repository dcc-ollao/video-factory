import { closeSync, existsSync, openSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { atomicJson, realDirectory } from "../providers/higgsfield/ledger";
import { planForProduction } from "../providers/higgsfield/plan";
import { digest } from "../providers/higgsfield/units";
import { localFileDigest } from "../providers/local";
import { slug, type Production } from "../src/contracts/schemas";
import { getTimeline } from "../src/contracts/timeline";
import { readProduction } from "./registry";
import { requireStyle } from "./reel-style";
import { hash, snapshot, withRun, describeFile } from "./runs";
import { publishImage } from "./cache";
import { boardFrame, queuePlan, collectFrame } from "./workers";
import { run } from "./processes";

const panel = z.object({
  id: slug,
  key: hash,
  title: z.string(),
  copy: z.string(),
  intent: z.string(),
  visual: z.string(),
  movement: z.string(),
  sound: z.string(),
  start: z.int(),
  end: z.int(),
  frame: z.int(),
  image: hash,
});
const generation = z.object({
  id: hash,
  at: z.iso.datetime(),
  fps: z.int(),
  title: z.string(),
  scenes: z.array(panel),
});
const input = z
  .strictObject({
    revision: hash,
    scene: slug,
    by: z.string().trim().min(1).max(100),
    action: z.enum(["approve", "changes", "alternative", "comment", "reset"]),
    text: z.string().trim().max(2000),
  })
  .refine(
    (x) => x.text || ["approve", "reset"].includes(x.action),
    "Escribe un comentario.",
  );
const event = z.object({
  scene: slug,
  key: hash,
  by: z.string(),
  action: z.enum(["approve", "changes", "alternative", "comment", "reset"]),
  text: z.string(),
  at: z.iso.datetime(),
  version: hash,
});
const archive = z.object({
  versions: z.array(generation),
  events: z.array(event),
});
type Board = z.infer<typeof archive>;
const folder = (id: string) => join("output", "boards", slug.parse(id));
export const boardFile = (id: string) => join(folder(id), "history.json");
export const boardImage = (id: string, sha: string) =>
  join(folder(id), hash.parse(sha) + ".png");
const valid = (id: string, sha: string) =>
  existsSync(boardImage(id, sha)) &&
  localFileDigest(boardImage(id, sha)) === sha;
function read(id: string): Board {
  const file = boardFile(id);
  return existsSync(file)
    ? archive.parse(JSON.parse(readFileSync(file, "utf8")))
    : { versions: [], events: [] };
}
function update(id: string, revision: string, write: (history: Board) => void) {
  const lock = join(realDirectory(folder(id)), ".writing");
  const fd = openSync(lock, "wx");
  try {
    const history = read(id);
    if (digest(history) !== revision)
      throw new Error("Otro revisor guardó cambios. Actualiza la página.");
    write(history);
    atomicJson(boardFile(id), archive.parse(history));
  } finally {
    closeSync(fd);
    rmSync(lock, { force: true });
  }
}

export function sceneInputs(
  p: Production,
  inputs: ReturnType<typeof snapshot>,
  plan?: ReturnType<typeof planForProduction>,
) {
  const { scenes, storyboard, audio, captions, assets, narration, ...context } =
    p;
  const global = digest({
    context,
    narration: narration?.script,
    files: inputs.files.filter(
      (f) =>
        !f.path.endsWith("/manifest.json") &&
        !f.path.endsWith("/storyboard.md") &&
        !f.path.endsWith("/decisions.md") &&
        !f.path.startsWith("scripts/"),
    ),
  });
  const timeline = getTimeline({ ...p, scenes });
  return timeline.map(({ scene, range: [start, end] }, index) => {
    const tracks = [
      ...audio,
      ...(narration?.track ? [narration.track] : []),
    ].filter(
      (t) => t.fromFrame <= end && t.fromFrame + t.durationFrames > start,
    );
    const cues = captions.filter(
      (c) => c.startFrame <= end && c.endFrame > start,
    );
    const ids = new Set([...scene.assetIds, ...tracks.map((t) => t.assetId)]);
    const media = inputs.assets.filter((a) => ids.has(a.id));
    const incoming = timeline[index - 1]?.scene.transition;
    const frame = boardFrame(timeline, index);
    const beat = storyboard[index]!;
    const key = digest({
      global,
      frame,
      start,
      end,
      scene,
      beat,
      tracks,
      cues,
      incoming,
      media,
      sources: assets.filter((a) => ids.has(a.id)),
      plan: plan?.scenes.find((s) => s.sceneId === scene.id),
    });
    return {
      id: scene.id,
      key,
      title: scene.headline.join(" "),
      copy: scene.copy ?? "",
      intent: beat.intent,
      visual: beat.visual,
      movement: beat.movement,
      sound: beat.sound,
      start,
      end,
      frame,
    };
  });
}

function inputsFor(id: string) {
  const p = readProduction(id);
  const path = join("productions", id, "higgsfield-plan.json");
  const plan = existsSync(path)
    ? planForProduction(JSON.parse(readFileSync(path, "utf8")), p)
    : undefined;
  return { p, scenes: sceneInputs(p, snapshot(p), plan) };
}

export function boardStatus(id: string) {
  const history = read(id);
  const current = history.versions.at(-1);
  const { scenes } = inputsFor(id);
  const panels = scenes.map((scene) => {
    const shown = current?.scenes.find((s) => s.id === scene.id);
    const stale = shown?.key !== scene.key || !valid(id, shown.image);
    const events = history.events.filter((e) => e.scene === scene.id);
    const last = events
      .slice()
      .reverse()
      .find((e) => e.action !== "comment");
    const status = stale
      ? "stale"
      : last?.key === scene.key
        ? last.action
        : "pending";
    return { ...scene, image: shown?.image, status, events };
  });
  const ready = panels.every((s) => s.status === "approve");
  return {
    production: id,
    revision: digest(history),
    versions: history.versions,
    panels,
    ready,
  };
}
export function requireCreative(id: string) {
  requireStyle(readProduction(id));
  const state = boardStatus(id);
  if (!state.ready)
    throw new Error(
      "Storyboard pendiente o modificado. Revisa y aprueba cada escena antes de cotizar o generar.",
    );
  return digest(
    state.panels.map((p) => [
      p.id,
      p.key,
      p.image,
      p.events
        .slice()
        .reverse()
        .find((e) => e.action !== "comment"),
    ]),
  );
}

export function recordScene(id: string, body: unknown) {
  const decision = input.parse(body);
  update(id, decision.revision, (history) => {
    const panel = boardStatus(id).panels.find((p) => p.id === decision.scene);
    const version = history.versions.at(-1);
    if (!panel || !version || panel.status === "stale")
      throw new Error("El montaje cambió. Regenera el storyboard.");
    history.events.push({
      ...decision,
      key: panel.key,
      version: version.id,
      at: new Date().toISOString(),
    });
  });
  return boardStatus(id);
}

export async function buildBoard(id: string, fromQueue = false) {
  await withRun(id, "board", false, (production, trace, runFolder) => {
    const history = read(id);
    const { scenes } = inputsFor(id);
    const queue = fromQueue ? queuePlan(production, trace.version!) : null;
    let rendered = 0;
    const panels = scenes.map((scene, index) => {
      if (queue) {
        const job = queue.list[index]!;
        if (job.scene !== scene.id || job.frame !== scene.frame)
          throw new Error("La cola no coincide con el storyboard.");
        const receipt = collectFrame(job, queue.target, runFolder);
        realDirectory(folder(id));
        publishImage(
          join(runFolder, scene.id + ".png"),
          boardImage(id, receipt.sha256),
        );
        return { ...scene, image: hash.parse(receipt.sha256) };
      }
      const previous = [...history.versions]
        .reverse()
        .flatMap((v) => v.scenes)
        .find((s) => s.key === scene.key && valid(id, s.image));
      if (previous) return { ...scene, image: previous.image };
      const file = join(runFolder, scene.id + ".png");
      run(process.execPath, [
        join("node_modules", "@remotion", "cli", "remotion-cli.js"),
        "still",
        "src/index.ts",
        id,
        file,
        "--frame=" + scene.frame,
        "--scale=0.5",
        "--bundle-cache=false",
        "--log=error",
      ]);
      const image = localFileDigest(file);
      realDirectory(folder(id));
      publishImage(file, boardImage(id, image));
      rendered++;
      return { ...scene, image };
    });
    const next = {
      id: digest(panels),
      at: new Date().toISOString(),
      fps: production.fps,
      title: production.title,
      scenes: panels,
    };
    if (digest(inputsFor(id).scenes) !== digest(scenes))
      throw new Error("Las escenas cambiaron durante el render.");
    update(id, digest(history), (data) => {
      const last = data.versions.at(-1);
      if (last?.id === next.id) return;
      data.versions.push(next);
      for (const s of panels) {
        const before = last?.scenes.find((old) => old.id === s.id);
        if (
          history.versions.length &&
          (before?.key !== s.key || before.image !== s.image)
        )
          data.events.push({
            scene: s.id,
            key: s.key,
            action: "reset",
            text: "La versión cambió. Revisión pendiente.",
            at: next.at,
            version: next.id,
            by: "Video Factory",
          });
      }
    });
    const file = join(runFolder, "board.json");
    atomicJson(file, next);
    trace.artifact = describeFile(file);
    trace.parameters = {
      rendered,
      fromQueue,
      reused: panels.length - rendered,
    };
    console.log(
      `Storyboard · ${rendered} fotogramas nuevos · ${panels.length - rendered} reutilizados.`,
    );
  });
}
