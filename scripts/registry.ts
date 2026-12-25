import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  brandSchema,
  productionSchema,
  slug,
  type Brand,
  type Production,
} from "../src/contracts/schemas";
import {
  brandAssetDirectory,
  localFileDigest,
  productionAssetDirectory,
  verifyLocalFile,
} from "../providers/local";

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
}

export function readBrand(folder: string): Brand {
  if (folder !== "_template") slug.parse(folder);
  const path = join("brands", folder, "kit.json");
  const brand = brandSchema.parse(readJson(path));
  if (brand.id !== (folder === "_template" ? "template" : folder))
    throw new Error(`ID y carpeta no coinciden en ${path}.`);
  for (const { file } of [...brand.logos, ...(brand.fontFiles ?? [])])
    verifyLocalFile(brandAssetDirectory(brand.id), file);
  return brand;
}

export function readProduction(id: string): Production {
  slug.parse(id);
  const manifest = join("productions", id, "manifest.json");
  if (!existsSync(manifest)) throw new Error(`No se encontró ${manifest}.`);
  const production = productionSchema.parse(readJson(manifest));
  if (production.id !== id)
    throw new Error(`ID y carpeta no coinciden en ${manifest}.`);
  const brand = readBrand(
    production.brandId === "template" ? "_template" : production.brandId,
  );
  if (brand.status === "template")
    throw new Error("Selecciona un kit de marca, no el kit base.");
  for (const { file, provenance } of production.assets) {
    verifyLocalFile(productionAssetDirectory(id), file);
    if (
      provenance.generation &&
      provenance.generation.sha256 !==
        localFileDigest(join(productionAssetDirectory(id), file))
    )
      throw new Error(
        `El recurso Higgsfield ${file} cambió después de su revisión.`,
      );
  }
  return production;
}

function foldersWith(root: string, name: string) {
  return readdirSync(root, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && existsSync(join(root, entry.name, name)),
    )
    .map((entry) => entry.name)
    .sort();
}

export function validateRegistry(id?: string) {
  if (id) {
    const production = readProduction(id);
    console.log(
      `Válida: ${id} · ${production.format} · ${production.durationFrames} fotogramas.`,
    );
    return;
  }
  const productions = foldersWith("productions", "manifest.json");
  const brands = foldersWith("brands", "kit.json");
  brands.forEach(readBrand);
  productions.forEach(readProduction);
  console.log(
    `Válidos: ${brands.length} kits de marca y ${productions.length} producciones.`,
  );
}

export function createProduction(production: Production) {
  const folder = join("productions", production.id);
  mkdirSync("productions", { recursive: true });
  if (existsSync(folder))
    throw new Error(`Ya existe una producción: ${production.id}.`);
  mkdirSync(folder);
  const files = {
    "manifest.json": JSON.stringify(production, null, 2),
    "brief.md": `# ${production.title}\n\n${production.objective}\n\nPúblico: ${production.audience}\n\nMensaje: ${production.message}\n\n## Dirección\n\n${production.creativeDirection}`,
    "storyboard.md":
      "# Storyboard\n\n" +
      production.storyboard
        .map(
          (entry) =>
            `## ${entry.sceneId}\n\n${entry.intent}\n\n- Visual: ${entry.visual}\n- Movimiento: ${entry.movement}\n- Audio: ${entry.sound}`,
        )
        .join("\n\n"),
    "decisions.md":
      "# Decisiones de producción\n\nRegistra aquí decisiones aprobadas, cambios y sus razones.",
    "quality.md":
      "# Calidad\n\nEstado pendiente. Registra los checks ejecutados, rutas de evidencia y observaciones visuales.",
  };
  for (const [name, content] of Object.entries(files))
    writeFileSync(join(folder, name), `${content}\n`, { flag: "wx" });
  console.log(
    `Creada ${folder}. Abre la composición ${production.id} en Studio.`,
  );
}
