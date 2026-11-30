"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { FaCaretLeft, FaCaretRight } from "react-icons/fa6";
import { cn } from "@/lib/utils";

type YearMonth = { year: number; month: number };

type Experience = {
  role: string;
  company: string;
  location: string;
  start: YearMonth;
  /** Omit for ongoing roles. */
  end?: YearMonth;
};

type Arc = {
  exp: Experience;
  color: string;
  /** Month indexes; `end` is exclusive. */
  start: number;
  end: number;
  side: 1 | -1;
  roleLines: string[];
  dates: string;
  labelWidth: number;
  labelHeight: number;
};

const experiences: Experience[] = [
  {
    role: "Jr. Software Engineer",
    company: "Synergy Prep",
    location: "New York, NY",
    start: { year: 2023, month: 6 },
    end: { year: 2025, month: 2 },
  },
  {
    role: "Teaching Assistant",
    company: "Hunter College",
    location: "New York, NY",
    start: { year: 2023, month: 8 },
    end: { year: 2023, month: 12 },
  },
  {
    role: "Lead Software Engineer (Volunteer)",
    company: "Patina Network",
    location: "New York, NY",
    start: { year: 2025, month: 1 },
    end: { year: 2026, month: 1 },
  },
  {
    role: "Software Engineer Intern/Co-op (Summer)",
    company: "Integral Ad Science",
    location: "New York, NY",
    start: { year: 2025, month: 6 },
    end: { year: 2025, month: 8 },
  },
  {
    role: "Software Engineer Intern/Co-op (Fall)",
    company: "Integral Ad Science",
    location: "New York, NY",
    start: { year: 2025, month: 9 },
    end: { year: 2025, month: 12 },
  },
  {
    role: "Software Engineer Intern/Co-op (Spring)",
    company: "Integral Ad Science",
    location: "New York, NY",
    start: { year: 2026, month: 1 },
    end: { year: 2026, month: 5 },
  },
  {
    role: "Lead Platform Engineer (Volunteer)",
    company: "Patina Network",
    location: "New York, NY",
    start: { year: 2026, month: 5 },
  },
  {
    role: "Software Engineer Intern",
    company: "Capital One",
    location: "McLean, VA",
    start: { year: 2026, month: 6 },
    end: { year: 2026, month: 8 },
  },
  {
    role: "Software Engineer Intern/Co-op (Fall)",
    company: "Integral Ad Science",
    location: "New York, NY",
    start: { year: 2026, month: 9 },
  },
];

const MONTHS = [
  "Jan.",
  "Feb.",
  "Mar.",
  "Apr.",
  "May",
  "Jun.",
  "Jul.",
  "Aug.",
  "Sep.",
  "Oct.",
  "Nov.",
  "Dec.",
];

/** Lightened variants of the `--purple`, `--pink`, `--violet` and `--glow-rgb` site colors. */
const COMPANY_COLORS = ["#c084fc", "#f48fb1", "#a78bfa", "#ef2ac9", "#f0abfc"];

const MONTH_WIDTH = 8;
const PADDING_X = 8;
const PADDING_Y = 8;
const AXIS_LABEL_HEIGHT = 28;
const ENDPOINT_GAP = 4;
const MIN_ARC_HEIGHT = 20;
const ARC_CLEARANCE = 10;
const ARC_SAMPLES = 32;
const LABEL_GAP = 6;
const LABEL_PADDING_X = 4;
const LINE_HEIGHT = 15;
const ROLE_FONT_SIZE = 12;
const DETAIL_FONT_SIZE = 11;
const ROLE_MAX_WIDTH = 150;

// SVG text can't wrap or be measured during SSR, so widths are estimated from
// per-character averages for Inter; slightly generous to avoid clipping.
const ROLE_CHAR_WIDTH = 6.4;
const DETAIL_CHAR_WIDTH = 6;

const toMonthIndex = ({ year, month }: YearMonth) => year * 12 + month - 1;

