// Одна страница на банк: получение выписки и переход к анализу.
// Старые адреса перенаправляются, в sitemap остаются только основные.
// Запуск: node make_seo.mjs <папка pwa> (вызывается из build.py).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] || path.join(here, "..", "pwa"));
const SITE = "https://fernwood.by";
const localRequire = createRequire(import.meta.url);
const html = localRequire("./page.js").readPage(here);
const brandLogo = html.match(/<svg class="logo"[^>]*>[\s\S]*?<\/svg>/)?.[0];
if (!brandLogo) throw new Error("Основной логотип Fernwood не найден в шаблоне главной");

const i0 = html.indexOf("const BANK_HELP = [");
if (i0 < 0) throw new Error("BANK_HELP не найден в analyzer.html");
const i1 = html.indexOf("\n    ];", i0);
const BANK_HELP = new Function("return " + html.slice(html.indexOf("[", i0), i1 + 6))();
const readBanks = BANK_HELP.filter(b => b.reads);
if (readBanks.length < 5) throw new Error("Слишком мало банков с поддержкой: " + readBanks.length);
const banks = BANK_HELP; // страницы делаем для всех банков списка: читаемые и нет

const SLUG = { belarusbank: "belarusbank", mtbank: "mtbank", vtb: "vtb", prior: "priorbank", bps: "sber-bank", alfa: "alfa-bank", belinvest: "belinvestbank",
  belapb: "belagroprombank", bnb: "bnb-bank", reshenie: "reshenie", paritet: "paritetbank", belveb: "belveb", bsb: "bsb-bank", tb: "technobank", bgpb: "belgazprombank", dabrabyt: "dabrabyt" };
const slug = b => SLUG[b.id] || b.id;
// «Анализ выписки МТБанка»: нужен родительный падеж
const GEN = { belarusbank: "Беларусбанка", mtbank: "МТБанка", vtb: "ВТБ", prior: "Приорбанка", bps: "Сбер Банка", alfa: "Альфа-Банка", belinvest: "Белинвестбанка",
  belapb: "Белагропромбанка", bnb: "БНБ-Банка", reshenie: "банка «Решение»", paritet: "Паритетбанка", belveb: "банка БелВЭБ", bsb: "БСБ Банка", tb: "Технобанка", bgpb: "Белгазпромбанка", dabrabyt: "банка Дабрабыт" };
