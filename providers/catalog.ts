import type { providers } from "../src/contracts/schemas";

type ProviderAvailability =
  | { state: "available"; estimateCents: number; configuration: string }
  | {
      state: "optional";
      estimateCents: null;
      estimator: "credits";
      configuration: string;
    }
  | { state: "pending"; estimateCents: null; configuration: string };

export const providerAvailability = {
  local: {
    state: "available",
    estimateCents: 0,
    configuration: "Archivos locales con origen y licencia. Sin credenciales.",
  },
  fal: {
    state: "pending",
    estimateCents: null,
    configuration:
      "Cuenta y credencial autorizadas, modelo y tarifa verificados.",
  },
  higgsfield: {
    state: "optional",
    estimateCents: null,
    estimator: "credits",
    configuration:
      "CLI oficial de suscripción. Consulta production:higgsfield -- account y quote.",
  },
  elevenlabs: {
    state: "optional",
    estimateCents: null,
    estimator: "credits",
    configuration:
      "MCP de ElevenLabs. Voz local predeterminada y preparación de estimaciones sin envío. Consulta node --import tsx scripts/narrator.ts status.",
  },
  comfyui: {
    state: "pending",
    estimateCents: null,
    configuration:
      "Servidor local autorizado, workflow y modelos con licencia.",
  },
} satisfies Record<(typeof providers)[number], ProviderAvailability>;
