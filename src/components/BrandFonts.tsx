import { loadFont } from "@remotion/fonts";
import { useEffect } from "react";
import { useDelayRender } from "remotion";
import type { Brand } from "../contracts/schemas";
import { brandAssetUrl } from "./VisualAsset";

const loaded = new Map<string, Promise<unknown>>();

export function BrandFonts({ brand }: { brand: Brand }) {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const files = brand.fontFiles;
  useEffect(() => {
    if (!files?.length) return;
    const handle = delayRender(`Cargando tipografías de ${brand.id}`);
    Promise.all(
      files.map((font) => {
        const url = brandAssetUrl(brand.id, font.file);
        const family = `${brand.id}-${font.family}`;
        const key = JSON.stringify([url, family, font.weight]);
        const cached = loaded.get(key);
        if (cached) return cached;
        const request = loadFont({ family, url, weight: font.weight });
        loaded.set(key, request);
        request.catch(() => loaded.delete(key));
        return request;
      }),
    ).then(
      () => continueRender(handle),
      (error: unknown) =>
        cancelRender(error instanceof Error ? error : new Error(String(error))),
    );
    return () => continueRender(handle);
  }, [brand.id, files, delayRender, continueRender, cancelRender]);
  return null;
}

export const brandFont = (brand: Brand, role: "display" | "mono") => {
  const family =
    role === "display" ? brand.tokens.displayFont : brand.tokens.monoFont;
  const local = brand.fontFiles?.some((font) => font.family === family);
  return `"${local ? `${brand.id}-${family}` : family}", ${role === "mono" ? "monospace" : "sans-serif"}`;
};