function wrapText(text: string, maxWidth: number, charWidth: number) {
  const lines: string[] = [];
  let line = "";

  for (const word of text.split(" ")) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && candidate.length * charWidth > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  lines.push(line);

  return lines;
}

/**
 * Same-side arcs only avoid each other when one interval nests inside the
 * other or they are disjoint, so partially overlapping roles (and roles sharing
 * an endpoint) are 2-colored onto opposite sides of the axis.
 */
function assignSides(arcs: Arc[]) {
  const conflicts = (a: Arc, b: Arc) =>
    a.start === b.start ||
    a.end === b.end ||
    (a.start < b.start && b.start < a.end && a.end < b.end) ||
    (b.start < a.start && a.start < b.end && b.end < a.end);

  const placed = new Set<Arc>();
  for (const root of arcs) {
    if (placed.has(root)) continue;

    placed.add(root);
    const queue = [root];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const other of arcs) {
        if (!placed.has(other) && conflicts(current, other)) {
          other.side = current.side === 1 ? -1 : 1;
          placed.add(other);
          queue.push(other);
        }
      }
    }
  }
}

function layoutTimeline(timelineEnd: number) {
  const companyColors = new Map<string, string>();
  const arcs: Arc[] = [...experiences]
    .sort((a, b) => toMonthIndex(a.start) - toMonthIndex(b.start))
    .map((exp) => {
      if (!companyColors.has(exp.company)) {
        companyColors.set(
          exp.company,
          COMPANY_COLORS[companyColors.size % COMPANY_COLORS.length],
        );
      }

      const roleLines = wrapText(exp.role, ROLE_MAX_WIDTH, ROLE_CHAR_WIDTH);
      const dates = `${MONTHS[exp.start.month - 1]} ${exp.start.year} – ${
        exp.end ? `${MONTHS[exp.end.month - 1]} ${exp.end.year}` : "Present"
      }`;

      return {
        exp,
        color: companyColors.get(exp.company)!,
        start: toMonthIndex(exp.start),
        end: exp.end ? toMonthIndex(exp.end) + 1 : timelineEnd,
        side: 1,
        roleLines,
        dates,
        labelWidth: Math.max(
          ...roleLines.map((line) => line.length * ROLE_CHAR_WIDTH),
          exp.company.length * DETAIL_CHAR_WIDTH,
          dates.length * DETAIL_CHAR_WIDTH,
        ),
        labelHeight: (roleLines.length + 2) * LINE_HEIGHT,
      };
    });

  assignSides(arcs);

  // Time is scaled piecewise between role boundaries: proportional to months,
  // but stretched wherever a role is too short to fit its label under its arc.
  const breakpoints = [
    ...new Set(arcs.flatMap((arc) => [arc.start, arc.end])),
  ].sort((a, b) => a - b);
  const segmentWidths = breakpoints
    .slice(1)
    .map((month, i) => (month - breakpoints[i]) * MONTH_WIDTH);

  const shortestFirst = [...arcs].sort(
    (a, b) => a.end - a.start - (b.end - b.start),
  );
  for (const arc of shortestFirst) {
    const first = breakpoints.indexOf(arc.start);
    const last = breakpoints.indexOf(arc.end);
    const width = segmentWidths
      .slice(first, last)
      .reduce((sum, w) => sum + w, 0);
    const required = arc.labelWidth + 2 * (LABEL_PADDING_X + ENDPOINT_GAP);

    if (width < required) {
      for (let i = first; i < last; i++) {
        segmentWidths[i] *= required / width;
      }
    }
  }

  const segmentOffsets = segmentWidths.map(
    (_, i) =>
      PADDING_X + segmentWidths.slice(0, i).reduce((sum, w) => sum + w, 0),
  );
  const toX = (month: number) => {
    const i = Math.max(
      0,
      Math.min(
        breakpoints.findLastIndex((bp) => bp <= month),
        segmentWidths.length - 1,
      ),
    );
    return (
      segmentOffsets[i] +
      ((month - breakpoints[i]) / (breakpoints[i + 1] - breakpoints[i])) *
        segmentWidths[i]
    );
  };

  // Each arc must rise high enough that every arc nested under it, plus that
  // arc's label, stays inside its ellipse. An ellipse spanning [x1, x2] with
  // radii (rx, ry) is at height ry * sqrt((x - x1)(x2 - x)) / rx at x, so each
  // obstacle point gives a lower bound on ry. The outer ellipse is concave, so
  // a label box only needs its top corners checked; inner arcs are sampled.
  const shapes = new Map<
    Arc,
    { x1: number; x2: number; rx: number; ry: number }
  >();
  for (const arc of shortestFirst) {
    const x1 = toX(arc.start) + ENDPOINT_GAP;
    const x2 = toX(arc.end) - ENDPOINT_GAP;
    const rx = (x2 - x1) / 2;
    let ry = Math.max(MIN_ARC_HEIGHT, rx * 0.3);

    for (const [inner, shape] of shapes) {
      if (
        inner.side !== arc.side ||
        inner.start < arc.start ||
        inner.end > arc.end
      ) {
        continue;
      }

      const center = (shape.x1 + shape.x2) / 2;
      const labelTop = shape.ry + LABEL_GAP + inner.labelHeight;
      const obstacles = [
        { x: center - inner.labelWidth / 2, height: labelTop },
        { x: center + inner.labelWidth / 2, height: labelTop },
        ...Array.from({ length: ARC_SAMPLES + 1 }, (_, i) => {
          const x = shape.x1 + ((shape.x2 - shape.x1) * i) / ARC_SAMPLES;
          return {
            x,
            height:
              (shape.ry * Math.sqrt((x - shape.x1) * (shape.x2 - x))) /
              shape.rx,
          };
        }),
      ];
      for (const { x, height } of obstacles) {
        const span = Math.max((x - x1) * (x2 - x), 1);
        ry = Math.max(ry, ((height + ARC_CLEARANCE) * rx) / Math.sqrt(span));
      }
    }

    shapes.set(arc, { x1, x2, rx, ry });
  }

  const extent = (side: 1 | -1) =>
    Math.max(
      0,
      ...arcs
        .filter((arc) => arc.side === side)
        .map((arc) => shapes.get(arc)!.ry + LABEL_GAP + arc.labelHeight),
    );
  const axisY = PADDING_Y + extent(1);

  const yearStarts: number[] = [];
  for (let month = breakpoints[0] + 1; month < timelineEnd; month++) {
    if (month % 12 === 0) yearStarts.push(month);
  }

  return {
    arcs: arcs.map((arc) => ({ ...arc, ...shapes.get(arc)! })),
    axisY,
    width: segmentOffsets.at(-1)! + segmentWidths.at(-1)! + PADDING_X,
    height: axisY + extent(-1) + AXIS_LABEL_HEIGHT,
    years: yearStarts.map((month) => ({ year: month / 12, x: toX(month) })),
  };
}

