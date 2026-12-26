import { type DecoCategory, d, st, star, sparkle, dot, bs } from "./parts";

// Agujero redondo (para recortar con fill-rule="evenodd")
const hole = (x: number, y: number, r: number) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
// Sombra desplazada en el color de acento, detrás de la forma
const shade = (path: string, a: string, dx = 8, dy = 8, op = 0.75) => `<path d="${path}" fill="${a}" opacity="${op}" transform="translate(${dx} ${dy})" fill-rule="evenodd"/>`;
const fill = (path: string, c: string) => `<path d="${path}" fill="${c}" fill-rule="evenodd"/>`;
const dash = (c: string, sw: number, pat = "9 7") => st(c, sw, `stroke-dasharray="${pat}"`);
const shine = (dstr: string, w = 6) => bs(dstr, w, "#ffffff", 0.2, 0.2, 0.3);
const diamond = (x: number, y: number, rx: number, ry: number, c: string) => `<path d="M${x} ${y - ry} L${x + rx} ${y} L${x} ${y + ry} L${x - rx} ${y}Z" fill="${c}"/>`;
const ring = (cx: number, cy: number, r: number, n: number, rb: number, rs: number, cb: string, cs: string) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return dot(+(cx + Math.cos(t) * r).toFixed(1), +(cy + Math.sin(t) * r).toFixed(1), i % 2 ? rs : rb, i % 2 ? cs : cb);
  }).join("");

