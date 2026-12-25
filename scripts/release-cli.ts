import { parseArgs } from "node:util";
import { z } from "zod";
import { slug } from "../src/contracts/schemas";
import { areas, deliver, recordDecision, releaseStatus } from "./release";

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      candidate: { type: "string" },
      area: { type: "string" },
      by: { type: "string" },
      evidence: { type: "string" },
      reject: { type: "boolean" },
      "dry-run": { type: "boolean" },
    },
  });
  const command = z
    .enum(["status", "approve", "deliver"])
    .parse(positionals[0]);
  const id = slug.parse(positionals[1]);
  const allowed = {
    status: [] as string[],
    approve: ["candidate", "area", "by", "evidence", "reject"],
    deliver: ["candidate", "dry-run"],
  };
  if (
    positionals.length !== 2 ||
    Object.keys(values).some((key) => !allowed[command].includes(key))
  )
    throw new Error("Argumentos inesperados para " + command);
  if (command === "status")
    console.log(JSON.stringify(releaseStatus(id), null, 2));
  else if (command === "approve")
    console.log(
      recordDecision(id, {
        candidate: values.candidate ?? "",
        area: z.enum(areas).parse(values.area),
        by: values.by ?? "",
        evidence: values.evidence ?? "",
        decision: values.reject ? "rejected" : "approved",
      }),
    );
  else console.log(deliver(id, values.candidate, values["dry-run"]));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
