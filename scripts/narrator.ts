import { readFileSync } from "node:fs";
import { slug } from "../src/contracts/schemas";
import {
  getNarrator,
  planNarration,
  prepareEstimate,
  setNarrator,
} from "../providers/elevenlabs";
import { readProduction } from "./registry";
import { requireStyle } from "./reel-style";
import { StyleError } from "../src/contracts/reel-style";

const usage =
  "node --import tsx scripts/narrator.ts status | select < voz.json | plan ID | prepare ID MODELO";
function main(args: string[]) {
  const [cmd, id, model] = args;
  if (args.length === 1 && (cmd === "status" || cmd === "select")) {
    const selected =
      cmd === "select"
        ? setNarrator(JSON.parse(readFileSync(0, "utf8")))
        : getNarrator();
    return {
      configured: !!selected,
      provider: "elevenlabs",
      name: selected?.name,
    };
  }
  if (cmd === "plan" && args.length === 2) {
    const production = readProduction(slug.parse(id));
    requireStyle(production);
    const plan = planNarration(production);
    if (plan.state !== "planned") return plan;
    const { name, provider, state, characters, key } = plan;
    return { state, name, provider, characters, key };
  }
  if (cmd === "prepare" && args.length === 3 && model) {
    const production = readProduction(slug.parse(id));
    requireStyle(production);
    const file = prepareEstimate(production, model);
    return { file, estimateOnly: true };
  }
  throw new Error(usage);
}

try {
  const result = main(process.argv.slice(2));
  console.log(JSON.stringify({ ...result, submitted: false, creditsUsed: 0 }));
} catch (error) {
  // Una entrada inválida podría contener datos privados. No imprimir el JSON.
  console.error(
    error instanceof StyleError ||
      (error instanceof Error &&
        [
          usage,
          "Falta elegir la voz de ElevenLabs.",
          "Se requiere un guion sin pista de voz instalada.",
        ].includes(error.message))
      ? error.message
      : "No se pudo validar la producción, el modelo o la voz privada.",
  );
  process.exitCode = 1;
}
