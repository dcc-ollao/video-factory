import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { palette } from "../src/components/Stage";
import { readBrand } from "../scripts/registry";

function luminance(rgb: string) {
  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const c = parseInt(rgb.slice(offset, offset + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return red! * 0.2126 + green! * 0.7152 + blue! * 0.0722;
}

describe("kits audiovisuales oficiales", () => {
  it.each(["nemi", "satoru-tech"])(
    "valida recursos, licencias y contraste de %s",
    (id) => {
      const brand = readBrand(id);
      expect(brand.status).toBe("official");
      expect(brand.fontFiles?.map((font) => font.family)).toEqual([
        brand.tokens.displayFont,
        brand.tokens.monoFont,
      ]);
      for (const font of brand.fontFiles!) {
        const directory = join("public", "brands", id);
        expect(
          readFileSync(join(directory, font.file)).toString("ascii", 0, 4),
        ).toBe("wOF2");
        const license = font.license.split(" · ")[1]!;
        expect(readFileSync(join(directory, license), "utf8")).toMatch(
          /SIL OPEN FONT LICENSE/i,
        );
      }
      for (const theme of ["ink", "paper", "accent"] as const) {
        const { bg, fg, signal, muted } = palette(brand, theme);
        const background = luminance(bg);
        for (const color of [fg, signal, muted]) {
          const text = luminance(color);
          const ratio =
            (Math.max(text, background) + 0.05) /
            (Math.min(text, background) + 0.05);
          expect(
            ratio,
            `${theme} · ${color} sobre ${bg}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );
  it("conserva la firma verde y coral de Nemi y diferencia acción, conexión y firma en Satoru", () => {
    const nemi = readBrand("nemi");
    expect(nemi.logos[0]).toMatchObject({
      file: "nemi-wordmark.svg",
      onContrast: "paper",
    });
    expect(palette(nemi, "ink")).toMatchObject({
      bg: "#003629",
      signal: "#fe7554",
    });
    const satoru = readBrand("satoru-tech");
    expect(satoru.logos[0]).toMatchObject({
      file: "satoru-logo-05-transparent.png",
      onContrast: "white",
    });
    expect(palette(satoru, "ink")).toMatchObject({
      bg: "#0B1322",
      signal: "#51DAD4",
    });
    expect(palette(satoru, "ink", "end").bg).toBe("#060E1D");
    expect(palette(satoru, "accent").bg).toBe("#284CDD");
    expect(readBrand("brif").status).toBe("provisional");
  });
});