const gen = b => GEN[b.id] || b.name;
const howUrl = b => `/kak-poluchit-vypisku/${slug(b)}/`;
const bankUrl = b => `/banks/${slug(b)}/`;
const canonicalBankUrl = b => b.id === "prior" ? bankUrl(b) : howUrl(b);
const formerBankUrl = b => b.id === "prior" ? howUrl(b) : bankUrl(b);
// Порядок индексирования (лимит Google на запросы в день): сначала самые широкие запросы, потом страницы крупных банков, потом мелкие.
// Крупность банков по числу клиентов в Беларуси, ориентировочно.
const BIG = ["belarusbank", "prior", "mtbank", "alfa", "bps", "vtb", "belapb", "bgpb", "belinvest", "bnb", "reshenie", "paritet", "belveb", "bsb", "tb", "dabrabyt"];
const bigFirst = [...banks].sort((a, b) => BIG.indexOf(a.id) - BIG.indexOf(b.id));
// Блоки «как получить»: обычно приложение первым; если приложение делает выписку долго (appSlow), наверх идёт сайт банка, приложение ниже с пометкой
const howBlocksHtml = b => {
  const webB = b.web && b.web.length ? `<h3>${b.webFirst ? "В Интернет-банкинге" : "На сайте банка (быстрее)"}</h3><ul>${b.web.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : "";
  const appB = `<h3>В мобильном приложении</h3>${b.appSlow ? `<p class="note"><b>Занимает время.</b> ${esc(b.appSlow)}</p>` : ""}<ul>${(b.app || []).map(t => `<li>${esc(t)}</li>`).join("")}</ul>${b.appSure === false ? `<p class="muted">Не везде подтверждено: пункты в приложении зависят от версии.</p>` : ""}`;
  return b.appSlow || b.webFirst ? webB + appB : appB + webB;
};
const otherWays = b => { const used = new Set([...(b.app || []), ...(b.web || [])]); const how = (b.how || []).filter(t => !used.has(t)); return how.length ? `<h3>Другие способы</h3><ul>${how.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""; };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const demoCategories = JSON.parse(html.match(/const LANDING_SAMPLE = (\[.*\]);/)[1]);
const demoExpense = demoCategories.reduce((total, [, amount]) => total + amount, 0);
const intMoney = amount => new Intl.NumberFormat("ru-BY").format(Math.round(amount));
const TOP_CATS = [
  ["Аренда и жильё", "Жильё", "var(--cat-home)", false],
  ["Продукты", "Продукты", "var(--cat-food)", false],
  ["Кафе и рестораны", "Кафе", "var(--cat-cafe)", true],
];
const demoSlices = () => {
  const byCat = new Map(demoCategories);
  const top = TOP_CATS
    .filter(([cat]) => byCat.has(cat))
    .map(([cat, label, color, pull]) => ({ label, sum: byCat.get(cat), color, pull }));
  const reviewSum = byCat.get("Не разобрано") || 0;
  const used = new Set([...TOP_CATS.map(([c]) => c), "Не разобрано"]);
  const restSum = demoCategories
    .filter(([cat]) => !used.has(cat))
    .reduce((a, [, sum]) => a + sum, 0);
  if (restSum > 0) top.push({ label: "Остальное", sum: restSum, color: "var(--cat-other)", pull: false });
  if (reviewSum > 0) top.push({ label: "Не разобрано", sum: reviewSum, color: "var(--surface-2)", review: true, pull: false });
  return top;
};
const demoDonutSvg = slices => {
  const review = slices.find(s => s.review);
  const ringOrder = review ? [review, ...slices.filter(s => !s.review)] : slices;
  const CX = 50, CY = 50, R = 47, r = 24, M = (R + r) / 2;
  const pt = (rad, ang) => [CX + rad * Math.cos(ang), CY + rad * Math.sin(ang)];
  let acc = review && demoExpense ? 0.25 - review.sum / demoExpense / 2 : 0;
  let parts = "";
  for (const sl of ringOrder) {
    const f = sl.sum / demoExpense;
    const a0 = -Math.PI / 2 + acc * 2 * Math.PI, a1 = a0 + f * 2 * Math.PI;
    acc += f;
    const [x0, y0] = pt(R, a0), [x1, y1] = pt(R, a1), [x2, y2] = pt(r, a1), [x3, y3] = pt(r, a0);
    const big = f > 0.5 ? 1 : 0;
    const style = sl.review
      ? `fill:${sl.color};stroke:var(--muted);stroke-dasharray:1.6 1.2;stroke-width:.7`
      : `fill:${sl.color};stroke:var(--card);stroke-width:.8`;
    let chunk = `<path style="${style}" d="M${x0.toFixed(2)} ${y0.toFixed(2)}A${R} ${R} 0 ${big} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${r} ${r} 0 ${big} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z"/>`;
    if (f >= 0.06) {
      const [mx, my] = pt(M, (a0 + a1) / 2);
      chunk += `<text x="${mx.toFixed(2)}" y="${(my + 2.2).toFixed(2)}" text-anchor="middle" font-size="6.4" font-weight="700" fill="#16181B">${Math.round(f * 100)}%</text>`;
    }
    if (sl.pull && f < 0.5) {
      const am = (a0 + a1) / 2;
      chunk = `<g transform="translate(${(2.5 * Math.cos(am)).toFixed(2)} ${(2.5 * Math.sin(am)).toFixed(2)})">${chunk}</g>`;
    }
    parts += chunk;
  }
  const aria = slices.slice(0, 3).map(s => `${s.label} ${Math.round(s.sum / demoExpense * 100)}%`).join(", ");
  return `<svg class="donut" viewBox="0 0 100 100" role="img" aria-label="Пример структуры расходов за месяц: ${esc(aria)}">${parts}<text x="50" y="49" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${esc(intMoney(demoExpense))}</text><text x="50" y="60" text-anchor="middle" font-size="6.5" fill="currentColor" opacity=".68">BYN</text></svg>`;
};
const demoDonutBlock = (bankGenName, reads) => {
  const slices = demoSlices();
  const leg = slices.map(sl => {
    const swatch = sl.review ? `background:${sl.color};border:1px dashed var(--muted)` : `background:${sl.color}`;
    return `<li><span class="leg-name"><i style="${swatch}"></i>${esc(sl.label)}</span><span class="leg-val">${esc(intMoney(sl.sum))} · ${Math.round(sl.sum / demoExpense * 100)}%</span></li>`;
  }).join("");
  return `<aside class="card chart-card" aria-labelledby="chart-heading">
<h2 id="chart-heading" class="chart-title">Во что превратится выписка ${esc(bankGenName)}</h2>
<p class="chart-sub muted">Пример разбора расходов за месяц в Fernwood</p>
<div class="chart-body">${demoDonutSvg(slices)}<ul class="chart-legend">${leg}</ul></div>
<div class="chart-actions"><a class="btn" href="/#demo">Открыть пример</a><a class="btn alt" href="/#dropzone">${reads ? "Загрузить файл" : "Попробовать файл"}</a></div>
</aside>`;
};

const CSS = `
:root{--bg:#fff;--text:#16171a;--muted:#5b5e66;--line:#e1e3e8;--card:#f5f6f8;--surface-2:#E7ECF3;--accent:#16171a;--on:#fff;--lime:#b7e34a;--cat-home:#22897D;--cat-food:#D8512C;--cat-cafe:#E07B16;--cat-cash:#879B65;--cat-transport:#B88A12;--cat-subs:#3A97CD;--cat-other:#B9BCC4}
@media (prefers-color-scheme:dark){:root{--bg:#111112;--text:#f2f2f3;--muted:#9a9ba2;--line:#323236;--card:#1a1a1c;--surface-2:#242427;--accent:#f2f2f3;--on:#111112;--cat-home:#2A9D8F;--cat-food:#E76F51;--cat-cafe:#F4A261;--cat-cash:#A3B18A;--cat-transport:#E9C46A;--cat-subs:#5FA8D3;--cat-other:#6E727B}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.6 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-text-size-adjust:100%}
.wrap{max-width:720px;margin:0 auto;padding:0 16px 56px}
header.top{display:flex;align-items:center;justify-content:space-between;padding:14px 0}
.logo{display:inline-flex;align-items:center;gap:10px;font-weight:650;color:var(--text);text-decoration:none}
.logo svg{display:block;width:26px;height:26px;flex:none}
h1{font-size:clamp(1.45rem,5vw,2.05rem);line-height:1.2;margin:.35rem 0 .55rem;letter-spacing:-.01em}
h2{font-size:1.2rem;margin:1.7rem 0 .6rem}
p,li{margin:.4rem 0}
.lead{color:var(--muted);font-size:1rem;margin:.25rem 0 .6rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:1.2rem 0}
.btn{display:inline-flex;align-items:center;justify-content:center;background:var(--accent);color:var(--on);text-decoration:none;font-weight:600;padding:10px 16px;border-radius:10px;min-height:44px}
.btn.alt{background:transparent;color:var(--text);border:1px solid var(--line)}
.row{display:flex;flex-wrap:wrap;gap:10px;margin:1rem 0}
ul,ol{padding-left:1.3rem}
.muted{color:var(--muted);font-size:.92rem}
a{color:var(--text);text-underline-offset:3px}
.chips{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0}
.chips a{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:8px 14px;text-decoration:none;min-height:40px}
h3{font-size:1.02rem;margin:1.1rem 0 .2rem}
.note{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 14px}
.chart-card{margin:.7rem 0 1rem;padding:12px 14px}
.chart-title{font-size:.98rem;line-height:1.3;margin:0}
.chart-sub{font-size:.85rem;margin:.15rem 0 .55rem}
.chart-body{display:flex;align-items:center;gap:12px}
svg.donut{width:96px;height:96px;flex:none;overflow:visible}
.chart-legend{list-style:none;padding:0;margin:0;flex:1;min-width:0;font-size:.84rem;line-height:1.35}
.chart-legend li{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:3px 0}
.leg-name{display:inline-flex;align-items:center;gap:6px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.leg-name i{width:10px;height:10px;border-radius:3px;flex:none;display:inline-block}
.leg-val{font-variant-numeric:tabular-nums;white-space:nowrap;font-weight:600}
.chart-actions{display:flex;gap:8px;margin-top:10px}
.chart-actions .btn{flex:1;padding:9px 10px;font-size:.88rem}
@media (min-width:760px){
  .wrap.wide{max-width:980px}
  .bank-layout{display:grid;grid-template-columns:minmax(0,1fr) 330px;grid-template-areas:"head card" "guide card";column-gap:32px;align-items:start}
  .bank-head{grid-area:head}
  .bank-guide{grid-area:guide;min-width:0}
  .chart-card{grid-area:card;position:sticky;top:20px;margin:.35rem 0 0;padding:16px 18px}
  .chart-body{flex-direction:column;align-items:stretch;gap:12px}
  .chart-card svg.donut{width:148px;height:148px;margin:0 auto;display:block}
}
footer{margin-top:2.5rem;border-top:1px solid var(--line);padding-top:1rem}
`;

// Вопросы-ответы: один и тот же текст идёт и в страницу, и в разметку для поисковиков
const faqLd = items => items.length ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) })}</script>` : "";
const faqHtml = items => `<h2>Частые вопросы</h2>${items.map(([q, a]) => `<h3 style="font-size:1.02rem;margin:1.1rem 0 .2rem">${esc(q)}</h3><p>${esc(a)}</p>`).join("")}`;

const shell = ({ title, desc, url, body, faq = [], extraCss = "", wide = false }) => `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="article">
<meta property="og:locale" content="ru_RU">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
<style>${CSS}${extraCss}</style>
<script src="/metrics.js" defer></script>
${faqLd(faq)}
</head>
<body>
<div class="wrap${wide ? " wide" : ""}">
<header class="top"><a class="logo" href="/">${brandLogo}Fernwood</a><a href="/kak-poluchit-vypisku/">Банки</a></header>
<main>
${body}
</main>
<footer class="muted">
<p>Fernwood: анализ выписки. Файл читается в вашем браузере и никуда не отправляется. Это не сайт банка и не финансовый советник.</p>
<p><a href="/">fernwood.by</a></p>
</footer>
</div>
</body>
</html>
`;

const belarusbankReport = `<h2>Какой отчёт нужен</h2>
<p>Для анализа расходов берите отчёт об операциях по счёту за выбранный период. Мини-выписка показывает до 10 операций за последние 7 дней, а история платежей в интернет-банкинге может охватывать только платежи, совершённые в этой системе.</p>
<p>У банка есть <a href="https://ib.asb.by/auth/login">новый Онлайн-банк</a> и <a href="https://belarusbank.by/fizicheskim_licam/online_services/internet-banking/">Интернет-банкинг</a>. Путь и предел периода ниже подтверждены для системы «Интернет-банкинг». Точный путь выгрузки в новом Онлайн-банке не подтверждён. <a href="https://belarusbank.by/docs/fizicheskim_licam/onlayn-servisy/internet-banking/309189/">Инструкция банка по Интернет-банкингу</a>.</p>`;
const formatText = b => b.id === "prior"
  ? "Для Приорбанка подходят PDF с текстом и CSV из интернет-банка. Возьмите выписку за нужный период, а не скриншот."
  : b.reads ? "Начните с PDF-выписки с текстом за нужный период. Скриншот или фотография не подойдут."
    : "Отдельной поддержки формата этого банка пока нет. Fernwood попробует разобрать PDF с текстом, CSV или Excel по колонкам; проверьте, сошлись ли суммы.";
const bankPage = b => {
  const name = esc(gen(b));
  const isBelarusbank = b.id === "belarusbank";
  const title = isBelarusbank
    ? "Как получить выписку Беларусбанка в М-банкинге и Интернет-банкинге"
    : `Как получить и проанализировать выписку ${gen(b)}`;
  const desc = isBelarusbank
    ? "Пошагово: как сделать выписку по карте или счёту Беларусбанка в М-банкинге и Интернет-банкинге, посмотреть историю операций и разобрать расходы по категориям в Fernwood."
    : `Где скачать выписку ${gen(b)} по карте или счёту и как разобрать расходы по категориям. ${b.reads ? "Файл обрабатывается в браузере без регистрации." : "Можно попробовать универсальный импорт без регистрации."}`;
  const faq = [
    ["Куда уходит моя выписка?", "Файл разбирается в вашем браузере и не отправляется на сервер. Для просмотра примера файл не нужен."],
    [`Какую выписку ${gen(b)} загрузить?`, formatText(b)],
  ];
  const body = `
