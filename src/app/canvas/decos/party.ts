import { type DecoCategory, type Pt, d, sparkle, bs, brush, dot, blob } from "./parts";

const W = "#ffffff";
const f = (n: number) => n.toFixed(1);
const poly = (p: Pt[]) => p.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");
const lerp = (p: Pt, q: Pt, t: number): Pt => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const op = (o: number) => (o < 1 ? ` opacity="${o}"` : "");
const glow = (x: number, y: number, r: number, c: string, o = 1) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"${op(o)}/>`;
const line = (x1: number, y1: number, x2: number, y2: number, c: string, sw: number, o = 1, extra = "") =>
  `<path d="M${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"${op(o)} ${extra}/>`;
const g = (x: number, y: number, rot: number, inner: string, s = 1) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot})${s !== 1 ? ` scale(${s})` : ""}">${inner}</g>`;

// Estrella pequeña facetada (para guirnaldas y confeti)
const sPts = (cx: number, cy: number, R: number, r: number, n: number, rot = 0): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const t = (Math.PI * i) / n - Math.PI / 2 + (rot * Math.PI) / 180;
    const k = i % 2 ? r : R;
    return [cx + Math.cos(t) * k, cy + Math.sin(t) * k];
  });
const fStar = (cx: number, cy: number, R: number, c: string, a: string, rot = 0, facet = 0.45, sh = 0) => {
  const p = sPts(cx, cy, R, R * 0.44, 5, rot);
  const e = (col: string) => ` stroke="${col}" stroke-width="${f(R * 0.12)}" stroke-linejoin="round"`;
  return (sh ? `<polygon points="${poly(p.map(([x, y]) => [x + R * sh, y + R * sh] as Pt))}" fill="${a}"${e(a)}/>` : "") +
    `<polygon points="${poly(p)}" fill="${c}"${e(c)}/>` +
    (facet ? Array.from({ length: 5 }, (_, i) => `<polygon points="${poly([[cx, cy], p[2 * i], p[2 * i + 1]])}" fill="${a}" opacity="${facet}"/>`).join("") : "");
};

// Piezas de confeti (dibujadas en el origen, se colocan con g())
const cRect = (col: string) => `<rect x="-7" y="-15" width="14" height="30" rx="3" fill="${col}"/><rect x="-7" y="-15" width="7" height="30" rx="3" fill="${W}" opacity="0.28"/>`;
const cCurl = (col: string, s = 1) => bs(`M${-30 * s} 0 C${-22 * s} ${-16 * s} ${-10 * s} ${-16 * s} ${-6 * s} 0 C${-2 * s} ${16 * s} ${10 * s} ${16 * s} ${14 * s} 0 C${18 * s} ${-16 * s} ${28 * s} ${-14 * s} ${32 * s} 0`, 7 * s, col, 0.5, 0.5);
const cDot = (col: string, r = 9) => glow(0, 0, r, col) + glow(-r * 0.35, -r * 0.35, r * 0.32, W, 0.55);
const cTri = (col: string) => `<path d="M0 -12 L11 8 L-11 8Z" fill="${col}" stroke="${col}" stroke-width="3" stroke-linejoin="round"/><path d="M0 -12 L11 8 L0 8Z" fill="${W}" opacity="0.25"/>`;

// Globo en forma de gota, centrado en el origen
const balloonPath = (rx: number, ry: number) =>
  `M0 ${-ry} C${rx * 0.56} ${-ry} ${rx} ${-ry * 0.5} ${rx} ${-ry * 0.06} C${rx} ${ry * 0.44} ${rx * 0.42} ${ry * 0.86} 0 ${ry} C${-rx * 0.42} ${ry * 0.86} ${-rx} ${ry * 0.44} ${-rx} ${-ry * 0.06} C${-rx} ${-ry * 0.5} ${-rx * 0.56} ${-ry} 0 ${-ry}Z`;
const balloon = (x: number, y: number, rx: number, ry: number, col: string, rim: string, dots = "") =>
  g(x, y, 0,
    `<path d="${balloonPath(rx, ry)}" fill="${rim}"/><path d="M-8 ${ry + 11} L0 ${ry - 3} L8 ${ry + 11}Z" fill="${col}" stroke="${col}" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="${balloonPath(rx * 0.93, ry * 0.94)}" fill="${col}" transform="translate(${-rx * 0.05} ${-ry * 0.05})"/>` + dots +
    `<ellipse cx="${f(-rx * 0.42)}" cy="${f(-ry * 0.42)}" rx="${f(rx * 0.12)}" ry="${f(ry * 0.27)}" fill="${W}" opacity="0.55" transform="rotate(32 ${f(-rx * 0.42)} ${f(-ry * 0.42)})"/>` +
    glow(-rx * 0.62, -ry * 0.02, rx * 0.06, W, 0.55));

