import { type DecoCategory, d, st, leaf, sparkle, dot, bs, brush, flower, star, type Pt } from "./parts";

// Esquinas: la pieza se dibuja en el origen, apuntando hacia dentro (+x, +y), y se refleja en las cuatro esquinas
const corners = (w: number, h: number, m: number, piece: string) =>
  [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]
    .map(([x, y, sx, sy]) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">${piece}</g>`).join("");
// Lo mismo en los puntos medios de los lados de arriba y abajo (la pieza mira hacia abajo, hacia el centro)
const topBottom = (w: number, h: number, m: number, piece: string) =>
  `<g transform="translate(${w / 2} ${m})">${piece}</g><g transform="translate(${w / 2} ${h - m}) scale(1 -1)">${piece}</g>`;
const diamond = (x: number, y: number, rx: number, ry: number, c: string) => `<path d="M${x} ${y - ry} L${x + rx} ${y} L${x} ${y + ry} L${x - rx} ${y}Z" fill="${c}"/>`;
const ring = (cx: number, cy: number, r: number): Pt[] =>
  Array.from({ length: 181 }, (_, i) => {
    const t = (i / 180) * Math.PI * 2 + Math.PI / 2;
    return [cx + Math.cos(t) * r, cy + Math.sin(t) * r] as Pt;
  });
const f1 = (n: number) => n.toFixed(1);

export const frames: DecoCategory = { id: "frames", it: "Cornici", es: "Marcos", items: [
    d("frame-double", 300, 400, (c, a) => {
      const k = diamond(0, 0, 9, 9, c) + dot(0, 0, 3, a) + dot(14, 14, 3.5, a);
      const mid = `<path d="M-46 0 C-30 0 -22 -8 -12 -8 M46 0 C30 0 22 -8 12 -8" ${st(c, 2)}/>` + diamond(0, -8, 7, 10, a) + dot(-50, 0, 3, c) + dot(50, 0, 3, c);
      return `<rect x="12" y="12" width="276" height="376" rx="4" ${st(c, 6)}/><rect x="21" y="21" width="258" height="358" rx="2" ${st(c, 1.4)}/>` +
        `<rect x="30" y="30" width="240" height="340" ${st(a, 2.5)}/>` +
        corners(300, 400, 12, k) + topBottom(300, 400, 48, mid);
    }),
    d("frame-round", 300, 400, (c, a) => {
      const k = dot(0, 0, 6, a) + dot(0, 0, 2.4, c) + sparkle(22, 6, 7, c) + sparkle(6, 22, 7, c);
      const mid = `<path d="M-40 0 Q-20 12 0 0 Q20 12 40 0" ${st(a, 2.5)}/>` + `<circle cx="0" cy="0" r="7" fill="${c}"/>` + dot(0, 0, 2.6, a) + dot(-48, -2, 3, c) + dot(48, -2, 3, c);
      return `<rect x="12" y="12" width="276" height="376" rx="44" fill="${a}" opacity="0.1"/><rect x="12" y="12" width="276" height="376" rx="44" ${st(c, 6)}/>` +
        `<rect x="25" y="25" width="250" height="350" rx="33" ${st(a, 2.2)}/><rect x="34" y="34" width="232" height="332" rx="26" ${st(c, 2.2, 'stroke-dasharray="0.1 9"')}/>` +
        corners(300, 400, 48, k) + topBottom(300, 400, 25, mid);
    }),
    d("frame-corners", 300, 400, (c, a) => {
      const k = `<path d="M0 92 L0 0 L92 0" ${st(c, 5)}/><path d="M12 66 L12 12 L66 12" ${st(a, 2)}/>` +
        bs("M30 80 C33 75 39 78 37 84 C33 93 22 89 22 78 Q22 22 78 22 C89 22 93 33 84 37 C78 39 75 33 80 30", 5, c, 0.25, 0.25) +
        leaf(36, 36, 30, 45, a) + diamond(36, 36, 4, 4, c) + dot(0, 102, 4, a) + dot(102, 0, 4, a) + dot(0, 114, 2.5, c) + dot(114, 0, 2.5, c);
      return corners(300, 400, 14, k);
    }),
    d("frame-dots", 300, 400, (c, a) => {
      let s = "";
      for (let x = 44; x <= 256; x += 16) {
        const big = (x - 44) % 32 === 0;
        s += dot(x, 20, big ? 4.5 : 2.6, big ? c : a) + dot(x, 380, big ? 4.5 : 2.6, big ? c : a);
      }
      for (let y = 44; y <= 356; y += 16) {
        const big = (y - 44) % 32 === 0;
        s += dot(20, y, big ? 4.5 : 2.6, big ? c : a) + dot(280, y, big ? 4.5 : 2.6, big ? c : a);
      }
      for (let x = 52; x <= 248; x += 16) s += dot(x, 34, 1.8, c) + dot(x, 366, 1.8, c);
      for (let y = 52; y <= 348; y += 16) s += dot(34, y, 1.8, c) + dot(266, y, 1.8, c);
      const k = `<circle cx="0" cy="0" r="10" fill="${a}" opacity="0.45"/>` + flower(0, 0, 8, 6, c, a) + dot(0, 0, 2, c);
      return s + corners(300, 400, 20, k);
    }),
    d("frame-arch", 300, 400, (c, a) => {
      const key = diamond(150, 18, 10, 13, c) + dot(150, 18, 3.5, a) + sparkle(118, 30, 7, a) + sparkle(182, 30, 7, a);
      const base = (x: number) => `<rect x="${x - 12}" y="372" width="24" height="18" rx="2" fill="${c}"/><rect x="${x - 8}" y="364" width="16" height="8" rx="1.5" fill="${a}"/>`;
      return `<path d="M20 384 V156 A130 130 0 0 1 280 156 V384" ${st(c, 6)}/>` +
        `<path d="M32 380 V158 A118 118 0 0 1 268 158 V380" ${st(c, 1.4)}/>` +
        `<path d="M42 372 V160 A108 108 0 0 1 258 160 V372" ${st(a, 2.5)}/>` +
        `<path d="M8 390 H292" ${st(c, 5)}/><path d="M34 380 H266" ${st(a, 2)}/>` +
        key + base(20) + base(280) +
        leaf(20, 150, 22, -150, a) + leaf(20, 150, 22, -30, c) + leaf(280, 150, 22, -30, a) + leaf(280, 150, 22, -150, c);
    }),
    d("frame-wreath", 400, 400, (c, a) => {
      let s = brush(ring(200, 200, 158).slice(10, 172), 5, c, 0.2, 0.2);
      for (let i = 0; i < 26; i++) {
        const t = Math.PI / 2 + ((i + 0.6) / 27.5) * Math.PI * 2;
        if (t > Math.PI / 2 + Math.PI * 2 - 0.25) break;
        const x = 200 + Math.cos(t) * 158, y = 200 + Math.sin(t) * 158, deg = (t * 180) / Math.PI;
        const out = i % 2 ? 1 : -1;
        s += leaf(x, y, 30, deg + 90 + out * 48, i % 3 ? c : a) + leaf(x, y, 22, deg + 90 + out * 130, i % 3 ? a : c);
        if (i % 4 === 2) s += dot(200 + Math.cos(t + 0.06) * 178, 200 + Math.sin(t + 0.06) * 178, 4.5, a) + dot(200 + Math.cos(t + 0.1) * 172, 200 + Math.sin(t + 0.1) * 172, 3, c);
      }
      [0.25, 0.5, 0.75].forEach((k) => {
        const t = Math.PI / 2 + k * Math.PI * 2;
        s += flower(200 + Math.cos(t) * 158, 200 + Math.sin(t) * 158, 13, 5, a, c);
      });
      const bow = bs("M200 358 C176 334 148 338 152 356 C156 374 182 368 200 358", 7, c, 0.6, 0.6) + bs("M200 358 C224 334 252 338 248 356 C244 374 218 368 200 358", 7, c, 0.6, 0.6) +
        bs("M196 362 C188 376 178 386 166 392", 6, c, 0.8, 0.2) + bs("M204 362 C212 376 222 386 234 392", 6, c, 0.8, 0.2) + dot(200, 358, 7, a) + dot(200, 358, 3, c);
      return s + bow;
    }),
    d("frame-ticket", 400, 240, (c, a) => {
      const out = "M20 20 H380 V94 A26 26 0 0 0 380 146 V220 H20 V146 A26 26 0 0 0 20 94 Z";
      const inn = "M32 32 H368 V84 A38 38 0 0 0 368 156 V208 H32 V156 A38 38 0 0 0 32 84 Z";
      let perf = "";
      for (let y = 36; y <= 204; y += 12) perf += dot(300, y, 2.6, c);
      return `<path d="${out}" fill="${a}" opacity="0.12"/><path d="${out}" ${st(c, 6)}/><path d="${inn}" ${st(a, 2, 'stroke-dasharray="7 6"')}/>` + perf +
        `<polygon points="${star(336, 58, 13, 5.5, 5)}" fill="${c}"/><polygon points="${star(336, 184, 13, 5.5, 5)}" fill="${c}"/>` + dot(318, 84, 2.6, a) + dot(318, 158, 2.6, a) +
        sparkle(56, 56, 9, a) + sparkle(256, 186, 9, a) + dot(76, 48, 2.5, c) + dot(240, 196, 2.5, c);
    }),
    d("frame-oval", 300, 400, (c, a) => {
      let beads = "";
      for (let i = 0; i < 48; i++) {
        const t = (i / 48) * Math.PI * 2;
        beads += dot(+f1(150 + Math.cos(t) * 115), +f1(200 + Math.sin(t) * 165), i % 2 ? 1.6 : 2.6, i % 2 ? a : c);
      }
      const top = diamond(150, 14, 8, 11, a) + leaf(150, 18, 34, 200, c) + leaf(150, 18, 34, -20, c) + leaf(150, 18, 22, 215, a) + leaf(150, 18, 22, -35, a) + dot(150, 14, 3, c);
      const bot = leaf(150, 386, 34, 160, c) + leaf(150, 386, 34, 20, c) + leaf(150, 386, 22, 145, a) + leaf(150, 386, 22, 35, a) + `<circle cx="150" cy="386" r="7" fill="${a}"/>` + dot(150, 386, 3, c);
      return `<ellipse cx="150" cy="200" rx="134" ry="184" ${st(c, 6)}/><ellipse cx="150" cy="200" rx="124" ry="174" ${st(c, 1.4)}/>` +
        `<ellipse cx="150" cy="200" rx="106" ry="156" ${st(a, 2)}/>` + beads + top + bot;
    }),
    d("frame-scallop", 300, 400, (c, a) => {
      let p = "M30 30", dots = "";
      for (let x = 30; x < 270; x += 30) { p += ` Q${x + 15} 6 ${x + 30} 30`; dots += dot(x + 15, 24, 2.6, a); }
      for (let y = 30; y < 370; y += 34) { p += ` Q294 ${y + 17} 270 ${y + 34}`; dots += dot(276, y + 17, 2.6, a); }
      for (let x = 270; x > 30; x -= 30) { p += ` Q${x - 15} 394 ${x - 30} 370`; dots += dot(x - 15, 376, 2.6, a); }
      for (let y = 370; y > 30; y -= 34) { p += ` Q6 ${y - 17} 30 ${y - 34}`; dots += dot(24, y - 17, 2.6, a); }
      const k = dot(0, 0, 5, c) + dot(0, 0, 2, a);
      return `<path d="${p}Z" fill="${a}" opacity="0.13"/><path d="${p}Z" ${st(c, 5)}/>` + dots +
        `<rect x="44" y="44" width="212" height="312" rx="3" ${st(c, 1.6)}/><rect x="52" y="52" width="196" height="296" rx="2" ${st(a, 2, 'stroke-dasharray="1 7"')}/>` +
        corners(300, 400, 30, k);
    }),
    d("frame-circle-double", 400, 400, (c, a) => {
      let ticks = "";
      for (let i = 0; i < 72; i++) {
        const t = (i / 72) * Math.PI * 2, r0 = 172, r1 = i % 6 ? 177 : 181;
        ticks += `<line x1="${f1(200 + Math.cos(t) * r0)}" y1="${f1(200 + Math.sin(t) * r0)}" x2="${f1(200 + Math.cos(t) * r1)}" y2="${f1(200 + Math.sin(t) * r1)}" ${st(a, i % 6 ? 1.4 : 2.4)}/>`;
      }
      const card = [0, 90, 180, 270].map((deg) => `<g transform="rotate(${deg} 200 200)">${diamond(200, 15, 9, 12, c)}${dot(200, 15, 3, a)}${dot(200, 38, 2.6, c)}</g>`).join("");
      const stars = [45, 135, 225, 315].map((deg) => `<g transform="rotate(${deg} 200 200)">${sparkle(200, 42, 7, a)}</g>`).join("");
      return `<circle cx="200" cy="200" r="186" ${st(c, 7)}/><circle cx="200" cy="200" r="167" ${st(c, 1.4)}/>` + ticks +
        `<circle cx="200" cy="200" r="156" ${st(a, 3)}/><circle cx="200" cy="200" r="146" ${st(c, 1.6, 'stroke-dasharray="0.1 7"')}/>` + card + stars;
    }),
    d("frame-hexagon", 400, 400, (c, a) => {
      const pts = (r: number) => Array.from({ length: 6 }, (_, i) => {
        const t = ((i * 60 - 90) * Math.PI) / 180;
        return [200 + Math.cos(t) * r, 200 + Math.sin(t) * r];
      });
      const poly = (r: number) => pts(r).map(([x, y]) => `${f1(x)},${f1(y)}`).join(" ");
      const verts = pts(182).map(([x, y]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="9" fill="${c}"/>` + dot(+f1(x), +f1(y), 3.5, a)).join("");
      const mids = pts(156).map(([x, y], i) => {
        const [x2, y2] = pts(156)[(i + 1) % 6];
        return dot((x + x2) / 2, (y + y2) / 2, 3, a);
      }).join("");
      return `<polygon points="${poly(182)}" fill="${a}" opacity="0.1"/><polygon points="${poly(182)}" ${st(c, 6)}/><polygon points="${poly(170)}" ${st(c, 1.4)}/>` +
        `<polygon points="${poly(156)}" ${st(a, 2.5)}/>` + mids + verts;
    }),
    d("frame-braces", 400, 300, (c, a) => {
      const L = "M96 22 C56 20 64 64 64 112 C64 138 48 148 24 150 C48 152 64 162 64 188 C64 236 56 280 96 278";
      const side = `<g transform="translate(6 5)">${bs(L, 12, a, 0.25, 0.25)}</g>` + bs(L, 12, c, 0.25, 0.25) +
        bs("M58 62 C58 50 62 42 70 38", 4, "#ffffff", 0.3, 0.3, 0.5) + dot(14, 150, 4, a) + dot(104, 16, 3.5, c) + dot(104, 284, 3.5, c) + sparkle(110, 52, 8, a) + dot(116, 252, 2.6, a);
      return side + `<g transform="translate(400 0) scale(-1 1)">${side}</g>`;
    }),
    d("frame-deco", 300, 400, (c, a) => {
      let fan = "";
      for (let i = 0; i < 5; i++) {
        const t = ((10 + i * 17.5) * Math.PI) / 180;
        fan += `<line x1="32" y1="32" x2="${f1(32 + Math.cos(t) * 30)}" y2="${f1(32 + Math.sin(t) * 30)}" ${st(a, 2)}/>`;
      }
      const k = `<path d="M0 82 V30 H15 V15 H30 V0 H82" ${st(c, 5)}/><path d="M10 64 V38 H24 V24 H38 V10 H64" ${st(c, 1.6)}/>` +
        `<path d="M32 66 A34 34 0 0 1 66 32" ${st(a, 2)}/>` + fan + diamond(32, 32, 5, 5, c) + dot(0, 92, 3.5, a) + dot(92, 0, 3.5, a);
      const mid = diamond(0, 0, 10, 10, c) + diamond(0, 0, 4.5, 4.5, a) + `<path d="M-60 0 H-16 M16 0 H60" ${st(a, 2)}/>` + dot(-66, 0, 3, c) + dot(66, 0, 3, c);
      return `<rect x="34" y="34" width="232" height="332" ${st(a, 2)}/><rect x="42" y="42" width="216" height="316" ${st(c, 1.2)}/>` +
        corners(300, 400, 14, k) + topBottom(300, 400, 34, mid) +
        [[34, 200], [266, 200]].map(([x, y]) => diamond(x, y, 7, 11, c) + dot(x, y, 2.5, a)).join("");
    }),
    d("frame-polaroid", 300, 360, (c, a) => {
      const card = "M14 14 H286 V346 H14Z M34 34 V270 H266 V34Z";
      return `<path d="${card}" fill="${a}" transform="translate(6 6)" opacity="0.6" fill-rule="evenodd"/>` +
        `<path d="${card}" fill="${c}" fill-rule="evenodd"/>` +
        `<rect x="34" y="34" width="232" height="236" ${st(a, 2)}/><rect x="40" y="40" width="220" height="224" ${st("#ffffff", 1.4, 'opacity="0.5"')}/>` +
        `<path d="M14 346 V14 H286" ${st("#ffffff", 2, 'opacity="0.25"')}/>` +
        `<g transform="rotate(-6 150 18)"><rect x="104" y="2" width="92" height="30" fill="${a}" opacity="0.85"/><path d="M104 2 l4 5 -4 5 4 5 -4 5 4 5 -4 5 M196 2 l-4 5 4 5 -4 5 4 5 -4 5 4 5" ${st(c, 1.2, 'opacity="0.4"')}/></g>` +
        bs("M110 308 C140 300 170 312 196 302", 5, a, 0.2, 0.3) + sparkle(236, 306, 9, a) + dot(254, 296, 3, a);
    }),
    d("frame-stitch", 300, 400, (c, a) => {
      const k = `<circle cx="0" cy="0" r="9" fill="${a}"/>` + `<circle cx="0" cy="0" r="9" ${st(c, 2)}/>` + [[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([x, y]) => dot(x, y, 1.5, c)).join("");
      const x = (px: number, py: number) => `<path d="M${px - 5} ${py - 5} L${px + 5} ${py + 5} M${px + 5} ${py - 5} L${px - 5} ${py + 5}" ${st(a, 2.4)}/>`;
      return `<rect x="12" y="12" width="276" height="376" rx="20" fill="${a}" opacity="0.18"/><rect x="12" y="12" width="276" height="376" rx="20" ${st(c, 5)}/>` +
        `<rect x="26" y="26" width="248" height="348" rx="12" ${st(c, 2.4, 'stroke-dasharray="11 8"')}/><rect x="36" y="36" width="228" height="328" rx="6" ${st(a, 1.4)}/>` +
        corners(300, 400, 40, k) + x(150, 19) + x(150, 381) + x(19, 200) + x(281, 200);
    }),
    d("frame-filigree", 300, 400, (c, a) => {
      const half = bs("M26 8 C66 0 106 4 136 18 C152 26 152 46 136 46 C124 46 124 32 134 32", 7.5, c, 0.6, 0.15) +
        bs("M44 26 C62 24 74 36 68 48 C64 56 54 52 58 46", 3.5, a, 0.4, 0.15) + leaf(84, 9, 18, -150, a) + dot(160, 16, 3, a);
      const k = `<g transform="scale(0.8)">${half}<g transform="matrix(0 1 1 0 0 0)">${half}</g></g>` +
        leaf(8, 8, 36, 45, c) + leaf(8, 8, 24, 18, a) + leaf(8, 8, 24, 72, a) + dot(6, 6, 5, a) + dot(6, 6, 2, c);
      const mid = diamond(0, 0, 7, 10, c) + dot(0, 0, 2.6, a) + dot(-14, 0, 2.6, a) + dot(14, 0, 2.6, a) + dot(-24, 0, 1.8, c) + dot(24, 0, 1.8, c);
      return `<rect x="26" y="26" width="248" height="348" ${st(c, 1.4)}/><rect x="33" y="33" width="234" height="334" ${st(a, 1.2, 'stroke-dasharray="1 6"')}/>` +
        corners(300, 400, 12, k) + topBottom(300, 400, 26, mid);
    }),
    d("frame-floral", 300, 400, (c, a) => {
      const k = bs("M4 150 C4 80 30 30 90 10 C120 2 150 4 170 10", 5, c, 0.2, 0.15) +
        leaf(14, 100, 30, -40, c) + leaf(12, 80, 26, 200, a) + leaf(40, 46, 30, -70, a) + leaf(70, 22, 28, 30, c) + leaf(118, 6, 26, -20, a) + leaf(150, 6, 22, 15, c) +
        `<circle cx="34" cy="34" r="22" fill="${a}" opacity="0.35"/>` + flower(34, 34, 18, 6, c, a) + dot(34, 34, 3, c) +
        flower(98, 16, 9, 5, a, c) + flower(6, 120, 8, 5, a, c) + dot(162, 22, 3, a) + dot(22, 156, 3, a) + sparkle(76, 64, 7, a);
      return `<rect x="22" y="22" width="256" height="356" rx="4" ${st(c, 1.6)}/><rect x="30" y="30" width="240" height="340" rx="2" ${st(a, 1.4, 'stroke-dasharray="1 6"')}/>` +
        `<g transform="translate(10 10)">${k}</g><g transform="translate(290 390) scale(-1 -1)">${k}</g>`;
    }),
  ] };
