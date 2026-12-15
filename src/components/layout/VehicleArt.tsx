import type { ReactNode } from "react";
import { Link } from "react-router";
import { ROUTES } from "@/config/routes";
import s from "./VehicleArt.module.css";

export type VehicleKind = "bus" | "train" | "car" | "jet";

/** Picture heroes: the user's navy airliner, bullet train and coach, each a full-width picture with the live form on its body. */
const PICTURE: Partial<Record<VehicleKind, { className: string; src: string }>> = {
  jet: { className: `${s.jet} ${s.plane}`, src: "/images/flights/hero.webp" },
  train: { className: `${s.jet} ${s.rail}`, src: "/images/trains/hero.webp" },
  bus: { className: `${s.jet} ${s.coach}`, src: "/images/buses/hero.webp" },
};

/**
 * The search card drawn on the vehicle. Flights, trains and buses use a full-width picture of the vehicle
 * whose body holds the search bar; the cab page uses a drawn sedan. Every field has a matching
 * `<Pane name>` in the form; VehicleArt.module.css positions each pane as a percentage of the picture,
 * so fields stay on the body at any size. Below 1280px the vehicle is dropped and the form is a plain glass card.
 */
export function VehicleArt({
  kind,
  children,
}: {
  kind: VehicleKind;
  children: ReactNode;
}) {
  const picture = PICTURE[kind];
  return (
    <div className={`${s.art} ${picture ? picture.className : s[kind]}`} data-art={kind}>
      <div className={s.svg} aria-hidden>
        {kind === "jet" ? (
          <JetPicture />
        ) : picture ? (
          <img src={picture.src} alt="" fetchPriority="high" />
        ) : (
          <CarArt />
        )}
      </div>
      <div className={s.ui}>{children}</div>
      {kind === "jet" && <JetTow />}
    </div>
  );
}

/** Flashing lights on the airliner: picture px on the 1672 x 941 hero picture, measured on the plane. */
const JET_LIGHTS = [
  { x: 1178, y: 249, tone: "green", delay: 0 }, // far wingtip
  { x: 1380, y: 737, tone: "red", delay: 0.35 }, // near wingtip
  { x: 640, y: 398, tone: "red", delay: 0.7 }, // beacon on top of the fuselage
  { x: 1604, y: 250, tone: "white", delay: 0.2 }, // top of the tail fin
  { x: 1659, y: 491, tone: "white", delay: 1.05 }, // tail cone
] as const;

/** An offer card towed on two ropes tied under the middle of the airliner, just behind the wing (outside the aria-hidden picture so it is a real link). */
function JetTow() {
  return (
    <div
      className={s.tow}
      style={{ left: `${(1100 / 1672) * 100}%`, top: `${(581 / 941) * 100}%` }}
    >
      {/* the knot is at (0, 0) on the belly; the ropes trail back to the card's top corners */}
      <svg className={s.rope} viewBox="0 0 480 60" aria-hidden>
        <path d="M0 0 C 110 34, 250 40, 340 28" />
        <path d="M0 0 C 150 16, 360 18, 464 28" />
        <circle cx="0" cy="0" r="3.4" />
      </svg>
      <Link
        className={s.towCard}
        to={ROUTES.offers}
        aria-label="Flat ₹800 off domestic flights with code FLYHIGH — see offers"
      >
        <small>Offer</small>
        <strong>₹800 off</strong>
        <em>Domestic flights</em>
        <b>FLYHIGH</b>
      </Link>
    </div>
  );
}

