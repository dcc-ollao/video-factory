import type { CSSProperties } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { enter, ramp } from "../animation/motion";
import type { Brand, Production } from "../contracts/schemas";
import { brandFont } from "./BrandFonts";
import { useStage } from "./Stage";

const glyphWidth = (glyph: string) => {
  if (/^[ilIí!.,': ]$/u.test(glyph)) return 0.29;
  if (/^[MWmw@%]$/u.test(glyph)) return 0.9;
  if (glyph.toUpperCase() === glyph) return 0.71;
  return 0.57;
};

export function KineticHeadline({
  lines,
  maxSize,
  width,
  color,
  align = "left",
  motion = "line",
  lead = 0,
}: {
  lines: string[];
  maxSize: number;
  width: number;
  color?: string;
  align?: "left" | "center";
  motion?: "line" | "word";
  lead?: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const widest = Math.max(
    ...lines.map((line) =>
      Array.from(line).reduce((sum, glyph) => sum + glyphWidth(glyph), 0),
    ),
  );
  const fontSize = Math.min(maxSize, width / (widest + 0.18));
  return (
    <div
      data-vf-safe
      style={{
        position: "relative",
        width,
        color,
        fontSize,
        textAlign: align,
        fontWeight: 800,
        lineHeight: 0.94,
        letterSpacing: "var(--vf-headline-spacing, -0.075em)",
      }}
    >
      {lines.map((line, index) => {
        const pieces = motion === "word" ? line.split(" ") : [line];
        return (
          <div
            key={index}
            data-vf-fit="line"
            style={{
              overflow: "hidden",
              whiteSpace: "nowrap",
              padding: "0.07em 0.11em 0.12em 0",
              marginTop: index ? "-0.15em" : 0,
            }}
          >
            {pieces.map((part, piece) => {
              const progress = ramp(
                frame + lead * fps,
                (index * 0.13 + piece * 0.075) * fps,
                (0.68 + index * 0.13 + piece * 0.075) * fps,
              );
              return (
                <span
                  key={piece}
                  style={{
                    display: "inline-block",
                    translate: `0 ${(1 - progress) * 108}%`,
                    opacity: progress,
                  }}
                >
                  {part}
                  {piece < pieces.length - 1 ? "\u00a0" : ""}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function Eyebrow({
  label,
  unit,
  color,
}: {
  label?: string;
  unit: number;
  color: string;
}) {
  if (!label) return null;
  return (
    <div
      data-vf-safe
      style={{
        display: "flex",
        gap: 13 * unit,
        alignItems: "baseline",
        fontFamily: "var(--vf-mono)",
        fontSize: 27 * unit,
        fontWeight: 500,
        letterSpacing: "0.035em",
        lineHeight: 1.25,
      }}
    >
      <span
        aria-hidden
        style={{
          width: 9 * unit,
          height: 9 * unit,
          flex: "none",
          background: color,
        }}
      />
      <span>{label}</span>
    </div>
  );
}

export function SupportingCopy({
  text,
  unit,
  style,
}: {
  text?: string;
  unit: number;
  style?: CSSProperties;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!text) return null;
  const progress = enter(frame, fps, 0.28);
  return (
    <div
      data-vf-safe
      style={{
        fontSize: 43 * unit,
        fontWeight: 600,
        lineHeight: 1.15,
        letterSpacing: "var(--vf-copy-spacing, -0.035em)",
        opacity: progress,
        translate: `0 ${(1 - progress) * 16 * unit}px`,
        ...style,
      }}
    >
      {text}
    </div>
  );
}

export function Counter({
  value,
  unit = "",
  progress,
}: {
  value: number;
  unit?: string;
  progress: number;
}) {
  return (
    <span style={{ fontVariantNumeric: "tabular-nums" }}>
      {Math.round(value * progress)}
      {unit}
    </span>
  );
}

export function Captions({
  production,
  brand,
  offset = 0,
}: {
  production: Production;
  brand: Brand;
  offset?: number;
}) {
  const frame = useCurrentFrame() + offset;
  const { safe, unit } = useStage(production);
  const cue = production.captions.find(
    (caption) => frame >= caption.startFrame && frame < caption.endFrame,
  );
  if (!cue) return null;
  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        padding: `0 ${safe.right}px ${safe.bottom}px ${safe.left}px`,
        pointerEvents: "none",
      }}
    >
      <div
        data-vf-safe
        data-vf-fit
        data-vf-caption
        style={{
          maxWidth: "100%",
          textAlign: "center",
          fontFamily: brandFont(brand, "display"),
          fontSize: 46 * unit,
          fontWeight: 750,
          lineHeight: 1.12,
          padding: `${7 * unit}px ${16 * unit}px`,
          color: brand.tokens.paper,
          background: brand.tokens.ink,
          overflowWrap: "anywhere",
        }}
      >
        {cue.text}
      </div>
    </AbsoluteFill>
  );
}
