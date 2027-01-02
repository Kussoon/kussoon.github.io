import {
  line,
  nearby,
  reference,
  comparable,
  signed,
  fmt,
  formatRatio,
  dateLabel,
  displayProse,
  retailName,
  perUnit,
  yoyLabel,
  sourceSpec,
  specText,
  specLegend,
  esc,
} from "./charts.js?v=1.1.2";

import { longTermCards, contrastRows, longTermCardBody, longTermCpi, featuredHistoryView, sharedComparison } from "./overview.js?v=1.1.2";
import { fxView } from "./fx.js?v=1.1.2";
import { priceMenu, priceMenuSections, longPriceContext, nominalComparison, longRanking } from "./price-menu.js?v=1.1.2";
import { livingView } from "./living.js?v=1.1.2";
// A fee detail is opened only by explicitly choosing that series.
const livingState={ group:"", id:"", left:"", right:"", range:"all" };
const retailTabs=new Set(["compare","trend","fx"]);
let livingData;
let menuReady, menuSections=[], menuRetail=new Map();

const $ = (id) => document.getElementById(id);
const cache = new Map();
function load(file) {
  if (!cache.has(file))
    cache.set(
      file,
      fetch("data/" + file + ".json?v=1.1.2")
        .then((r) => {
          if (!r.ok) throw Error(r.status);
          return r.json();
        })
        .catch((e) => {
          cache.delete(file);
          throw e;
        }),
    );
  return cache.get(file);
}
let cat,
  rank,
  revision = 0,
  item,
  current = [],
  active = [],
  chartState;
const st = {
  tab: "compare",
  area: "13100",
  code: "2102",
  freq: "annual",
  period: "start",
  mode: "price",
  from: "",
  to: "",
  base: "",
  point: "",
  left: "",
  right: "",
  rankPeriod: "1970-2025",
  order: "up",
  category: "all",
  fxShow: true,
  refHidden: new Set(),
};
const freqName = () => (st.freq === "annual" ? "年平均" : "月別");
const city = (a) => cat.cities[a] || "全国統一価格";
const multiple = (p) => formatRatio(1 + p / 100) + "倍";
const money = (n) => fmt(n) + "円";
const btn = (id, label, attr = "") =>
  '<button type="button" ' + id + " " + attr + ">" + label + "</button>";
