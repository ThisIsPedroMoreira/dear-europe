"use client";
import { useState, useRef } from "react";
import { ArrowUpRight, Plus, Minus, Maximize2 } from "lucide-react";
import shapes from "@/lib/map.json";
import {
  countries,
  coverage,
  codes,
  region,
  asNumber,
  type Country,
} from "@/lib/core";
import type { Lang, Text } from "@/lib/locales";

export default function EuropeMap({
  lang,
  t,
  select,
}: {
  lang: Lang;
  t: Text;
  select: (cc: Country) => void;
}) {
  const [hover, setHover] = useState<Country | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState([0, 0]);
  const [tip, setTip] = useState([0, 0]);
  const dragging = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
  } | null>(null);
  const moved = useRef(false);
  const svg = useRef<SVGSVGElement>(null);
  const pins = [
    "ES",
    "FR",
    "IE",
    "DE",
    "PL",
    "SE",
    "IT",
    "RO",
    "GR",
    "FI",
  ] as const;
  function change(z: number) {
    setZoom(Math.min(3, Math.max(1, z)));
    setPan([0, 0]);
    setHover(null);
  }
  function move(cc: Country, target: SVGPathElement) {
    const area = target.getBBox();
    const [x, y] = (shapes.points as Record<string, number[]>)[cc] ?? [
      area.x + area.width / 2,
      area.y + area.height / 2,
    ];
    setTip([
      Math.max(17, Math.min(83, ((x - 360) * zoom + 360 + pan[0]) / 7.2)),
      Math.max(19, Math.min(92, ((y - 335) * zoom + 335 + pan[1]) / 6.7)),
    ]);
    setHover(cc);
  }
  return (
    <div className="map" onMouseLeave={() => setHover(null)}>
      <svg
        ref={svg}
        role="group"
        aria-label={t.map}
        viewBox="0 0 720 670"
        style={{
          touchAction: zoom > 1 ? "none" : "pan-y",
          overflow: zoom > 1 ? "hidden" : "visible",
        }}
        onPointerDown={(e) => {
          moved.current = false;
          if (zoom > 1) {
            dragging.current = {
              x: e.clientX,
              y: e.clientY,
              ox: pan[0],
              oy: pan[1],
            };
          }
        }}
        onPointerUp={() => {
          dragging.current = null;
        }}
        onPointerLeave={() => {
          dragging.current = null;
          setHover(null);
        }}
        onPointerMove={(e) => {
          const d = dragging.current;
          if (!d || !svg.current) return;
          const factor = 720 / svg.current.clientWidth;
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) {
            moved.current = true;
            setHover(null);
            setPan([
              Math.max(
                -355 * (zoom - 1),
                Math.min(355 * (zoom - 1), d.ox + (e.clientX - d.x) * factor),
              ),
              Math.max(
                -320 * (zoom - 1),
                Math.min(320 * (zoom - 1), d.oy + (e.clientY - d.y) * factor),
              ),
            ]);
          }
        }}
      >
        <defs>
          <pattern
            id="ink"
            patternUnits="userSpaceOnUse"
            width="5.2"
            height="5.2"
          >
            <circle cx="2.6" cy="2.6" r="2.06" fill="var(--blue)" />
          </pattern>
          <pattern
            id="mist"
            patternUnits="userSpaceOnUse"
            width="5.2"
            height="5.2"
          >
            <circle cx="2.6" cy="2.6" r="1.75" fill="#cbd1dc" />
          </pattern>
          <radialGradient id="fade">
            <stop offset="55%" stopColor="white" />
            <stop offset="100%" stopColor="black" />
          </radialGradient>
          <mask id="fading">
            <ellipse cx="355" cy="329" rx="366" ry="343" fill="url(#fade)" />
          </mask>
        </defs>
        <g
          transform={`translate(${360 + pan[0]} ${335 + pan[1]}) scale(${zoom}) translate(-360 -335)`}
        >
          <path
            d={shapes.context}
            fill="url(#mist)"
            mask="url(#fading)"
            pointerEvents="none"
          />
          {codes.map((cc) => (
            <path
              key={cc}
              d={shapes.eu[cc]}
              tabIndex={0}
              role="button"
              aria-label={
                region(cc, lang) +
                " · " +
                countries[cc].projects +
                " " +
                t.projects
              }
              className={"territory" + (hover === cc ? " active" : "")}
              stroke="var(--paper)"
              strokeWidth="1.8"
              strokeLinejoin="round"
              fill="url(#ink)"
              onMouseEnter={(e) => move(cc, e.currentTarget)}
              onFocus={(e) => move(cc, e.currentTarget)}
              onBlur={() => setHover(null)}
              onMouseLeave={() => setHover(null)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  select(cc);
                }
              }}
              onClick={() => {
                if (!moved.current) select(cc);
              }}
            />
          ))}
          <g pointerEvents="none">
            {pins.map((cc) => {
              const [x, y] = shapes.points[cc];
              return (
                <g
                  transform={`translate(${x} ${y}) scale(${1 / zoom})`}
                  key={cc}
                >
                  <circle r="13" fill="var(--blue)" opacity=".18" />
                  <circle r="8" fill="#fff" />
                  <circle r="5.5" fill="var(--blue)" />
                </g>
              );
            })}
          </g>
        </g>
      </svg>
      {hover && (
        <div className="tip" style={{ left: tip[0] + "%", top: tip[1] + "%" }}>
          <b>
            {region(hover, lang)} <ArrowUpRight size={16} />
          </b>
          <small>
            {asNumber(countries[hover].projects, lang)} {t.projects}
          </small>
          <small>
            {coverage(hover)} {t.reviews}
          </small>
        </div>
      )}
      <div className="map-controls">
        <button
          aria-label={t.zoomIn}
          title={t.zoomIn}
          disabled={zoom >= 3}
          onClick={() => change(zoom + 0.5)}
        >
          <Plus />
        </button>
        <button
          aria-label={t.zoomOut}
          title={t.zoomOut}
          disabled={zoom <= 1}
          onClick={() => change(zoom - 0.5)}
        >
          <Minus />
        </button>
        {zoom > 1 && (
          <button
            aria-label={t.reset}
            title={t.reset}
            onClick={() => change(1)}
          >
            <Maximize2 />
          </button>
        )}
      </div>
    </div>
  );
}
