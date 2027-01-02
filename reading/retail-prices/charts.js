const formatters = [0, 1, 2].map(
  (maximumFractionDigits) =>
    new Intl.NumberFormat("ja-JP", { maximumFractionDigits }),
);
export const fmt = (n, d = 2) => formatters[d].format(n);
// Multipliers use decimal half-up at two places. Allow only a machine-
// precision tolerance for division artifacts (9.35 / 10 = 0.9349999999999999).
const ratioFormatter = new Intl.NumberFormat("ja-JP", {
  minimumFractionDigits:2, maximumFractionDigits:2, useGrouping:false
});
export const formatRatio = n => ratioFormatter.format(
  Math.sign(n)*Math.round((Math.abs(n)+Number.EPSILON*Math.max(1,Math.abs(n)))*100)/100
);
export const signed = (n, d = 2) => (n > 0 ? "+" : "") + fmt(n, d);
// Presentation only: keep ISO keys and exact source descriptions unchanged.
export const dateLabel = (t, kind="") => {
  const [y,m,d]=t.split("-");
  return y+(m?"年"+Number(m)+"月"+(d?Number(d)+"日":""):kind.includes("年度")?"年度":"年");
};
export const displayProse = s => String(s??"").replace(/\b\d{4}-\d{2}(?:-\d{2})?\b/g, t=>dateLabel(t)).replaceAll("〜","～").replaceAll("以後","以降").replaceAll("東京都23区","東京23区");
// Annual observations and monthly observations have distinct comparison bases.
// The stored yoy number is the same data field for both frequencies.
export const yoyLabel = t => /^\d{4}$/.test(t)?"前年比":"前年同月比";
// Display punctuation consistently while preserving the source wording and
// the untouched source strings used for comparison/segmentation.
export const specText = s => String(s??"").trim().replace(/[~〜]/g,"～").replaceAll("(","（").replaceAll(")","）").replace(/\s*[,，]\s*/g,"、").replace(/\s*:\s*/g,"：");
export const sourceSpec = p => {
  const name=specText(p.name),spec=specText(p.spec);
  // The historical table sometimes repeats the exact item name inside
  // Japanese quotes at the beginning of its specification (e.g. cabbage).
  // Retain the entire original specification, but avoid adding the name twice.
  if(name&&spec.startsWith("「"+name+"」"))return spec;
  return [...new Set([name,spec].filter(Boolean))].join("　");
};
export const specLegend = p => String(p.spec??"").includes("●商標指定")?
  '（●商標指定：商標名のみを指定。<a href="https://www.stat.go.jp/data/kouri/doukou/yougo.htm" target="_blank" rel="noopener noreferrer">統計局の用語解説 ↗</a>）':"";