function select(id, label, entries, value, extra = "") {
  return (
    "<label>" +
    label +
    '<select id="' +
    id +
    '" ' +
    extra +
    ">" +
    entries
      .map(
        ([k, v, dis]) =>
          '<option value="' +
          esc(k) +
          '" ' +
          (String(k) === value ? "selected " : "") +
          (dis ? "disabled" : "") +
          ">" +
          esc(v) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
const source = (p) =>
  '<a target="_blank" rel="noopener noreferrer" href="' +
  esc(p.url) +
  '" title="統計表（出典）">出典 ↗</a>';
function top() {
  $("topPeriod").textContent = "昔と最近の比較";
  $("updated").textContent =
    "小売物価データ更新：" + dateLabel(cat.updated) +
    "（年平均は" + dateLabel(cat.dates.annual) +
    "、月別は最長" + dateLabel(cat.dates.monthly) +
    "まで）。ページの最終更新日とは異なります。";
}
async function historic() {
  try {
    const [refs, fees] = await Promise.all([load("references"),load("living")]);
    livingData=fees;
    $("updated").textContent += " 料金・参考指標の調査更新："+dateLabel(fees.updated)+"。";
    const cards=longTermCards(fees);
    $("cards").innerHTML=cards.map(c=>btn(
      'data-living-card="'+esc(c.id)+'" data-living-group="'+esc(c.group)+'" data-from-year="'+esc(c.old.t)+'" data-to-year="'+esc(c.now.t)+'"',
      longTermCardBody(c)
    )).join("") || "比較できるデータがありません。";
    $("topLegend").innerHTML=cards.length?
      '<span><i class="mini-before"></i>薄い色：昔の価格</span><span><i class="mini-after"></i>濃い色：最近の価格</span>':"";
    $("topCpi").innerHTML=longTermCpi(refs.cpi.annual,cat.dates.annual);
    const retail=new Map();
    const codes=cat.items.flatMap(i=>i.codes.filter(c=>cat.areas[c]?.includes("13100")));
    // Load the featured retail examples first, then catalogue prices from their
    // existing official annual data. Cache is shared with the detail pane.
    const read=async c=>{
      try{retail.set(c,await data("13100","annual",c))}
      catch(err){console.error("Menu price",c,err)}
    };
    await Promise.all(["1412","1021"].map(read));
    $("historyView").innerHTML=featuredHistoryView(contrastRows(fees,retail),cards);
    const remaining=[...new Set(codes)].filter(c=>!retail.has(c));
    for(let i=0;i<remaining.length;i+=10)await Promise.all(remaining.slice(i,i+10).map(read));
    menuSections=priceMenuSections(cat,fees,retail);
    $("priceMenu").innerHTML=priceMenu(menuSections);
    menuRetail=new Map(menuSections.flatMap(s=>s.groups.flatMap(g=>g.entries.filter(e=>e.kind==="retail").flatMap(e=>e.codes))).map(c=>[c,retail.get(c)]));
    rank=longRanking(menuRetail,cat.dates.annual);
  } catch (err) {
    $("cards").textContent = "価格データを読み込めません。通信状態を確認してください。";
    $("historyView").textContent = "長期データを読み込めません。通信状態を確認してください。";
    $("topCpi").textContent = "CPIを読み込めません。";
    $("priceMenu").textContent="価格データを読み込めません。再読み込みしてください。";
    console.error(err);
  }
}
function syncDetailNavigation() {
  const retail=retailTabs.has(st.tab);
  $("tabs").hidden=!retail;
  for (const b of $("tabs").children)
    b.setAttribute("aria-pressed",retail&&b.dataset.tab===st.tab);
  $("detailTitle").textContent=st.tab==="rank"?"小売価格の倍率ランキング":
    retail?(retailName(cat,st.code)||"品目")+"の詳細":"価格・料金の詳細";
}
// Rank filters follow the actual catalogue groups, not raw statistical
// category names (e.g. fuel and haircuts belong to different menu sections).
function rankGroups() {
  return menuSections.flatMap(s=>s.groups.map(g=>({
    id:s.id+":"+g.title,label:s.label+"／"+g.title,
    codes:g.entries.filter(e=>e.kind==="retail").flatMap(e=>e.codes)
  })).filter(g=>g.codes.length));
}
function selectors() {
  if (st.tab === "rank") {
    $("selectors").innerHTML =
      '<div class="controls">' +
      select(
        "rankPeriod",
        "比較期間",
        [...new Set(rank.map((r) => r[0]))]
          .sort()
          .reverse()
          .map(p=>[p,p.split("-").map(t=>dateLabel(t)).join(" → ")]),
        st.rankPeriod,
      ) +
      select(
        "category",
        "分類",
        [["all", "すべて"], ...rankGroups().map(g=>[g.id,g.label])],
        st.category,
      ) +
      select(
        "order",
        "並べ替え",
        [
          ["up", "倍率の高い順"],
          ["down", "倍率の低い順"],
        ],
        st.order,
      ) +
      "</div>";
    return;
  }
  const opts = item.codes.filter(c=>c===st.code||menuRetail.has(c)).map(c=>[c,cat.aliases[c],false]);
  $("selectors").innerHTML =
    '<div class="controls product-controls"><label>品目<span class="chosen-product">'+esc(retailName(cat,st.code))+'</span></label>' +
    select("code", "銘柄", opts, st.code) +
    '<label>価格の種類<span class="chosen-product">年平均</span></label>' +
    "</div>" +
    '<details class="guide"><summary>調査規格の見方</summary>' +
    esc(displayProse(item.note)) +
    "　銘柄符号 " +
    st.code +
    "。各時点の条件は詳細で確認できます。品目・銘柄・調査規格は統計表の表記に基づき、記号・句読点と重複の一部を整理しています。</details>";
}
function direction(n) {
  return n > 0 ? "rise" : n < 0 ? "fall" : "flat";
}
function rankView() {
  const rows = rank
    .filter(
      ([p, a, c]) =>
        p === st.rankPeriod &&
        a === st.area &&
        menuRetail.has(c) &&
        (st.category === "all" ||
          rankGroups().find(g=>g.id===st.category)?.codes.includes(c)),
    )
    .sort((a, b) => (a[3] - b[3]) * (st.order === "up" ? -1 : 1));
  const max = Math.max(1, ...rows.map((r) => Math.abs(r[3])));
  $("view").innerHTML =
    "<h2>年平均価格の倍率　" +
    rows.length +
    '件</h2><p class="muted">東京都区部の長期比較。※は同じ品目・量の公表価格の参考倍率（規格変更あり）。品目を選ぶと比較元と比較先を確認できます。</p>' +
    (rows.length
      ? rows
          .map(([, a, c, p, u, x, y, historical], i) =>
            btn(
              'class="rank" data-pick="' + c + '"',
              '<span class="no">' +
                (rows.findIndex((r) => r[3] === p) + 1) +
                '</span><span><span class="rail"><b>' +
                esc(retailName(cat,c)) + (historical?" ※":"") +
                '</b><strong class="' +
                direction(p) +
                '">' +
                formatRatio(y/x)+"倍" +
                "</strong></span>" +
                '<span class="track"><i class="' +
                direction(p) +
                '" style="width:' +
                (Math.abs(p) / max) * 100 +
                '%"></i></span>' +
                '<span class="muted">' +
                money(x) +
                " → " +
                money(y) +
                " / " +
                esc(u) +
                "</span></span>",
            ),
          )
          .join("")
      : "<p>この条件で比較できる銘柄はありません。</p>");
}
async function data(a, f = st.freq, c = st.code) {
  if (!cat.areas[c]?.includes(a)) return [];
  const file = c + "-" + a + "-" + f;
  if (cat.missing.includes(file)) return [];
  const d = await load(file);
  if (d.rows) return d.rows;
  let j = 0;
  d.rows = d.points.map(([t, raw, val, k, yoy, src, note, factor]) => {
    while (d.changes[j + 1]?.[0] <= t) j++;
    const [id, unit, target, hold] = d.segments[k],
      [, name, spec] = d.changes[j];
    return {
      a,
      c,
      t,
      raw,
      val,
      id,
      unit,
      target,
      hold,
      name,
      spec,
      note,
      yoy,
      factor,
      url: d.sources[src],
    };
  });
  return d.rows;
}
function dateOptions(rs) {
  return rs.map((p) => [
    p.t,
    dateLabel(p.t) + (p.raw == null ? "（欠測）" : ""),
  ]);
}
function info(p) {
  if (!p) return "";
  return (
    '<div class="info"><b>' +
    city(p.a) +
    "　" +
    dateLabel(p.t) +
    (p.t.length === 4 ? "平均" : "") +
    "</b>" +
    (p.raw == null
      ? "<p>数値なし " + esc(p.note) + "</p>"
      : "<p><strong>" +
        money(p.raw) +
        "</strong> / " +
        esc(p.unit) +
        (p.unit !== p.target || p.raw !== p.val
          ? "　換算 " + money(p.val) + " / " + esc(p.target)
          : "") +
        "</p>") +
    '<div class="source-spec"><small>調査規格（統計表に基づく）</small><div>' +
    esc(sourceSpec(p)) +
    "</div>"+(specLegend(p)?'<small>'+specLegend(p)+'</small>':'')+"</div>" +
    (p.hold ? '<p class="warning">比較対象外　' + esc(p.hold) + "</p>" : "") +
    (p.yoy != null ? "<span>" + yoyLabel(p.t) + " " + multiple(p.yoy) + "　</span>" : "") +
    source(p) +
    "</div>"
  );
}
function priceBars(points, unit, raw = false) {
  const max = Math.max(...points.map(([, p]) => (raw ? p.raw : p.val)), 1);
  return (
    '<div class="bars"><div class="muted">0円から表示　／　' +
    esc(perUnit(unit)) +
    "</div>" +
    points
      .map(([label, p], i) => {
        const v = raw ? p.raw : p.val;
        return (
          '<div class="bar"><b>' +
          label +
          '</b><div><i style="width:' +
          (100 * v) / max +
          "%;background:var(--c" +
          (p.color ?? i) +
          ')"></i></div><strong>' +
          money(v) +
          "</strong></div>"
        );
      })
      .join("") +
    "</div>"
  );
}
function comparisonView(rs) {
  const context=longPriceContext(rs,cat.dates.annual);
  if(!context)return empty();
  const latest=context.now;
  const left=rs.find(p=>p.t===st.left&&nominalComparison(context,p,latest))??context.old;
  const right=rs.find(p=>p.t===st.right&&nominalComparison(context,p,latest))??latest;
  st.left = left.t;
  st.right = right.t;
  const opts = dateOptions(rs.filter(p=>nominalComparison(context,p,latest)));
  const evaluated=nominalComparison(context,left,right);
  const strict=comparable(left,right), ok=!!evaluated,
    same = strict&&left.unit === right.unit && left.factor === right.factor;
  let html =
    "<h2>" +
    city(left.a) +
    "の" +
    freqName() +
    '価格</h2><div class="controls two">' +
    select("left", "比較元", opts, left.t) +
    select("right", "比較先", opts, right.t) +
    "</div>";
  if (latest.t < cat.dates[st.freq])
    html +=
      '<p class="muted">東京都区部のこの銘柄の最終収録は' +
      dateLabel(latest.t) +
      "です。</p>";
  if (ok) {
    const diff=same?right.raw-left.raw:evaluated.y-evaluated.x, pct=(evaluated.ratio-1)*100;
    html +=
      '<div class="delta ' +
      direction(pct) +
      '"><b>' +
      signed(diff) +
      "円</b><strong>" +
      formatRatio(evaluated.ratio)+"倍" +
      "</strong><span> / " +
      esc(same ? left.unit : left.target) +
      "</span></div>" +
      priceBars(
        [
          [dateLabel(left.t), left],
          [dateLabel(right.t), right],
        ],
        same ? left.unit : left.target,
        same,
      );
    if(evaluated.historical)html+='<p class="muted">※ 同じ品目・量の公表価格の参考比較（調査規格変更あり）。</p>';
  } else
    html +=
      '<p class="warning">' +
      (left.raw == null || right.raw == null
        ? "欠測があるため比較できません。"
        : "調査規格や資料が異なるか、比較に必要な確認ができていないため、差額と倍率は表示しません。") +
      "</p>";
  // Only combine literally identical, comparable specifications; otherwise retain both original details.
  const shared = strict && same ? sharedComparison(left, right) : "";
  return html + (shared || '<div class="two">' + info(left) + info(right) + "</div>");
}
function empty() {
  return (
    '<div class="empty">東京都区部のこの銘柄に' +
    freqName() +
    "の数値はありません。他地域の価格では補いません。</div>"
  );
}
function latestBox(rs, a, annual=[]) {
  const p = rs.filter((p) => p.raw != null).at(-1);
  const shared=p&&annual.some(q=>q.t===p.t.slice(0,4)&&q.raw!=null&&q.url===p.url);
  return (
    '<div class="latest"><b>月別の最終収録　</b>' +
    city(a) +
    "　" +
    (p
      ? dateLabel(p.t) +
        "　<strong>" +
        money(p.raw) +
        "</strong> / " +
        esc(p.unit) +
        (p.yoy != null
          ? "　前年同月比 " + multiple(p.yoy) + ""
          : "　前年同月比は比較不可") +
        "　" +
        source(p)
      : "収録なし") +
    (shared?'<small class="monthly-source-note">この年の年平均と月別の価格は、同じ統計表に掲載されています。</small>':"") +
    (p && p.t<cat.dates.monthly?'<small class="monthly-source-note">この品目の月別データは表示の年月まで収録しています。</small>':"") +
    "</div>"
  );
}
function months(t) {
  return t.length === 4 ? +t : +t.slice(0, 4) * 12 + Number(t.slice(5)) - 1;
}
function trendView() {
  const list = ["13100"];
  const controls = "";
  const valid = current
    .flat()
    .filter((p) => p.raw != null)
    .map((p) => p.t)
    .sort();
  if (!valid.length) return controls + empty();
  const first = valid[0],
    end = valid.at(-1);
  const ts = [
    ...new Set(
      current
        .flat()
        .map((p) => p.t)
        .filter((t) => t >= first && t <= end),
    ),
  ].sort();
  const range = [
    ["1", "直近1年"],
    ["5", "5年"],
    ["10", "10年"],
    ["20", "20年"],
    ["30", "30年"],
    ["all", "全期間"],
    ["custom", "期間指定"],
  ];
  let lo = first,
    hi = end;
  if (st.period === "start") lo = first;
  else if (st.period === "custom") {
    lo = ts.includes(st.from) ? st.from : first;
    hi = ts.includes(st.to) ? st.to : end;
  } else if (st.period !== "all") {
    const span = st.freq === "annual" ? +st.period : 12 * st.period;
    lo = ts.find((t) => months(t) > months(end) - span) || first;
  }
  st.from = lo;
  st.to = hi;
  let html =
    controls +
    '<div class="chips">' +
    range
      .map(([k, s]) =>
        btn(
          'data-period="' + k + '"',
          s,
          'aria-pressed="' + (st.period === k) + '"',
        ),
      )
      .join("") +
    "</div>";
  const choose = ts.map((t) => [t, dateLabel(t)]);
  if (st.period === "custom")
    html +=
      '<div class="controls two">' +
      select("from", "開始", choose, lo) +
      select("to", "終了", choose, hi) +
      "</div>";
  if (lo > hi) return html + "<p>終了を開始以降にしてください。</p>";
  const visible = ts.filter((t) => t >= lo && t <= hi),
    opts = visible.map((t) => [t, dateLabel(t)]);
  active = current
    .map((rs, i) => ({
      a: list[i],
      i: 0,
      rows: rs.filter((p) => p.t >= lo && p.t <= hi),
    }));
  const avail = active
    .flatMap((s) => s.rows.filter((p) => p.raw != null))
    .sort((a, b) => a.t.localeCompare(b.t));
  if (!visible.includes(st.point)) st.point = avail.at(-1)?.t || hi;
  const long=longPriceContext(current[0],cat.dates.annual);
  if (!visible.includes(st.base)) st.base = visible.includes(long?.old.t)?long.old.t:avail[0]?.t || lo;
  html +=
    '<div class="controls">' +
    select(
      "mode",
      "表示形式",
      [
        ["price", "価格（円）"],
        ["index", "倍率（基準＝1.00倍）"],
      ],
      st.mode,
    ) +
    (st.mode !== "price" ? select("base", "基準時点", opts, st.base) : "") +
    select("point", "詳細を見る時点", opts, st.point) +
    "</div>";
  if (!avail.length)
    return html + "<p>この期間に数値がありません。</p>";
  const units = [...new Set(avail.map((p) => p.target))];
  const format = st.mode;
  let blocks = "";
  const seen = new Set();
  const cuts = [];
  for (const g of active) {
    const base = g.rows.find((p) => p.t === st.base);
    const context=longPriceContext(current[0],cat.dates.annual);
    g.plot = g.rows.map((p, i) => {
      const prev = g.rows[i - 1],
        ref = reference(prev, p, cat.refs);
      if (
        prev &&
        nearby(prev, p) &&
        (prev.id !== p.id || prev.spec !== p.spec || p.unit !== prev.unit) &&
        prev.raw != null &&
        p.raw != null
      ) {
        const key = p.t + prev.spec + p.spec;
        if (!seen.has(key)) {
          seen.add(key);
          cuts.push([
            p.t,
            ref ? "参考" : p.id === prev.id ? "接続" : "分割",
            prev.spec,
            p.spec,
            g.a,
          ]);
        }
      }
      const y =
        format === "price"
          ? p.val
          : nominalComparison(context,base,p)?.ratio??null;
      return { ...p, y, ref };
    });
  }
  const hasRef = cuts.some((r) => r[1] === "参考");
  for (const u of units) {
    const ss = active.map((g) => ({
      ...g,
      plot: g.plot.map((p) => (p.target === u ? p : { ...p, y: null })),
    }));
    if (!ss.some((g) => g.plot.some((p) => p.y != null))) continue;
    blocks +=
      "<h3>" +
      freqName() +
      "　" +
      (format === "price"
        ? "円 / " + esc(u)
        : "倍率（基準＝1.00倍）") +
      "</h3>" +
      line(ss, visible, format, st.point, $("view").clientWidth);
  }
  html +=
    '<p class="muted">' +
    dateLabel(lo) +
    " ～ " +
    dateLabel(hi) +
    "　" +
    (format === "price"
      ? "比較単位に換算。グラフの点を選ぶと公表値のままの価格も確認できます。"
      : "同じ品目・量の公表価格の参考倍率。規格変更の箇所は線を分割。") +
    "</p>" +
    (blocks || "<p>基準時点に比較可能な数値がありません。</p>") +
    '<div class="legend">━ 同じ条件の価格　｜　線の切れ目は欠測・規格の変更' +
    (hasRef && format === "price"
      ? "<br><b>┄ 破線は参考としてつないだ箇所</b>　" +
        cat.refs[st.code] +
        "。2019年10月に持ち帰り除外を明記。年平均は変更年の前後を参考表示。"
      : "") +
    "</div>";
  if (cuts.length)
    html +=
      '<details class="guide"><summary>規格・系列の変更 ' +
      cuts.length +
      "件</summary>" +
      cuts
        .map(
          ([t, why, x, y, a]) =>
            "<p><b>" +
            dateLabel(t) +
            "　" +
            why +
            "（" +
            city(a) +
            "）</b><br>" +
            esc(specText(x)) +
            " → " +
            esc(specText(y)) +
            "</p>",
        )
        .join("") +
      "</details>";
  chartState = { visible };
  return html + '<div id="detail">' + details() + "</div>";
}
function details() {
  const pts = active.map((g) => ({
    ...g.plot.find((p) => p.t === st.point),
    area: g.a,
    color: g.i,
  }));
  let html = "<h3>" + dateLabel(st.point) + "　" + freqName() + "</h3>";
  return (
    html +
    '<div class="two">' +
    pts
      .map((p) =>
        p.t
          ? "<div>" +
            (st.mode === "price"
              ? ""
              : p.y == null
                ? "比較不可"
                : "倍率 " + formatRatio(p.y) + "倍") +
            info(p) +
            "</div>"
          : "<p>" + city(p.area) + "　収録なし</p>",
      )
      .join("") +
    "</div>"
  );
}
function point(t) {
  st.point = t;
  $("point").value = t;
  for (const el of document.querySelectorAll("[data-time]"))
    el.classList.toggle("selected", el.dataset.time === t);
  $("detail").innerHTML = details();
}
async function render() {
  const rev = ++revision;
  chartState = null;
  // Invalidate the previous content *before* changing the item title or
  // waiting on any promise. Otherwise a slow monthly request can leave
  // the new name paired with prices and links for the previous item.
  $("view").setAttribute("aria-busy","true");
  $("view").innerHTML='<p class="empty detail-loading" role="status">データを読み込んでいます…</p>';
  $("selectors").innerHTML="";
  try {
    // Keep global navigation out of an individual item's detail view.
    syncDetailNavigation();
    if(st.tab==="living"){

      livingData = livingData || await load("living");
      if(rev!==revision)return;
      // Do not let livingView's generic fallback silently open a different series.
      if(!livingData.series.some(s=>s.id===livingState.id&&s.group===livingState.group)){
        $("selectors").innerHTML="";
        $("view").innerHTML="<p>品目一覧から料金・指標を選び直してください。</p>";
        $("view").removeAttribute("aria-busy");
        return;
      }
      const out=livingView(livingData,livingState,$("view").clientWidth,{categoryMenu:true});
      $("selectors").innerHTML=out.selectors;
      $("view").innerHTML=out.html;
      $("view").removeAttribute("aria-busy");
      return;
    }
    item = cat.items.find((i) => i.codes.includes(st.code));
    if(menuReady)await menuReady;
    if(st.tab==="rank"&&!rank)rank=[];
    if (rev !== revision) return;
    selectors();
    if (st.tab === "rank") {
      rankView();
      $("view").removeAttribute("aria-busy");
      return;
    }
    const group = ["13100"];
    const [all, monthly, refData] = await Promise.all([
      Promise.all(group.map((a) => data(a))),
      st.tab === "compare" ? data(st.area, "monthly") : [],
      st.tab === "fx" ? Promise.all([load("fx"),load("references")]) : [],
    ]);
    if (rev !== revision) return;
    current = all;
    if (st.tab === "fx") {
      const result = fxView({data:refData[0], refs:refData[1], rows:all[0], st, select, btn, width:$("view").clientWidth, name:cat.aliases[st.code], city:city(st.area),latest:cat.dates.annual});
      chartState = { visible:result.visible, fx:true };
      $("view").innerHTML = result.html;
      $("view").removeAttribute("aria-busy");
      return;
    }
    const main =
      st.tab === "compare"
        ? comparisonView(all[0]) + latestBox(monthly, st.area, all[0])
        : trendView();
    $("view").innerHTML = main;
    $("view").removeAttribute("aria-busy");
  } catch (err) {
    if (rev === revision) fail();
    console.error(err);
  }
}
function reset() {
  Object.assign(st, {
    point: "",
    base: "",
    left: "",
    right: "",
    from: "",
    to: "",
    period: "start",
    mode: "price",
  });
}
function pick(c, origin) {
  reset();
  st.code = c;
  if (origin.closest("#cards,#priceMenu"))
    Object.assign(st, { tab: "compare", area: "13100", freq: "annual", left: origin.dataset.fromYear || "", right: origin.dataset.toYear || "" });
  if (st.tab === "rank") {
    st.tab = "compare";
    st.freq = "annual";
    [st.left, st.right] = st.rankPeriod.split("-");
  }
  render();
  $("explore").scrollIntoView({ block: "start" });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.livingCard) {
    Object.assign(livingState,{group:b.dataset.livingGroup,id:b.dataset.livingCard,left:b.dataset.fromYear||"",right:b.dataset.toYear||"",range:"all"});
    st.tab="living";render();$("explore").scrollIntoView({block:"start"});return;
  }
  if(b.dataset.menuTab==="rank"){
    st.tab="rank";st.point="";
    render();$("explore").scrollIntoView({block:"start"});return;
  }
  if (b.dataset.pick) return pick(b.dataset.pick, b);
  if (b.dataset.tab) {
    if(!retailTabs.has(st.tab)||!retailTabs.has(b.dataset.tab))return;
    st.tab = b.dataset.tab;
    st.point = "";
    if(st.tab==="fx"){st.mode="index";st.base="";st.period="start";st.from="";st.to="";}
    if(st.tab==="trend"){st.mode="price";st.base="";st.period="all";}
    render();
  }
  if (b.dataset.livingRange) { livingState.range=b.dataset.livingRange; render(); return; }
  if (b.dataset.period) {
    st.period = b.dataset.period;
    st.point = "";
    st.base = "";
    render();
  }
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.ref) { st.refHidden[el.checked ? "delete" : "add"](el.dataset.ref); render(); return; }
  if (el.id === "fxShow") { st.fxShow = el.checked; render(); return; }
  if (el.tagName !== "SELECT") return;
  if(el.id.startsWith("living")){
    const key=el.id.slice(6).toLowerCase();
    livingState[key]=el.value;
    if(key==="group"||key==="id"){livingState.left="";livingState.right="";}
    render();return;
  }
  if (el.id === "point") { if (st.tab === "fx") { st.point = el.value; render(); return; } return chartState && point(el.value); }
  if (el.id === "freq" || el.id === "code") reset();
  if (el.id === "area") return;
  st[el.id] = el.value;
  render();
});
$("view").addEventListener("click", (e) => {
  const lp=e.target.closest("[data-living-date]");
  if(st.tab==="living"&&lp){livingState.right=lp.dataset.livingDate;render();return;}
  const svg = e.target.closest("svg.plot");
  if (!svg || !chartState || !chartState.visible.length) return;
  const r = svg.getBoundingClientRect();
  const x = ((e.clientX - r.left) * svg.viewBox.baseVal.width) / r.width;
  const target =
    months(chartState.visible[0]) +
    (x - Number(svg.dataset.left)) / Number(svg.dataset.step);
  const t =
    e.target.closest("[data-time]")?.dataset.time ||
    chartState.visible.reduce((a, b) =>
      Math.abs(months(a) - target) < Math.abs(months(b) - target) ? a : b,
    );
  if (t) { if (chartState.fx) { st.point = t; render(); } else point(t); }
});
let resize;
window.addEventListener("resize", () => {
  clearTimeout(resize);
  if (chartState || st.tab==="living") resize = setTimeout(render, 150);
});
function fail() {
  $("view").removeAttribute("aria-busy");
  $("view").innerHTML =
    "<p>データを読み込めません。通信状態を確認して再読み込みしてください。</p>";
}
load("catalog")
  .then((c) => {
    cat = c;
    st.rankPeriod = "1970-" + c.dates.annual;
    st.right = c.dates.annual;
    top();
    menuReady=historic();
    render();
  })
  .catch(() => {
    $("cards").textContent = "読み込みに失敗しました。";
    fail();
  });

