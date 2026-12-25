import assert from "node:assert/strict";
import { inspectLayout, openBrowser } from "../scripts/layout";
import manifest from "../productions/nemi-tu-tiempo/manifest.json";

async function check() {
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    await page.setContent(`<div data-vf-frame="52" style="width:1080px">
      <section data-vf-scene="ausencia"><div data-vf-safe-area style="width:800px">
        <h1 data-vf-text data-vf-safe style="margin:0;font:60px/1.1 sans-serif">
          <span data-vf-fit="line" style="display:block;overflow:hidden;white-space:nowrap"></span>
        </h1>
      </div></section>
    </div>`);
    const line = page.locator("[data-vf-fit]");
    await line.evaluate((element, text) => {
      element.textContent = text;
    }, manifest.scenes[0]!.headline[0]!);
    const base = await inspectLayout(page);
    assert.equal(base.markedElements, 2);
    assert.deepEqual(base.issues, []);
    await line.evaluate((el) => (el.style.width = "30px"));
    assert.match(
      (await inspectLayout(page)).issues.join(" "),
      /Desborde horizontal/,
    );
    await line.evaluate((el) => (el.style.whiteSpace = "normal"));
    assert.match(
      (await inspectLayout(page)).issues.join(" "),
      /título partida/,
    );
    await page
      .locator("h1")
      .evaluate((el) => (el.style.transform = "translateX(25px)"));
    assert.match(
      (await inspectLayout(page)).issues.join(" "),
      /Fuera de área segura/,
    );
    await page.locator("h1").evaluate((el) => (el.style.opacity = "0"));
    assert.equal((await inspectLayout(page)).markedElements, 0);
    console.log(
      "Chromium detectó desborde, salto de línea, desplazamiento y texto invisible con el titular de Nemi.",
    );
  } finally {
    await browser.close();
  }
}
check().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
