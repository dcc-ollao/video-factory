import { parseArgs } from "node:util";
import {
  checkAllStyles,
  checkStyle,
  confirmGuide,
  openGuide,
  stylePaths,
  styleTarget,
} from "./reel-style";

const usage = `npm run production:style -- read ID [--brand MARCA]
npm run production:style -- confirm ID [--brand MARCA] --key CLAVE --by REVISOR --reference "frase literal" --apply "decisión de guion o montaje"
npm run production:style -- check ID [--brand MARCA]
npm run production:style -- check-all`;
function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      brand: { type: "string" },
      key: { type: "string" },
      by: { type: "string" },
      reference: { type: "string" },
      apply: { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (values.help) return console.log(usage);
  const [action, id] = positionals;
  if (action === "check-all" && positionals.length === 1)
    return console.log("Revisiones vigentes:", checkAllStyles().join(", "));
  if (!id || positionals.length !== 2) throw new Error(usage);
  const p = styleTarget(id, values.brand);
  if (action === "read") {
    const { guide, key } = openGuide(p);
    console.log(guide);
    console.log(
      `\nLeída para ${id} · ${p.brandId}. Registra qué aplicarás a esta pieza.\n${usage}\n--key ${key}`,
    );
    return;
  }
  if (action !== "confirm" && action !== "check") throw new Error(usage);
  const r =
    action === "check"
      ? checkStyle(p)
      : confirmGuide(p, values.key ?? "", {
          by: values.by ?? "",
          reference: values.reference ?? "",
          application: values.apply ?? "",
        });
  console.log(
    `Revisión vigente · ${stylePaths(p).record} · ${r.by}\n${r.application}`,
  );
}
try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
}
