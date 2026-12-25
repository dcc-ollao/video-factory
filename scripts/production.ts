import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { providerAvailability } from "../providers/catalog";
import { localProvider } from "../providers/local";
import { formats, frameRates } from "../src/contracts/presets";
import {
  slug,
  templateNames,
  type Asset,
  type Production,
  type TemplateName,
} from "../src/contracts/schemas";
import { selectFrames } from "../src/rendering/selection";
import { instantiateTemplate } from "../templates/catalog";
import { validateMedia } from "./media-qa";
import { describeFile, withRun } from "./runs";
import { run } from "./processes";
import { createProduction, readBrand, validateRegistry } from "./registry";

const usage = `Video Factory
  new ID [--template NOMBRE] [--brand ID] [--format FORMATO] [--fps 24|25|30|60] [--title TEXTO]
  validate [ID]
  providers
  preview ID [--scene ESCENA] [--frame N | --frames INICIO-FIN]
  render ID [--scene ESCENA] [--frames INICIO-FIN] [--crf 0-51] [--concurrency N]
  qa ID [--scene ESCENA] [--frames INICIO-FIN] [--file RUTA]
  import ID --asset ID --kind image|video|audio --file RUTA --source TEXTO --license TEXTO`;

const options = {
  template: { type: "string" },
  brand: { type: "string" },
  format: { type: "string" },
  fps: { type: "string" },
  title: { type: "string" },
  scene: { type: "string" },
  frame: { type: "string" },
  frames: { type: "string" },
  crf: { type: "string" },
  concurrency: { type: "string" },
  file: { type: "string" },
  asset: { type: "string" },
  kind: { type: "string" },
  source: { type: "string" },
  license: { type: "string" },
  help: { type: "boolean", short: "h" },
} as const;

const allowed = {
  new: ["template", "brand", "format", "fps", "title"],
  validate: [],
  providers: [],
  preview: ["scene", "frame", "frames"],
  render: ["scene", "frames", "crf", "concurrency"],
  qa: ["scene", "frames", "file"],
  import: ["asset", "kind", "file", "source", "license"],
} satisfies Record<string, (keyof typeof options)[]>;

function integer(
  value: string | undefined,
  defaultValue: number,
  min: number,
  max: number,
  option: string,
) {
  if (value === undefined) return defaultValue;
  const parsed = Number(value);
  if (!/^\d+$/.test(value) || parsed < min || parsed > max)
    throw new Error(`--${option} espera un entero entre ${min} y ${max}.`);
  return parsed;
}

const renderCli = (
  mode: "render" | "still",
  composition: string,
  output: string,
  args: string[],
) => {
  const folder = dirname(output);
  mkdirSync(folder, { recursive: true });
  const pending = join(folder, `.vf-${randomUUID()}${extname(output)}`);
  try {
    run(process.execPath, [
      resolve("node_modules", "@remotion", "cli", "remotion-cli.js"),
      mode,
      "src/index.ts",
      composition,
      pending,
      "--log=warn",
      ...args,
    ]);
    if (!existsSync(pending))
      throw new Error(`El render no produjo el archivo ${pending}.`);
    renameSync(pending, output);
  } finally {
    rmSync(pending, { force: true });
  }
  console.log(`Archivo: ${resolve(output)}`);
};

