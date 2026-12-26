import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import { atomicJson, realDirectory } from "../providers/higgsfield/ledger";
import { digest } from "../providers/higgsfield/units";
import { localFileDigest } from "../providers/local";
import { getReviewFrames } from "../src/contracts/timeline";
import { selectFrames } from "../src/rendering/selection";
import { reviewFrames, stillName } from "./media-qa";
import { readProduction } from "./registry";
import { requireStyle } from "./reel-style";
import { StyleError } from "../src/contracts/reel-style";
import { hash, listRuns, snapshot } from "./runs";

export const areas = [
  "content",
  "brand",
  "rights",
  "visual",
  "audio",
  "delivery",
] as const;
const review = z.strictObject({
  candidate: hash,
  area: z.enum(areas),
  by: z.string().trim().min(1).max(160),
  evidence: z.string().trim().min(1).max(1000),
  decision: z.enum(["approved", "rejected"]),
  at: z.iso.datetime(),
  reviewSet: hash.optional(),
});
type Review = z.infer<typeof review>;
const approvalFolder = (id: string, candidate: string) =>
  join("output", "approvals", id, candidate);
const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const current = (file: string, sha: string) =>
  existsSync(file) && localFileDigest(file) === sha;

function decisions(id: string, candidate: string) {
  const folder = approvalFolder(id, candidate);
  const entries = existsSync(folder)
    ? readdirSync(folder)
        .filter((file) => !file.startsWith("."))
        .map((file) => {
          const entry = review.parse(read(join(folder, file)));
          if (entry.candidate !== candidate || file !== digest(entry) + ".json")
            throw new Error("Registro de aprobación alterado.");
          return entry;
        })
    : [];
  entries.sort((a, b) => b.at.localeCompare(a.at));
  const latest = areas.map((area) =>
    entries.find((item) => item.area === area),
  );
  const reviewSet = digest(latest.slice(0, -1));
  const pending = areas.filter((area, index) => {
    const entry = latest[index];
    return (
      entry?.decision !== "approved" ||
      (area === "delivery" && entry.reviewSet !== reviewSet)
    );
  });
  return {
    latest: latest.filter((item) => item !== undefined),
    reviewSet,
    pending,
  };
}

export function releaseStatus(id: string) {
  const production = readProduction(id);
  const { version, brandStatus, assets } = snapshot(production);
  const runs = listRuns(id);
  const full = runs.filter((run) => run.full);
  // Un intento completo fallido o interrumpido invalida el pase anterior.
  const render = full.find((run) => run.operation === "render");
  const qa = full.find((run) => run.operation === "qa");
  const studio = full.find((run) => run.operation === "studio");
  const selection = selectFrames(production, {});
  const selected = digest(selection);
  const master = `output/${id}.mp4`;
  const technical: string[] = [];
  try {
    requireStyle(production);
  } catch (error) {
    if (!(error instanceof StyleError)) throw error;
    technical.push(error.message);
  }
  if (
    render?.status !== "passed" ||
    !render.endedAt ||
    render.version !== version ||
    digest(render.selection ?? null) !== selected ||
    render.artifact?.path !== master ||
    !current(master, render.artifact.sha256)
  )
    technical.push("Falta un render completo vigente o cambió el MP4.");
  if (
    qa?.status !== "passed" ||
    qa.version !== version ||
    !qa.artifact ||
    !render?.endedAt ||
    qa.startedAt < render.endedAt ||
    qa.inputSha256 !== render.artifact?.sha256 ||
    digest(qa.selection ?? null) !== selected ||
    !new RegExp(`^output/qa/${id}/run-[a-zA-Z0-9_-]+/report[.]json$`).test(
      qa.artifact.path,
    ) ||
    !current(qa.artifact.path, qa.artifact.sha256)
  ) {
    technical.push("Falta QA técnica vigente sobre el MP4 completo.");
  } else {
    const report = read(qa.artifact.path);
    const frames = reviewFrames(production, selection);
    const folder = dirname(qa.artifact.path);
    if (
      report.runId !== qa.runId ||
      report.version !== version ||
      report.inputSha256 !== qa.inputSha256 ||
      report.result !== "passed" ||
      report.decoded !== true ||
      report.issues?.length !== 0 ||
      report.reviewFrames?.length !== frames.length ||
      !frames.every((frame, index) => {
        const still = report.reviewFrames[index];
        return (
          still?.sourceFrame === frame &&
          still.renderFrame === frame &&
          still.still === stillName(index) &&
          current(join(folder, stillName(index)), still.sha256)
        );
      }) ||
      digest(report.selection ?? null) !== selected
    )
      technical.push(
        "El informe de QA o sus capturas no corresponden al montaje.",
      );
  }
  if (
    studio?.status !== "passed" ||
    studio.version !== version ||
    studio.artifact?.path !==
      `output/runs/${id}/${studio.runId}/studio-layout.json` ||
    !current(studio.artifact.path, studio.artifact.sha256)
  ) {
    technical.push("Falta QA de Studio vigente.");
  } else {
    const layout = read(studio.artifact.path);
    if (
      layout.runId !== studio.runId ||
      layout.version !== version ||
      layout.production !== id ||
      layout.result !== "passed" ||
      layout.errors?.length !== 0 ||
      layout.findings?.length !== 0 ||
      !production.scenes.every(({ id: scene }) =>
        layout.coverage?.some(
          (item: {
            id: string;
            scenes: { scene: string; frames: number[] }[];
          }) =>
            item.id === id &&
            item.scenes.some(
              (row) => row.scene === scene && row.frames.length > 0,
            ),
        ),
      ) ||
      !getReviewFrames(production).every((frame) =>
        layout.sampled?.some(
          (item: { id: string; frame: number }) =>
            item.id === id && item.frame === frame,
        ),
      )
    )
      technical.push("La cobertura de Studio está incompleta.");
  }
  const candidate = technical.length
    ? null
    : digest({ version, render, qa, studio });
  const prerequisites = [...technical];
  if (brandStatus !== "official")
    prerequisites.push(
      `Kit de marca ${brandStatus} pendiente de oficialización.`,
    );
  if (!["approved", "delivered"].includes(production.state))
    prerequisites.push(
      `Montaje en estado ${production.state} pendiente de aprobación editorial.`,
    );
  for (const asset of assets)
    if (!asset.pinned) prerequisites.push(`Falta SHA-256 de ${asset.id}.`);
  const approval = candidate
    ? decisions(id, candidate)
    : { latest: [], pending: [...areas], reviewSet: null };
  const blockers = [
    ...prerequisites,
    ...approval.pending.map((area) => `Falta aprobación vigente de ${area}.`),
  ];
  return {
    id,
    state: production.state,
    brandStatus,
    version,
    master,
    sha256: render?.artifact?.sha256 ?? null,
    candidate,
    restrictions: production.restrictions,
    acceptanceCriteria: production.acceptanceCriteria,
    evidence: { render, qa, studio },
    technical,
    prerequisites,
    approval,
    blockers,
    ready: !blockers.length,
    costs: {
      currency: production.budget.currency,
      maxCents: production.budget.maxCents,
      agentTokens: null,
      agentCents: null,
      localRuns: runs.length,
      higgsfieldCredits: runs.reduce(
        (sum, item) => sum + item.cost.higgsfieldCredits,
        0,
      ),
      externalCents: runs.reduce(
        (sum, item) => sum + item.cost.externalCents,
        0,
      ),
      priorGenerations: assets.flatMap((asset) =>
        asset.priorGeneration ? [asset.priorGeneration] : [],
      ),
    },
  };
}

