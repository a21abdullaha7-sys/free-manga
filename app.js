"use strict";
(() => {
const $ = (s, r = document) => r.querySelector(s), app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("fm:" + k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem("fm:" + k, JSON.stringify(v)) } catch {} } };
const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return r.json() };
const N = x => (x || 0).toLocaleString("ar"), Y = y => y ? String(y) : "", name = w => w.ar || w.en || "بدون اسم";
const shard = id => { let h = 0; for (const c of id) h = (h * 31 + c.codePointAt(0)) % 65521; return (h % 64).toString(16).padStart(2, "0") };
const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
let turn = 0, leave = () => {};

/* كل قسم مستقل: فهرس وبحث وتصنيفات ومحفوظات لحاله. ما يتحمل من الثاني شي. */
const SEC = {
  manga: { t: "مانجا", ph: "اسم المانجا أو المؤلف", h1: "المانجا، من مصدرها", pop: "الأشهر", mine: "مكتبة المانجا",
    find: w => { const q = encodeURIComponent(w.en || w.ar); return [["MANGA Plus من شوييشا", "https://mangaplus.shueisha.co.jp/search_result?keyword=" + q, "إنجليزي، أول وآخر الفصول مجاناً"], ["VIZ و Shonen Jump", "https://www.viz.com/search?search=" + q, "إنجليزي، بعض الفصول مجانية"], ["مانجا العربية", "https://www.mangaarabia.com/", "عربي رسمي، بس مو كل الأعمال فيه"]] },
    plat: [["https://www.mangaarabia.com/", "مانجا العربية", "منصة سعودية من المجموعة السعودية للأبحاث والإعلام. مانجا مترجمة رسمياً وأعمال عربية أصلية، وتطبيقاتها للشباب وللصغار مجانية."], ["https://mangaplus.shueisha.co.jp/", "MANGA Plus", "من شوييشا ناشرة ون بيس. أول وآخر الفصول مجاناً بالإنجليزي ولغات ثانية."], ["https://www.viz.com/shonenjump", "Shonen Jump من VIZ", "آخر الفصول مجاناً بالإنجليزي في بعض الدول."], ["https://shonenjumpplus.com/", "Shonen Jump+", "باليابانية، وفيه فصول مجانية كثيرة."], ["https://global.manga-up.com/", "Manga UP!", "من سكوير إنكس، بالإنجليزي."], ["https://comic-walker.com/", "Comic Walker", "من كادوكاوا، باليابانية."], ["https://tonarinoyj.jp/", "Tonari no Young Jump", "باليابانية."]] },
  manhwa: { t: "مانهوا", ph: "اسم المانهوا أو المؤلف", h1: "المانهوا، من مصدرها", pop: "الأشهر", mine: "مكتبة المانهوا",
    find: w => { const q = encodeURIComponent(w.en || w.ar), k = encodeURIComponent(/[\uac00-\ud7a3]/.test(w.nt || "") ? w.nt : w.en || w.ar); return [["WEBTOON", "https://www.webtoons.com/en/search?keyword=" + q, "إنجليزي، أغلب الفصول مجانية"], ["Tapas", "https://tapas.io/search?t=COMICS&q=" + q, "إنجليزي، جزء مجاني"], ["Tappytoon", "https://www.tappytoon.com/en/search?q=" + q, "إنجليزي، فصول تجريبية"], ["Naver Webtoon", "https://comic.naver.com/search?keyword=" + k, "كوري، المصدر الأصلي لكثير منها"]] },
    plat: [["https://www.webtoons.com/en/", "WEBTOON", "أكبر منصة مانهوا رسمية. أغلب الفصول مجانية بالإنجليزي، وما فيها عربي للحين."], ["https://tapas.io/", "Tapas", "إنجليزي، فصول مجانية وبعضها ينفتح بالانتظار."], ["https://www.tappytoon.com/en", "Tappytoon", "إنجليزي، أول الفصول مجانية."], ["https://comic.naver.com/", "Naver Webtoon", "المنصة الأصلية بالكورية."]] },
};
const D = {}; let S = "";   // S = القسم المفتوح
const load = s => D[s] ||= Promise.all([get(`data/${s}/index.json`), get(`data/${s}/status.json`).catch(() => ({}))]).then(([I, st]) => D[s].x = { I, st, BY: new Map(I.map(w => [w.id, w])), fs: null }).catch(e => { delete D[s]; throw e });
const eng = d => d.fs ||= new FreeSearch(d.I);
const H = (p = "") => `#/${S}${p}`, mk = k => `${S}:${k}`;