<div class="bank-layout">
<div class="bank-head">
<h1>Как получить выписку ${name}</h1>
<p class="lead">Где скачать выписку по карте или счёту и как сразу увидеть, на что уходят деньги.</p>
</div>
${demoDonutBlock(gen(b), b.reads)}
<div class="bank-guide">
${isBelarusbank ? belarusbankReport : ""}
<h2>Где оформить выписку</h2>
${howBlocksHtml(b)}
${otherWays(b)}
${b.wait ? `<h2>Нужно ли ждать</h2><p>${esc(b.wait)}</p>` : ""}
<p class="muted">Сведения собраны из открытых материалов банка и опыта пользователей (ноябрь 2026), названия пунктов меню могут отличаться.${b.link ? ` Источник: <a href="${esc(b.link[0])}" rel="noopener nofollow">${esc(b.link[1])}</a>.` : ""}</p>
<p class="muted">${esc(formatText(b))} Бесплатно, без регистрации — файл обрабатывается на вашем устройстве.</p>
${faqHtml(faq)}
<p><a href="/kak-poluchit-vypisku/">Выписки других банков</a></p>
</div>
</div>`;
  return shell({ title, desc, url: canonicalBankUrl(b), body, faq, wide: true });
};

const redirectPage = dest => `<!doctype html>
<html lang="ru"><head><meta charset="utf-8">
<title>Страница переехала | Fernwood</title>
<link rel="canonical" href="${SITE}${dest}">
<meta http-equiv="refresh" content="0; url=${dest}">
</head><body><p>Страница переехала. <a href="${dest}">Открыть инструкцию и анализ выписки</a>.</p></body></html>
`;

const howHub = () => {
  const title = "Как получить выписку из банка в Беларуси: Беларусбанк, МТБанк, Приорбанк и другие";
  const desc = "Как скачать выписку по карте в банках Беларуси: Беларусбанк, МТБанк, ВТБ, Приорбанк, Сбер, Альфа-Банк, Белинвестбанк и другие. Где найти в приложении и интернет-банке, нужно ли ждать.";
  const body = `