export function recordDecision(
  id: string,
  input: Omit<Review, "at" | "reviewSet">,
) {
  const status = releaseStatus(id);
  const entry = review.parse({
    ...input,
    at: new Date().toISOString(),
    reviewSet:
      input.area === "delivery"
        ? (status.approval.reviewSet ?? undefined)
        : undefined,
  });
  if (entry.candidate !== status.candidate)
    throw new Error("El candidato no coincide con la evidencia vigente.");
  if (entry.decision === "approved") {
    if (status.prerequisites.length)
      throw new Error(status.prerequisites.join("\n"));
    if (
      entry.area === "delivery" &&
      status.approval.pending.some((area) => area !== "delivery")
    )
      throw new Error("Completa todas las revisiones antes de la firma final.");
  }
  const path = join(
    approvalFolder(id, entry.candidate),
    digest(entry) + ".json",
  );
  atomicJson(path, entry);
  return path;
}

export function deliver(id: string, candidate?: string, dryRun = false) {
  const status = releaseStatus(id);
  if (!status.ready || !status.candidate)
    throw new Error("Entrega bloqueada.\n" + status.blockers.join("\n"));
  if ((!dryRun || candidate !== undefined) && candidate !== status.candidate)
    throw new Error("Indica el candidato exacto con --candidate.");
  if (dryRun) return "Entrega habilitada. Simulación sin copia.";
  const root = realDirectory(join("output", "deliveries", id));
  const folder = join(root, status.candidate);
  if (existsSync(folder)) throw new Error("Ya existe esta entrega.");
  const pending = mkdtempSync(join(root, ".pending-"));
  try {
    const file = join(pending, id + ".mp4");
    copyFileSync(status.master, file);
    const verified = releaseStatus(id);
    if (
      !verified.ready ||
      verified.candidate !== candidate ||
      localFileDigest(file) !== verified.sha256
    )
      throw new Error(
        "El montaje o la autorización cambiaron durante la entrega.",
      );
    atomicJson(join(pending, "receipt.json"), {
      ...verified,
      deliveredAt: new Date().toISOString(),
    });
    renameSync(pending, folder);
  } finally {
    rmSync(pending, { recursive: true, force: true });
  }
  return folder;
}
