// Builds one plain HTML page per lesson (lessons/a1-1/ ... ) plus lessons/index.html and sitemap.xml,
// using the lesson data inside index.html. Run after changing lessons:  node tools/build-seo-pages.js
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const SITE = "https://deutschpadikkam.netlify.app";
const TODAY = new Date().toISOString().slice(0, 10);

const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const m = html.match(/<script>const EN_MAP[\s\S]*?\nlet S = "ml"/);
if (!m) throw new Error("Lesson data not found in index.html");
const code = m[0].replace("<script>", "").replace(/\nlet S = "ml"$/, "");
const { A1, A2, EN_MAP } = new Function(code + ";return {A1,A2,EN_MAP};")();

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ml = a => Array.isArray(a) ? a[0] : a;
const mg = a => Array.isArray(a) ? a[1] : a;
const en = a => Array.isArray(a) ? (EN_MAP[a[1]] || a[1]) : a;

const LEVELS = [["a1", "A1", A1], ["a2", "A2", A2]];
const all = [];
for (const [k, K, list] of LEVELS) list.forEach((l, i) => all.push({ k, K, n: i + 1, l, slug: `${k}-${i + 1}` }));

const page = ({ title, desc, url, body, ld }) => `<!DOCTYPE html>
<html lang="ml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og-image.png">
<meta property="og:locale" content="ml_IN">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1B3A6B">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/lessons/lessons.css">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<header><div class="wrap"><a class="brand" href="/"><img src="/favicon.svg" width="30" height="30" alt=""><b>ജർമ്മൻ പഠിക്കാം</b><small>Deutsch Padikkam</small></a></div></header>
<main class="wrap">
${body}
</main>
<footer><div class="wrap"><p>Berlin-ൽ നിന്ന്, മലയാളികൾക്ക് വേണ്ടി. Free ആണ്, login വേണ്ട.</p>
<p><a href="/">Home</a> <a href="/lessons/">എല്ലാ lessons</a> <a href="/#games">Games</a> <a href="/impressum.html">Impressum</a> <a href="/datenschutz.html">Datenschutz</a></p></div></footer>
<script data-goatcounter="https://deutschpadikkam.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body>
</html>
`;

const crumbs = list => ({ "@type": "BreadcrumbList", itemListElement: list.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: url })) });