/** The hero picture with small, fast-flashing strobes laid on the plane. */
function JetPicture() {
  return (
    <>
      <img src={PICTURE.jet?.src} alt="" fetchPriority="high" />
      {JET_LIGHTS.map((l) => (
        <span
          key={`${l.x}-${l.y}`}
          className={s.light}
          data-tone={l.tone}
          style={{
            left: `${(l.x / 1672) * 100}%`,
            top: `${(l.y / 941) * 100}%`,
            animationDelay: `${l.delay}s`,
          }}
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- shared bits */

function Defs({ id }: { id: string }) {
  return (
    <defs>
      {/* glossy navy paint */}
      <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4a78ff" />
        <stop offset=".14" stopColor="#2548d6" />
        <stop offset=".55" stopColor="#12288f" />
        <stop offset="1" stopColor="#070f45" />
      </linearGradient>
      <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#0a1a55" />
        <stop offset=".6" stopColor="#1c3aa6" />
        <stop offset="1" stopColor="#4d7bef" />
      </linearGradient>
      <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".36" />
        <stop offset=".2" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <radialGradient id={`${id}-rim`} cx=".4" cy=".35" r=".8">
        <stop offset="0" stopColor="#eef3ff" />
        <stop offset=".6" stopColor="#8b99b8" />
        <stop offset="1" stopColor="#4a5675" />
      </radialGradient>
      <filter id={`${id}-glow`} x="-5%" y="-40%" width="110%" height="180%">
        <feGaussianBlur stdDeviation="3.5" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id={`${id}-blur`} x="-10%" y="-200%" width="120%" height="500%">
        <feGaussianBlur stdDeviation="10" />
      </filter>
    </defs>
  );
}

/** A glowing light-blue accent line along the bodywork. */
function Swoosh({ id, d, w = 3 }: { id: string; d: string; w?: number }) {
  return (
    <path
      d={d}
      fill="none"
      stroke="#b6d1ff"
      strokeWidth={w}
      strokeLinecap="round"
      filter={`url(#${id}-glow)`}
    />
  );
}

function Wheel({
  id,
  cx,
  cy,
  r,
}: {
  id: string;
  cx: number;
  cy: number;
  r: number;
}) {
  const spokes = Array.from({ length: 10 }, (_, i) => {
    const t = (i * 36 * Math.PI) / 180;
    return (
      <line
        key={i}
        x1={cx + Math.cos(t) * r * 0.2}
        y1={cy + Math.sin(t) * r * 0.2}
        x2={cx + Math.cos(t) * r * 0.6}
        y2={cy + Math.sin(t) * r * 0.6}
        stroke="#2a3558"
        strokeWidth={r * 0.07}
      />
    );
  });
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#06080f" />
      <circle cx={cx} cy={cy} r={r * 0.88} fill="#151b2c" />
      <circle cx={cx} cy={cy} r={r * 0.62} fill={`url(#${id}-rim)`} />
      {spokes}
      <circle cx={cx} cy={cy} r={r * 0.2} fill="#0a0f22" />
    </g>
  );
}

/** Wheel arch: a dark half-disc cut into the lower body. */
function Arch({ cx, y, r }: { cx: number; y: number; r: number }) {
  return (
    <path
      d={`M ${cx - r} ${y} A ${r} ${r} 0 0 1 ${cx + r} ${y} Z`}
      fill="#040715"
    />
  );
}

const RIM = { stroke: "#cfe0ff", strokeOpacity: 0.3, strokeWidth: 2 };

/* ------------------------------------------------------------------------ car */

const CAR_BODY =
  "M 30 300 Q 22 250 70 232 L 250 190 Q 330 100 460 70 L 620 62 Q 760 70 850 150 L 930 195 Q 975 215 975 270 L 972 330 Q 968 350 940 350 L 60 350 Q 32 350 30 320 Z";

function CarArt() {
  const id = "car";
  return (
    <svg viewBox="0 0 1000 420" role="presentation" focusable="false">
      <Defs id={id} />
      <clipPath id="car-clip">
        <path d={CAR_BODY} />
      </clipPath>
      <ellipse
        cx="500"
        cy="414"
        rx="480"
        ry="8"
        fill="#02040f"
        opacity=".6"
        filter={`url(#${id}-blur)`}
      />

      <path d={CAR_BODY} fill={`url(#${id}-body)`} />
      <g clipPath="url(#car-clip)">
        <rect
          x="20"
          y="62"
          width="960"
          height="130"
          fill={`url(#${id}-shine)`}
        />
        <rect
          x="20"
          y="322"
          width="960"
          height="34"
          fill="#050c3a"
          opacity=".55"
        />
      </g>
      <path d={CAR_BODY} fill="none" {...RIM} />

      {/* greenhouse glass, door shut lines, mirror */}
      <path
        d="M 300 190 L 394 100 Q 430 80 470 78 L 598 74 L 598 190 Z"
        fill={`url(#${id}-glass)`}
        stroke="#cfe0ff"
        strokeOpacity=".3"
        strokeWidth="2"
      />
      <path
        d="M 614 74 L 690 78 Q 770 100 826 190 L 614 190 Z"
        fill={`url(#${id}-glass)`}
        stroke="#cfe0ff"
        strokeOpacity=".3"
        strokeWidth="2"
      />
      <path
        d="M 430 190 L 470 110 L 500 106 L 462 190 Z"
        fill="#fff"
        opacity=".1"
      />
      {[430, 606].map((x) => (
        <path
          key={x}
          d={`M ${x} 192 L ${x} 336`}
          stroke="#050c3a"
          strokeOpacity=".7"
          strokeWidth="3"
        />
      ))}
      <path
        d="M 300 198 L 350 190 Q 366 196 358 210 L 306 212 Z"
        fill="#2a4fe0"
        stroke="#cfe0ff"
        strokeOpacity=".4"
      />

      {/* lamps */}
      <path
        d="M 44 258 Q 100 240 170 250 L 170 262 Q 100 262 52 276 Z"
        fill="#dbeaff"
        filter={`url(#${id}-glow)`}
      />
      <path
        d="M 944 226 L 974 240 L 944 252 Z"
        fill="#8fb3ff"
        filter={`url(#${id}-glow)`}
      />

      <Swoosh id={id} d="M 50 304 C 300 278 700 262 952 292" />
      <Swoosh id={id} d="M 120 336 C 400 346 700 346 900 334" w={2.5} />

      {[250, 770].map((cx) => (
        <Arch key={cx} cx={cx} y={350} r={84} />
      ))}
      {[250, 770].map((cx) => (
        <Wheel key={cx} id={id} cx={cx} cy={350} r={70} />
      ))}
    </svg>
  );
}