export default function Experience() {
  const [active, setActive] = useState<Experience | null>(null);
  const [scrollEdge, setScrollEdge] = useState<"start" | "end" | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    // 1px tolerance: scrollLeft can be fractional on high-DPI screens.
    const updateScrollEdge = () => {
      const maxScroll = container.scrollWidth - container.clientWidth;
      if (maxScroll <= 0) setScrollEdge(null);
      else if (container.scrollLeft <= 1) setScrollEdge("start");
      else if (container.scrollLeft >= maxScroll - 1) setScrollEdge("end");
      else setScrollEdge(null);
    };

    container.scrollLeft = container.scrollWidth;
    updateScrollEdge();
    container.addEventListener("scroll", updateScrollEdge);
    window.addEventListener("resize", updateScrollEdge);

    return () => {
      container.removeEventListener("scroll", updateScrollEdge);
      window.removeEventListener("resize", updateScrollEdge);
    };
  }, []);

  const now = new Date();
  const { arcs, axisY, width, height, years } = layoutTimeline(
    now.getFullYear() * 12 + now.getMonth() + 1,
  );

  return (
    <div
      id="experience"
      className="w-full flex flex-col items-center my-24 px-4"
    >
      <h2 className="mb-10 text-2xl font-semibold md:text-3xl">Experience</h2>
      <div className="relative w-full max-w-6xl">
        <div ref={scrollRef} className="overflow-x-auto">
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            className="mx-auto"
            role="img"
            aria-label="Timeline of work experience"
          >
            {years.map(({ year, x }) => (
              <g key={year} className="text-gray-500">
                <line
                  x1={x}
                  x2={x}
                  y1={PADDING_Y}
                  y2={height - AXIS_LABEL_HEIGHT}
                  stroke="currentColor"
                  strokeOpacity={0.5}
                  strokeDasharray="2 4"
                />
                <text
                  x={x}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize={12}
                  fill="currentColor"
                >
                  {year}
                </text>
              </g>
            ))}

            <line
              x1={PADDING_X}
              x2={width - PADDING_X}
              y1={axisY}
              y2={axisY}
              className="stroke-gray-700"
            />

            {arcs.map((arc) => {
              const { exp, side, x1, x2, rx, ry } = arc;
              const path = `M ${x1} ${axisY} A ${rx} ${ry} 0 0 ${side === 1 ? 1 : 0} ${x2} ${axisY}`;
              const labelTop =
                side === 1
                  ? axisY - ry - LABEL_GAP - arc.labelHeight
                  : axisY + ry + LABEL_GAP;
              const lineY = (line: number) =>
                labelTop + (line + 1) * LINE_HEIGHT - 4;

              return (
                <g
                  key={`${exp.company}-${exp.role}-${arc.start}`}
                  onMouseEnter={() => setActive(exp)}
                  onMouseLeave={() => setActive(null)}
                  className="cursor-default transition-opacity"
                  opacity={active !== null && active !== exp ? 0.2 : 1}
                >
                  <title>{`${exp.role} — ${exp.company}, ${exp.location}`}</title>
                  <path
                    d={path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={12}
                  />
                  <path
                    d={path}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={active === exp ? 3 : 2}
                    strokeLinecap="round"
                  />
                  <circle cx={x1} cy={axisY} r={2.5} fill={arc.color} />
                  {exp.end && (
                    <circle cx={x2} cy={axisY} r={2.5} fill={arc.color} />
                  )}

                  <text x={(x1 + x2) / 2} textAnchor="middle">
                    {arc.roleLines.map((line, i) => (
                      <tspan
                        key={line}
                        x={(x1 + x2) / 2}
                        y={lineY(i)}
                        fontSize={ROLE_FONT_SIZE}
                        fontWeight={600}
                        fill="rgb(240, 240, 240)"
                      >
                        {line}
                      </tspan>
                    ))}
                    <tspan
                      x={(x1 + x2) / 2}
                      y={lineY(arc.roleLines.length)}
                      fontSize={DETAIL_FONT_SIZE}
                      fontStyle="italic"
                      fill={arc.color}
                    >
                      {exp.company}
                    </tspan>
                    <tspan
                      x={(x1 + x2) / 2}
                      y={lineY(arc.roleLines.length + 1)}
                      fontSize={DETAIL_FONT_SIZE}
                      className="fill-gray-400"
                    >
                      {arc.dates}
                    </tspan>
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        {scrollEdge !== null && (
          <motion.div
            key={scrollEdge}
            className={cn(
              "pointer-events-none absolute inset-y-0 flex items-center text-xl",
              scrollEdge === "end" ? "left-0" : "right-0",
            )}
            animate={{
              x: scrollEdge === "end" ? [0, 10, 0, -20, 0] : [0, -10, 0, 20, 0],
            }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          >
            {scrollEdge === "end" ? <FaCaretLeft /> : <FaCaretRight />}
          </motion.div>
        )}
      </div>
    </div>
  );
}
