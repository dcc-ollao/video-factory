import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { brandFont } from "./BrandFonts";
import { formats } from "../contracts/presets";
import type { Brand, Production, Scene } from "../contracts/schemas";

export const palette = (brand: Brand, theme: Scene["theme"]) => {
  const { ink, paper, accent, dim } = brand.tokens;
  return {
    bg: theme === "accent" ? accent : theme === "paper" ? paper : ink,
    fg: theme === "ink" ? paper : ink,
    signal: theme === "accent" ? ink : accent,
    muted: dim,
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
  const colors = palette(brand, scene.theme);
  const style = {
    "--vf-mono": brandFont(brand, "mono"),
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
