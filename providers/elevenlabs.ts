import { existsSync, realpathSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { z } from "zod";
import type { Production } from "../src/contracts/schemas";
import { atomicJson } from "./higgsfield/ledger";
import { digest } from "./higgsfield/units";

// Solo metadatos de la voz. La sesión OAuth pertenece al cliente MCP de Codex.
const voice = z.object({
  voice_id: z.string().regex(/^[A-Za-z0-9_-]{10,100}$/),
  name: z.string().trim().min(1).max(200),
  category: z.enum(["cloned", "professional"]),
  needs_verification: z.literal(false),
});
export type Narrator = z.infer<typeof voice>;
const profile = z.strictObject({
  version: z.literal(1),
  provider: z.literal("elevenlabs"),
  voice,
});
const privateDir = ".video-factory";
const settings = (dir: string) => resolve(dir, "narrator.json");

export function setNarrator(input: unknown, dir = privateDir) {
  const selected = voice.parse(input);
  atomicJson(settings(dir), {
    version: 1,
    provider: "elevenlabs",
    voice: selected,
  });
  return selected;
}

export function getNarrator(dir = privateDir) {
  const file = settings(dir);
  if (!existsSync(file)) return null;
  if (realpathSync(file) !== file) throw new Error("Perfil de voz enlazado.");
  return profile.parse(JSON.parse(readFileSync(file, "utf8"))).voice;
}

// La pista registrada en el manifest tiene prioridad. Nunca elijas otra voz por nombre.
export function planNarration(
  p: Pick<Production, "id" | "narration">,
  load: () => Narrator | null = getNarrator,
) {
  if (!p.narration) return { state: "silent" } as const;
  if (p.narration.track)
    return { state: "recorded", assetId: p.narration.track.assetId } as const;
  const selected = load();
  if (!selected) throw new Error("Falta elegir la voz de ElevenLabs.");
  const text = p.narration.script;
  return {
    state: "planned",
    provider: "elevenlabs",
    name: selected.name,
    characters: Array.from(text).length,
    key: digest({ production: p.id, voice: selected.voice_id, text }),
    voiceId: selected.voice_id,
  } as const;
}

// Solo prepara un archivo para estimación, sin comunicaciones ni opciones de envío.
export function prepareEstimate(
  p: Pick<Production, "id" | "narration">,
  model: string,
  dir = privateDir,
) {
  const plan = planNarration(p, () => getNarrator(dir));
  if (plan.state !== "planned" || !p.narration)
    throw new Error("Se requiere un guion sin pista de voz instalada.");
  const args = {
    voice_id: plan.voiceId,
    prompt: p.narration.script,
    model_id: z
      .string()
      .regex(/^eleven_[a-z0-9_]+$/)
      .parse(model),
    generations_count: 1,
    estimate_only: true,
  };
  const filename = join(
    dir,
    "estimates",
    digest({ production: p.id, args }) + ".json",
  );
  atomicJson(filename, args);
  return filename;
}
