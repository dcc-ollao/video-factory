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
import { probeAsset } from "../providers/probe";
import { requireStyle, reviewFile } from "./reel-style";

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
  for (const { file, kind, provenance } of production.assets) {
    const folder = productionAssetDirectory(id);
    verifyLocalFile(folder, file);
    const path = join(folder, file);
    const expected = provenance.generation?.sha256 ?? provenance.sha256;
    if (expected && expected !== localFileDigest(path))
      throw new Error(`El recurso ${file} cambió después de su revisión.`);
    probeAsset(path, kind);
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

export function validateRegistry() {
  const productions = foldersWith("productions", "manifest.json");
  const brands = foldersWith("brands", "kit.json");
  brands.forEach(readBrand);
  productions.forEach(readProduction);
  console.log(
    `Válidos: ${brands.length} kits de marca y ${productions.length} producciones.`,
  );
}

export function createProduction(production: Production) {
  const review = requireStyle(production);
  const folder = join("productions", production.id);
  mkdirSync("productions", { recursive: true });
  if (existsSync(folder)) {
    if (!review || readdirSync(folder).some((name) => name !== reviewFile))
      throw new Error(`Ya existe una producción: ${production.id}.`);
  } else mkdirSync(folder);
  const style = review
    ? `\n\n## Estilo del reel\n\n[Revisión de la guía](reel-review.json) · ${review.application}`
    : "";
  const files = {
    "manifest.json": JSON.stringify(production, null, 2),
    "brief.md": `# ${production.title}\n\n${production.objective}\n\nPúblico: ${production.audience}\n\nMensaje: ${production.message}\n\n## Dirección\n\n${production.creativeDirection}${style}`,
    "storyboard.md":
      "# Storyboard\n\n" +
      production.storyboard
        .map(
          (entry) =>
            `## ${entry.sceneId}\n\n${entry.intent}\n\n- Visual: ${entry.visual}\n- Movimiento: ${entry.movement}\n- Audio: ${entry.sound}`,
        )
        .join("\n\n"),
    "decisions.md":
      "# Decisiones de producción\n\nRegistra aquí decisiones aprobadas, cambios y sus razones.\n\n## Presupuesto\n\nInicialmente 0 créditos por proveedor. Prioriza Unlimited verificado a costo cero, compara modelos y registra aquí importes y motivos. Antes de gastar, conserva en privado la aprobación explícita del usuario por el monto y la fase. [Regla de gasto](../../docs/provider-integration.md#regla-de-gasto)",
    "quality.md":
      "# Calidad\n\nEstado pendiente. Registra los checks ejecutados, rutas de evidencia y observaciones visuales.",
  };
  for (const [name, content] of Object.entries(files))
    writeFileSync(join(folder, name), `${content}\n`, { flag: "wx" });
  console.log(
    `Creada ${folder}. Abre la composición ${production.id} en Studio.`,
  );
}
