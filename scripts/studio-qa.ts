import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Page } from "playwright-core";
import { templateNames } from "../src/contracts/schemas";
import {
  getReviewFrames,
  templateCompositionId,
} from "../src/contracts/timeline";
import { instantiateTemplate } from "../templates/catalog";
import {
  openBrowser,
  inspectLayout,
  layoutCoverage,
  type LayoutSample,
} from "./layout";
import { withRun, describeFile } from "./runs";
import { readBrand } from "./registry";

const fileDirectory = join("output", "evidence");
const isLocal = (origin: string) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname);

async function goTo(page: Page, root: URL, id: string) {
  const response = await page.goto(new URL(id, root).href, {
    waitUntil: "domcontentloaded",
  });
  if (!response?.ok())
    throw new Error(`Studio no devolvió una respuesta válida para ${id}.`);
  await page.locator("[data-vf-frame]").waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

async function seek(page: Page, frame: number) {
  const preview = page.locator("[data-vf-frame]");
  const current = await preview.getAttribute("data-vf-frame");
  if (current === String(frame)) return;
  const timeline = page.getByRole("region", { name: "Timeline", exact: true });
  await timeline
    .getByRole("button", { name: current ?? "", exact: true })
    .click();
  const field = timeline.getByRole("textbox");
  await field.fill(String(frame));
  await field.press("Enter");
  await page.locator(`[data-vf-frame="${frame}"]`).waitFor();
}

async function main() {
  const { values } = parseArgs({
    options: {
      url: { type: "string", default: "http://localhost:3000/" },
      production: { type: "string", default: "video-factory-showreel" },
    },
  });
  const base = new URL(values.url);
  if (!isLocal(base.href) || !["http:", "https:"].includes(base.protocol))
    throw new Error("Usa una URL local de Remotion Studio.");
  await withRun(
    values.production,
    "studio",
    true,
    async (production, run, folder) => {
      const demo = readBrand("video-factory");
      const browser = await openBrowser();
      mkdirSync(fileDirectory, { recursive: true });
      try {
        const page = await browser.newPage({
          viewport: { width: 1440, height: 1000 },
        });
        page.setDefaultTimeout(8_000);
        const errors: string[] = [];
        const blocked = new Set<string>();
        page.on("pageerror", (error) => errors.push(error.message));
        await page.route("**/*", async (route) => {
          const url = new URL(route.request().url());
          if (
            ["http:", "https:"].includes(url.protocol) &&
            !isLocal(url.href)
          ) {
            blocked.add(url.origin);
            if (
              ["image", "font", "media"].includes(
                route.request().resourceType(),
              )
            )
              errors.push(`Recurso externo bloqueado en ${url.origin}.`);
            await route.abort();
          } else await route.continue();
        });

        await goTo(page, base, production.id);
        await page.locator(`[data-vf-production="${production.id}"]`).waitFor();
        run.parameters = { chromium: browser.version(), viewport: "1440x1000" };
        if (production.durationFrames > 1) {
          await page
            .getByRole("button", { name: "Go forward 1 frame", exact: true })
            .click();
          await page.locator('[data-vf-frame="1"]').waitFor();
        }
        const sampled: LayoutSample[] = [];
        const coverage: ReturnType<typeof layoutCoverage>[] = [];
        const sample = async (id: string, frame: number) => {
          await seek(page, frame);
          sampled.push({ id, frame, ...(await inspectLayout(page)) });
        };
        for (const frame of getReviewFrames(production))
          await sample(production.id, frame);
        coverage.push(layoutCoverage(production, production.id, sampled));
        await seek(
          page,
          Math.min(
            production.durationFrames - 1,
            Math.round(production.fps * 2.4),
          ),
        );
        await page.screenshot({
          path: join(folder, "studio.png"),
        });
        copyFileSync(
          join(folder, "studio.png"),
          join(fileDirectory, `studio-${production.id}.png`),
        );
        for (const template of templateNames) {
          const example = instantiateTemplate({
            id: `example-${template}`,
            template,
            brand: demo,
          });
          const id = templateCompositionId(template);
          await goTo(page, base, id);
          for (const frame of getReviewFrames(example)) await sample(id, frame);
          coverage.push(layoutCoverage(example, id, sampled));
        }
        const findings = sampled.flatMap((sample) =>
          sample.issues.map(
            (issue) => `${sample.id} @ ${sample.frame} — ${issue}`,
          ),
        );
        findings.push(...coverage.flatMap((item) => item.issues));
        const path = join(folder, "studio-layout.json");
        writeFileSync(
          path,
          JSON.stringify(
            {
              production: production.id,
              runId: run.runId,
              version: run.version,
              sampled,
              coverage,
              findings,
              result: errors.length || findings.length ? "failed" : "passed",
              errors,
              blockedOrigins: [...blocked],
            },
            null,
            2,
          ),
        );
        run.artifact = describeFile(path);
        copyFileSync(path, join(fileDirectory, "studio-layout.json"));
        if (errors.length || findings.length)
          throw new Error([...errors, ...findings].join("\n"));
        console.log(
          `Studio OK · avance a un fotograma · ${sampled.length} muestras de composición · cero errores de página o desbordes en elementos marcados.`,
        );
        console.log(`Evidencia: ${path}`);
      } finally {
        await browser.close();
      }
    },
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
