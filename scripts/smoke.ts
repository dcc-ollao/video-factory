import { randomUUID } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { localFileDigest } from "../providers/local";
import { capture, run } from "./processes";
import { readBrand } from "./registry";
import { productionSchema } from "../src/contracts/schemas";

const id = `vf-smoke-${randomUUID().slice(0, 8)}`;
const sourceDir = resolve("output", "smoke", id);
const brandDir = join("brands", id);
const publicBrand = join("public", "brands", id);
const clipName = "grabacion-sintetica.mp4";
const clip = join(sourceDir, clipName);
const writeJson = (filename: string, data: unknown) =>
  writeFileSync(filename, `${JSON.stringify(data, null, 2)}\n`);
const cli = (...args: string[]) =>
  run(process.execPath, [
    resolve("node_modules", "tsx", "dist", "cli.mjs"),
    "scripts/production.ts",
    ...args,
  ]);

function removeFixture(parent: string) {
  const directory = resolve(parent, id);
  let source: string;
  try {
    source = realpathSync(directory);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return;
    throw error;
  }
  if (dirname(source) !== realpathSync(parent) || source !== directory)
    throw new Error(`Ruta temporal fuera del proyecto: ${source}`);
  rmSync(directory, { recursive: true });
}

try {
  mkdirSync(sourceDir, { recursive: true });
  mkdirSync(brandDir);
  mkdirSync(publicBrand, { recursive: true });
  const brand = readBrand("video-factory");
  const customWoff = "fuente-prueba.woff2";
  copyFileSync(
    resolve(
      "node_modules",
      "@fontsource-variable",
      "manrope",
      "files",
      "manrope-latin-wght-normal.woff2",
    ),
    join(publicBrand, customWoff),
  );
  writeJson(join(brandDir, "kit.json"), {
    ...brand,
    id,
    name: "Kit temporal",
    tokens: { ...brand.tokens, displayFont: "Familia temporal" },
    fontFiles: [
      {
        family: "Familia temporal",
        file: customWoff,
        weight: "200 800",
        license: "SIL Open Font License 1.1, Manrope",
      },
    ],
  });
  capture("ffmpeg", [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=480x264:rate=25",
    "-t",
    "6",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    clip,
  ]);
  cli("providers");
  cli(
    "new",
    id,
    "--template",
    "product-demo",
    "--brand",
    id,
    "--format",
    "feed",
    "--fps",
    "25",
  );
  cli("validate", id);
  cli(
    "import",
    id,
    "--asset",
    "grabacion",
    "--kind",
    "video",
    "--file",
    clip,
    "--source",
    "Patrón sintético de FFmpeg",
    "--license",
    "Fixture local",
  );
  const manifest = join("productions", id, "manifest.json");
  const draft = productionSchema.parse(
    JSON.parse(readFileSync(manifest, "utf8")),
  );
  const first = draft.scenes[0];
  if (!first) throw new Error("La plantilla no tiene escenas.");
  first.assetIds = ["grabacion"];
  draft.assets.push({
    id: "grabacion",
    kind: "video",
    file: clipName,
    provenance: {
      provider: "local",
      sha256: localFileDigest(clip),
      source: "Patrón sintético de FFmpeg",
      license: "Fixture local",
    },
  });
  draft.captions = [
    {
      startFrame: 14,
      endFrame: 52,
      text: "Grabación sintética para verificar la importación.",
    },
  ];
  writeJson(manifest, draft);
  cli("validate", id);
  cli("preview", id, "--scene", "demo", "--frame", "48");
  cli("preview", id, "--scene", "demo", "--frames", "16-24");
  cli(
    "render",
    id,
    "--scene",
    "demo",
    "--frames",
    "16-24",
    "--concurrency",
    "2",
  );
  cli("qa", id, "--scene", "demo", "--frames", "16-24");
  console.log(
    `Smoke completo: ${id}. Fixture sintético, fuente local, subtítulo, still, render parcial y QA.`,
  );
} finally {
  for (const directory of [
    join("public", "productions"),
    "productions",
    join("public", "brands"),
    "brands",
  ])
    removeFixture(directory);
}
