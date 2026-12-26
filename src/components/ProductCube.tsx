import { useCurrentFrame, useVideoConfig } from "remotion";
import type { Brand } from "../contracts/schemas";

export function ProductCube({ brand, size }: { brand: Brand; size: number }) {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const yaw = t * 0.64 + 0.49;
  const pitch = -0.43 + 0.11 * Math.sin(t * 1.7);
  const { ink, paper, accent } = brand.tokens;
  const colors = [paper, accent, ink, paper, ink, accent];
  return (
    <div
      style={{
        width: size,
        height: size,
        perspective: size * 4.2,
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          width: "146%",
          left: "-23%",
          top: "122%",
          height: "18%",
          background: "radial-gradient(ellipse,#0006,transparent 70%)",
          transform: `scale(${0.95 - 0.05 * Math.sin(2 * t)})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          transformStyle: "preserve-3d",
          transform: `translateY(${Math.sin(2 * t) * size * 0.026}px) rotateX(${pitch}rad) rotateY(${yaw}rad)`,
        }}
      >
        {colors.map((color, i) => {
          const angle = (i * Math.PI) / 2;
          const light =
            i === 4
              ? 1
              : i === 5
                ? 0.45
                : 0.66 + 0.31 * Math.max(0, Math.cos(angle + yaw + 0.65));
          const fg = color === paper ? ink : paper;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                inset: 0,
                overflow: "hidden",
                backfaceVisibility: "hidden",
                transform: `${i < 4 ? "rotateY(" + angle + "rad)" : "rotateX(" + (i === 4 ? 90 : -90) + "deg)"} translateZ(${size / 2}px)`,
                background: `linear-gradient(135deg,#ffffff29,transparent 50%,#0001),${color}`,
                filter: `brightness(${light})`,
                boxShadow: "inset 0 0 0 1px #ffffff4d",
                color: fg,
              }}
            >
              <svg width="100%" height="100%" viewBox="0 0 200 200" fill="none">
                {Array.from({ length: 12 }, (_, index) => (
                  <circle
                    key={index}
                    cx={64 + index * 6}
                    cy={94}
                    r={44 - index * 1.3}
                    stroke={fg}
                    strokeWidth="1.3"
                    opacity={0.4 + index * 0.05}
                  />
                ))}
                <path
                  d="M17 161 H183 M17 20 H48"
                  stroke={fg}
                  strokeWidth="1.2"
                />
                <circle
                  cx="177"
                  cy="20"
                  r="5"
                  fill={color === paper ? accent : fg}
                />
              </svg>
              <div
                style={{
                  position: "absolute",
                  left: "8%",
                  bottom: "7%",
                  fontSize: size * 0.057,
                  fontWeight: 750,
                  letterSpacing: "0.05em",
                }}
              >
                {brand.name.toUpperCase()} &nbsp; / &nbsp; 0{i + 1}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