// Fuego artificial: rayos que engordan hacia fuera, puntas con bolitas y destellos
const burst = (cx: number, cy: number, r: number, c: string, a: string, n = 14) =>
  glow(cx, cy, r * 0.32, a, 0.22) +
  Array.from({ length: n }, (_, i) => {
    const t = (Math.PI * 2 * i) / n - Math.PI / 2, cs = Math.cos(t), sn = Math.sin(t), long = i % 2 === 0;
    const r0 = r * (long ? 0.26 : 0.34), r1 = r * (long ? 1 : 0.72), tip = r1 + r * 0.13;
    return bs(`M${f(cx + cs * r0)} ${f(cy + sn * r0)} L${f(cx + cs * r1)} ${f(cy + sn * r1)}`, r * (long ? 0.09 : 0.065), long ? c : a, 0.15, 0.85) +
      (long ? glow(cx + cs * tip, cy + sn * tip, r * 0.045, c) : sparkle(cx + cs * tip, cy + sn * tip, r * 0.08, a)) +
      glow(cx + Math.cos(t + Math.PI / n) * r * 0.55, cy + Math.sin(t + Math.PI / n) * r * 0.55, r * 0.025, a);
  }).join("") + glow(cx, cy, r * 0.07, c) + glow(cx, cy, r * 0.035, W, 0.85);

