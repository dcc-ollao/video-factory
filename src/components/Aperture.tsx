import { useCurrentFrame, useVideoConfig } from "remotion";
import { camera, ramp } from "../animation/motion";

const arms = [0, 90, 180, 270];
const ticks = Array.from({ length: 48 }, (_, index) => index);

export function Aperture({
  color,
  grid = true,
  outline = false,
  variant = "lens",
}: {
  color: string;
  grid?: boolean;
  outline?: boolean;
  variant?: "lens" | "signal" | "lockup";
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const reveal = variant === "lockup" ? 1 : ramp(frame, 0, fps * 1.1);
  const radius = variant === "signal" ? 207 : 226;
  const swing = variant === "lockup" ? 0 : t * (variant === "signal" ? 13 : 19);
  const live = variant === "lockup" ? {} : camera(ramp(frame, 0, fps * 6), 0.1);
  return (
    <svg
      aria-hidden
      width="100%"
      height="100%"
      viewBox="-320 -320 640 640"
      style={{ display: "block", overflow: "visible", ...live }}
    >
      {grid && (
        <g stroke={color} fill="none">
          <circle r="284" opacity=".22" />
          <circle r="258" opacity=".35" />
          <circle r="116" opacity=".22" />
          <path d="M-310 0H310M0-310V310" opacity=".25" />
          {ticks.map((index) => (
            <path
              key={index}
              transform={`rotate(${index * 7.5})`}
              d={`M0 -288V-${index % 4 === 0 ? 306 : 295}`}
              opacity={index % 4 === 0 ? 0.85 : 0.34}
            />
          ))}
        </g>
      )}
      <g
        transform={`rotate(${swing - 13}) scale(${0.82 + reveal * 0.18})`}
        fill={outline ? "none" : color}
        stroke={color}
        strokeWidth={outline ? (variant === "signal" ? 3.4 : 2.1) : 1}
      >
        {arms.map((angle) => (
          <path
            key={angle}
            transform={`rotate(${angle})`}
            d={`M7 -24 C18 -94 43 -174 110 -${radius} C130 -147 129 -64 29 2 Z`}
          />
        ))}
      </g>
      <circle r={variant === "signal" ? 11 : 7} fill={color} />
      {variant === "signal" && (
        <g fill="none" stroke={color} strokeWidth="5">
          <circle
            r={145 + 35 * Math.sin(t * 2.1)}
            opacity=".8"
            strokeWidth="2"
            strokeDasharray="4 8"
          />
          <circle
            cx="-110"
            cy="93"
            r="6"
            fill={color}
            opacity={ramp(frame, 5, fps)}
          />
          <circle
            cx="111"
            cy="-73"
            r="6"
            fill={color}
            opacity={ramp(frame, fps, fps * 2)}
          />
          <path
            pathLength="1"
            strokeDasharray={`${ramp(frame, 6, fps * 2)} 1`}
            d="M-240 36Q-156 29 -110 93T-22 34T43 -19T111 -73T241 -131"
          />
        </g>
      )}
    </svg>
  );
}
