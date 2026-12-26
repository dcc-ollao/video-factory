import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import { slug } from "../src/contracts/schemas";
import { boardImage, boardStatus, buildBoard, recordScene } from "./board";
import { localFileDigest } from "../providers/local";
import { z } from "zod";

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      port: { type: "string", default: "4317" },
      status: { type: "boolean" },
      "from-queue": { type: "boolean" },
      "build-only": { type: "boolean" },
    },
  });
  const id = slug.parse(positionals[0]);
  if (positionals.length !== 1) throw new Error("Indica una producción.");
  if (values.status)
    return console.log(JSON.stringify(boardStatus(id), null, 2));
  const port = z.coerce.number().int().min(1024).max(65535).parse(values.port);
  await buildBoard(id, values["from-queue"]);
  if (values["build-only"]) return;
  const host = "127.0.0.1:" + port;
  const server = createServer(async (req, res) => {
    const send = (
      code: number,
      data: string | Buffer,
      mime = "application/json",
    ) => {
      res.writeHead(code, {
        "Content-Type": mime,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; style-src 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        "Cross-Origin-Resource-Policy": "same-origin",
      });
      res.end(data);
    };
    try {
      if (req.headers.host !== host) return send(403, "{}");
      const path = req.url ?? "";
      if (req.method === "GET") {
        if (path === "/")
          return send(
            200,
            readFileSync("scripts/board.html"),
            "text/html; charset=utf-8",
          );
        if (path === "/board.js")
          return send(
            200,
            readFileSync("scripts/board-ui.js"),
            "text/javascript; charset=utf-8",
          );
        if (path === "/state")
          return send(200, JSON.stringify(boardStatus(id)));
        const match = /^\/frames\/([0-9a-f]{64})$/.exec(path);
        if (match) {
          const file = boardImage(id, match[1]!);
          if (localFileDigest(file) !== match[1])
            throw new Error("Fotograma modificado.");
          return send(200, readFileSync(file), "image/png");
        }
      }
      if (req.method === "POST" && path === "/review") {
        if (
          req.headers.origin !== "http://" + host ||
          req.headers["content-type"] !== "application/json"
        )
          return send(403, "{}");
        let body = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 10000) return send(413, "{}");
        }
        const result = recordScene(id, JSON.parse(body));
        return send(200, JSON.stringify(result));
      }
      send(404, "{}");
    } catch (error) {
      const message =
        error instanceof z.ZodError
          ? "Revisa el nombre, la decisión y el comentario."
          : error instanceof Error &&
              /^(Otro revisor|El montaje)/.test(error.message)
            ? error.message
            : "No se pudo verificar la revisión. Revisa el proyecto y actualiza la página.";
      send(409, JSON.stringify({ message }));
    }
  });
  server.listen(port, "127.0.0.1", () =>
    console.log("Storyboard local · http://" + host),
  );
}
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