const HUE = { manga: ["#d5311d", "#17131a", "#1f4e79", "#7a5c14", "#5d2a63", "#1d6350", "#a33a5e", "#4a4a52"], manhwa: ["#4a3a86", "#8a3558", "#1f6d66", "#2f4b92", "#8a5a24", "#5b2f7a", "#2d6b45", "#7a2f2f"] };
const cover = (w, eager) => { const t = name(w), n = t.length; let h = 0; for (const c of w.id) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  if (w.cv) return `<div class="cov img"><img src="${esc(/^http/.test(w.cv) ? w.cv : "pages/" + w.cv)}" alt="" ${eager ? "" : 'loading="lazy"'}></div>`;
  const nt = (w.nt || (w.x || "").match(/[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7a3][^A-Za-z]*/)?.[0] || "").replace(/^[\s\-〜~!♪・]+|[\s\-〜~・]+$/g, "").slice(0, 12);
  return `<div class="cov" aria-hidden="true" style="--h:${HUE[S][h % 8]};--an:${[160, 200, 20, 340, 180][h % 5]}deg">${nt ? `<u lang="${S === "manga" ? "ja" : "ko"}">${esc(nt)}</u>` : ""}<b class="${n > 44 ? "s" : n > 20 ? "m" : ""}" dir="auto">${esc(t)}</b><i dir="auto">${esc(w.a || SEC[S].t)}</i></div>` };
const where = w => w.rd ? "ينقرا هنا" : w.fr ? "رابط قراءة رسمي" : w.of ? "موقع رسمي" : "";
const card = w => `<a class="card" href="${H("/w/" + encodeURIComponent(w.id))}">${cover(w)}<b><bdi>${esc(name(w))}</bdi></b><small><bdi>${esc(w.a || w.en || "")}</bdi></small>${where(w) ? `<small class="k">${where(w)}</small>` : ""}</a>`;
const row = (t, L, href, min = 3) => L.length < min ? "" : `<section class="sec"><header><h2>${esc(t)}</h2>${href ? `<a href="${href}">عرض الكل</a>` : ""}</header><div class="row">${L.slice(0, 18).map(card).join("")}</div></section>`;
const has = (w, g) => (w.g || []).includes(g), hist = d => Object.entries(store.get(mk("pos"), {})).sort((a, b) => b[1].at - a[1].at).map(e => d.BY.get(e[0])).filter(Boolean);
const count = (I, f) => { const m = new Map(); for (const w of I) for (const x of [f(w) || []].flat()) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]) };
const genres = d => d.g ||= count(d.I, w => w.g).filter(x => x[1] > 2).map(x => x[0]);