<h1>Как получить выписку из банка</h1>
<p class="lead">Выберите свой банк: покажем, где найти выписку по карте, в приложении или на сайте, и как потом разобрать расходы по категориям в Fernwood.</p>
<ul class="chips">${bigFirst.map(b => `<li><a href="${canonicalBankUrl(b)}">${esc(b.name)}</a></li>`).join("")}</ul>
<div class="row"><a class="btn" href="/#dropzone">Загрузить выписку</a><a class="btn alt" href="/#demo">Посмотреть пример</a></div>`;
  return shell({ title, desc, url: "/kak-poluchit-vypisku/", body });
};

const write = (rel, text) => {
  const f = path.join(out, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text, "utf8");
};
write("metrics.js", "(() => {\n" + fs.readFileSync(path.join(here, "app", "00-metrics.js"), "utf8") + "})();\n");
write("banks/index.html", redirectPage("/kak-poluchit-vypisku/"));
write("analiz-vypiski/index.html", redirectPage("/"));
write("analiz-lichnogo-byudzheta/index.html", redirectPage("/"));
write("analiz-rashodov/index.html", redirectPage("/"));
write("kak-poluchit-vypisku/index.html", howHub());
banks.forEach(b => {
  write(`${canonicalBankUrl(b).slice(1)}index.html`, bankPage(b));
  write(`${formerBankUrl(b).slice(1)}index.html`, redirectPage(canonicalBankUrl(b)));
});
// Порядок в sitemap = порядок важности: главная, хаб банков, затем страницы банков (сначала крупные).
const urls = ["/", "/kak-poluchit-vypisku/", ...bigFirst.map(canonicalBankUrl)];
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log("Страницы для поиска:", banks.length, "банков (читаем: " + readBanks.length + "), адресов в sitemap:", urls.length);
