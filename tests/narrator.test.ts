import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import { it, expect } from "vitest";
import {
  getNarrator,
  setNarrator,
  planNarration,
  prepareEstimate,
} from "../providers/elevenlabs";

const selected = {
  name: "Voz de prueba",
  voice_id: "testVoice00000000001",
  category: "cloned",
  needs_verification: false,
} as const;
const draft = {
  id: "tutorial",
  narration: { script: "Una reserva de ejemplo." },
};

it("guarda solo los datos de la voz y prepara una estimación local para una sola toma", () => {
  mkdirSync("output", { recursive: true });
  const dir = mkdtempSync(join("output", "vf-smoke-voice-"));
  try {
    expect(getNarrator(dir)).toBeNull();
    setNarrator({ ...selected, description: "dato adicional" }, dir);
    expect(getNarrator(dir)).toEqual(selected);
    const privateFile = join(dir, "narrator.json");
    expect(readFileSync(privateFile, "utf8")).not.toContain("dato adicional");
    if (process.platform !== "win32")
      expect(statSync(privateFile).mode & 0o077).toBe(0);
    const request = prepareEstimate(draft, "eleven_v4", dir);
    expect(JSON.parse(readFileSync(request, "utf8"))).toEqual({
      voice_id: selected.voice_id,
      model_id: "eleven_v4",
      prompt: draft.narration.script,
      generations_count: 1,
      estimate_only: true,
    });
    expect(() =>
      prepareEstimate({ ...draft, narration: null }, "eleven_v4", dir),
    ).toThrow();
    expect(() =>
      setNarrator({ ...selected, needs_verification: true }, dir),
    ).toThrow();
    expect(() =>
      setNarrator({ ...selected, category: "premade" }, dir),
    ).toThrow();
    expect(getNarrator(dir)).toEqual(selected);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
it("mantiene el silencio o la grabación del manifest sin consultar la voz predeterminada", () => {
  const unexpected = () => {
    throw new Error("Perfil innecesario");
  };
  expect(planNarration({ ...draft, narration: null }, unexpected)).toEqual({
    state: "silent",
  });
  const track = { assetId: "voz", fromFrame: 0, durationFrames: 48, volume: 1 };
  expect(
    planNarration(
      { ...draft, narration: { ...draft.narration, track } },
      unexpected,
    ),
  ).toEqual({ state: "recorded", assetId: "voz" });
});
it("elige la voz por ID y cambia la huella si cambia el texto o la voz", () => {
  const plan = planNarration(draft, () => selected);
  const changed = planNarration(
    { ...draft, narration: { script: "Otro texto." } },
    () => selected,
  );
  const another = planNarration(draft, () => ({
    ...selected,
    voice_id: "testVoice00000000002",
  }));
  expect(plan.state).toBe("planned");
  if (
    plan.state !== "planned" ||
    changed.state !== "planned" ||
    another.state !== "planned"
  )
    throw new Error("No hay plan");
  expect(plan.voiceId).toBe(selected.voice_id);
  expect(plan.key).not.toBe(changed.key);
  expect(plan.key).not.toBe(another.key);
  expect(() => planNarration(draft, () => null)).toThrow(/Falta elegir/);
});