export const party: DecoCategory = { id: "party", it: "Feste", es: "Fiestas", items: [
    d("confetti", 400, 300, (c, a) => {
      const P: [number, number, number, string, number][] = [
        [40, 40, 20, "r", 0], [120, 70, 40, "c", 1], [210, 30, 80, "d", 0], [300, 60, 20, "r", 1], [366, 122, 60, "t", 0], [70, 150, 110, "d", 1],
        [176, 166, -20, "s", 0], [260, 162, 140, "r", 0], [336, 240, 90, "c", 0], [100, 252, 10, "r", 1], [214, 252, 70, "t", 1], [32, 232, 120, "d", 0],
        [356, 30, -30, "s", 1], [168, 104, 30, "r", 1], [280, 112, 0, "d", 0], [130, 200, -60, "t", 0], [250, 214, 30, "s", 1], [56, 92, -40, "t", 1],
        [380, 186, 70, "r", 1], [154, 282, 120, "d", 1], [290, 286, 0, "r", 0],
      ];
      return P.map(([x, y, r, t, k]) => {
        const col = k ? a : c;
        if (t === "r") return g(x, y, r, cRect(col));
        if (t === "c") return g(x, y, r, cCurl(col));
        if (t === "d") return g(x, y, 0, cDot(col));
        if (t === "t") return g(x, y, r, cTri(col));
        return fStar(x, y, 13, col, k ? c : a, r, k ? 0.25 : 0.45);
      }).join("") + [[90, 20], [244, 92], [330, 160], [196, 206], [22, 180], [380, 270], [240, 20]].map(([x, y], i) => dot(x, y, 3.5, i % 2 ? c : a)).join("");
    }),
    d("bunting", 600, 220, (c, a) => {
      const Y = (x: number) => { const t = (x - 10) / 580; return 34 + 140 * t * (1 - t); };
      let s = bs("M10 34 Q300 104 590 34", 5, c, 0.4, 0.4);
      for (let i = 0; i < 8; i++) {
        const x0 = 30 + i * 70, x1 = x0 + 58, k = i % 2;
        const TL: Pt = [x0, Y(x0)], TR: Pt = [x1, Y(x1)], TM = lerp(TL, TR, 0.5), tip: Pt = [x0 + 29, (TL[1] + TR[1]) / 2 + 80];
        const col = k ? a : c, alt = k ? c : a;
        s += `<polygon points="${poly([TL, TR, tip])}" fill="${a}" transform="translate(5 6)" opacity="${k ? 0.5 : 1}"/>`;
        s += `<polygon points="${poly([TL, TR, tip])}" fill="${col}" stroke="${col}" stroke-width="3" stroke-linejoin="round"/>`;
        s += `<polygon points="${poly([TM, TR, tip])}" fill="${alt}" opacity="${k ? 0.18 : 0.3}"/>`;
        const ctr: Pt = [(TL[0] + TR[0] + tip[0]) / 3, (TL[1] + TR[1] + tip[1]) / 3];
        const pat = i % 4;
        if (pat === 0) s += [lerp(ctr, TL, 0.35), lerp(ctr, TR, 0.35), lerp(ctr, tip, 0.45)].map(([x, y]) => dot(+f(x), +f(y), 5, alt)).join("") + dot(+f(ctr[0]), +f(ctr[1]), 3, W);
        else if (pat === 1) s += `<polygon points="${poly([TL, TR, tip].map((p) => lerp(ctr, p, 0.68)))}" fill="none" stroke="${alt}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 8"/>`;
        else if (pat === 2) s += [0.22, 0.44].map((t) => { const p = lerp(TL, tip, t), q = lerp(TR, tip, t), p1 = lerp(p, q, 0.12), q1 = lerp(p, q, 0.88); return line(p1[0], p1[1], q1[0], q1[1], alt, 6, 0.85); }).join("");
        else s += fStar(ctr[0], ctr[1] - 2, 11, alt, col, 0, 0);
        s += dot(+f(TL[0]), +f(TL[1]), 4, c) + dot(+f(TR[0]), +f(TR[1]), 4, c);
        if (i < 7) { const mx = x1 + 6; s += line(mx, Y(mx), mx, Y(mx) + 12, c, 2) + glow(mx, Y(mx) + 16, 5, a); }
      }
      return s + dot(10, 34, 6, c) + dot(590, 34, 6, c);
    }),
    d("balloons", 320, 420, (c, a) =>
      bs("M100 222 C88 268 150 300 160 376", 3.5, c, 1, 1) + bs("M215 200 C232 260 172 296 162 376", 3.5, c, 1, 1) + bs("M165 272 C148 312 182 340 161 376", 3.5, c, 1, 1) +
      balloon(100, 130, 66, 80, c, a) + balloon(215, 112, 62, 76, a, c) +
      balloon(165, 195, 54, 66, c, a, [[-22, -30], [12, -38], [-30, 4], [6, -6], [28, -14], [-12, 30], [20, 22]].map(([x, y]) => glow(x, y, 5.5, a, 0.7)).join("")) +
      `<path d="M161 378 C138 352 126 390 161 378Z M161 378 C184 352 196 390 161 378Z" fill="${a}" stroke="${a}" stroke-width="3" stroke-linejoin="round"/>` +
      bs("M158 380 C150 392 146 400 140 410", 5, a, 0.8, 0.3) + bs("M164 380 C172 392 176 400 184 408", 5, a, 0.8, 0.3) + glow(161, 378, 6, c) +
      sparkle(292, 36, 15, a) + sparkle(28, 250, 11, a) + sparkle(292, 250, 8, c) + dot(30, 40, 4, c) + dot(268, 300, 4, a) + dot(44, 310, 3.5, c) + dot(300, 190, 3.5, a)),
    d("gift", 300, 300, (c, a) => {
      const loopL = `<path d="M145 92 C110 28 44 46 74 86 C88 102 120 100 145 92Z" fill="${a}" stroke="${a}" stroke-width="3" stroke-linejoin="round"/><path d="M145 92 C118 58 82 62 90 82 C98 94 122 95 145 92Z" fill="${c}" opacity="0.28"/>` +
        bs("M84 64 C96 54 112 56 124 66", 4, W, 0.2, 0.2, 0.5);
      return `<rect x="50" y="140" width="210" height="150" rx="8" fill="${a}" opacity="0.5"/>` +
        `<rect x="40" y="130" width="210" height="150" rx="8" fill="${c}"/>` +
        `<path d="M196 130 H242 Q250 130 250 138 V272 Q250 280 242 280 H196Z" fill="${a}" opacity="0.25"/>` +
        [[64, 166], [100, 196], [64, 230], [100, 262], [190, 168], [226, 200], [190, 236], [226, 262], [82, 150]].map(([x, y]) => glow(x, y, 6, a, 0.7)).join("") +
        `<rect x="40" y="136" width="210" height="10" fill="${a}" opacity="0.35"/>` +
        `<rect x="130" y="130" width="30" height="150" fill="${a}"/><rect x="152" y="130" width="8" height="150" fill="${c}" opacity="0.15"/>` + line(137, 150, 137, 268, W, 3, 0.5) +
        `<rect x="26" y="92" width="238" height="46" rx="8" fill="${c}"/><path d="M210 92 H256 Q264 92 264 100 V130 Q264 138 256 138 H210Z" fill="${a}" opacity="0.25"/>` +
        `<rect x="128" y="92" width="34" height="46" fill="${a}"/><rect x="154" y="92" width="8" height="46" fill="${c}" opacity="0.15"/>` +
        bs("M40 102 L112 102", 5, W, 0.3, 0.3, 0.45) +
        `<path d="M140 96 C128 112 112 126 98 146 L112 142 L114 158 C126 136 138 116 150 100Z M150 96 C162 112 178 126 192 146 L178 142 L176 158 C164 136 152 116 140 100Z" fill="${a}" stroke="${a}" stroke-width="2" stroke-linejoin="round"/>` +
        `<path d="M150 100 C162 116 172 128 186 144 L178 142 L176 158 C164 136 152 116 146 104Z" fill="${c}" opacity="0.18"/>` +
        loopL + `<g transform="translate(290 0) scale(-1 1)">${loopL}</g>` +
        `<ellipse cx="145" cy="92" rx="17" ry="14" fill="${a}"/><path d="M128 94 Q145 110 162 94 Q160 104 145 106 Q130 104 128 94Z" fill="${c}" opacity="0.22"/>` + glow(139, 86, 4, W, 0.6) +
        sparkle(274, 50, 16, a) + sparkle(22, 62, 10, a) + dot(262, 18, 4, c) + dot(30, 30, 3.5, c) + dot(280, 96, 3.5, a);
    }),
    d("cheers", 300, 300, (c, a) => {
      const bowl = "M-25 0 H25 C25 52 19 98 0 110 C-19 98 -25 52 -25 0Z";
      const glass = (k: number) =>
        `<path d="M-23 28 H23 C22 62 17 96 0 106 C-17 96 -22 62 -23 28Z" fill="${a}" opacity="0.85"/>` +
        `<ellipse cx="0" cy="28" rx="23" ry="4" fill="${W}" opacity="0.4"/>` +
        [[-7, 62, 3], [7, 80, 2.5], [-2, 94, 2], [9, 50, 2], [-10, 44, 1.6]].map(([x, y, r]) => glow(x, y, r, W, 0.8)).join("") +
        `<path d="${bowl}" fill="${W}" opacity="0.12"/><path d="${bowl}" fill="none" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>` +
        bs("M-15 10 C-16 40 -13 68 -6 88", 5, W, 0.2, 0.3, 0.65) +
        line(0, 110, 0, 188, c, 6) + `<ellipse cx="0" cy="192" rx="28" ry="7" fill="${c}"/><ellipse cx="${-k * 4}" cy="190" rx="14" ry="2.5" fill="${W}" opacity="0.35"/>`;
      return g(118, 72, 14, glass(1)) + g(182, 72, -14, glass(-1)) +
        [[-60, 24], [-30, 22], [0, 20], [30, 22], [60, 24]].map(([t, r]) => { const rad = ((t - 90) * Math.PI) / 180; return bs(`M${f(150 + Math.cos(rad) * 22)} ${f(44 + Math.sin(rad) * 22)} L${f(150 + Math.cos(rad) * (22 + r))} ${f(44 + Math.sin(rad) * (22 + r))}`, 6, a, 0.3, 0.8); }).join("") +
        sparkle(150, 46, 14, c) + glow(112, 34, 4, a) + glow(190, 30, 3.5, a) + glow(104, 14, 3, c) + glow(198, 10, 3, c) +
        sparkle(36, 64, 11, a) + sparkle(268, 120, 10, a) + dot(262, 60, 4, c) + dot(40, 132, 3.5, c) + dot(270, 200, 3.5, a);
    }),
    d("candle-cake", 300, 320, (c, a) => {
      const edge = (x: number) => 170 + 18 * Math.sqrt(Math.max(0, 1 - ((x - 150) / 98) ** 2));
      const candle = (x: number, top: number) =>
        glow(x, top - 18, 22, a, 0.22) +
        `<rect x="${x - 7}" y="${top}" width="14" height="${176 - top}" rx="4" fill="${c}"/>` +
        `<path d="M${x} ${top + 4} V${172}" stroke="${a}" stroke-width="14" stroke-dasharray="5 9" fill="none"/>` + line(x - 3, top + 6, x - 3, 166, W, 2.5, 0.45) +
        line(x, top, x, top - 6, c, 2.5) +
        `<path d="M${x} ${top - 38} C${x + 13} ${top - 22} ${x + 11} ${top - 7} ${x} ${top - 5} C${x - 11} ${top - 7} ${x - 13} ${top - 22} ${x} ${top - 38}Z" fill="${a}"/>` +
        `<path d="M${x} ${top - 26} C${x + 6} ${top - 18} ${x + 5} ${top - 10} ${x} ${top - 9} C${x - 5} ${top - 10} ${x - 6} ${top - 18} ${x} ${top - 26}Z" fill="${W}" opacity="0.85"/>`;
      return `<ellipse cx="150" cy="290" rx="122" ry="14" fill="${c}" opacity="0.3"/><ellipse cx="150" cy="282" rx="130" ry="18" fill="${a}"/><ellipse cx="150" cy="279" rx="116" ry="11" fill="${W}" opacity="0.25"/>` +
        `<path d="M52 170 V262 A98 18 0 0 0 248 262 V170Z" fill="${c}"/>` +
        `<path d="M52 214 A98 18 0 0 0 248 214 V228 A98 18 0 0 1 52 228Z" fill="${a}" opacity="0.6"/>` +
        `<path d="M206 170 V275 A98 18 0 0 0 248 262 V170Z" fill="${a}" opacity="0.18"/>` + `<rect x="62" y="196" width="9" height="66" rx="4.5" fill="${W}" opacity="0.25"/>` +
        `<path d="M52 170 A98 18 0 0 0 248 170 V180 A98 18 0 0 1 52 180Z" fill="${a}"/>` +
        [[70, 22], [96, 36], [128, 18], [160, 42], [192, 26], [224, 32]].map(([x, l]) => `<rect x="${x - 7}" y="${f(edge(x) - 4)}" width="14" height="${l + 4}" rx="7" fill="${a}"/>` + glow(x - 2.5, edge(x) + l - 4, 2.2, W, 0.6)).join("") +
        `<ellipse cx="150" cy="170" rx="98" ry="18" fill="${a}"/>` + bs("M74 166 Q96 156 128 154", 5, W, 0.3, 0.3, 0.5) +
        [[100, 170, 30, 0], [126, 178, -40, 1], [178, 162, 70, 0], [206, 174, 10, 1], [84, 176, -20, 1], [168, 180, 50, 0], [218, 164, -60, 0], [118, 162, 80, 1]].map(([x, y, r, k]) => `<rect x="${x - 2}" y="${y - 5}" width="4" height="10" rx="2" fill="${k ? W : c}" transform="rotate(${r} ${x} ${y})"/>`).join("") +
        candle(112, 112) + candle(150, 96) + candle(188, 112) +
        sparkle(40, 92, 14, a) + sparkle(264, 72, 11, a) + sparkle(268, 150, 7, c) + dot(66, 40, 4, c) + dot(234, 30, 3.5, a) + dot(32, 150, 3.5, c);
    }),
    d("party-hat", 300, 340, (c, a) => {
      const hw = (y: number) => (96 * (y - 52)) / 238;
      const zig = (y: number, amp: number, n: number) => {
        const x0 = 150 - hw(y) + 7, x1 = 150 + hw(y) - 7, pts: string[] = [];
        for (let i = 0; i <= n; i++) pts.push(`${f(x0 + ((x1 - x0) * i) / n)} ${f(y + (i % 2 ? amp : -amp))}`);
        return `<path d="M${pts.join(" L")}" fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
      };
      const dots = (y: number, n: number) => Array.from({ length: n }, (_, i) => glow(150 - hw(y) + ((2 * hw(y)) * (i + 0.5)) / n, y, 5, a)).join("");
      return `<path d="M150 52 L246 290 Q150 322 54 290Z" fill="${a}" opacity="0.5" transform="translate(8 6)"/>` +
        `<path d="M150 52 L246 290 Q150 322 54 290Z" fill="${c}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>` +
        bs("M142 86 L84 258", 8, W, 0.2, 0.4, 0.4) +
        zig(140, 7, 6) + zig(226, 8, 10) + dots(104, 2) + dots(184, 5) + dots(262, 7) +
        `<path d="M150 52 L246 290 Q198 306 150 306Z" fill="${a}" opacity="0.25"/>` +
        bs("M50 290 Q150 326 250 290", 20, a, 0.9, 0.9) + Array.from({ length: 9 }, (_, i) => { const t = (i + 0.5) / 9, x = 50 + 200 * t, y = 290 + 36 * t * (1 - t) * 2 * 0.5 * 2; return glow(x, y, 3.5, c); }).join("") +
        Array.from({ length: 12 }, (_, i) => { const t = (Math.PI * 2 * i) / 12; return bs(`M${f(150 + Math.cos(t) * 16)} ${f(40 + Math.sin(t) * 16)} L${f(150 + Math.cos(t) * 30)} ${f(40 + Math.sin(t) * 30)}`, 7, a, 0.9, 0.4); }).join("") +
        blob(150, 40, 22, [1, 1.08, 0.96, 1.06, 0.98, 1.1, 0.95, 1.04], a) + glow(150, 40, 9, c, 0.25) + glow(143, 33, 4.5, W, 0.6) +
        g(46, 80, 30, cRect(a), 0.8) + g(262, 112, -20, cTri(c), 0.9) + g(36, 200, 0, cDot(c, 6)) + g(270, 230, 60, cRect(c), 0.8) + g(250, 40, 0, cDot(a, 6)) +
        sparkle(84, 24, 11, a) + sparkle(274, 300, 9, a) + dot(24, 290, 4, a) + dot(222, 76, 3.5, c);
    }),
    d("fireworks", 400, 400, (c, a) =>
      burst(150, 150, 112, c, a, 16) + burst(300, 280, 72, a, c, 14) + burst(330, 78, 38, c, a, 10) + burst(78, 326, 34, a, c, 10) +
      sparkle(370, 180, 9, a) + sparkle(200, 360, 8, c) + sparkle(30, 36, 9, a) + dot(240, 40, 4, a) + dot(30, 220, 3.5, c) + dot(200, 300, 3.5, a) + dot(380, 380, 3.5, c)),
    d("bow", 400, 260, (c, a) => {
      const side =
        `<path d="M188 140 C170 180 150 210 134 240 L156 230 L166 250 C180 214 196 178 206 146Z" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>` +
        `<path d="M197 144 C186 180 174 212 162 242 L166 250 C180 214 196 178 206 146Z" fill="${a}" opacity="0.35"/>` +
        `<path d="M200 128 C150 40 50 30 48 110 C46 180 140 172 200 128Z" fill="${c}"/>` +
        `<path d="M200 128 C160 76 92 70 92 112 C92 148 150 150 200 128Z" fill="${a}" opacity="0.45"/>` +
        bs("M70 70 C92 54 124 56 152 76", 7, W, 0.2, 0.3, 0.45) + bs("M100 112 C110 124 140 128 170 124", 4, c, 0.2, 0.2, 0.4);
      const shadow = `<path d="M200 128 C150 40 50 30 48 110 C46 180 140 172 200 128Z" fill="${a}" transform="translate(8 8)"/>`;
      return shadow + `<g transform="translate(400 0) scale(-1 1)">${shadow}</g>` + side + `<g transform="translate(400 0) scale(-1 1)">${side}</g>` +
        `<rect x="176" y="100" width="48" height="58" rx="17" fill="${c}"/><path d="M176 132 H224 V141 Q224 158 207 158 H193 Q176 158 176 141Z" fill="${a}" opacity="0.4"/>` +
        line(188, 108, 186, 150, a, 3, 0.6) + line(212, 108, 214, 150, a, 3, 0.6) + bs("M186 112 Q192 104 204 104", 5, W, 0.3, 0.3, 0.55) +
        sparkle(370, 30, 13, a) + sparkle(30, 226, 10, a) + dot(340, 210, 4, a) + dot(60, 26, 3.5, c) + dot(372, 66, 3, c);
    }),
    d("bottle", 220, 420, (c, a) => {
      const body = "M86 30 H134 V120 C170 150 182 180 182 220 V378 Q182 400 160 400 H60 Q38 400 38 378 V220 C38 180 50 150 86 120Z";
      return `<path d="${body}" fill="${a}" opacity="0.5" transform="translate(9 7)"/><path d="${body}" fill="${c}"/>` +
        `<path d="M156 146 C176 168 182 194 182 220 V378 Q182 400 160 400 H152 C160 330 164 250 156 146Z" fill="${a}" opacity="0.3"/>` +
        bs("M64 150 C52 170 48 192 48 218", 8, W, 0.3, 0.6, 0.5) + bs("M50 336 L50 382", 7, W, 0.6, 0.3, 0.5) + glow(52, 324, 3, W, 0.5) +
        `<path d="M80 26 H140 V108 C140 122 80 122 80 108Z" fill="${a}"/><path d="M80 98 Q95 110 110 98 Q125 110 140 98 V108 C140 122 80 122 80 108Z" fill="${c}" opacity="0.2"/>` +
        [44, 58, 72, 86].map((y, i) => line(i % 2 ? 100 : 88, y, i % 2 ? 132 : 120, y + 3, c, 2, 0.25)).join("") + line(90, 34, 90, 104, W, 4, 0.45) +
        `<rect x="82" y="10" width="56" height="20" rx="7" fill="${a}"/>` + line(96, 14, 96, 26, c, 2, 0.3) + line(110, 14, 110, 26, c, 2, 0.3) + line(124, 14, 124, 26, c, 2, 0.3) +
        `<rect x="46" y="228" width="128" height="100" rx="10" fill="${a}"/><rect x="54" y="236" width="112" height="84" rx="6" fill="none" stroke="${c}" stroke-width="2.5" opacity="0.55"/>` +
        fStar(110, 270, 20, c, a, 0, 0.3) + line(80, 302, 140, 302, c, 3, 0.55) + dot(70, 302, 2.5, c) + dot(150, 302, 2.5, c) +
        sparkle(176, 40, 15, a) + sparkle(40, 60, 10, a) + sparkle(196, 110, 8, c) + dot(170, 82, 4, c) + dot(24, 104, 3.5, a) + dot(150, 6, 3, a) + dot(60, 20, 3, c);
    }),
    d("lights", 600, 200, (c, a) => {
      const Y = (x: number) => { const t = (x - 10) / 580; return 40 + 180 * t * (1 - t); };
      const xs = Array.from({ length: 9 }, (_, i) => 50 + i * 62.5);
      const bulb = (x: number, y: number, col: string, alt: string) =>
        `<path d="M${x} ${y + 14} C${x + 18} ${y + 20} ${x + 20} ${y + 44} ${x} ${y + 64} C${x - 20} ${y + 44} ${x - 18} ${y + 20} ${x} ${y + 14}Z" fill="${col}"/>` +
        `<path d="M${x} ${y + 14} C${x + 18} ${y + 20} ${x + 20} ${y + 44} ${x} ${y + 64}Z" fill="${alt}" opacity="0.25"/>` +
        `<ellipse cx="${x - 7}" cy="${y + 32}" rx="3.5" ry="8" fill="${W}" opacity="0.6" transform="rotate(18 ${x - 7} ${y + 32})"/>` +
        `<rect x="${x - 8}" y="${y}" width="16" height="17" rx="3" fill="${c}"/>` + line(x - 6, y + 6, x + 6, y + 6, a, 2, 0.7) + line(x - 6, y + 11, x + 6, y + 11, a, 2, 0.7);
      return xs.map((x, i) => glow(x, Y(x) + 42, 32, i % 2 ? a : c, 0.16)).join("") +
        brush(Array.from({ length: 160 }, (_, i) => { const x = 10 + (580 * i) / 159; return [x, Y(x) + Math.sin(i * 0.9) * 2.5] as Pt; }), 2.5, a, 1, 1) +
        bs("M10 40 Q300 130 590 40", 4, c, 0.6, 0.6) +
        xs.map((x, i) => bulb(x, Y(x) - 2, i % 2 ? a : c, i % 2 ? c : a)).join("") + dot(10, 40, 5, c) + dot(590, 40, 5, c);
    }),
    d("star-garland", 600, 220, (c, a) => {
      const Y = (x: number) => { const t = (x - 10) / 580; return 30 + 140 * t * (1 - t); };
      let s = bs("M10 30 Q300 100 590 30", 4, c, 0.5, 0.5);
      for (let i = 0; i < 7; i++) {
        const x = 60 + i * 80, y = Y(x), len = 46 + (i % 2) * 30, R = i % 2 ? 22 : 27, cy = y + len + R;
        s += line(x, y, x, y + len + 4, c, 2, 0.8) + [0.35, 0.7].map((t) => glow(x, y + len * t, 3.5, a)).join("");
        s += i % 2 ? fStar(x, cy, R, a, c, 0, 0.25) : fStar(x, cy, R, c, a, 0, 0.45, 0.08);
        s += glow(x - R * 0.2, cy - R * 0.25, R * 0.09, W, 0.7);
        if (i < 6) { const mx = x + 40, my = Y(mx); s += line(mx, my, mx, my + 16, c, 1.5, 0.8) + sparkle(mx, my + 27, 10, a) + glow(mx - 18, Y(mx - 18) + 1, 3, a) + glow(mx + 18, Y(mx + 18) + 1, 3, a); }
      }
      return s + dot(10, 30, 5, c) + dot(590, 30, 5, c);
    }),
    d("party-popper", 300, 300, (c, a) => {
      const cone = `<path d="M-34 0 L0 96 L34 0Z" fill="${c}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>` +
        [26, 52, 76].map((y) => { const h = 34 * (1 - y / 96) - 3; return line(-h, y, h, y, a, 7, 0.9); }).join("") +
        `<path d="M0 0 L34 0 L0 96Z" fill="${a}" opacity="0.25"/>` + line(-22, 10, -6, 76, W, 4, 0.4) +
        `<ellipse cx="0" cy="0" rx="34" ry="10" fill="${a}"/><ellipse cx="0" cy="1" rx="26" ry="6" fill="${c}" opacity="0.45"/>`;
      return bs("M150 160 C190 120 210 90 250 70", 4, a, 0.1, 0.6, 0.6) + bs("M140 140 C160 100 170 70 190 40", 4, a, 0.1, 0.6, 0.6) + bs("M168 176 C210 160 240 150 280 148", 4, a, 0.1, 0.6, 0.6) +
        g(98, 200, 40, cone, 1.2) +
        g(200, 92, 20, cCurl(c, 1.1)) + g(246, 160, -30, cCurl(a)) + g(150, 64, -60, cCurl(a, 0.8)) +
        g(236, 40, 30, cRect(a)) + g(274, 100, -20, cRect(c)) + g(196, 150, 60, cRect(c)) + g(120, 30, -20, cRect(c), 0.9) +
        g(170, 120, 0, cDot(a)) + g(272, 214, 0, cDot(c, 8)) + g(96, 96, 0, cDot(c, 7)) + g(230, 116, 20, cTri(a)) + g(176, 30, -10, cTri(c), 0.9) +
        fStar(260, 60, 14, c, a) + fStar(228, 200, 11, a, c, 12, 0.25) +
        sparkle(280, 20, 10, a) + sparkle(130, 120, 9, a) + dot(212, 18, 3.5, c) + dot(286, 170, 3.5, a) + dot(60, 140, 3.5, a) + dot(160, 230, 3.5, c);
    }),
    d("disco-ball", 300, 320, (c, a) => {
      const cx = 150, cy = 196, r = 110, rows = 11;
      let tiles = "";
      // teselas en latitud y longitud: más estrechas hacia los bordes, para que se lea como una esfera
      for (let row = 0; row < rows; row++) {
        const y0 = cy - r * Math.cos((Math.PI * row) / rows), y1 = cy - r * Math.cos((Math.PI * (row + 1)) / rows);
        const far = Math.max(Math.abs(y0 - cy), Math.abs(y1 - cy)), hw = Math.sqrt(Math.max(0, r * r - far * far)) - 1;
        if (hw < 6 || y1 - y0 < 6) continue;
        const n = Math.max(2, Math.round((Math.PI * hw) / 20));
        for (let j = 0; j < n; j++) {
          const x0 = cx + hw * Math.sin(-Math.PI / 2 + (Math.PI * j) / n), x1 = cx + hw * Math.sin(-Math.PI / 2 + (Math.PI * (j + 1)) / n);
          if (x1 - x0 < 4) continue;
          const k = (row * 7 + j * 13) % 6;
          const fill = k === 0 ? W : a, o = [0.55, 0.85, 0.35, 0.6, 0.15, 0.4][k];
          tiles += `<rect x="${f(x0 + 1.4)}" y="${f(y0 + 1.4)}" width="${f(x1 - x0 - 2.8)}" height="${f(y1 - y0 - 2.8)}" rx="2.5" fill="${fill}" opacity="${o}"/>`;
        }
      }
      return line(150, 0, 150, 76, c, 3) + glow(cx + 8, cy + 8, r, a, 0.6) + glow(cx, cy, r, c) + tiles + `<circle cx="${cx}" cy="${cy}" r="${r - 1}" fill="none" stroke="${c}" stroke-width="4"/>` +
        `<path d="M${cx + r * 0.2} ${cy - r * 0.98} A${r} ${r} 0 0 1 ${cx + r * 0.2} ${cy + r * 0.98} A${r * 0.92} ${r} 0 0 0 ${cx + r * 0.2} ${cy - r * 0.98}Z" fill="${a}" opacity="0.18"/>` +
        `<rect x="136" y="74" width="28" height="16" rx="4" fill="${c}"/>` + line(140, 82, 160, 82, a, 2.5, 0.7) +
        glow(110, 150, 32, W, 0.22) + sparkle(110, 150, 26, W) +
        sparkle(36, 96, 18, a) + sparkle(266, 72, 14, a) + sparkle(30, 250, 10, a) + sparkle(276, 268, 12, a) + dot(70, 40, 4, a) + dot(240, 30, 3.5, c) + dot(286, 170, 3.5, a) + dot(14, 180, 3.5, c);
    }),
  ] };