async function main() {
  const { positionals, values } = parseArgs({
    options,
    allowPositionals: true,
  });
  const [command, inputId, ...extra] = positionals;
  if (values.help || !command) {
    console.log(usage);
    return;
  }
  if (!Object.hasOwn(allowed, command))
    throw new Error(`Comando desconocido: ${command}.\n${usage}`);
  const mode = command as keyof typeof allowed;
  const allowedOptions: readonly string[] = allowed[mode];
  const invalid = Object.keys(values).filter(
    (key) => !allowedOptions.includes(key),
  );
  if (extra.length || invalid.length)
    throw new Error(
      `Argumentos inesperados para ${mode}: ${[...extra, ...invalid.map((key) => `--${key}`)].join(", ")}.`,
    );

  if (mode === "providers") {
    if (inputId) throw new Error("providers no recibe un ID.");
    console.log(JSON.stringify(providerAvailability, null, 2));
    return;
  }
  if (mode === "validate") {
    if (inputId)
      await withRun(slug.parse(inputId), "validate", false, (production) =>
        console.log(
          `Válida: ${production.id} · ${production.format} · ${production.durationFrames} fotogramas.`,
        ),
      );
    else validateRegistry();
    return;
  }
  if (!inputId) throw new Error(`Falta el ID de producción.\n${usage}`);
  const id = slug.parse(inputId);
  if (mode === "new") {
    const template = values.template ?? "instagram-reel";
    if (!(templateNames as readonly string[]).includes(template))
      throw new Error(
        `Plantilla desconocida. Opciones: ${templateNames.join(", ")}.`,
      );
    const brand = readBrand(values.brand ?? "video-factory");
    if (brand.status === "template")
      throw new Error("Selecciona un kit de marca, no el kit base.");
    const format = values.format;
    if (format !== undefined && !Object.hasOwn(formats, format))
      throw new Error(
        `Formato desconocido. Opciones: ${Object.keys(formats).join(", ")}.`,
      );
    const fps = values.fps === undefined ? undefined : Number(values.fps);
    if (fps !== undefined && !(frameRates as readonly number[]).includes(fps))
      throw new Error("FPS válidos: 24, 25, 30, 60.");
    createProduction(
      instantiateTemplate({
        id,
        template: template as TemplateName,
        brand,
        title: values.title,
        format: format as Production["format"] | undefined,
        fps: fps as Production["fps"] | undefined,
      }),
    );
    return;
  }

  const full =
    (mode === "qa" || mode === "render") &&
    values.scene === undefined &&
    values.frames === undefined &&
    values.file === undefined;
  await withRun(id, mode, full, (production, trace) => {
    if (mode === "import") {
      const { asset, file, kind, source, license } = values;
      if (!asset || !file || !kind || !source || !license)
        throw new Error(`Faltan opciones de importación.\n${usage}`);
      if (production.assets.some((item) => item.id === asset))
        throw new Error(`Ya existe el ID de recurso ${asset}.`);
      const imported = localProvider.import(production, {
        id: asset,
        input: file,
        kind: kind as Asset["kind"],
        source,
        license,
      });
      trace.parameters = { asset, kind };
      trace.artifact = describeFile(
        join("public", "productions", id, imported.file),
      );
      console.log(
        "Agrega esta entrada a assets en manifest.json y referencia su ID en la escena o pista:",
      );
      console.log(JSON.stringify(imported, null, 2));
      return;
    }

    const selection = selectFrames(production, {
      scene: values.scene,
      frames: values.frames,
    });
    trace.selection = selection;
    const mp4 = join("output", `${selection.stem}.mp4`);
    const range = values.frames
      ? [`--frames=${selection.frames.join("-")}`]
      : [];
    if (mode === "qa") {
      const input = values.file ?? mp4;
      trace.inputSha256 = describeFile(input).sha256;
      const report = validateMedia(production, selection, input, {
        runId: trace.runId,
        version: trace.version,
        inputSha256: trace.inputSha256,
      });
      trace.artifact = describeFile(report.path);
      if (report.issues.length) throw new Error(report.issues.join("\n"));
      if (describeFile(input).sha256 !== trace.inputSha256)
        throw new Error("Cambió el MP4 durante la verificación.");
    } else if (mode === "preview" && values.frames === undefined) {
      const frame = integer(
        values.frame,
        Math.floor((selection.duration - 1) / 2),
        0,
        selection.duration - 1,
        "frame",
      );
      const path = join(
        "output",
        "previews",
        `${selection.stem}-f${frame}.png`,
      );
      trace.parameters = { frame, scale: 0.5 };
      renderCli("still", selection.composition, path, [
        `--frame=${frame}`,
        "--scale=0.5",
      ]);
      trace.artifact = describeFile(path);
    } else {
      if (values.frame !== undefined)
        throw new Error("Usa --frame o --frames.");
      const crf = integer(
        values.crf,
        mode === "preview" ? 25 : 18,
        0,
        51,
        "crf",
      );
      const concurrency = integer(values.concurrency, 3, 1, 32, "concurrency");
      const path =
        mode === "preview"
          ? join("output", "previews", `${selection.stem}.mp4`)
          : mp4;
      trace.parameters = {
        crf,
        concurrency,
        codec: "h264",
        scale: mode === "preview" ? 0.4 : 1,
      };
      renderCli("render", selection.composition, path, [
        "--codec=h264",
        `--crf=${crf}`,
        `--concurrency=${concurrency}`,
        ...range,
        ...(mode === "preview" ? ["--scale=0.4"] : []),
      ]);
      trace.artifact = describeFile(path);
    }
  });
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
