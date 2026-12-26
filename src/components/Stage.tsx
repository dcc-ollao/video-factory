import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { brandFont } from "./BrandFonts";
import { formats } from "../contracts/presets";
import type { Brand, Production, Scene } from "../contracts/schemas";

export const palette = (
  brand: Brand,
  theme: Scene["theme"],
  kind?: Scene["kind"],
) => {
  const { ink, paper, accent, dim } = brand.tokens;
  const edge = kind === "title" || kind === "logo" || kind === "end";
  const dark = edge ? (brand.tokens.edge ?? ink) : ink;
  const custom = brand.themes?.[theme];
  return {
    bg: theme === "accent" ? accent : theme === "paper" ? paper : dark,
    fg: custom?.fg ?? (theme === "ink" ? paper : ink),
    signal: custom?.signal ?? (theme === "accent" ? ink : accent),
    muted: custom?.muted ?? dim,
  };
};

export function useStage(production: Production) {
  const { width, height } = useVideoConfig();
  const safe = production.safeArea ?? formats[production.format].safe;
  const unit = Math.min(width, height) / 1080;
  const availableWidth = width - safe.left - safe.right;
  const availableHeight = height - safe.top - safe.bottom;
  return {
    safe,
    width,
    height,
    unit,
    availableWidth,
    availableHeight,
    split: width / height > 1.2,
    captionSpace: production.captions.length ? 72 * unit : 0,
  };
}

export function Backdrop({ color, tint }: { color: string; tint: string }) {
  return (
    <AbsoluteFill
      aria-hidden
      style={{
        backgroundColor: color,
        backgroundImage: `radial-gradient(ellipse at 54% 46%, ${tint}14, transparent 67%)`,
      }}
    />
  );
}

export function Stage({
  brand,
  production,
  scene,
  children,
}: {
  brand: Brand;
  production: Production;
  scene: Scene;
  children: ReactNode;
}) {
  const { safe } = useStage(production);
  const colors = palette(brand, scene.theme, scene.kind);
  const style = {
    "--vf-mono": brandFont(brand, "mono"),
    // El espaciado de la demo está ajustado a Manrope.
    ...(brand.fontFiles?.some(
      (font) => font.family === brand.tokens.displayFont,
    ) && {
      "--vf-headline-spacing": "-0.022em",
      "--vf-copy-spacing": "0em",
    }),
    overflow: "hidden",
    color: colors.fg,
    fontFamily: brandFont(brand, "display"),
  } as CSSProperties;
  return (
    <AbsoluteFill style={style} data-vf-scene={scene.id}>
      <Backdrop color={colors.bg} tint={colors.fg} />
      <div data-vf-safe-area style={{ position: "absolute", ...safe }}>
        {children}
      </div>
    </AbsoluteFill>
  );
}