function doors() {
  app.innerHTML = `<h1 class="sr">اختر القسم</h1><div class="doors"><a class="door m" href="#/manga"><b>مانجا</b><span>يابانية. صفحات تنقرا من اليمين لليسار.</span><i>ادخل قسم المانجا</i></a><a class="door k" href="#/manhwa"><b>مانهوا</b><span>كورية. أغلبها ملونة وتنزل معها طولياً.</span><i>ادخل قسم المانهوا</i></a></div>`;
}
function home(d) {
  const c = SEC[S], st = d.st, R = d.I.filter(w => w.rd), F = d.I.filter(w => w.fr), rest = d.I.filter(w => !w.rd);
  const art = S === "manga" ? `<div class="pan">${[["bj", "pages/bj/001/008.jpg"], ["pc-ar", "pages/" + (d.BY.get("pc-ar")?.cv || "")], ["hokusai", "https://archive.org/download/denshinkaishuhov1kats/page/n6_w800.jpg"]].filter(x => d.BY.has(x[0])).map(x => `<a href="${H("/w/" + x[0])}" aria-label="${esc(name(d.BY.get(x[0])))}" style="background-image:url('${x[1]}')"></a>`).join("")}</div>` : `<div class="pan k">${rest.slice(0, 3).map(w => `<a href="${H("/w/" + w.id)}" aria-label="${esc(name(w))}">${cover(w)}</a>`).join("")}</div>`;
  app.innerHTML = `<section class="hero m"><div><h1>${c.h1}</h1><p>${S === "manga" ? `${N(st.total)} مانجا في الدليل. ${N(st.read)} منها تنقرا كاملة هنا، والباقي نوصلك لمكانه الرسمي.` : `${N(st.total)} مانهوا في الدليل، ونوصلك لمكان كل وحدة الرسمي. أصحابها ما يسمحون بنسخها، فما ينقرا هنا إلا معرض تاريخي صغير.`}</p><div class="acts">${S === "manga" && d.BY.has("bj") ? `<a class="btn p" href="${H("/r/bj")}">اقرأ بلاك جاك</a>${d.BY.has("pc-ar") ? `<a class="btn" href="${H("/w/pc-ar")}">بيبر وكاروت بالعربي</a>` : ""}` : `<a class="btn p" href="${H("/browse?w=fr")}">مانهوا لها رابط قراءة</a><a class="btn" href="${H("/platforms")}">وين أقرأ مجاناً</a>`}</div></div>${art}</section>`
    + row("كمّل من وين وقفت", hist(d), "", 1) + row("تنقرا هنا كاملة", R, "", 1) + row("الأشهر", rest, H("/browse")) + row("لها رابط قراءة رسمي", F, H("/browse?w=fr"))
    + `<section class="sec"><header><h2>التصنيفات</h2></header><div class="chips">${genres(d).map(g => `<a href="${H("/browse?g=" + encodeURIComponent(g))}">${g}</a>`).join("")}</div></section>`
    + genres(d).slice(0, 7).map(g => row(g, rest.filter(w => (w.g || []).slice(0, 3).includes(g)).slice(S === "manga" ? 6 : 0), H("/browse?g=" + encodeURIComponent(g)))).join("");
}
function browse(d, p) {
  const f = Object.fromEntries(p), q = f.q || ""; let L = q ? eng(d).query(q) : [...d.I];
  L = L.filter(w => (!f.g || has(w, f.g)) && (!f.d || w.d === f.d) && (!f.w || (f.w === "rd" ? w.rd : f.w === "fr" ? w.fr : w.of || w.fr)) && (!f.y || (w.y && (f.y === "0" ? w.y < 1980 : Math.floor(w.y / 10) * 10 == f.y))));
  if (f.o === "az") L.sort((a, b) => name(a).localeCompare(name(b), "ar")); if (f.o === "yn") L.sort((a, b) => (b.y || 0) - (a.y || 0)); if (f.o === "yo") L.sort((a, b) => (a.y || 9999) - (b.y || 9999)); if (f.o === "new") L.sort((a, b) => (b.add || "").localeCompare(a.add || ""));
  const opt = (k, all, A) => `<select data-k="${k}"><option value="">${all}</option>${A.map(([v, t]) => `<option value="${esc(v)}"${f[k] == v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`, n = L.length, dm = count(d.I, w => w.d).filter(x => x[1] > 3);
  app.innerHTML = `<div class="pg"><h1><bdi>${esc(q ? `نتائج «${q}»` : f.g || (f.w === "rd" ? "تنقرا هنا" : f.w === "fr" ? "لها رابط قراءة رسمي" : "كل " + (S === "manga" ? "المانجا" : "المانهوا")))}</bdi></h1><p role="status">${N(n)} ${n > 2 && n < 11 ? "أعمال" : "عمل"}</p></div>
  <div class="filters"><label>التصنيف${opt("g", "كل التصنيفات", genres(d).map(g => [g, g]))}</label>${dm.length > 1 ? `<label>الفئة${opt("d", "كل الفئات", dm.map(x => [x[0], ({ "شونن": "شونن (شباب)", "شوجو": "شوجو (بنات)", "سينن": "سينن (رجال)", "جوسي": "جوسي (نساء)" })[x[0]] || x[0]]))}</label>` : ""}<label>مكان القراءة${opt("w", "الكل", [["rd", "هنا في الموقع"], ["fr", "رابط قراءة رسمي"], ["of", "أي رابط رسمي"]])}</label><label>سنة البداية${opt("y", "كل السنوات", [2020, 2010, 2000, 1990, 1980].map(y => [y, Y(y) + " وبعدها"]).concat([["0", "قبل " + Y(1980)]]))}</label><label>الترتيب${opt("o", "الأشهر", [["yn", "الأحدث صدوراً"], ["yo", "الأقدم صدوراً"], ["new", "المضاف حديثاً"], ["az", "أبجدي"]])}</label>${Object.keys(f).some(k => k !== "q") ? '<button class="btn" data-clear>مسح الفلاتر</button>' : ""}</div>
  <div class="grid" id="g"></div>${n ? "" : '<p class="empty">ما لقينا عمل بهالاختيارات. جرّب الاسم الإنجليزي أو امسح الفلاتر.</p>'}<button class="btn more" id="more" hidden>عرض المزيد</button>`;
  let at = 0; const add = () => { $("#g").insertAdjacentHTML("beforeend", L.slice(at, at += 60).map(card).join("")); $("#more").hidden = at >= n }; add(); $("#more").onclick = add;
  app.querySelectorAll("select").forEach(s => s.onchange = () => { location.hash = H("/browse?") + new URLSearchParams(Object.entries({ ...f, [s.dataset.k]: s.value }).filter(e => e[1])) }); const c = $("[data-clear]"); if (c) c.onclick = () => { location.hash = H("/browse") + (q ? "?q=" + encodeURIComponent(q) : "") };
}
const one = (s, id) => get(`data/${s}/w/${shard(id)}.json`).then(o => o[id]);
const lost = () => app.innerHTML = `<p class="empty">هذا العمل مو موجود في هذا القسم. <a href="${H("/browse")}">تصفح القسم</a></p>`;
async function work(d, id) {
  const me = turn, w = await one(S, id).catch(() => null); if (me !== turn) return; if (!w) return lost();
  document.title = (!location.hash && window.PTITLE) || name(w) + " | " + SEC[S].t; const pos = store.get(mk("pos"), {})[id], saved = () => store.get(mk("list"), []).includes(id), L = w.ln || [];
  const meta = [w.a, w.d, (w.g || []).join("، "), w.y && (w.ye && w.ye !== w.y ? `من ${Y(w.y)} إلى ${Y(w.ye)}` : `بدأت ${Y(w.y)}`), w.vo && N(w.vo) + (w.vo > 2 && w.vo < 11 ? " مجلدات" : " مجلد"), w.mg && "مجلة " + w.mg, w.pb && "نشر " + w.pb].filter(Boolean);
  const LG = { ja: "ياباني", ko: "كوري" };
  app.innerHTML = `<article class="book"><div>${cover(w, 1)}</div><div><h1><bdi>${esc(name(w))}</bdi></h1><p class="en"><bdi>${esc([w.ar && w.en, w.nt].filter(Boolean).join("، "))}</bdi></p><p class="meta">${meta.map(x => `<bdi>${esc(x)}</bdi>`).join("")}</p>
  <div class="acts">${w.rd ? `<a class="btn p" href="${H("/r/" + id)}">${pos ? "كمّل القراءة" : "اقرأ الآن"}</a>` : ""}<button class="btn" id="sv">${saved() ? "محفوظ بمكتبتي" : "احفظه بمكتبتي"}</button></div></div>
  <aside><section class="box"><h2>${w.lic ? "الرخصة" : "مصدر المعلومات"}</h2><dl>${w.lic ? `<div><dt>الرخصة</dt><dd>${link(w.lic.u, esc(w.lic.n))}</dd></div><div><dt>الدليل</dt><dd>${esc(w.lic.b)}</dd></div><div><dt>المصدر</dt><dd>${link(w.lic.src, "صفحة العمل الأصلية")}</dd></div>` : `<div><dt>الدليل</dt><dd>${link("https://www.wikidata.org/wiki/" + w.id, "ويكي بيانات")}، بيانات مفتوحة</dd></div><div><dt>الفصول</dt><dd>محمية لأصحابها، فما ننسخها. نوصلك للمكان الرسمي.</dd></div>`}</dl><p><a href="#/removal?s=${S}&id=${id}">بلّغ عن مشكلة</a></p></section></aside>
  <div class="rest" style="grid-column:1/-1"><div class="sumr" id="sm">${w.de ? `<p>${esc(w.de)}</p>` : ""}</div>${w.rd ? `<h2>${w.vols.length > 1 ? "الأجزاء" : "القراءة"}</h2><ul class="toc">${w.vols.map((v, i) => `<li><a href="${H(`/r/${id}?v=${i}`)}"${pos?.v === i ? ' aria-current="true"' : ""}>${esc(v.t)}<small>${N(v.p.length)} صفحة</small></a></li>`).join("")}</ul>` : `${L.length ? `<h2>روابطه الرسمية</h2><div class="lk">${L.map(l => `<a class="${l.f ? "f" : ""}" href="${esc(l.u)}" target="_blank" rel="noopener"><bdi>${esc(l.n)}</bdi><small>${[l.f ? "صفحة قراءة، غالباً فيها فصول مجانية" : "موقع أو صفحة الناشر", LG[l.l]].filter(Boolean).join("، ")}</small></a>`).join("")}</div>` : ""}<h2>دوّر عليه في المنصات الرسمية</h2><p class="meta">روابط بحث باسمه. ممكن ما يكون موجود في بعضها، أو يكون جزء منه بفلوس.</p><div class="lk">${SEC[S].find(w).map(x => `<a href="${esc(x[1])}" target="_blank" rel="noopener"><bdi>${x[0]}</bdi><small>${x[2]}</small></a>`).join("")}</div>`}</div></article>`
    + row("قريب منه", d.I.filter(x => x.id !== id && (w.g || []).length && (w.g || []).slice(0, 3).filter(g => has(x, g)).length >= Math.min(2, w.g.length)).slice(0, 18));
  LIVE.ads(w);
  $("#sv").onclick = e => { let l = store.get(mk("list"), []); l = l.includes(id) ? l.filter(x => x !== id) : [id, ...l]; store.set(mk("list"), l); e.target.textContent = saved() ? "محفوظ بمكتبتي" : "احفظه بمكتبتي" };
  const wp = w.wa ? ["ar", w.wa] : w.we ? ["en", w.we] : null;
  if (wp && !w.de) get(`https://${wp[0]}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wp[1].replace(/ /g, "_"))}`).then(j => { if (me === turn && j.extract && j.type !== "disambiguation") $("#sm").innerHTML = `<p dir="${wp[0] === "en" ? "ltr" : "rtl"}">${esc(j.extract)}</p><small>الوصف من ${link(`https://${wp[0]}.wikipedia.org/wiki/${encodeURIComponent(wp[1])}`, wp[0] === "ar" ? "ويكيبيديا العربية" : "ويكيبيديا الإنجليزية")}، برخصة المشاع الإبداعي.</small>` }).catch(() => {});
}

/* القارئ */
async function reader(id, p) {
  const me = turn, w = await one(S, id).catch(() => null); if (me !== turn) return; if (!w?.rd) return lost();
  const sv = store.get(mk("pos"), {})[id] || {}; let v = p.has("v") ? +p.get("v") : sv.v || 0; v = Math.min(Math.max(0, v || 0), w.vols.length - 1); let i = p.has("p") ? p.get("p") - 1 : sv.v === v ? sv.p || 0 : 0;
  let mode = store.get(mk("mode"), S === "manhwa" ? "strip" : "one"); const rtl = w.dir === "rtl", src = x => /^http/.test(x) ? x : "pages/" + x, P = () => w.vols[v].p; let io, saveT;
  document.body.classList.add("reading"); $(".top").hidden = $("footer").hidden = true;
  app.innerHTML = `<div class="rdr"><div class="rt"><a class="btn" href="${H("/w/" + id)}">خروج</a><span class="ti"><bdi>${esc(name(w))}</bdi></span><label class="sr" for="vol">الجزء</label><select id="vol">${w.vols.map((x, k) => `<option value="${k}">${esc(x.t)}</option>`).join("")}</select><label class="sr" for="md">طريقة العرض</label><select id="md"><option value="one">صفحة صفحة</option><option value="two">صفحتين</option><option value="wide">عرض كامل</option><option value="strip">شريط طولي</option></select><button class="btn" id="fu">ملء الشاشة</button></div><div class="stage" id="st"></div><p class="crd"><bdi>${esc(w.cr || "")}</bdi>. ${link(w.lic.u, esc(w.lic.n))}</p><div class="rb" dir="${rtl ? "rtl" : "ltr"}"><button class="btn" id="pv">السابق</button><input type="range" id="sl" min="1" aria-label="رقم الصفحة"><output id="ou"></output><button class="btn p" id="nx">التالي</button></div></div>`;
  const st = $("#st"), sl = $("#sl"), step = () => mode === "two" ? 2 : 1; $("#md").value = mode;
  const mark = () => { sl.value = i + 1; $("#ou").textContent = `${N(i + 1)} من ${N(P().length)}`; clearTimeout(saveT); saveT = setTimeout(save, 300) };
  const save = () => { LIVE.beat(id); const o = store.get(mk("pos"), {}); o[id] = { v, p: i, at: Date.now() }; store.set(mk("pos"), o) };
  const img = (u, k, lazy) => `<img src="${esc(src(u))}" alt="صفحة ${N(k + 1)}" data-k="${k}"${lazy ? ' loading="lazy"' : ""} draggable="false">`;
  const oops = e => { const m = e.target; if (m.tagName !== "IMG") return; if (!m.dataset.r) { m.dataset.r = 1; const u = m.src; setTimeout(() => { m.src = u + (u.includes("?") ? "&" : "?") + "r=1" }, 900) } else m.outerHTML = `<p class="bad" data-k="${m.dataset.k}">الصفحة ما تحملت. تأكد من الاتصال أو كمّل للي بعدها.</p>` }; st.addEventListener("error", oops, true);
  function draw(top) {
    const L = P(), cap = w.vols[v].cap; i = Math.min(Math.max(0, i), L.length - 1); sl.max = L.length; $("#vol").value = v; st.className = "stage " + mode; io?.disconnect();
    if (mode === "strip") {
      st.innerHTML = L.map((u, k) => img(u, k, Math.abs(k - i) > 2) + (cap ? `<p class="cap">${esc(cap[k])}</p>` : "")).join("");
      // نثبت مكان القارئ لين الصور اللي فوقه تاخذ مقاسها
      const at = i, go = () => st.querySelector(`img[data-k="${at}"]`)?.scrollIntoView(); let hold = at > 0, free = () => { hold = false; for (const x of ["wheel", "touchstart", "keydown", "pointerdown"]) removeEventListener(x, free) }; for (const x of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(x, free, { passive: true }); setTimeout(free, 6000);
      st.querySelectorAll("img").forEach(x => { if (!x.complete) { x.classList.add("wt"); x.addEventListener("load", () => { x.classList.remove("wt"); if (hold && +x.dataset.k <= at) go() }, { once: true }) } }); if (at) go(); else scrollTo(0, 0);
      let seen = new Map(); setTimeout(() => { if (me !== turn || mode !== "strip") return; io = new IntersectionObserver(E => { E.forEach(e => seen.set(+e.target.dataset.k, e.intersectionRatio * e.intersectionRect.height)); let b = -1, m = 0; seen.forEach((r, k) => { if (r > m) { m = r; b = k } }); if (b >= 0 && b !== i && !hold) { i = b; mark() } }, { threshold: [0, .25, .5, .75, 1] }); st.querySelectorAll("img").forEach(x => io.observe(x)) }, 700);
    } else {
      const S2 = L.slice(i, i + step()).map((u, k) => img(u, i + k)); st.dir = rtl ? "rtl" : "ltr"; st.innerHTML = S2.join("") + (cap ? `<p class="cap" dir="rtl">${esc(cap[i])}</p>` : ""); if (top !== false) scrollTo(0, 0);
      for (let k = step(); k < step() + 3; k++) if (L[i + k]) new Image().src = src(L[i + k]);
    }
    $("#pv").disabled = !i && !v; $("#nx").textContent = i + step() >= L.length ? (v + 1 < w.vols.length ? "الجزء الجاي" : "انتهى") : "التالي"; $("#nx").disabled = i + step() >= L.length && v + 1 >= w.vols.length; mark();
  }
  const go = n => { const L = P(); if (n > 0) { if (i + step() < L.length) i += step(); else if (v + 1 < w.vols.length) { v++; i = 0 } else return } else { if (i > 0) i = Math.max(0, i - step()); else if (v > 0) { v--; i = P().length - 1 } else return } if (mode === "strip" && st.querySelector(`img[data-k="${i}"]`) && +$("#vol").value === v) { st.querySelector(`img[data-k="${i}"]`).scrollIntoView(); mark() } else draw() };
  $("#nx").onclick = () => go(1); $("#pv").onclick = () => go(-1); $("#vol").onchange = e => { v = +e.target.value; i = 0; draw(); e.target.blur() }; $("#md").onchange = e => { mode = e.target.value; store.set(mk("mode"), mode); draw(); e.target.blur() };
  sl.oninput = () => { $("#ou").textContent = `${N(+sl.value)} من ${N(P().length)}` }; sl.onchange = () => { i = sl.value - 1; draw(); sl.blur() };
  $("#fu").onclick = () => document.fullscreenElement ? document.exitFullscreen() : $(".rdr").requestFullscreen?.().catch(() => {}); if (!document.fullscreenEnabled) $("#fu").hidden = true;
  st.onclick = e => { if (mode === "strip" || e.target.closest("a")) return; const left = e.clientX < innerWidth / 2; go(left === rtl ? 1 : -1) };
  let sx = null, sy; st.addEventListener("touchstart", e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY }, { passive: true }); st.addEventListener("touchend", e => { if (sx === null || mode === "strip" || (visualViewport?.scale || 1) > 1.05) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6) go(dx > 0 === rtl ? 1 : -1) });
  const key = e => { if (e.target.matches("select,input") || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === "ArrowLeft") go(rtl ? 1 : -1); else if (e.key === "ArrowRight") go(rtl ? -1 : 1); else if (mode !== "strip" && mode !== "wide" && (e.key === " " || e.key === "PageDown")) { e.preventDefault(); go(1) } else if (mode !== "strip" && mode !== "wide" && e.key === "PageUp") { e.preventDefault(); go(-1) } }; addEventListener("keydown", key);
  leave = () => { removeEventListener("keydown", key); io?.disconnect(); clearTimeout(saveT); save(); if (document.fullscreenElement) document.exitFullscreen(); document.body.classList.remove("reading"); $(".top").hidden = $("footer").hidden = false; leave = () => {} };
  document.title = (!location.hash && window.PTITLE) || name(w) + " | " + SEC[S].t; draw();
}
const page = (t, sub, L) => app.innerHTML = `<div class="pg"><h1>${t}</h1><p>${sub}</p></div>` + (L.length ? `<div class="grid">${L.slice(0, 240).map(card).join("")}</div>` : "");
const doc = (t, h) => app.innerHTML = `<div class="pg"><h1>${t}</h1></div><div class="doc">${h}</div>`;
function platforms() { doc("وين تقرأ " + (S === "manga" ? "المانجا" : "المانهوا") + " رسمياً", `<p>منصات مرخّصة من أصحاب الأعمال. كل وحدة لها شروطها، والمتاح يختلف حسب بلدك.</p><table>${SEC[S].plat.map(p => `<tr><td>${link(p[0], p[1])}</td><td>${p[2]}</td></tr>`).join("")}</table>`) }
async function about() {
  const me = turn, [a, b] = await Promise.all(["manga", "manhwa"].map(s => get(`data/${s}/status.json`).catch(() => ({})))); if (me !== turn) return; const d = s => s.at ? new Date(s.at).toLocaleString("ar-SA-u-ca-gregory", { dateStyle: "long", timeStyle: "short" }) : "", r = (t, f) => `<tr><th>${t}</th><td>${f(a)}</td><td>${f(b)}</td></tr>`;
  doc("المصادر والرخص", `<p>أغلب المانجا والمانهوا المشهورة محمية، ومحد يقدر يعرضها كاملة بشكل قانوني غير أصحابها. عشان كذا الموقع نوعين: أعمال تنقرا هنا لأن رخصتها تسمح، ودليل يوصلك للأماكن الرسمية.</p><h2>الأرقام الحين</h2><table><tr><td></td><th>مانجا</th><th>مانهوا</th></tr>${r("أعمال في الدليل", s => N(s.total))}${r("تنقرا كاملة هنا", s => N(s.read))}${r("لها رابط قراءة رسمي مباشر", s => N(s.free))}${r("لها أي رابط رسمي مباشر", s => N(s.off))}${r("اسمها متوفر بالعربي", s => N(s.ar))}${r("استبعدها الفحص", s => N(s.rejected))}${r("آخر تحديث", d)}</table>
  <h2>أعمال القراءة هنا</h2><ul><li>Give My Regards to Black Jack — SHUHO SATO: ${link("https://densho810.com/free/", "المؤلف سمح بالاستخدام الحر")} للمجلدات من ١ إلى ١٣.</li><li>Pepper&amp;Carrot — David Revoy: ${link("https://creativecommons.org/licenses/by/4.0/deed.ar", "المشاع الإبداعي نسبة المصنّف")}. كوميكس فرنسي مفتوح، مو مانجا يابانية.</li><li>دفاتر هوكوساي ومانجا إيبي والمعرض الكوري: ملكية عامة، وأصحابها متوفين من أكثر من ٥٠ سنة.</li></ul>
  <h2>كيف نشتغل</h2><ul><li>معلومات الأعمال من ${link("https://www.wikidata.org", "ويكي بيانات")}، بياناتها مفتوحة بالكامل. الوصف يتحمل من ويكيبيديا وقت ما تفتح الصفحة.</li><li>الأغلفة رسمناها بالكتابة، لأن الأغلفة الأصلية محمية.</li><li>ما ننسخ فصول، ولا نربط بمواقع الترجمات غير المرخصة، حتى لو ويكي بيانات ذكرتها.</li><li>المحتوى الجنسي مستبعد.</li><li>الروابط الرسمية تنفحص تلقائياً، والميت منها ينشال.</li></ul>`);
}
function removal(p) {
  const id = p.get("id") || "", s = p.get("s") || "", c = window.SITE?.contact || "";
  doc("طلب إزالة محتوى", `<p>إذا كنت صاحب حق أو ممثله، أو لقيت رابط ميت أو معلومة غلط، عبّ النموذج. طلب صاحب الحق نشيل العمل أول ونراجع بعدين.</p>
  <form class="form" id="rf"><label>العمل<input name="work" required value="${esc([s, id].filter(Boolean).join(" / "))}"></label><label>السبب<select name="why"><option>أنا صاحب الحق وأطلب الإزالة</option><option>رابط ميت أو غير رسمي</option><option>معلومة غلط</option><option>محتوى غير مناسب</option></select></label><label>اسمك وصفتك<input name="who" required autocomplete="name"></label><label>طريقة التواصل معك<input name="mail" type="email" required autocomplete="email" dir="ltr"></label><label>التفاصيل وإثبات الملكية<textarea name="txt" required></textarea></label><button class="btn p">جهّز الطلب</button><p id="ro" role="status"></p></form>`);
  $("#rf").onsubmit = e => { e.preventDefault(); const f = new FormData(e.target), t = `طلب بخصوص: ${f.get("work")}\nالسبب: ${f.get("why")}\nالاسم والصفة: ${f.get("who")}\nالتواصل: ${f.get("mail")}\n\n${f.get("txt")}\n\nأقر بأن المعلومات صحيحة وأني صاحب الحق أو مخوّل عنه إذا كان الطلب إزالة.`;
    if (c) { location.href = `mailto:${c}?subject=${encodeURIComponent("طلب إزالة: " + f.get("work"))}&body=${encodeURIComponent(t)}`; $("#ro").textContent = "فتحنا لك برنامج البريد والرسالة جاهزة. لازم ترسلها أنت." } else if (window.SITE?.issues) { open(window.SITE.issues + "?title=" + encodeURIComponent("طلب إزالة: " + f.get("work")) + "&body=" + encodeURIComponent(t.replace(/\nالتواصل: .*/, "")), "_blank", "noopener"); $("#ro").textContent = "فتحنا لك صفحة الطلب جاهزة. الصفحة عامة، فشلنا منها بريدك. لازم ترسلها أنت." } else { navigator.clipboard?.writeText(t).catch(() => {}); $("#ro").textContent = "الطلب جاهز ومنسوخ، بس بريد استقبال الطلبات ما تحدد للحين، فما انرسل شي." } };
}
const privacy = () => doc("الخصوصية", `<p>الموقع مستضاف على GitHub Pages، وممكن يسجّلون عنوان اتصالك لأسباب أمنية حسب <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener">سياستهم</a>.</p><p>ما عندنا حسابات ولا إعلانات ولا تتبع. مكتبتك ومكان وقوفك محفوظة في متصفحك بس، وكل قسم محفوظاته لحاله.</p><p>صور الأعمال القديمة تتحمل من أرشيف الإنترنت، والوصف من ويكيبيديا، فهم يشوفون عنوان اتصالك مثل أي موقع تزوره. الروابط الرسمية تفتح مواقع ثانية لها سياساتها.</p>`);

