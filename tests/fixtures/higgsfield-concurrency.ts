import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fakeJob, fixturePlan, mockCli } from "./higgsfield";

async function main() {
  const [, , root, production, approval] = process.argv;
  if (!root || !production || !approval)
    throw new Error("Faltan argumentos del fixture.");
  const mock = mockCli(root, {
    create: () => {
      writeFileSync(join(root, "dispatched-" + production), "fixture", {
        flag: "wx",
      });
      const signal = new Int32Array(new SharedArrayBuffer(4));
      for (let attempts = 0; !existsSync(join(root, "release")); attempts++) {
        if (attempts >= 200) throw new Error("Fixture stalled");
        Atomics.wait(signal, 0, 0, 50);
      }
      return [fakeJob];
    },
  });
  await mock.workflow.submit(fixturePlan(production), "fondo", approval);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Falló el fixture.");
  process.exitCode = 1;
});
