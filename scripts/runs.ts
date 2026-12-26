import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { z } from "zod";
import { atomicJson } from "../providers/higgsfield/ledger";
import { digest } from "../providers/higgsfield/units";
import { localFileDigest } from "../providers/local";
import { slug, type Production } from "../src/contracts/schemas";

import { capture } from "./processes";
import { readBrand, readProduction } from "./registry";
import { needsReelStyle } from "../src/contracts/reel-style";
import { requireStyle, stylePaths } from "./reel-style";

export const hash = z.string().regex(/^[a-f0-9]{64}$/);
const artifact = z.object({
  path: z.string(),
  sha256: hash,
  bytes: z.int().positive(),
});
const operation = z.enum([
  "preview",
  "board",
  "edit",
  "proxy",
  "transcribe",
  "mix",
  "matte",
  "score",
  "screen",
  "worker",
  "asset",
  "render",
  "qa",
  "studio",
  "import",
  "validate",
]);
type Operation = z.infer<typeof operation>;

export function describeFile(filename: string) {
  return {
    path: relative(".", filename).split(sep).join("/"),
    sha256: localFileDigest(filename),
    bytes: statSync(filename).size,
  };
}

// Excluye resultados, notas de QA y planes privados. Del brief y los contratos
// se conservan únicamente huellas para invalidar la aprobación al cambiarlos.
export function snapshot(production: Production) {
  const { id, brandId } = production;
  const brand = readBrand(brandId);
  const folder = join("productions", id);
  const { guide, record } = stylePaths(production);
  const code = ["src", "templates", folder].flatMap((root) =>
    readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter(
        (name) =>
          /\.(?:tsx?|jsx?|mjs|css)$/.test(name) &&
          !name.includes("higgsfield-private"),
      )
      .map((name) => join(root, name)),
  );
  const files = [
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "remotion.config.ts",
    ...code,
    ...[
      "layout",
      "media-qa",
      "studio-qa",
      "production",
      "registry",
      "reel-style",
      "runs",
      "release",
      "release-cli",
      "native",
      "workers",
      "tools-cli",
      "higgsfield",
      "edit",
      "edit-cli",
      "board",
      "board-cli",
      "cache",
      "processes",
    ].map((name) => `scripts/${name}.ts`),
    "scripts/board-ui.js",
    "scripts/board.html",
    "scripts/generate-score.mjs",
    "scripts/person-mask.m",
    "providers/higgsfield/workflow.ts",
    "providers/higgsfield/budget.ts",
    "providers/higgsfield/plan.ts",
    "providers/local.ts",
    "providers/probe.ts",
    "providers/higgsfield/units.ts",
    "providers/higgsfield/ledger.ts",
    "providers/higgsfield/monthly.ts",
    join(folder, "manifest.json"),
    ...(needsReelStyle(production)
      ? [guide, record].filter((file) => existsSync(file))
      : []),
    ...["brief.md", "storyboard.md", "decisions.md"]
      .map((name) => join(folder, name))
      .filter((file) => existsSync(file)),
    join("brands", brandId, "kit.json"),
    ...[...brand.logos, ...(brand.fontFiles ?? [])].map((item) =>
      join("public", "brands", brandId, item.file),
    ),
  ]
    .map(describeFile)
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const assets = production.assets.map(
    ({ id: assetId, kind, file, provenance: p }) => ({
      id: assetId,
      kind,
      provider: p.provider,
      ...describeFile(join("public", "productions", id, file)),
      pinned: Boolean(p.sha256 ?? p.generation?.sha256),
      sourceHash: digest(p.source),
      licenseHash: digest(p.license),
      priorGeneration: p.generation
        ? {
            jobId: p.generation.jobId,
            confirmedCredits: p.generation.confirmedCredits,
          }
        : null,
    }),
  );
  return {
    version: digest({ files, assets }),
    files,
    assets,
    brandStatus: brand.status,
  };
}

function tool(command: string, ...args: string[]) {
  try {
    return capture(command, args).stdout.trim().split("\n")[0] ?? null;
  } catch {
    return null;
  }
}

export const runSchema = z.object({
  runId: z.uuid(),
  production: slug,
  operation,
  full: z.boolean(),
  startedAt: z.iso.datetime(),
  endedAt: z.iso.datetime().optional(),
  status: z.enum(["running", "passed", "failed"]),
  selection: z
    .object({
      composition: z.string(),
      stem: z.string(),
      duration: z.int(),
      frames: z.tuple([z.int(), z.int()]),
      offset: z.int(),
      frameCount: z.int(),
    })
    .optional(),
  version: hash.optional(),
  artifact: artifact.optional(),
  inputSha256: hash.optional(),
  cost: z.object({
    higgsfieldCredits: z.literal(0),
    externalCents: z.literal(0),
  }),
});
type Run = z.infer<typeof runSchema> & {
  parameters?: Record<string, string | number | boolean>;
  inputs?: ReturnType<typeof snapshot>;
  durationMs?: number;
  error?: string;
};

export const runDirectory = (id: string) =>
  join("output", "runs", slug.parse(id));
export function listRuns(id: string) {
  const root = runDirectory(id);
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const path = join(root, entry.name, "run.json");
      const run = runSchema.parse(JSON.parse(readFileSync(path, "utf8")));
      if (run.runId !== entry.name || run.production !== id)
        throw new Error("Registro de ejecución inconsistente.");
      return run;
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export async function withRun(
  id: string,
  op: Operation,
  full: boolean,
  action: (
    production: Production,
    run: Run,
    folder: string,
  ) => void | Promise<void>,
) {
  const started = Date.now();
  const run: Run = {
    runId: randomUUID(),
    production: slug.parse(id),
    operation: op,
    full,
    status: "running",
    startedAt: new Date(started).toISOString(),
    cost: { higgsfieldCredits: 0, externalCents: 0 },
  };
  const folder = join(runDirectory(id), run.runId);
  const record = join(folder, "run.json");
  const gitStatus = tool(
    "git",
    "status",
    "--porcelain",
    "--untracked-files=normal",
  );
  const environment = {
    commit: tool("git", "rev-parse", "HEAD"),
    dirty: gitStatus === null ? null : Boolean(gitStatus),
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    remotion: JSON.parse(
      readFileSync("node_modules/remotion/package.json", "utf8"),
    ).version,
    ffmpeg: tool("ffmpeg", "-version"),
    ffprobe: tool("ffprobe", "-version"),
  };
  const save = () =>
    atomicJson(record, {
      ...run,
      environment,
      cost: {
        ...run.cost,
        currency: "USD",
        agentTokens: null,
        agentCents: null,
      },
    });
  save();
  console.log(`Registro local: ${record}`);
  let step = "validación de recursos";
  try {
    const production = readProduction(id);
    const generating = !["validate", "import", "qa", "transcribe"].includes(op);
    if (generating) {
      step = "revisión de la guía de estilo";
      requireStyle(production);
    }
    run.inputs = snapshot(production);
    run.version = run.inputs.version;
    step = op;
    await action(production, run, folder);
    step = "verificación de versión";
    const current = readProduction(id);
    if (generating) requireStyle(current);
    if (snapshot(current).version !== run.version)
      throw new Error(
        "Cambió la versión durante el proceso. Repite la ejecución.",
      );
    run.status = "passed";
  } catch (error) {
    // No persistir mensajes de terceros, rutas de importación ni argumentos sin filtrar.
    run.status = "failed";
    run.error = `Error en ${step}`;
    throw error;
  } finally {
    run.endedAt = new Date().toISOString();
    run.durationMs = Date.now() - started;
    save();
  }
}