export const labels: DecoCategory = { id: "labels", it: "Etichette", es: "Etiquetas", items: [
    d("ribbon", 600, 180, (c, a) => {
      const tail = "M14 62 H100 V152 H14 L46 107Z";
      return fill(tail, a) + `<g transform="translate(600 0) scale(-1 1)">${fill(tail, a)}<path d="M24 70 H92" ${dash(c, 2, "6 6")} opacity="0.5"/><path d="M24 144 H92" ${dash(c, 2, "6 6")} opacity="0.5"/></g>` +
        `<path d="M24 70 H92 M24 144 H92" ${dash(c, 2, "6 6")} opacity="0.5"/>` +
        `<path d="M76 130 L100 152 V130Z M524 130 L500 152 V130Z" fill="${c}"/><path d="M76 130 L100 152 V130Z M524 130 L500 152 V130Z" fill="#000" opacity="0.35"/>` +
        `<rect x="76" y="30" width="448" height="100" fill="${c}"/><rect x="76" y="34" width="448" height="12" fill="#ffffff" opacity="0.14"/>` +
        `<path d="M86 42 H514 M86 118 H514" ${dash(a, 2.5, "10 7")}/>` +
        sparkle(300, 14, 9, a) + dot(276, 16, 3, a) + dot(324, 16, 3, a);
    }),
    d("seal", 300, 300, (c, a) => {
      const s = `M${star(150, 150, 140, 120, 28).replace(/ /g, " L")}Z`;
      return shade(s, a, 6, 6, 0.6) + fill(s, c) +
        `<circle cx="150" cy="150" r="108" ${st(a, 4)}/><circle cx="150" cy="150" r="100" ${st(a, 1.4)}/>` + ring(150, 150, 116, 56, 2.2, 1.4, a, a) +
        `<circle cx="150" cy="150" r="92" fill="#ffffff" opacity="0.07"/>` +
        [[150, 42], [150, 258], [42, 150], [258, 150]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${c}"/><polygon points="${star(x, y, 8, 3.4, 5)}" fill="${a}"/>`).join("");
    }),
    d("badge-circle", 300, 300, (c, a) => {
      let rays = "";
      for (let i = 0; i < 36; i++) {
        const t = (i / 36) * Math.PI * 2;
        rays += `<line x1="${(150 + Math.cos(t) * 122).toFixed(1)}" y1="${(150 + Math.sin(t) * 122).toFixed(1)}" x2="${(150 + Math.cos(t) * 130).toFixed(1)}" y2="${(150 + Math.sin(t) * 130).toFixed(1)}" ${st(a, 2)}/>`;
      }
      return `<circle cx="156" cy="156" r="140" fill="${a}" opacity="0.6"/><circle cx="150" cy="150" r="140" fill="${c}"/>` + rays +
        `<circle cx="150" cy="150" r="114" ${st(a, 3)}/><circle cx="150" cy="150" r="104" ${dash(a, 2, "0.1 8")}/>` +
        `<path d="M70 70 A114 114 0 0 1 110 46" ${st("#ffffff", 5, 'opacity="0.25"')}/>` +
        [[36, 150], [264, 150]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="${c}"/><polygon points="${star(x, y, 11, 4.6, 5)}" fill="${a}"/>`).join("");
    }),
    d("tag", 400, 200, (c, a) => {
      const t = `M20 42 Q20 30 32 30 H296 Q302 30 308 35 L374 92 Q382 100 374 108 L308 165 Q302 170 296 170 H32 Q20 170 20 158Z ${hole(318, 100, 12)}`;
      return shade(t, a) + fill(t, c) +
        `<path d="M34 44 H292 L352 100 L292 156 H34Z" ${dash(a, 2.5)}/>` + `<circle cx="318" cy="100" r="18" ${st(a, 4)}/>` +
        shine("M36 40 H200", 5) + bs("M318 100 C336 70 356 44 392 30", 4, a, 0.6, 0.2);
    }),
    d("label-round", 500, 160, (c, a) => {
      const end = (x: number) => diamond(x, 80, 7, 11, a) + dot(x - 16, 80, 2.6, a) + dot(x + 16, 80, 2.6, a);
      return `<rect x="16" y="16" width="480" height="140" rx="70" fill="${a}" opacity="0.6"/><rect x="10" y="10" width="480" height="140" rx="70" fill="${c}"/>` +
        `<rect x="24" y="24" width="452" height="112" rx="56" ${st(a, 3)}/><rect x="33" y="33" width="434" height="94" rx="47" ${st(a, 1.2)}/>` +
        `<path d="M110 18 H390" ${st("#ffffff", 4, 'opacity="0.2"')}/>` + end(64) + end(436);
    }),
    d("speech", 400, 300, (c, a) => {
      const k = "M60 30 H340 Q380 30 380 70 V180 Q380 220 340 220 H160 L90 280 L110 220 H60 Q20 220 20 180 V70 Q20 30 60 30Z";
      return shade(k, a, 10, 10) + fill(k, c) +
        `<path d="M64 44 H336 Q366 44 366 72 V178 Q366 206 336 206 H64 Q34 206 34 178 V72 Q34 44 64 44Z" ${dash(a, 2.2)}/>` +
        shine("M44 110 V78 Q44 54 70 52 H120", 6) + sparkle(372, 14, 12, a) + sparkle(392, 40, 6, a) + dot(350, 12, 3, a);
    }),
    d("banner-flag", 300, 400, (c, a) => {
      const f = "M40 22 H260 V384 L150 312 L40 384Z";
      return shade(f, a, 8, 6) + fill(f, c) +
        `<path d="M56 40 H244 V352 L150 290 L56 352Z" ${dash(a, 2.5)}/><path d="M64 48 H236" ${st(a, 1.2)}/>` +
        `<path d="M44 26 V376" ${st("#ffffff", 5, 'opacity="0.15"')}/>` +
        `<rect x="20" y="10" width="260" height="16" rx="8" fill="${a}"/><rect x="20" y="10" width="260" height="16" rx="8" ${st(c, 2)}/>` +
        dot(14, 18, 8, c) + dot(286, 18, 8, c) + dot(14, 18, 3, a) + dot(286, 18, 3, a) +
        `<polygon points="${star(150, 262, 13, 5.5, 5)}" fill="${a}"/>` + dot(126, 266, 2.6, a) + dot(174, 266, 2.6, a);
    }),
    d("price-tag", 300, 300, (c, a) => {
      const t = `M150 24 L276 150 L150 276 L36 162 Q30 156 30 148 V44 Q30 30 44 30 H138 Q146 30 150 34 Z ${hole(78, 78, 13)}`;
      return `<g transform="rotate(-10 150 150)">${shade(t, a, 7, 7)}${fill(t, c)}` +
        `<path d="M146 48 L252 150 L150 252 L48 152 V48Z" ${dash(a, 2.5)}/><circle cx="78" cy="78" r="19" ${st(a, 4)}/>` +
        shine("M48 120 V60 Q48 48 60 48", 5) + `</g>` +
        bs("M74 76 C58 46 50 26 30 18 C14 12 8 28 22 34", 4, a, 0.6, 0.2) + sparkle(270, 40, 12, a) + dot(250, 24, 3, a);
    }),
    d("stamp", 400, 260, (c, a) => {
      const k = `<polygon points="${star(0, 0, 9, 3.8, 5)}" fill="${a}"/>`;
      return `<rect x="15" y="15" width="370" height="230" rx="14" fill="${a}" opacity="0.14"/><rect x="15" y="15" width="370" height="230" rx="14" ${st(c, 8)}/>` +
        `<rect x="28" y="28" width="344" height="204" rx="8" ${st(c, 1.6)}/><rect x="38" y="38" width="324" height="184" rx="5" ${dash(a, 3, "14 8")}/>` +
        [[48, 48], [352, 48], [48, 212], [352, 212]].map(([x, y]) => `<g transform="translate(${x} ${y})">${k}</g>`).join("") +
        `<path d="M170 15 H230 M170 245 H230" ${st(a, 8)}/>` + dot(200, 15, 3, c) + dot(200, 245, 3, c);
    }),
    d("ribbon-wave", 600, 180, (c, a) => {
      const tails = "M66 52 L20 60 L46 96 L20 142 L66 130Z M534 52 L580 60 L554 96 L580 142 L534 130Z";
      return fill(tails, a) + `<path d="M28 66 L60 60 M28 136 L60 126 M572 66 L540 60 M572 136 L540 126" ${dash(c, 2, "5 5")} opacity="0.5"/>` +
        `<path d="M60 50 L66 66 V50Z M540 50 L534 66 V50Z" fill="${c}"/>` +
        `<path d="M60 50 Q180 20 300 50 T540 50 V130 Q420 100 300 130 T60 130Z" fill="${c}"/>` +
        `<path d="M70 58 Q180 30 300 58 T530 58" ${st("#ffffff", 6, 'opacity="0.14"')}/>` +
        `<path d="M70 64 Q180 36 300 64 T530 64" ${dash(a, 2.5, "10 7")}/><path d="M530 116 Q420 88 300 116 T70 116" ${dash(a, 2.5, "10 7")}/>` +
        sparkle(180, 12, 8, a) + sparkle(420, 164, 8, a) + dot(204, 14, 2.6, a) + dot(396, 166, 2.6, a);
    }),
    d("hex-badge", 300, 300, (c, a) => {
      const h = "M150 15 L270 82 V218 L150 285 L30 218 V82Z";
      const pts = [[150, 15], [270, 82], [270, 218], [150, 285], [30, 218], [30, 82]];
      return shade(h, a, 7, 7) + fill(h, c) +
        `<polygon points="150,38 250,94 250,206 150,262 50,206 50,94" ${st(a, 4)}/><polygon points="150,50 240,100 240,200 150,250 60,200 60,100" ${st(a, 1.3)}/>` +
        `<path d="M34 86 L150 20" ${st("#ffffff", 4, 'opacity="0.2"')}/>` +
        pts.map(([x, y]) => dot(x + (150 - x) * 0.1, y + (150 - y) * 0.1, 3.2, a)).join("") +
        `<polygon points="${star(150, 70, 9, 3.8, 5)}" fill="${a}"/>` + `<polygon points="${star(150, 230, 9, 3.8, 5)}" fill="${a}"/>`;
    }),
    d("shield", 300, 340, (c, a) => {
      const s = "M150 15 L275 55 V160 C275 240 220 295 150 325 C80 295 25 240 25 160 V55Z";
      return shade(s, a, 7, 7) + fill(s, c) +
        `<path d="M150 15 L150 325 C80 295 25 240 25 160 V55Z" fill="#ffffff" opacity="0.08"/>` +
        `<path d="M150 38 L252 71 V160 C252 228 206 274 150 300 C94 274 48 228 48 160 V71Z" ${st(a, 4)}/>` +
        `<path d="M150 50 L242 80 V160 C242 222 200 264 150 288 C100 264 58 222 58 160 V80Z" ${st(a, 1.3)}/>` +
        [118, 150, 182].map((x, i) => `<polygon points="${star(x, i === 1 ? 82 : 92, i === 1 ? 10 : 7, i === 1 ? 4.2 : 3, 5)}" fill="${a}"/>`).join("") +
        dot(150, 268, 3, a) + dot(136, 262, 2, a) + dot(164, 262, 2, a);
    }),
    d("burst-12", 300, 300, (c, a) => {
      const s = `M${star(150, 150, 140, 104, 16).replace(/ /g, " L")}Z`;
      return shade(s, a, 7, 7, 0.7) + fill(s, c) +
        `<circle cx="150" cy="150" r="88" fill="${a}" opacity="0.3"/><circle cx="150" cy="150" r="88" ${st(a, 3)}/><circle cx="150" cy="150" r="78" ${dash(a, 2, "0.1 7")}/>` +
        `<path d="M86 96 A80 80 0 0 1 118 74" ${st("#ffffff", 5, 'opacity="0.25"')}/>`;
    }),
    d("label-scroll", 600, 220, (c, a) => {
      const body = "M92 46 Q196 30 300 46 T508 46 V172 Q404 156 300 172 T92 172Z";
      const roll = (x: number, s: number) => `<g transform="translate(${x} 0) scale(${s} 1)">` +
        `<rect x="-34" y="36" width="34" height="146" fill="${a}"/><path d="M-26 44 V174" ${st("#ffffff", 4, 'opacity="0.3"')}/><path d="M-6 44 V174" ${st(c, 2, 'opacity="0.25"')}/>` +
        [36, 182].map((y) => `<ellipse cx="-17" cy="${y}" rx="17" ry="8" fill="${a}"/><ellipse cx="-17" cy="${y}" rx="17" ry="8" ${st(c, 3)}/><ellipse cx="-15" cy="${y}" rx="7" ry="3.4" ${st(c, 2)}/>`).join("") + `</g>`;
      return `<path d="${body}" fill="${a}" opacity="0.6" transform="translate(6 7)"/><path d="${body}" fill="${c}"/>` + roll(92, 1) + roll(508, -1) +
        `<path d="M110 60 Q205 46 300 60 T490 60" ${dash(a, 2.2)}/><path d="M490 158 Q395 144 300 158 T110 158" ${dash(a, 2.2)}/>` +
        sparkle(300, 16, 9, a) + dot(276, 20, 2.6, a) + dot(324, 20, 2.6, a);
    }),
    d("label-cartouche", 500, 220, (c, a) => {
      const k = "M64 30 H436 A24 24 0 0 0 460 54 V84 L488 110 L460 136 V166 A24 24 0 0 0 436 190 H64 A24 24 0 0 0 40 166 V136 L12 110 L40 84 V54 A24 24 0 0 0 64 30Z";
      const inn = "M70 44 H430 A26 26 0 0 0 446 60 V90 L468 110 L446 130 V160 A26 26 0 0 0 430 176 H70 A26 26 0 0 0 54 160 V130 L32 110 L54 90 V60 A26 26 0 0 0 70 44Z";
      const top = bs("M200 18 C220 6 240 6 250 16 C260 6 280 6 300 18", 4, c, 0.15, 0.15) + diamond(250, 10, 5, 7, a);
      return shade(k, a, 6, 6, 0.6) + fill(k, c) + `<path d="${inn}" ${st(a, 3)}/>` +
        top + `<g transform="translate(0 220) scale(1 -1)">${top}</g>` +
        `<path d="M110 36 H390" ${st("#ffffff", 3, 'opacity="0.2"')}/>` +
        [[76, 110], [424, 110]].map(([x, y]) => diamond(x, y, 6, 9, a) + dot(x, y - 18, 2.2, a) + dot(x, y + 18, 2.2, a)).join("");
    }),
  ] };
