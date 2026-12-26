import { z } from "zod";
import { slug, type Production } from "./schemas";

export type StyleTarget = Pick<Production, "id" | "brandId">;
type Format = Pick<Production, "platform" | "format" | "template">;

// También cubre manifests artesanales sin plantilla y reels exportados en otros formatos.
export function needsReelStyle(p: Format) {
  return (
    p.template === "instagram-reel" ||
    p.platform === "instagram" ||
    (p.format === "vertical" &&
      ["multi", "tiktok", "youtube"].includes(p.platform))
  );
}

export const styleEvidence = z.strictObject({
  by: z.string().trim().min(2).max(100),
  reference: z.string().trim().min(12).max(400),
  application: z.string().trim().min(30).max(800),
});
const review = styleEvidence.extend({
  version: z.literal(1),
  id: slug,
  brandId: slug,
  reviewedAt: z.iso.datetime(),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
});
export type StyleReview = z.infer<typeof review>;
export const normalizeGuide = (text: string) =>
  text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
export const styleFingerprintInput = (
  guide: string,
  r: Omit<StyleReview, "fingerprint">,
) =>
  JSON.stringify([
    r.version,
    r.id,
    r.brandId,
    r.by,
    r.reviewedAt,
    r.reference,
    r.application,
    normalizeGuide(guide),
  ]);

export class StyleError extends Error {
  constructor({ id, brandId }: StyleTarget, reason: string) {
    super(
      `Reel bloqueado · ${reason} Revisa brands/${brandId}/reels.md con npm run production:style -- read ${id} --brand ${brandId} y registra la aplicación con confirm.`,
    );
  }
}

// Mismas comprobaciones en el registro local y en las props efectivas de Studio.
export function parseStyleReview(
  p: StyleTarget,
  guide: string,
  input: unknown,
) {
  if (!guide.trim())
    throw new StyleError(p, "Falta la guía de marca o está vacía.");
  const result = review.safeParse(input);
  if (!result.success)
    throw new StyleError(p, "Falta una revisión de estilo válida.");
  const r = result.data;
  if (r.id !== p.id || r.brandId !== p.brandId)
    throw new StyleError(
      p,
      "La revisión corresponde a otra producción o marca.",
    );
  if (
    !normalizeGuide(guide).includes(r.reference) ||
    r.reference === r.application
  )
    throw new StyleError(
      p,
      "Cita una frase literal de la guía y explica cómo se aplica a este reel.",
    );
  return r;
}
export function verifyStyleFingerprint(
  p: StyleTarget,
  r: StyleReview,
  actual: string,
) {
  if (actual !== r.fingerprint)
    throw new StyleError(p, "Cambió la guía o el registro de revisión.");
  return r;
}