for (const [idx, x] of all.entries()) {
  const { k, K, n, l, slug } = x;
  const url = `${SITE}/lessons/${slug}/`;
  const tEn = en(l.t), tMl = ml(l.t);
  const title = `${tEn} in Malayalam: German ${K} lesson ${n} | Deutsch Padikkam`;
  const desc = `${tMl} (${l.de}): ${l.w.length} German words and sentences with Malayalam meaning and pronunciation, plus grammar: ${ml(l.g.h)}. Free, in Malayalam and Manglish.`;
  const prev = all[idx - 1], next = all[idx + 1];
  const rows = l.w.map(r => `<tr><td lang="de" class="de">${esc(r[0])}</td><td>${esc(r[1])}<small>${esc(r[2])}</small></td><td>${esc(r[3])}${r[4] && r[4] !== r[3] ? `<small>${esc(r[4])}</small>` : ""}</td></tr>`).join("\n");
  const g = l.g, tbl = g.tbl ? `<div class="tw"><table><thead><tr>${g.tbl.head.map(h => `<th>${esc(ml(h))}</th>`).join("")}</tr></thead><tbody>${g.tbl.rows.map(r => `<tr>${r.map((c, j) => `<td${j ? ' lang="de" class="de"' : ""}>${esc(ml(c))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";
  const body = `<p class="crumb"><a href="/">Home</a> / <a href="/lessons/">Lessons</a> / ${K} ${n}</p>
<h1>${esc(tMl)}</h1>
<p class="sub" lang="de">${esc(l.de)}</p>
<p class="lead">German ${K}, lesson ${n} of ${(k === "a1" ? A1 : A2).length}. ഓരോ word-ഉം മലയാളം അർത്ഥവും ഉച്ചാരണവും. കേട്ട് പഠിക്കാനും exercises ചെയ്യാനും interactive lesson തുറക്കൂ.</p>
<p><a class="btn" href="/#${slug}">ഈ lesson practice ചെയ്യൂ: audio, exercises, flashcards</a></p>
<h2>Words &amp; sentences</h2>
<div class="tw"><table class="words"><thead><tr><th>German</th><th>ഉച്ചാരണം</th><th>അർത്ഥം</th></tr></thead><tbody>
${rows}
</tbody></table></div>
<h2>${esc(ml(g.h))}</h2>
<p>${esc(ml(g.p))}</p>
${tbl}
<details><summary>Manglish-ൽ വായിക്കാൻ</summary><h3>${esc(mg(g.h))}</h3><p>${esc(mg(g.p))}</p></details>
${l.tip ? `<div class="tip"><b>Tip</b><p>${esc(ml(l.tip))}</p></div>` : ""}
<p><a class="btn" href="/#${slug}">Interactive lesson തുറക്കൂ</a> <a class="btn ghost" href="/#g-artikel">der/die/das game കളിക്കൂ</a></p>
<nav class="pn">${prev ? `<a href="/lessons/${prev.slug}/">← ${esc(ml(prev.l.t))}</a>` : "<span></span>"}${next ? `<a href="/lessons/${next.slug}/">${esc(ml(next.l.t))} →</a>` : ""}</nav>`;
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "LearningResource", name: `${tEn} (${l.de})`, description: desc, url, inLanguage: ["ml", "de"], educationalLevel: K,
      learningResourceType: "Lesson", isAccessibleForFree: true, teaches: [l.de, ml(g.h)], isPartOf: { "@type": "Course", name: "Deutsch Padikkam: German in Malayalam", url: SITE + "/" } },
    crumbs([["Home", SITE + "/"], ["Lessons", SITE + "/lessons/"], [`${K} ${n}`, url]]) ] };
  fs.mkdirSync(path.join(ROOT, "lessons", slug), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "lessons", slug, "index.html"), page({ title, desc, url, body, ld }));
}

// lessons index
const list = LEVELS.map(([k, K, ls]) => `<h2>German ${K}</h2><ol class="ll">${ls.map((l, i) => `<li><a href="/lessons/${k}-${i + 1}/"><b>${esc(ml(l.t))}</b><span lang="de">${esc(l.de)}</span></a></li>`).join("")}</ol>`).join("\n");
const idxUrl = `${SITE}/lessons/`;
fs.writeFileSync(path.join(ROOT, "lessons", "index.html"), page({
  title: "Free German A1 and A2 lessons in Malayalam | Deutsch Padikkam",
  desc: `ജർമ്മൻ മലയാളത്തിൽ പഠിക്കാം: ${all.length} free lessons, A1 മുതൽ A2 വരെ. Words, Malayalam meaning, pronunciation, grammar. Learn German in Malayalam and Manglish.`,
  url: idxUrl,
  body: `<p class="crumb"><a href="/">Home</a> / Lessons</p><h1>German lessons in Malayalam</h1><p class="lead">A1 മുതൽ A2 വരെ ${all.length} lessons. ഓരോ lesson-ലും words, മലയാളം അർത്ഥം, ഉച്ചാരണം, grammar.</p><p><a class="btn" href="/#a1">Interactive course തുറക്കൂ</a></p>${list}`,
  ld: { "@context": "https://schema.org", "@graph": [
    { "@type": "Course", name: "Deutsch Padikkam: German in Malayalam (A1, A2)", description: "Free German course for Malayalam speakers, A1 and A2, in Malayalam, Manglish and English.", url: SITE + "/",
      inLanguage: ["ml", "de", "en"], isAccessibleForFree: true, educationalLevel: "A1, A2",
      provider: { "@type": "Organization", name: "Deutsch Padikkam", url: SITE + "/" },
      offers: { "@type": "Offer", price: 0, priceCurrency: "EUR", category: "Free" },
      hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: "PT10M" } },
    crumbs([["Home", SITE + "/"], ["Lessons", idxUrl]]) ] }
}));

// sitemap
const urls = [SITE + "/", idxUrl, ...all.map(x => `${SITE}/lessons/${x.slug}/`)];
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u}</loc><lastmod>${TODAY}</lastmod></url>`).join("\n")}
</urlset>
`);
console.log(`Built ${all.length} lesson pages, lessons index and sitemap (${urls.length} URLs).`);
