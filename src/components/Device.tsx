import { useCurrentFrame, useVideoConfig } from "remotion";
import { enter, ramp } from "../animation/motion";
import type { ReactNode } from "react";

export function Device({
  type,
  ink,
  paper,
  accent,
  children,
}: {
  type: "browser" | "desktop" | "phone";
  ink: string;
  paper: string;
  accent: string;
  children: ReactNode;
}) {
  const phone = type === "phone";
  const desktop = type === "desktop";
  const aspectRatio = phone ? "0.57" : "1.45";
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const appear = enter(frame, fps, 0.23);
  return (
    <div
      style={{
        position: "relative",
        width: phone ? "47%" : "100%",
        height: "auto",
        aspectRatio,
        maxHeight: "100%",
        outline: `1px solid ${ink}66`,
        borderRadius: phone ? "9% / 5%" : "2% / 3%",
        background: ink,
        boxShadow: `0px 2.2vw 6.2vw ${ink}42, 0px 0px 0px 0.45vw ${ink}20`,
        translate: `0 ${(1 - appear) * 13}%`,
        rotate: `${(1 - appear) * -5}deg`,
        opacity: appear,
      }}
    >
      {!phone && (
        <div
          aria-hidden
          style={{
            height: "8%",
            display: "flex",
            alignItems: "center",
            gap: "1.2%",
            paddingLeft: "3%",
          }}
        >
          {[accent, paper, paper].map((color, index) => (
            <span
              key={index}
              style={{
                background: color,
                opacity: 1 - index * 0.23,
                width: "1.2%",
                aspectRatio: 1,
                borderRadius: "50%",
              }}
            />
          ))}
          <span
            style={{
              marginLeft: "30%",
              color: paper,
              fontFamily: "var(--vf-mono)",
              fontSize: "1.03vw",
            }}
          >
            vista / muestra
          </span>
        </div>
      )}
      <div
        style={{
          position: "absolute",
          inset: phone ? "2.5%" : "8% 1% 1.3%",
          borderRadius: phone ? "8% / 4%" : "1%",
          overflow: "hidden",
          background: paper,
        }}
      >
        {children}
      </div>
      {phone && (
        <div
          aria-hidden
          style={{
            position: "absolute",
            top: "4%",
            left: "37%",
            width: "26%",
            height: "2%",
            borderRadius: 1000,
            background: ink,
          }}
        />
      )}
      {desktop && (
        <div
          aria-hidden
          style={{
            position: "absolute",
            top: "100%",
            width: "22%",
            left: "39%",
            height: "8%",
            borderRadius: "0 0 20% 20%",
            background: ink,
          }}
        />
      )}
    </div>
  );
}

export function ProductIllustration({
  ink,
  paper,
  accent,
  value = 84,
}: {
  ink: string;
  paper: string;
  accent: string;
  value?: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const click = ramp(frame, 0.8 * fps, 2.2 * fps);
  const chart = ramp(frame, 1.7 * fps, 3.8 * fps);
  const selected = click > 0.9;
  return (
    <svg
      role="img"
      aria-label="Interfaz ilustrativa del monitor de señal"
      width="100%"
      height="100%"
      viewBox="0 0 640 440"
      preserveAspectRatio="xMidYMid meet"
      style={{ display: "block", background: paper }}
    >
      <path d="M0 0H640V62H0Z" fill={ink} fillOpacity=".065" />
      <path
        d="M0 61H640M165 62V440"
        fill="none"
        stroke={ink}
        strokeOpacity=".24"
      />
      <g fill={ink} fontFamily="var(--vf-mono)" fontSize="21" fontWeight="500">
        <text x="25" y="39">
          Monitor de señal
        </text>
        <text x="25" y="110" fontSize="16">
          VISTAS
        </text>
        <text x="192" y="109" fontSize="19">
          Actividad
        </text>
      </g>
      <rect
        x="12"
        y={selected ? 170 : 125}
        width="140"
        height="35"
        rx="4"
        fill={ink}
        fillOpacity=".11"
      />
      <g fill={ink} fontFamily="inherit" fontSize="18" fontWeight="650">
        <text x="25" y="149">
          Resumen
        </text>
        <text x="25" y="194">
          Última señal
        </text>
        <text x="192" y="184" fontSize="47" fontWeight="800">
          {Math.round(value * (0.5 + chart * 0.5))}%
        </text>
      </g>
      <rect
        x="480"
        y="86"
        width="130"
        height="35"
        rx="4"
        fill={selected ? accent : ink}
        fillOpacity={selected ? ".25" : ".12"}
      />
      <text
        x="497"
        y="110"
        fill={ink}
        fontFamily="var(--vf-mono)"
        fontSize="15"
      >
        ILUSTRATIVO
      </text>
      {[226, 270, 314, 358].map((y) => (
        <path
          key={y}
          d={`M192 ${y}H610`}
          stroke={ink}
          strokeOpacity=".17"
          strokeDasharray="4 6"
        />
      ))}
      <path
        d="M192 348L249 329L285 334L329 269L388 298L427 242L474 252L519 202L577 215L609 164"
        fill="none"
        stroke={ink}
        strokeWidth="2"
        strokeOpacity=".22"
      />
      <path
        pathLength="1"
        d="M192 348L249 329L285 334L329 269L388 298L427 242L474 252L519 202L577 215L609 164"
        stroke={accent}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={`${0.06 + chart * 0.94} 1`}
        fill="none"
      />
      <g fill={ink} fontFamily="var(--vf-mono)" fontSize="14">
        <text x="192" y="391">
          09:00
        </text>
        <text x="380" y="391">
          12:00
        </text>
        <text x="561" y="391">
          15:00
        </text>
      </g>
      <g transform={`translate(${274 - 140 * click} ${291 - 111 * click})`}>
        {selected && (
          <circle
            r={8 + chart * 22}
            fill="none"
            stroke={accent}
            strokeWidth="3"
            opacity={1 - chart}
          />
        )}
        <path
          d="M0 0L22 18L12 19L16 29L10 31L6 21L0 28Z"
          fill={ink}
          stroke={paper}
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}