function head(s) {
  S = s; s ? document.body.dataset.s = s : delete document.body.dataset.s; $(".search").hidden = !s; $("#q").placeholder = s ? SEC[s].ph : "";
  $("#nav").innerHTML = s ? `<a href="${H()}">${SEC[s].t}</a><a href="${H("/browse")}">التصفح</a><a href="${H("/new")}">الجديد</a><a href="${H("/platforms")}">وين أقرأ</a><a href="${H("/list")}">مكتبتي</a><a href="${H("/taste")}">اختبر ذوقك</a><a href="#/me">رحلتي</a><a class="sw" href="#/">غيّر القسم</a>` : `<a href="#/manga">مانجا</a><a href="#/manhwa">مانهوا</a><a href="#/me">رحلتي</a>`;
}
let LS; const route = () => LIVE.go(route_);
async function route_() {
  leave(); const me = ++turn; $("#sug").hidden = true; let h = location.hash.slice(1) || window.PAGE || "/"; const [path, qs] = h.split("?"), p = new URLSearchParams(qs || ""), s = path.split("/").filter(Boolean).map(x => { try { return decodeURIComponent(x) } catch { return x } }); document.title = "مانجا A21 | مانجا ومانهوا بشكل قانوني"; scrollTo(0, 0);
  if (s[0] === "me") head(""); if (LIVE.route(s, p)) return;
  if (!SEC[s[0]]) { head(""); return s[0] === "about" ? about() : s[0] === "removal" ? removal(p) : s[0] === "privacy" ? privacy() : doors() }
  if (S !== s[0] || !$("#nav").children.length) { head(s[0]); $("#q").value = ""; app.innerHTML = '<p class="load">نجهّز القسم…</p>' }
  document.querySelectorAll("#nav a").forEach(a => a.hash.slice(1) === path ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  let d; try { d = await load(s[0]) } catch { if (me === turn) app.innerHTML = '<p class="empty">تعذر تحميل القسم. حدّث الصفحة، وإذا فتحت الملف مباشرة من الجهاز شغّل الموقع من ملف التشغيل.</p>'; return } if (me !== turn) return; document.title = SEC[S].t + " | مانجا A21"; setTimeout(() => eng(d), 400);
  if (s[1] === "taste") LS.taste(d); else if (s[1] === "w") await work(d, s[2] || ""); else if (s[1] === "r") reader(s[2] || "", p); else if (s[1] === "browse") { if (document.activeElement !== $("#q")) $("#q").value = p.get("q") || ""; browse(d, p) } else if (s[1] === "platforms") platforms();
  else if (s[1] === "new") { const L = d.I.filter(w => w.add).sort((a, b) => b.add.localeCompare(a.add)); page("وصل حديثاً", L.length ? "آخر ما انضاف تلقائياً لهذا القسم." : "القسم توه انبنى. أي عمل جديد يطلع هنا تلقائياً، وتحت أحدث الأعمال صدوراً.", L.length ? L : d.I.filter(w => w.y > 2022).sort((a, b) => b.y - a.y || b.pop - a.pop).slice(0, 60)) }
  else if (s[1] === "list") { const l = store.get(mk("list"), []).map(i => d.BY.get(i)).filter(Boolean); page(SEC[S].mine, l.length ? "محفوظة في هذا الجهاز بس." : "ما حفظت شي في هذا القسم للحين.", l) } else { home(d); LIVE.home(d) }
}
(() => {
  const q = $("#q"), sug = $("#sug"); let t, on = -1;
  q.oninput = () => { clearTimeout(t); t = setTimeout(async () => { const v = q.value.trim(), s = S; on = -1; if (!v || !s) { sug.hidden = true; return } const d = await load(s), r = eng(d).query(v, 7); if (S !== s || q.value.trim() !== v) return; sug.innerHTML = r.map(w => `<a role="option" href="${H("/w/" + encodeURIComponent(w.id))}"><span><bdi>${esc(name(w))}</bdi><small><bdi>${esc([w.ar && w.en, w.a, w.y && Y(w.y)].filter(Boolean).join("، "))}</bdi></small></span></a>`).join("") || "<a>ما لقينا شي قريب من هالكلمة</a>"; sug.hidden = false }, 110) };
  q.onkeydown = e => { const a = [...sug.querySelectorAll("a[href]")]; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); on = (on + (e.key === "ArrowDown" ? 1 : -1) + a.length) % (a.length || 1); a.forEach((x, i) => x.classList.toggle("on", i === on)) } else if (e.key === "Escape") sug.hidden = true; else if (e.key === "Enter" && on >= 0 && a[on]) { e.preventDefault(); q.blur(); location.hash = a[on].hash } };
  $(".search").onsubmit = e => { e.preventDefault(); clearTimeout(t); sug.hidden = true; const v = q.value.trim(); q.blur(); location.hash = H("/browse") + (v ? "?q=" + encodeURIComponent(v) : "") }; addEventListener("click", e => { if (!e.target.closest(".search")) sug.hidden = true });
})();
const L_ = window.LIVE_SITE; window.LIVE_SITE = (a, l) => LS = L_(a, l); LIVE.init({ app, esc, card, cover, name, store, sec: () => S, find: i => D.manga && D.manga.x?.BY.get(i) || D.manhwa && D.manhwa.x?.BY.get(i), go: f => LIVE.go(f) }); addEventListener("hashchange", route); route();
})();
