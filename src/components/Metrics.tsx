import { useCurrentFrame, useVideoConfig } from "remotion";
import { ramp } from "../animation/motion";
import type { Scene } from "../contracts/schemas";
import { Counter } from "./Typography";

export function Metrics({
  items,
  unit,
  color,
  stacked = false,
}: {
  items: NonNullable<Scene["metrics"]>;
  unit: number;
  color: string;
  stacked?: boolean;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      data-vf-safe
      style={{
        display: "grid",
        gridTemplateColumns: stacked
          ? "1fr"
          : `repeat(${items.length}, minmax(0, 1fr))`,
        gap: 18 * unit,
      }}
    >
      {items.map((item, index) => {
        const progress = ramp(
          frame,
          (0.35 + index * 0.2) * fps,
          (2.1 + index * 0.2) * fps,
        );
        return (
          <div
            key={index}
            style={{
              borderTop: `1px solid ${color}77`,
              minWidth: 0,
              paddingTop: 9 * unit,
            }}
          >
            <div
              style={{
                display: "flex",
                gap: "0.25em",
                alignItems: "baseline",
                justifyContent: "space-between",
                flexWrap: "wrap",
              }}
            >
              <span
                style={{
                  fontFamily: "var(--vf-mono)",
                  fontSize: 31 * unit,
                  overflowWrap: "anywhere",
                }}
              >
                {item.label}
              </span>
              <span
                style={{
                  fontSize: 44 * unit,
                  fontWeight: 750,
                  letterSpacing: "-0.065em",
                }}
              >
                <Counter
                  value={item.value}
                  unit={item.unit}
                  progress={progress}
                />
              </span>
            </div>
            <div
              aria-hidden
              style={{
                height: 3 * unit,
                background: color,
                width: `${item.value * progress}%`,
                marginTop: 10 * unit,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