export const retailName = (cat,code) => cat.aliases[code] || cat.items.find(i=>i.codes.includes(code))?.name || "";
export const displayUnit = unit => ({
  "年度":"1年あたり","年":"1年あたり","1年":"1年あたり",
  "月":"1か月あたり","1か月":"1か月あたり","時間":"1時間","g":"1g",
  "個":"1個","通":"1通","人・片道":"1人・片道"
}[unit] || unit);
export const perUnit = unit => {
  const u=displayUnit(unit);
  return u.endsWith("あたり")?u:u+"あたり";
};
export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const annual = (p) => p.t.length === 4;
function time(t) {
  return t.length === 4 ? +t : +t.slice(0, 4) * 12 + Number(t.slice(-2));
}
export function nearby(p, q) {
  return p?.raw != null && q?.raw != null && time(q.t) - time(p.t) === 1;
}
export function reference(p, q, approved) {
  if (
    !nearby(p, q) ||
    p.c !== q.c ||
    p.a !== q.a ||
    !approved[p.c] ||
    p.unit !== q.unit ||
    p.target !== q.target
  )
    return false;
  if (annual(p))
    return (
      (q.t === "2019" || q.t === "2020") &&
      [p, q].every((x) =>
        x.t === "2019" ? x.hold === "年内改定・年報表頭基準" : !x.hold,
      )
    );
  return q.t === "2019-10" && !p.hold && !q.hold;
}
// Two carefully reviewed long-term Tokyo endpoints. The historical table and
// 2025 annual report describe the same ordinary white bread or potato and
// the same 1kg quantity: the segment break is a source/name boundary, not a
// different product or unit. Restrict the exception to the verified years
// and exact specifications; do not join all historic series or chart gaps.
function reviewedHistoricalPrice(p,q){
  if(p.a!=="13100"||p.unit!=="1kg"||q.unit!=="1kg"||p.target!=="1kg"||q.target!=="1kg"||p.factor!==1||q.factor!==1)return false;
  const [old,now]=p.t<q.t?[p,q]:[q,p];
  if(old.t!=="1970"||now.t!=="2025")return false;
  const reviewed={
    "1021":["1021-13100-a03","1021-13100-a05","食パン","「食パン」普通品,1kg","普通品"],
    "1412":["1412-13100-a01","1412-13100-a03","じゃがいも","ばれいしょ","じゃがいも"]
  }[old.c];
  return !!reviewed&&old.id===reviewed[0]&&now.id===reviewed[1]&&old.name===reviewed[2]&&now.name===reviewed[2]&&old.spec===reviewed[3]&&now.spec===reviewed[4];
}
export function comparable(p, q) {
  if (
    p?.raw == null ||
    q?.raw == null ||
    p.hold ||
    q.hold ||
    p.a !== q.a ||
    p.c !== q.c ||
    p.target !== q.target ||
    annual(p) !== annual(q) ||
    !p.val
  )
    return false;
  if (p.id === q.id) return true;
  if (reviewedHistoricalPrice(p,q)) return true;
  // Only the reviewed 77/78g cup-noodle endpoint comparison can span a held annual value.
  return (
    p.c === "1051" &&
    annual(p) &&
    [p, q].every((x) => x.t >= "2002" && x.t !== "2019" && x.target === "100g")
  );
}
export function comparison(p, q, raw) {
  if (!comparable(p, q)) return null;
  const x = p.raw * p.factor,
    y = q.raw * q.factor;
  return {
    diff: raw ? q.raw - p.raw : y - x,
    pct:
      (Math.sign(y - x) * Math.round(Math.abs(((y - x) * 10000) / x) + 1e-8)) /
      100,
  };
}
function dot(i, x, y, r) {
  if (i === 1)
    return (
      '<rect x="' +
      (x - r) +
      '" y="' +
      (y - r) +
      '" width="' +
      2 * r +
      '" height="' +
      2 * r +
      '"/>'
    );
  if (i === 2)
    return (
      '<path d="M' +
      x +
      " " +
      (y - r * 1.3) +
      "l" +
      r * 1.2 +
      " " +
      2.2 * r +
      "h-" +
      2.4 * r +
      'Z"/>'
    );
  if (i === 3)
    return (
      '<path d="M' +
      x +
      " " +
      (y - r * 1.4) +
      "l" +
      r * 1.4 +
      " " +
      r * 1.4 +
      " -" +
      r * 1.4 +
      " " +
      r * 1.4 +
      " -" +
      r * 1.4 +
      " -" +
      r * 1.4 +
      'Z"/>'
    );
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
}
export function line(groups, times, mode, focus, width) {
  const ys = groups
    .flatMap((g) => g.plot.map((p) => p.y))
    .filter((v) => v != null);
  if (!ys.length || !times.length) return "";
  const min = Math.min(...ys, ...(mode === "index" ? [1] : [])),
    max = Math.max(...ys, ...(mode === "index" ? [1] : []));
  const span = max - min || Math.abs(max) * 0.15 || 1;
  const step = span / 4,
    mag = 10 ** Math.floor(Math.log10(step));
  const inc = [1, 2, 2.5, 5, 10].find((n) => n * mag >= step) * mag;
  let low = Math.floor((min - span * 0.08) / inc) * inc;
  if (mode !== "rate") low = Math.max(0, low);
  const high = Math.ceil((max + span * 0.08) / inc) * inc;
  const w = Math.max(244, Math.floor(width)),
    h = w < 540 ? 230 : 286;
  const L = Math.max(42, fmt(high).length * 8 + 14 + (mode === "index" ? 15 : 0), fmt(low).length * 8 + 14 + (mode === "index" ? 15 : 0)),
    R = w - 14;
  const t0 = time(times[0]),
    last = time(times.at(-1)),
    dx = (R - L) / Math.max(1, last - t0);
  const x = (t) => (last === t0 ? (L + R) / 2 : L + (time(t) - t0) * dx);
  const y = (v) => 20 + (h * (high - v)) / (high - low);
  let grid = "",
    marks = "",
    paths = "",
    events = "",
    refs = new Set();
  const tickCount = Math.round((high - low) / inc);
  for (let j = 0; j <= tickCount; j++) {
    const val = low + inc * j;
    grid +=
      '<path d="M' +
      L +
      " " +
      y(val) +
      "H" +
      R +
      '" stroke="' +
      (Math.abs(val - (mode === "index" ? 1 : 0)) < 1e-6 ? "#7992a3" : "#dae5eb") +
      '"/><text text-anchor="end" x="' +
      (L - 7) +
      '" y="' +
      (y(val) + 5) +
      '">' +
      fmt(val) + (mode === "index" ? "倍" : "") +
      "</text>";
  }
  if (mode === "index" && low <= 1 && high >= 1) grid += '<path d="M' + L + " " + y(1) + "H" + R + '" stroke="#7992a3" stroke-dasharray="4 3"/>';
  const count = Math.min(
    times.length,
    Math.max(2, Math.floor((R - L) / (times[0].length === 4 ? 64 : 92))),
  );
  for (let j = 0; j < count; j++) {
    const t =
      times[Math.round((j * (times.length - 1)) / Math.max(1, count - 1))];
    grid +=
      '<text x="' +
      x(t) +
      '" y="' +
      (h + 46) +
      '" text-anchor="' +
      (count === 1
        ? "middle"
        : j === 0
          ? "start"
          : j === count - 1
            ? "end"
            : "middle") +
      '">' +
      dateLabel(t) +
      "</text>";
  }
  for (const g of groups) {
    const color = "var(--c" + g.i + ")";
    let prev,
      solid = "",
      dashes = "";
    for (const p of g.plot) {
      if (p.y == null) {
        prev = null;
        continue;
      }
      const xp = x(p.t),
        yp = y(p.y),
        pt = xp.toFixed(2) + " " + yp.toFixed(2);
      const near = nearby(prev, p);
      const dash = near && p.ref && mode === "price";
      const join = near && !dash && !prev.hold && !p.hold && p.id === prev.id;
      if (dash) dashes += "M" + x(prev.t) + " " + y(prev.y) + "L" + pt;
      if (
        near &&
        (prev.id !== p.id || prev.spec !== p.spec || prev.unit !== p.unit) &&
        !refs.has(p.t)
      ) {
        refs.add(p.t);
        events +=
          '<path d="M' +
          xp +
          " 15V" +
          (h + 20) +
          '" stroke="#9a5a21" stroke-opacity=".55" stroke-dasharray="2 5"/><path d="M' +
          (xp - 4) +
          ' 7h8l-4 7Z" fill="#9a5a21"/>';
      }
      solid += (join ? "L" : "M") + pt;
      marks +=
        '<g data-time="' +
        p.t +
        '" class="mark ' +
        (p.t === focus ? "selected" : "") +
        '" fill="' +
        (p.hold ? "#936017" : color) +
        '" stroke="white"><title>' +
        dateLabel(p.t) +
        " " +
        (mode === "index" ? formatRatio(p.y) + "倍" : fmt(p.y)) +
        "</title>" +
        dot(g.i, xp, yp, times.length > 60 && join ? 1.65 : 4.1) +
        "</g>";
      prev = p;
    }
    paths +=
      '<g fill="none" stroke="' +
      color +
      '" stroke-linejoin="round" stroke-width="2.6"><path d="' +
      solid +
      '"/><path d="' +
      dashes +
      '" stroke-dasharray="5 5"/></g>';
  }
  return (
    '<svg role="img" aria-label="価格の推移。詳細を見る時点を選択できます" class="plot" data-left="' +
    L +
    '" data-step="' +
    dx +
    '" viewBox="0 0 ' +
    w +
    " " +
    (h + 58) +
    '">' +
    grid +
    events +
    paths +
    marks +
    "</svg>"
  );
}

