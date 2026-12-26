import {
  closeSync,
  copyFileSync,
  lstatSync,
  existsSync,
  openSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { atomicJson, realDirectory } from "../providers/higgsfield/ledger";
import { digest } from "../providers/higgsfield/units";
import { localFileDigest } from "../providers/local";
import { getTimeline } from "../src/contracts/timeline";
import type { Production } from "../src/contracts/schemas";
import { run } from "./processes";
import { publishImage } from "./cache";
import { readProduction } from "./registry";
import { describeFile, snapshot, withRun } from "./runs";

export function boardFrame(
  timeline: ReturnType<typeof getTimeline>,
  index: number,
) {
  const {
    range: [start, end],
    transitionStart,
  } = timeline[index]!;
  const begin =
    start + (timeline[index - 1]?.scene.transition?.durationFrames ?? 0);
  const last = (transitionStart ?? end + 1) - 1;
  return begin <= last
    ? begin + Math.round((last - begin) * 0.65)
    : Math.round((start + end) / 2);
}
export function jobs(p: Production, version: string) {
  const timeline = getTimeline(p);
  return timeline.map(({ scene }, index) => {
    const spec = {
      production: p.id,
      scene: scene.id,
      version,
      frame: boardFrame(timeline, index),
    };
    return { ...spec, id: digest(spec) };
  });
}
export function queuePlan(p: Production, version: string, create = false) {
  const target = resolve(
    process.env.VF_QUEUE_DIR ?? "output/queue",
    p.id,
    version,
  );
  const list = jobs(p, version);
  const manifest = join(target, "jobs.json");
  if (create) {
    realDirectory(target);
    atomicJson(manifest, list);
  } else if (
    !existsSync(manifest) ||
    digest(JSON.parse(readFileSync(manifest, "utf8"))) !== digest(list)
  )
    throw new Error("No hay encargos para la versión local o cambió el plan.");
  realDirectory(target);
  return { target, list };
}

export function collectFrame(
  job: ReturnType<typeof jobs>[number],
  target: string,
  folder: string,
) {
  const path = join(target, job.id + ".png");
  const receipt = path + ".json";
  if (!existsSync(receipt)) throw new Error("Falta la escena " + job.scene);
  const r = JSON.parse(readFileSync(receipt, "utf8"));
  if (
    !lstatSync(path).isFile() ||
    r.scene !== job.scene ||
    r.frame !== job.frame ||
    r.credits !== 0 ||
    r.job !== job.id ||
    r.version !== job.version ||
    localFileDigest(path) !== r.sha256
  )
    throw new Error("Resultado alterado en " + job.scene);
  copyFileSync(path, join(folder, job.scene + ".png"));
  if (localFileDigest(join(folder, job.scene + ".png")) !== r.sha256)
    throw new Error("Copia inválida.");
  return r;
}

// El trabajador deriva el encargo del código local. Nunca acepta argumentos de shell de la cola.
export async function queue(
  id: string,
  action: "plan" | "work" | "collect",
  name: string,
) {
  await withRun(id, "worker", false, (p, trace, folder) => {
    const version = trace.version!;
    const { target, list } = queuePlan(p, version, action === "plan");
    const results = [];
    for (const job of list) {
      const path = join(target, job.id + ".png");
      const receipt = path + ".json";
      if (action === "plan") continue;
      if (action === "collect") {
        const r = collectFrame(job, target, folder);
        results.push(r);
        continue;
      }
      if (existsSync(receipt)) continue;
      const lock = path + ".lock";
      let fd;
      try {
        fd = openSync(lock, "wx");
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "EEXIST") continue;
        throw e;
      }
      try {
        if (existsSync(receipt)) continue;
        const local = join(folder, job.scene + ".png");
        run(process.execPath, [
          resolve("node_modules/@remotion/cli/remotion-cli.js"),
          "still",
          "src/index.ts",
          p.id,
          local,
          "--frame=" + job.frame,
          "--scale=0.5",
          "--bundle-cache=false",
          "--log=error",
        ]);
        if (snapshot(readProduction(id)).version !== version)
          throw new Error("Versión modificada durante el encargo.");
        publishImage(local, path);
        const result = {
          job: job.id,
          version,
          worker: name,
          scene: job.scene,
          frame: job.frame,
          sha256: localFileDigest(local),
          credits: 0,
        };
        if (result.sha256 !== localFileDigest(path))
          throw new Error("Copia remota incompleta.");
        atomicJson(receipt, result);
        results.push(result);
      } finally {
        closeSync(fd);
        rmSync(lock, { force: true });
      }
    }
    const report = join(folder, "jobs.json");
    atomicJson(report, action === "plan" ? list : results);
    trace.parameters = {
      action,
      worker: name,
      count: action === "plan" ? list.length : results.length,
    };
    trace.artifact = describeFile(report);
    console.log(
      `${action} · ${action === "plan" ? list.length : results.length} escenas · ${report}`,
    );
  });
}
