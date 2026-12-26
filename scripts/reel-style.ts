import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { z } from "zod";
import { atomicJson } from "../providers/higgsfield/ledger";
import {
  productionSchema,
  slug,
  type Production,
} from "../src/contracts/schemas";
import {
  needsReelStyle,
  normalizeGuide,
  parseStyleReview,
  styleEvidence,
  StyleError,
  styleFingerprintInput,
  verifyStyleFingerprint,
  type StyleReview,
  type StyleTarget,
} from "../src/contracts/reel-style";

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
export const reviewFile = "reel-review.json";
export const stylePaths = ({ id, brandId }: StyleTarget) => ({
  guide: join("brands", slug.parse(brandId), "reels.md"),
  record: join("productions", slug.parse(id), reviewFile),
  ticket: join(".video-factory", "style", id + ".json"),
});

function local(path: string) {
  if (!existsSync(path) || realpathSync(path) !== resolve(path)) return "";
  return readFileSync(path, "utf8").replace(/^\uFEFF/, "");
}
function json(path: string): unknown {
  const text = local(path);
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
function guideFor(p: StyleTarget) {
  const guide = normalizeGuide(local(stylePaths(p).guide));
  if (!guide.trim())
    throw new StyleError(p, "Falta la guía de marca o está vacía.");
  return guide;
}
export function checkStyle(p: StyleTarget) {
  const guide = guideFor(p);
  const r = parseStyleReview(p, guide, json(stylePaths(p).record));
  return verifyStyleFingerprint(p, r, sha(styleFingerprintInput(guide, r)));
}
export function requireStyle(p: Production) {
  return needsReelStyle(p) ? checkStyle(p) : null;
}

// Lee la identidad sin exigir los recursos del montaje. La revisión precede a la creación.
export function styleTarget(id: string, brand?: string): StyleTarget {
  const path = join("productions", slug.parse(id), "manifest.json");
  if (!existsSync(path)) {
    if (!brand) {
      const saved = z
        .object({ id: z.literal(id), brandId: slug })
        .safeParse(json(join("productions", id, reviewFile)));
      if (saved.success) return saved.data;
    }
    if (!brand)
      throw new Error("Antes de crear la producción, indica --brand MARCA.");
    return { id, brandId: slug.parse(brand) };
  }
  const p = z.object({ id: slug, brandId: slug }).parse(json(path));
  if (p.id !== id || (brand && p.brandId !== brand))
    throw new Error("El ID o la marca no corresponde al manifest.");
  return p;
}

// El clon de GitHub puede comprobar la revisión aun sin archivos de medios privados.
export function checkAllStyles() {
  const checked: string[] = [];
  for (const entry of readdirSync("productions", { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const id = entry.name;
    const manifest = join("productions", id, "manifest.json");
    if (existsSync(manifest)) {
      const p = productionSchema.parse(json(manifest));
      if (p.id !== id)
        throw new Error(`ID y carpeta no coinciden en ${manifest}.`);
      if (
        !needsReelStyle(p) &&
        !existsSync(join("productions", id, reviewFile))
      )
        continue;
      checkStyle(p);
    } else if (existsSync(join("productions", id, reviewFile))) {
      checkStyle(styleTarget(id));
    } else continue;
    checked.push(id);
  }
  return checked;
}
export function openGuide(p: StyleTarget) {
  const guide = guideFor(p);
  const key = randomUUID();
  atomicJson(stylePaths(p).ticket, {
    key,
    id: p.id,
    brandId: p.brandId,
    guide: sha(guide),
  });
  return { guide, key };
}
export function confirmGuide(
  p: StyleTarget,
  key: string,
  evidence: z.input<typeof styleEvidence>,
) {
  const guide = guideFor(p);
  const { ticket, record } = stylePaths(p);
  const token = z
    .object({ id: slug, brandId: slug, key: z.uuid(), guide: z.string() })
    .safeParse(json(ticket));
  if (
    !token.success ||
    token.data.key !== key ||
    token.data.id !== p.id ||
    token.data.brandId !== p.brandId ||
    token.data.guide !== sha(guide)
  )
    throw new StyleError(
      p,
      "Abre la guía vigente para esta producción antes de confirmar.",
    );
  const details = styleEvidence.safeParse(evidence);
  if (!details.success)
    throw new StyleError(
      p,
      "Indica revisor, cita literal (12 caracteres o más) y aplicación concreta (30 o más).",
    );
  const info: Omit<StyleReview, "fingerprint"> = {
    version: 1,
    id: p.id,
    brandId: p.brandId,
    reviewedAt: new Date().toISOString(),
    ...details.data,
  };
  const review = parseStyleReview(p, guide, {
    ...info,
    fingerprint: sha(styleFingerprintInput(guide, info)),
  });
  atomicJson(record, review);
  rmSync(ticket);
  return checkStyle(p);
}
