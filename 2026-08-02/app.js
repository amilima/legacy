/* Storefront behaviour.
 *
 * The prototype this page comes from carries its catalogue and every asset inline as base64 —
 * megabytes that arrive before a visitor sees one card, plus a staged blob/data-URI fallback in
 * the player to work around it. Neither survives here: the catalogue is fetched as data, media is
 * fetched by URL, and a video is only requested when its card is opened.
 */

const TG     = "https://t.me/madebyamilima";
const VK     = "https://vk.ru/madebyamilima";    /* паблик */
const VK_MSG = "https://vk.me/madebyamilima";    /* диалог с сообществом */
const MEDIA = (document.querySelector('meta[name="media-base"]')?.content || "/media").replace(/\/$/, "");

document.addEventListener("click", e => {
  if(e.target.closest("[data-tg]")) window.open(TG, "_blank");
  else if(e.target.closest("[data-vk]")) window.open(VK, "_blank");
});
document.getElementById("yr").textContent = new Date().getFullYear();

/* Both are filled from works.json before anything is rendered. */
let WORKS = [];
let SECTIONS = {};

/* A media key in the catalogue ("shots/w0-1.jpg") names the master; the built derivatives sit
   flat in MEDIA under the same stem. AVIF with a JPEG rung — a cover is the first thing a
   visitor sees, so it must not depend on one format being supported. */
const stem = key => key.split("/").pop().replace(/\.[^.]+$/, "");
const shotSrc = key => `${MEDIA}/${stem(key)}.jpg`;
const picture = (key, alt, extra = "") => {
  const s = `${MEDIA}/${stem(key)}`;
  return `<picture><source srcset="${s}.avif" type="image/avif"><img src="${s}.jpg" alt="${esc(alt)}"${extra}></picture>`;
};

/* A work reaches the catalogue as soon as its copy is written; its media is built and published
   separately, and the two do not land together — so an image may genuinely have nothing behind it.
   Two things then have to be true at once.

   A <picture> gives no fallback of its own: the browser commits to the AVIF source, and if that
   file is missing the JPEG beside it is never tried. So the first failure drops the AVIF rung and
   asks for the JPEG on its own.

   Only the second failure is treated as absence. `error` also fires when a load is merely aborted
   — a slow connection, a visitor scrolling on — and replacing a perfectly good cover with "скоро
   появится" because the network hiccuped is worse than the wait it saves. The retry costs one
   request in a case that is already broken and rescues every card in a case that is not. */
function retryAsJpeg(img, onGone){
  const pic = img.closest("picture");
  if(!pic){ onGone(img); return; }
  const plain = document.createElement("img");
  plain.src = img.src;                       // the <img> inside a <picture> already carries the JPEG
  plain.alt = img.alt;
  plain.loading = "lazy";
  plain.decoding = "async";
  plain.addEventListener("error", () => onGone(plain), {once: true});
  pic.replaceWith(plain);
}
function coverFallback(root){
  const gone = img => img.replaceWith(Object.assign(document.createElement("div"),
    {className: "ph", textContent: "Обложка скоро появится"}));
  root.querySelectorAll(".screen img").forEach(img =>
    img.addEventListener("error", () => retryAsJpeg(img, gone), {once: true}));
}
function shotFallback(root){
  const gone = img => {
    const fig = img.closest("figure");
    if(fig) fig.remove();
    const box = root.querySelector(".shots");
    if(box && !box.querySelector("figure")) box.replaceWith(Object.assign(
      document.createElement("div"), {className: "ph-box", textContent: "Здесь будут скриншоты работы"}));
  };
  root.querySelectorAll(".shots img").forEach(img =>
    img.addEventListener("error", () => retryAsJpeg(img, gone), {once: true}));
}

/* дополнительных платных опций нет */
const EXTRAS = [];

const fmt = n => n.toLocaleString("ru-RU");
const priceHtml = w => w.oldPrice ? `<s>${fmt(w.oldPrice)} ₽</s>${fmt(w.price)} ₽` : `${fmt(w.price)} ₽`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ── рекламные ленты ───────────────────────────────── */
const PROMO_THEMES = [
  ["Удобство", [
    "Без долгих переписок",
    "Просто заполните форму",
    "Без созвонов",
    "Без регистрации",
    "Без анкет",
    "Без установки",
    "Работает с разных устройств",
    "Ссылка вместо бумажной открытки",
  ]],
  ["Продукт", [
    "Веб-открытка под любой повод",
    "Ваши фото. Ваша музыка. Ваши слова.",
    "Индивидуальный дизайн",
    "Есть готовый шаблон",
    "Открывается в браузере",
    "Больше, чем открытка",
    "Подарок, который удивляет",
    "История в одном экране",
  ]],
  ["Персонализация", [
    "Каждая открытка уникальна",
    "Сделано специально для вас",
    "Меняем всё под вас",
    "Ваш сценарий. Наша реализация",
    "От идеи до ссылки",
  ]],
  ["Эмоции", [
    "Откроют не один раз",
    "Останется после праздника",
    "Память, которая не выцветает",
    "Дарите впечатления, а не вещи",
  ]],
];
/* Раскладка плашек. Лента крутится по кругу, поэтому проверять соседей нужно
   и на стыке: последняя плашка набора встаёт вплотную к первой. */
const STYLES = ["v1", "v2", "v3", "v4"];

/* порядок тем: на каждом шаге берём тему с наибольшим остатком, но не ту же, что перед ней */
function arrangeByTheme(items){
  const left = {};
  items.forEach(x => (left[x.k] = left[x.k] || []).push(x));
  const out = [];
  let prev = null;
  while(out.length < items.length){
    const last = out.length === items.length - 1;
    const free = Object.keys(left).filter(k => left[k].length);
    const fits = free
      .filter(k => k !== prev && !(last && out.length && k === out[0].k))
      .sort((x, y) => left[y].length - left[x].length);
    const pick = fits[0] || free.sort((x, y) => left[y].length - left[x].length)[0];
    out.push(left[pick].shift());
    prev = pick;
  }
  return out;
}

/* цвета: не повторяем соседний и стык, при равных вариантах берём самый редкий */
function assignStyles(list){
  const used = Object.fromEntries(STYLES.map(v => [v, 0]));
  list.forEach((it, i) => {
    const prev = i ? list[i - 1].v : null;
    const last = i === list.length - 1;
    const fits = STYLES
      .filter(v => v !== prev && !(last && v === list[0].v))
      .sort((x, y) => used[x] - used[y]);
    it.v = fits[0] || STYLES.find(v => v !== prev) || STYLES[0];
    used[it.v]++;
  });
  return list;
}

const ALL_TILES = PROMO_THEMES.flatMap(([k, list]) => list.map(t => ({k, t})));
/* через одну — чтобы обе ленты получили все четыре темы примерно поровну */
const TAPE_A = assignStyles(arrangeByTheme(ALL_TILES.filter((_, i) => i % 2 === 0)));
const TAPE_B = assignStyles(arrangeByTheme(ALL_TILES.filter((_, i) => i % 2 === 1)));

function promoEl(p){
  const d = document.createElement("div");
  d.className = "promo " + p.v;
  d.innerHTML = `<div class="pk">${esc(p.k)}</div>
    <div class="pt">${esc(p.t)}</div>`;
  return d;
}
/* Набор повторяется, пока лента не станет шире экрана, потом дублируется — для бесшовной петли.
   Один проход и ровно одна копия: translateX(-50%) обязан приходить на такую же плашку, а всё,
   что длиннее экрана, никто и никогда не видит одновременно. Это не эстетика, а память: лента —
   один композиторский слой во всю свою ширину. Прежняя формула держала пол в два прохода и потом
   дублировала их, то есть на телефоне строила ~9 900 px на ленту — во встроенном браузере
   Telegram такие слои выбрасываются, и ленты показывали сначала один ряд, потом ни одного. */
function fillTape(el, promos){
  const step = 214 + 14;                     /* ширина плашки плюс зазор */
  const times = Math.max(1, Math.ceil(window.innerWidth / (promos.length * step)));
  const seq = [];
  for(let r = 0; r < times; r++) promos.forEach(p => seq.push(promoEl(p)));
  seq.forEach(n => el.appendChild(n));
  seq.forEach(n => el.appendChild(n.cloneNode(true)));
}
/* Обе ленты на всех экранах — как было задумано и как решил владелец витрины. Цену этого стоит
   помнить: на телефоне полоса занимает 633 px, то есть весь первый экран, а во встроенном
   браузере Telegram обе ленты переставали рисоваться вовсе. Второе не починено, а принято —
   см. «известные дефекты» в docs/decisions.md. */
fillTape(document.getElementById("tapeA"), TAPE_A);
fillTape(document.getElementById("tapeB"), TAPE_B);
document.querySelectorAll(".tape").forEach(t => t.addEventListener("click", () =>
  document.getElementById("works").scrollIntoView({behavior:"smooth"})));

/* Ленты живут в самом верху страницы, а анимация продолжает крутиться и когда их давно
   пролистали: бесконечное преобразование слоя, за которое никто не смотрит. Останавливаем,
   пока секция вне экрана. */
const tapes = document.querySelector(".tapes");
new IntersectionObserver(es => es.forEach(e => {
  tapes.querySelectorAll(".tape").forEach(t => {
    t.style.animationPlayState = e.isIntersecting ? "" : "paused";
  });
})).observe(tapes);

/* ── каталог ───────────────────────────────────────── */
const grid = document.getElementById("grid");
const shown = document.getElementById("shown");
const filters = document.getElementById("filters");
let active = "all";

function buildFilters(){
  const used = Object.keys(SECTIONS).filter(id => WORKS.some(w => w.section === id));
  [["all", "Все работы"], ...used.map(id => [id, SECTIONS[id].name])].forEach(([id, name], i) => {
    const b = document.createElement("button");
    b.className = "f" + (i === 0 ? " on" : "");
    b.textContent = name + (id === "all" ? "" : ` · ${WORKS.filter(w => w.section === id).length}`);
    b.onclick = () => {
      active = id;
      filters.querySelectorAll(".f").forEach(x => x.classList.remove("on"));
      b.classList.add("on");
      render();
    };
    filters.appendChild(b);
  });
}

/* обложка в сетке — отдельная картинка, если задана; иначе первый экран из галереи */
const coverKey = w => w.cover || (w.shots[0] && w.shots[0].key) || "";

/* Прайс собирается из того же массива, что и каталог, — чтобы цена и состав
   уровня не могли разойтись после правки работы. */
function renderTiers(){
  document.querySelectorAll("[data-tier]").forEach(ul => {
    const price = +ul.dataset.tier;
    const list = WORKS.filter(w => w.price === price);
    ul.innerHTML = list.map(w => `<li>${esc(w.title)}</li>`).join("");
    const pp = ul.closest(".ptier").querySelector(".pp");
    if(pp && list.length) pp.innerHTML = priceHtml(list[0]);
  });
}

function render(){
  const list = active === "all" ? WORKS : WORKS.filter(w => w.section === active);
  grid.innerHTML = "";
  list.forEach((w, i) => {
    const el = document.createElement("div");
    el.className = "card";
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    el.style.animationDelay = Math.min(i * 40, 320) + "ms";
    el.dataset.slug = w.slug;
    el.innerHTML = `
      <div class="screen">
        ${coverKey(w)
          ? picture(coverKey(w), w.title, ' loading="lazy" decoding="async"')
          : `<div class="ph">Обложка скоро появится</div>`}
        <span class="open">Смотреть работу <b>→</b></span>
      </div>
      <div class="cat">${SECTIONS[w.section] ? esc(SECTIONS[w.section].name) : esc(w.badge)}</div>
      <h3>${esc(w.title)}</h3>
      <div class="tl">${esc(w.tagline)}</div>
      <div class="price">${priceHtml(w)}</div>`;
    grid.appendChild(el);
  });
  shown.textContent = active === "all"
    ? `Показаны все ${WORKS.length}`
    : `${list.length} из ${WORKS.length} · ${SECTIONS[active].subtitle}`;
  coverFallback(grid);
}
function cardOpen(c){ const w = WORKS.find(x => x.slug === c.dataset.slug); if(w) openDetail(w); }
grid.addEventListener("click", e => { const c = e.target.closest(".card"); if(c) cardOpen(c); });
grid.addEventListener("keydown", e => {
  if(e.key !== "Enter" && e.key !== " ") return;
  const c = e.target.closest(".card"); if(!c) return;
  e.preventDefault(); cardOpen(c);
});

function fillMarquee(){
  const words = [...new Set(WORKS.map(w => w.badge))].concat(["Мини-игры","Ваши фото","Своя музыка","Готовая ссылка"]);
  document.getElementById("marq").innerHTML = [...words, ...words].map(t => `<span>${esc(t)} ✦</span>`).join("");
}

/* появление в обе стороны: класс не снимается наблюдением, а переключается */
/* следим за секцией, а класс вешаем на её содержимое: если наблюдать за тем же
   элементом, который сдвигаем, его границы меняются, наблюдатель срабатывает снова
   и блок начинает мигать сам по себе */
const io = new IntersectionObserver(es => es.forEach(e => {
  const target = e.target.__rv;
  if(target) target.classList.toggle("in", e.isIntersecting);
}), {threshold:0, rootMargin:"0px 0px -10% 0px"});
document.querySelectorAll(".manifest .wrap,.works .wrap,.incl .wrap,.how .wrap,.final")
  .forEach(el => {
    el.classList.add("rv");
    const anchor = el.parentElement || el;
    anchor.__rv = el;
    io.observe(anchor);
  });

/* ── скролл-лок ────────────────────────────────────── */
let lockY = 0, lockCount = 0;
function lockScroll(){
  if(lockCount++ > 0) return;
  lockY = window.scrollY || document.documentElement.scrollTop || 0;
  const barW = window.innerWidth - document.documentElement.clientWidth;
  const b = document.body.style;
  b.position = "fixed"; b.top = -lockY + "px"; b.left = "0"; b.right = "0"; b.width = "100%";
  if(barW > 0) b.paddingRight = barW + "px";
}
function unlockScroll(){
  if(lockCount === 0 || --lockCount > 0) return;
  const b = document.body.style;
  b.position = b.top = b.left = b.right = b.width = b.paddingRight = "";
  const h = document.documentElement, prev = h.style.scrollBehavior;
  h.style.scrollBehavior = "auto"; window.scrollTo(0, lockY); h.style.scrollBehavior = prev;
}

const ov = document.getElementById("ov");
const sheet = document.getElementById("sheet");
function show(html, wide){
  sheet.className = "sheet" + (wide ? " wide" : "");
  sheet.innerHTML = `<button class="x" aria-label="Закрыть">×</button>` + html;
  sheet.querySelector(".x").onclick = closeSheet;
  const was = ov.classList.contains("open");
  ov.classList.add("open"); ov.scrollTop = 0;
  if(!was) lockScroll();
}
function closeSheet(){
  if(!ov.classList.contains("open")) return;
  ov.classList.remove("open"); unlockScroll();
}
ov.addEventListener("click", e => { if(e.target === ov) closeSheet(); });

const lb = document.getElementById("lb");
function openLb(src, cap){
  lb.querySelector("img").src = src;
  lb.querySelector(".lb-cap").textContent = cap;
  const was = lb.classList.contains("open");
  lb.classList.add("open"); if(!was) lockScroll();
}
function closeLb(){ if(!lb.classList.contains("open")) return; lb.classList.remove("open"); unlockScroll(); }
lb.addEventListener("click", closeLb);
document.addEventListener("keydown", e => {
  if(e.key !== "Escape") return;
  if(lb.classList.contains("open")) closeLb(); else closeSheet();
});

/* ── видео работы ──────────────────────────────────── */
/* One source, no staged fallback: the demo is a single H.264 file built by the media pipeline,
   requested only once a card is open. A missing derivative should cost the visitor the demo,
   not the whole card — hence hiding the figure rather than leaving a broken player. */
function attachVideo(w, fig){
  const v = fig.querySelector("video"), pl = fig.querySelector(".playov");
  const snd = fig.querySelector(".sndbtn");
  const sync = () => { if(snd) snd.textContent = v.muted ? "Включить звук" : "Звук включён"; };
  if(snd) snd.onclick = () => { v.muted = !v.muted; if(!v.muted) v.play().catch(() => { v.muted = true; sync(); }); sync(); };
  sync();
  v.addEventListener("playing", () => pl.classList.remove("show"));
  pl.onclick = () => { v.muted = true; sync(); v.play().catch(() => {}); };
  v.addEventListener("error", () => { fig.style.display = "none"; }, {once: true});
  /* Autoplay is only permitted while muted, and browsers may refuse even then. */
  v.play().catch(() => pl.classList.add("show"));
}

function openDetail(w){
  /* A work has a demo only once its screen recording is in the private bucket and built. Until
     then the card is honest about it rather than showing a player that cannot load. */
  const video = w.master ? `
    <div class="lab">Как это работает</div>
    <figure class="vid"><div class="vwrap">
      <!-- preload="auto" and not "none": this element is created the moment the visitor asks to
           watch, so there is nothing to defer — the catalogue page never holds a video. -->
      <video muted loop playsinline autoplay preload="auto"
             poster="${MEDIA}/${w.slug}.avif" src="${MEDIA}/${w.slug}.mp4"></video>
      <button class="playov" aria-label="Воспроизвести">▶</button>
      ${w.audio ? `<button class="sndbtn" type="button"></button>` : ""}
    </div></figure>` : `
    <div class="lab">Как это работает</div>
    <div class="ph-box video">Здесь будет видео работы</div>`;
  const shots = w.shots.map(s =>
    `<figure>${picture(s.key, s.caption)}<figcaption>${esc(s.caption)}</figcaption></figure>`).join("");
  show(`
    <h3>${esc(w.title)}</h3>
    <div class="tl">${esc(w.tagline)}</div>
    ${video}
    <div class="lab">Экраны</div>
    ${w.shots.length ? `<div class="shots">${shots}</div>` : `<div class="ph-box">Здесь будут скриншоты работы</div>`}
    <div class="lab">Описание</div>
    <p class="desc">${w.desc}</p>
    <div class="note">На следующем шаге нужно заполнить несколько полей — форма подскажет, какие именно.
      Всё введённое соберётся в одно сообщение и откроется чат — отправите его нам одной кнопкой.</div>
    <div class="buy">
      <span class="price">${priceHtml(w)}</span>
      <button class="btn btn-blush" id="toBuilder">Собрать открытку →</button>
    </div>`);
  const fig = sheet.querySelector(".vid");
  if(fig){ try { attachVideo(w, fig); } catch(e){ fig.style.display = "none"; } }
  shotFallback(sheet);
  sheet.querySelectorAll(".shots img").forEach(img => {
    /* currentSrc, not src: <picture> may well have picked the AVIF rung. */
    img.onclick = () => openLb(img.currentSrc || img.src,
      img.closest("figure").querySelector("figcaption").textContent);
  });
  sheet.querySelector("#toBuilder").onclick = () => startOrder(w);
}

/* ══════════════════════════════════════════════════════
   Конструктор → готовое сообщение в Telegram
   ══════════════════════════════════════════════════════ */
let ORDER = null;
/* поле необязательно, если так помечено, или если его заменяет переключатель */
const req = f => !f.optional && f.type !== "info" && !(f.defaultable && isDefault(f)) && !isOmitted(f);
const isDefault = f => !!(f.defaultable && ORDER && ORDER.defaults[f.key]);
const isOmitted = f => !!(f.omitLabel && ORDER && ORDER.omitted[f.key]);
const isGroup = f => f.type === "group";
const isNote  = f => f.type === "note";
const isInfo  = f => f.type === "info";   /* пояснение, ничего не спрашивает и в заказ не идёт */
/* сколько строк в группе: фиксировано или зависит от другого поля */
function groupCount(f){
  if(!f.countFrom) return f.count || 0;
  const src = ORDER.w.fields.find(x => x.key === f.countFrom);
  const n = Math.floor(+(ORDER.values[f.countFrom] || 0)) || 0;
  return Math.max(0, Math.min(n, (src && src.max) || 99));
}
const itemLabel = (f, i) => (f.itemLabels && f.itemLabels[i]) || `${f.itemLabel} ${i + 1}`;
const groupVals = f => (ORDER.groups[f.key] = ORDER.groups[f.key] || []);
const DATEY = {date:1, time:1, datetime:1};
const MONTHS = ["января","февраля","марта","апреля","мая","июня",
                "июля","августа","сентября","октября","ноября","декабря"];
const WEEKDAYS = ["воскресенье","понедельник","вторник","среда",
                  "четверг","пятница","суббота"];
const pad2 = n => String(n).padStart(2, "0");
const toISO = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const shiftDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return toISO(d); };
/* ближайший нужный день недели: 6 — суббота, 0 — воскресенье */
function nextWeekday(target){
  const d = new Date();
  d.setDate(d.getDate() + ((target - d.getDay() + 7) % 7 || 7));
  return toISO(d);
}
const DATE_CHIPS = () => [
  ["Сегодня",     shiftDays(0)],
  ["Завтра",      shiftDays(1)],
  ["Суббота",     nextWeekday(6)],
  ["Воскресенье", nextWeekday(0)],
];
const TIME_CHIPS = [["12:00","12:00"], ["15:00","15:00"], ["18:00","18:00"], ["20:00","20:00"]];
/* браузер отдаёт дату как 2026-09-12 — в сообщение уходит «12 сентября 2026» */
function humanDate(iso){
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : iso;
}
function humanValue(f, v){
  if(!v) return v;
  if(f.type === "date") return humanDate(v);
  if(f.type === "datetime"){
    const [d, t] = v.split("T");
    return t ? `${humanDate(d)}, ${t}` : humanDate(d);
  }
  return v;
}
/* подсказка под полем — то же самое, но с днём недели: сразу видно, что дата та */
function previewValue(f, v){
  if(!v) return "";
  if(f.type === "time") return "";
  const [d, t] = v.split("T");
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if(!m) return "";
  const wd = WEEKDAYS[new Date(+m[1], +m[2] - 1, +m[3]).getDay()];
  return `${humanDate(d)}, ${wd}` + (t ? ` · ${t}` : "");
}
const isFile = f => f.type === "file";

function startOrder(w){
  ORDER = {w, values:{}, groups:{}, files:{}, images:{}, extras:{}, preview:"card",
           defaults:{}, omitted:{}, consentPd:false, consentOffer:false};
  /* переключатели «по умолчанию» включены сразу: длинные списки не должны пугать */
  w.fields.forEach(f => {
    if(f.defaultable) ORDER.defaults[f.key] = true;
    if(f.type === "select") ORDER.values[f.key] = f.default || (f.options && f.options[0]) || "";
  });
  stepBuilder();
}
const canSend = () => !!(ORDER && ORDER.consentPd && ORDER.consentOffer);
function extrasSum(){ return EXTRAS.reduce((s, e) => s + (ORDER.extras[e.id] ? e.price : 0), 0); }
function total(){ return ORDER.w.price + extrasSum(); }

function stepsBar(i, ch){
  const send = ch === "vk" ? "Отправка во ВКонтакте"
             : ch === "tg" ? "Отправка в Telegram"
             : "Отправка заказа";
  const names = [["01","Конструктор"],["02", send]];
  return `<div class="wsteps">` + names.map(([n, t], k) =>
    `<div class="wstep ${k === i ? "on" : (k < i ? "done" : "")}"><b>Шаг ${n}</b>${t}</div>`).join("") + `</div>`;
}

/* ── живой предпросмотр ─────────────────────────────
   Настоящую открытку здесь не собрать — она отдельная страница со своей
   механикой. Поэтому показываем разбор заполненного поверх обложки работы
   и точный текст сообщения, которое уйдёт в чат. */
function previewLines(){
  const out = [];
  ORDER.w.fields.forEach(f => {
    if(isFile(f)) return;
    if(isInfo(f)) return;
    if(isNote(f)){ out.push({k: f.label, v: "пришлю отдельно", muted: true}); return; }
    if(isOmitted(f)){ out.push({k: f.label, v: "не нужно", muted: true}); return; }
    if(isGroup(f)){
      const n = groupCount(f);
      if(!n) return;
      const filled = groupVals(f).filter(v => (v || "").trim()).length;
      out.push({k: f.label, muted: !filled,
                v: isDefault(f) ? `${n} — по умолчанию` : `заполнено ${filled} из ${n}`});
      return;
    }
    if(isDefault(f)){ out.push({k: f.label, v: "по умолчанию", muted: true}); return; }
    const raw = (ORDER.values[f.key] || "").trim();
    if(!raw) return;
    out.push({k: f.label, v: humanValue(f, raw), long: !!f.long});
  });
  return out;
}

function previewBody(){
  if(ORDER.preview === "msg")
    return `<pre class="pv-msg">${esc(buildMessage())}</pre>`;
  const lines = previewLines();
  if(!lines.length)
    return `<div class="pv-empty">Заполните поля слева — здесь появится то,<br>что попадёт в открытку</div>`;
  return `<div class="pv-card">
      <div class="pv-work">${esc(ORDER.w.title)}</div>
      ${lines.map(l => `<div class="pv-row${l.muted ? " muted" : ""}">
          <span class="pv-k">${esc(l.k)}</span>
          <span class="pv-v${l.long ? " long" : ""}">${esc(l.v)}</span>
        </div>`).join("")}
    </div>`;
}

/* Настоящий предпросмотр: в рамку телефона грузится сама страница-открытка,
   а данные из конструктора уходят в неё сообщением postMessage. Открытка должна
   уметь их принимать — см. PREVIEW_CONTRACT ниже. Работы без previewUrl
   показывают схематичный разбор полей. */
/* предпросмотр выключен: панель не рисуется, встроенные открытки в файл не попадают */
const SHOW_PREVIEW = false;
const PHONE_W = 390, PHONE_H = 844;

/* что уходит в открытку: значения уже в человеческом виде */
function previewPayload(){
  const values = {}, groups = {}, flags = {}, images = {};
  ORDER.w.fields.forEach(f => {
    if(isFile(f) && (ORDER.images[f.key] || []).some(Boolean)) images[f.key] = ORDER.images[f.key];
    if(isGroup(f)){
      groups[f.key] = (groupVals(f) || []).slice(0, groupCount(f));
      flags[f.key] = isDefault(f) ? "default" : "custom";
      return;
    }
    if(isInfo(f)) return;
    if(isNote(f) || isFile(f)){ flags[f.key] = "separate"; return; }
    if(isOmitted(f)){ flags[f.key] = "omitted"; return; }
    if(isDefault(f)){ flags[f.key] = "default"; return; }
    const raw = (ORDER.values[f.key] || "").trim();
    if(raw) values[f.key] = humanValue(f, raw);
  });
  return {type: "amilima:preview", work: ORDER.w.slug, values, groups, flags, images};
}
function sendPreview(frame){
  if(!frame || !frame.contentWindow) return;
  try { frame.contentWindow.postMessage(previewPayload(), "*"); } catch(e){}
}
/* страница-открытка свёрстана под настоящий телефон — ужимаем её под рамку */
function fitFrame(pane){
  const frame = pane.querySelector(".pv-frame");
  const screen = pane.querySelector(".pv-screen");
  if(!frame || !screen) return;
  const k = screen.clientWidth / PHONE_W;
  frame.style.transform = `scale(${k})`;
  screen.style.height = (PHONE_H * k) + "px";
}

function previewBox(){
  const w = ORDER.w, cover = coverKey(w) ? shotSrc(coverKey(w)) : "";
  /* открытка может быть внешней страницей (previewUrl) или лежать прямо здесь (previewHtml) */
  const live = !!(w.previewUrl || w.previewHtml);
  return `<aside class="preview-pane">
    <div class="pv-tabs">
      <button type="button" class="pv-tab${ORDER.preview === "msg" ? "" : " on"}" data-tab="card">Открытка</button>
      <button type="button" class="pv-tab${ORDER.preview === "msg" ? " on" : ""}" data-tab="msg">Сообщение</button>
    </div>
    <div class="phone">
      <div class="pv-screen${live ? " live" : ""}">
        ${live
          ? (w.previewUrl
              ? `<iframe class="pv-frame" title="Предпросмотр открытки" loading="lazy"
                   sandbox="allow-scripts allow-same-origin"
                   src="${w.previewUrl}${w.previewUrl.includes("?") ? "&" : "?"}preview=1"></iframe>`
              : `<iframe class="pv-frame" title="Предпросмотр открытки"
                   sandbox="allow-scripts" srcdoc="${esc(w.previewHtml)}"></iframe>`)
          : (cover ? `<img class="pv-bg" src="${cover}" alt="">` : "")}
        <div class="pv-body"${live && ORDER.preview !== "msg" ? ' hidden' : ''}>${previewBody()}</div>
      </div>
    </div>
    <div class="pv-note">${live
      ? "Живой предпросмотр — то же, что увидит получатель"
      : "Примерный вид. Финальное оформление собираем вручную"}</div>
  </aside>`;
}

/* пересобираем только начинку: иначе iframe перезагружался бы на каждую букву */
function refreshPreview(){
  if(!SHOW_PREVIEW) return;
  const pane = sheet.querySelector(".preview-pane");
  if(!pane) return;
  const frame = pane.querySelector(".pv-frame");
  const body = pane.querySelector(".pv-body");
  const live = !!frame;
  if(live && ORDER.preview === "card"){
    body.hidden = true;
    sendPreview(frame);
    return;
  }
  body.hidden = false;
  const keep = body.scrollTop;
  body.innerHTML = previewBody();
  body.scrollTop = keep;
  if(live) sendPreview(frame);
}

/* вкладку переключаем полной пересборкой — это редкое действие */
function rebuildPreview(){
  if(!SHOW_PREVIEW) return;
  const old = sheet.querySelector(".preview-pane");
  if(!old) return;
  const tmp = document.createElement("div");
  tmp.innerHTML = previewBox();
  const pane = tmp.firstElementChild;
  old.replaceWith(pane);
  bindPreview(pane);
}
function bindPreview(pane){
  if(!SHOW_PREVIEW || !pane) return;
  const frame = pane.querySelector(".pv-frame");
  if(!frame) return;
  fitFrame(pane);
  frame.addEventListener("load", () => { fitFrame(pane); sendPreview(frame); });
  if(!window.__pvResize){
    window.__pvResize = true;
    window.addEventListener("resize", () => {
      const p = sheet.querySelector(".preview-pane");
      if(p) fitFrame(p);
    });
  }
}

function summaryBox(withProgress){
  const need = ORDER.w.fields.filter(f => req(f) && !isFile(f) && !isNote(f) && !isInfo(f)).length;
  const filled = ORDER.w.fields.filter(f => req(f) && !isFile(f) && !isNote(f) && !isInfo(f) && fieldFilled(f)).length;
  return `<aside class="summary">
    <h4>Ваш заказ</h4>
    <div class="name">${esc(ORDER.w.title)}</div>
    <div class="sub">${esc(ORDER.w.tagline)}</div>
    <div class="line"><span>Работа</span><span>${fmt(ORDER.w.price)} ₽</span></div>
    ${EXTRAS.filter(e => ORDER.extras[e.id]).map(e =>
      `<div class="line dim"><span>${esc(e.name)}</span><span>+${fmt(e.price)} ₽</span></div>`).join("")}
    <div class="line tot"><span>Итого</span><span>${fmt(total())} ₽</span></div>
    ${withProgress ? `<div class="progress">Заполнено ${filled} из ${need}</div>` : ""}
  </aside>`;
}
/* поле даты хранится одной строкой: «2026-09-12», «14:00» или «2026-09-12T14:00» */
function syncDateField(box){
  const key = box.dataset.k;
  const f = ORDER.w.fields.find(x => x.key === key);
  const d = box.querySelector('[data-part="date"]');
  const t = box.querySelector('[data-part="time"]');
  let v = "";
  if(f.type === "datetime") v = d.value ? (t.value ? d.value + "T" + t.value : d.value) : "";
  else if(f.type === "date") v = d.value;
  else v = t.value;
  ORDER.values[key] = v;
  box.querySelectorAll(".chip").forEach(c =>
    c.classList.toggle("on", (c.dataset.chip === "time" ? t : d).value === c.dataset.val));
  box.querySelector(".preview").textContent = previewValue(f, v);
}

/* поле считается заполненным: для группы — хотя бы одна строка */
function fieldFilled(f){
  if(isGroup(f)) return groupVals(f).some(v => (v || "").trim());
  return !!(ORDER.values[f.key] || "").trim();
}

/* Фотографии читаются прямо в браузере и никуда не отправляются: миниатюра нужна,
   чтобы показать снимок в предпросмотре открытки. Оригиналы заказчик присылает в чат. */
const PHOTO_MAX = 520;                        /* сторона миниатюры, px */
function shrink(file){
  return new Promise(done => {
    if(!/^image\//.test(file.type)) return done(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, PHOTO_MAX / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      try { done(c.toDataURL("image/jpeg", .72)); } catch(e){ done(null); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); done(null); };
    img.src = url;
  });
}
async function readPhotos(key, files){
  const box = sheet.querySelector(`[data-files="${key}"]`);
  if(box) box.innerHTML = `<span class="loading">Читаем снимки…</span>`;
  ORDER.files[key] = files.map(f => f.name);
  ORDER.images[key] = await Promise.all(files.map(shrink));
  if(box) box.innerHTML = ORDER.images[key].map((src, i) =>
    src ? `<figure class="thumb"><img src="${src}" alt=""><figcaption>${i + 1}</figcaption></figure>`
        : `<figure class="thumb none"><figcaption>${esc(files[i].name)}</figcaption></figure>`).join("");
  refreshSummary(true);
}

function refreshSummary(withProgress){
  const old = sheet.querySelector(".summary");
  if(old){
    const tmp = document.createElement("div");
    tmp.innerHTML = summaryBox(withProgress);
    old.replaceWith(tmp.firstElementChild);
  }
  refreshPreview();
}

/* ── шаг 1: конструктор ────────────────────────────── */
/* ── поля конструктора ──────────────────────────────────
   Типы: текст, длинный текст, дата/время, число, выбор,
   группа пронумерованных строк и справка без ввода. */

function toggleRow(f){
  if(f.defaultable) return `<label class="switch">
      <input type="checkbox" data-def="${f.key}" ${ORDER.defaults[f.key] ? "checked" : ""}>
      <span class="track"></span>
      <span class="sw-t">${esc(f.defaultLabel || "Заполнить по умолчанию")}</span></label>`;
  if(f.omitLabel) return `<label class="switch">
      <input type="checkbox" data-omit="${f.key}" ${ORDER.omitted[f.key] ? "checked" : ""}>
      <span class="track"></span>
      <span class="sw-t">${esc(f.omitLabel)}</span></label>`;
  return "";
}

function renderField(f){
  const v = esc(ORDER.values[f.key] || "");
  /* у поля с ползунком пометка «необязательно» не нужна — это и так объясняет переключатель */
  const opt = (req(f) || f.defaultable || f.omitLabel) ? "" : ` <span class="opt">— необязательно</span>`;
  const hint = f.hint ? `<div class="hint">${esc(f.hint)}</div>` : "";
  const sw = toggleRow(f);
  const hidden = (f.defaultable && ORDER.defaults[f.key]) || (f.omitLabel && ORDER.omitted[f.key]);
  const head = `<label>${esc(f.label)}${opt}</label>${hint}${sw}`;
  const wrap = (cls, body) =>
    `<div class="field ${cls}" data-k="${f.key}">${head}
       <div class="body" ${hidden ? 'hidden' : ''}>${body}</div>
       <div class="msg">${f.type === "datetime" ? "Укажите и дату, и время" : "Заполните это поле"}</div>
     </div>`;

  /* справка: поле ничего не спрашивает, материал присылают отдельным сообщением */
  if(isNote(f) || isInfo(f)) return `<div class="field notefield" data-k="${f.key}">
      <label>${esc(f.label)}</label>
      <div class="notebox${isInfo(f) ? " fixed" : ""}">${esc(f.noteText)}</div></div>`;

  if(isFile(f)) return `<div class="field" data-k="${f.key}">${head}
      <label class="drop">Выберите фотографии — они сразу встанут в предпросмотр
        <input type="file" accept="image/*" multiple data-file="${f.key}"></label>
      <div class="files" data-files="${f.key}"></div>
      <div class="hint">Снимки читаются прямо в браузере и никуда не отправляются. Оригиналы
        пришлёте в чат следующим сообщением — в предпросмотре они уменьшены.</div>
    </div>`;

  if(isGroup(f)){
    const n = groupCount(f);
    const vals = groupVals(f);
    const rows = Array.from({length: n}, (_, i) => {
      const val = esc(vals[i] || "");
      const input = f.itemLong
        ? `<textarea data-g="${f.key}" data-i="${i}" rows="2" placeholder="Свободно">${val}</textarea>`
        : `<input type="text" data-g="${f.key}" data-i="${i}" value="${val}" placeholder="По умолчанию">`;
      return `<div class="grow"><span class="gn">${esc(itemLabel(f, i))}</span>${input}</div>`;
    }).join("");
    const src = f.countFrom && ORDER.w.fields.find(x => x.key === f.countFrom);
    return wrap("groupfield", n ? `<div class="glist">${rows}</div>`
      : `<div class="notebox">Сначала заполните поле «${esc(src ? src.label : "выше")}» — от него зависит,
           сколько строк здесь появится</div>`);
  }

  if(f.type === "select") return wrap("", `<select data-v="${f.key}">${
      f.options.map(o => `<option value="${esc(o)}" ${
        (ORDER.values[f.key] || "") === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`);

  if(f.type === "number") return wrap("", `<input type="number" data-v="${f.key}" value="${v}"
      min="${f.min}" max="${f.max}" step="1" inputmode="numeric">`);

  if(f.long) return wrap("", `<textarea data-v="${f.key}"
      placeholder="Пишите свободно — оформим сами">${v}</textarea>`);

  /* дату и время вводят календарём и часами браузера — произвольный текст сюда не попадёт.
     Слитный datetime-local неудобен, поэтому разносим на два поля рядом. */
  if(DATEY[f.type]){
    const raw = ORDER.values[f.key] || "";
    const [dv, tv] = f.type === "datetime" ? raw.split("T") : (f.type === "date" ? [raw, ""] : ["", raw]);
    const dateBox = `<input type="date" data-v="${f.key}" data-part="date"
        value="${esc(dv || "")}" min="${shiftDays(0)}" aria-label="Дата">`;
    const timeBox = `<input type="time" data-v="${f.key}" data-part="time"
        value="${esc(tv || "")}" step="300" aria-label="Время">`;
    const chips = f.noChips ? "" : (f.type === "time" ? TIME_CHIPS : DATE_CHIPS())
      .map(([lbl, val]) => `<button type="button" class="chip"
          data-chip="${f.type === "time" ? "time" : "date"}" data-val="${val}">${lbl}</button>`).join("");
    const body = f.type === "datetime" ? `<div class="pair">${dateBox}${timeBox}</div>`
               : f.type === "date" ? dateBox : timeBox;
    return `<div class="field datefield" data-k="${f.key}">${head}
      ${body}
      ${chips ? `<div class="chips">${chips}</div>` : ""}
      <div class="preview">${esc(previewValue(f, raw))}</div>
      <div class="msg">${f.type === "datetime" ? "Укажите и дату, и время" : "Заполните это поле"}</div></div>`;
  }

  return wrap("", `<input type="text" data-v="${f.key}" value="${v}">`);
}

function stepBuilder(){
  const fields = ORDER.w.fields.map(renderField).join("");

  show(`
    <button class="back" id="bBack">← К описанию работы</button>
    <h3>Конструктор</h3>
    <div class="tl">${esc(ORDER.w.title)}</div>
    ${stepsBar(0)}
    <div class="cols">
      <div>
        <div class="lab" style="margin-top:0;border:none;padding-top:0">${esc(ORDER.w.formTitle || "Что будет внутри открытки")}</div>
        ${fields}
      </div>
      <div class="side">${SHOW_PREVIEW ? previewBox() : ""}${summaryBox(true)}</div>
    </div>
    <div class="consent" id="consentBox">
      <label class="agree">
        <input type="checkbox" id="cPd" ${ORDER.consentPd ? "checked" : ""}>
        <span class="box" aria-hidden="true"></span>
        <span class="txt">Я ознакомился с <a href="#" data-legal="privacy">политикой конфиденциальности</a>
          и даю <a href="#" data-legal="consent">согласие на обработку персональных данных</a></span>
      </label>
      <p class="agree-note">Данные уйдут одним сообщением в выбранный мессенджер. На сайте они
        не сохраняются — конструктор работает прямо в браузере.</p>
      <label class="agree">
        <input type="checkbox" id="cOffer" ${ORDER.consentOffer ? "checked" : ""}>
        <span class="box" aria-hidden="true"></span>
        <span class="txt">Я принимаю условия <a href="#" data-legal="offer">публичной оферты</a>
          и подтверждаю, что вправе использовать указанные имена, тексты и фотографии</span>
      </label>
      <p class="agree-note">Если на открытке будет другой человек — вы отвечаете за то, что он не против.</p>
    </div>
    <div class="wnav">
      <button class="btn btn-ghost" id="bCancel">Отмена</button>
      <div class="sendrow">
        <button class="btn btn-blush" id="bNext" ${canSend() ? "" : "disabled"}>
          
          Подтвердить заказ в Telegram
        </button>
        <button class="btn btn-neon" id="bNextVk" ${canSend() ? "" : "disabled"}>Подтвердить заказ во ВКонтакте</button>
      </div>
    </div>`, true);

  sheet.querySelectorAll("[data-v]").forEach(el => {
    const drives = ORDER.w.fields.some(f => f.countFrom === el.dataset.v);
    const save = () => {
      const box = el.closest(".field");
      if(box.classList.contains("datefield")) syncDateField(box);
      else ORDER.values[el.dataset.v] = el.value;
      box.classList.remove("err");
      refreshSummary(true);
    };
    el.addEventListener(el.tagName === "SELECT" ? "change" : "input", save);
    /* от этого поля зависит длина группы: перерисовываем не на каждой цифре,
       а когда ввод закончен — иначе поле теряет фокус */
    if(drives) el.addEventListener("change", () => { save(); stepBuilder(); });
  });
  /* строки групп: пронумерованные поля вроде «Комплимент 7» */
  sheet.querySelectorAll("[data-g]").forEach(el => el.addEventListener("input", () => {
    groupVals(ORDER.w.fields.find(f => f.key === el.dataset.g))[+el.dataset.i] = el.value;
    el.closest(".field").classList.remove("err");
    refreshSummary(true);
  }));
  /* ползунки: «заполнить по умолчанию» и «убрать блок» прячут поля и снимают обязательность */
  sheet.querySelectorAll("[data-def],[data-omit]").forEach(el => el.addEventListener("change", () => {
    const box = el.closest(".field");
    if(el.dataset.def) ORDER.defaults[el.dataset.def] = el.checked;
    else ORDER.omitted[el.dataset.omit] = el.checked;
    box.querySelector(".body").hidden = el.checked;
    box.classList.remove("err");
    refreshSummary(true);
  }));
  /* нажатие в любом месте поля раскрывает календарь, а не только по иконке */
  sheet.querySelectorAll(".datefield input").forEach(el => el.addEventListener("click", () => {
    if(typeof el.showPicker === "function"){ try { el.showPicker(); } catch(e){} }
  }));
  sheet.querySelectorAll(".chip").forEach(btn => btn.addEventListener("click", () => {
    const box = btn.closest(".field");
    const input = box.querySelector(`[data-part="${btn.dataset.chip}"]`);
    input.value = btn.dataset.val;
    syncDateField(box);
    box.classList.remove("err");
    refreshSummary(true);
  }));
  sheet.querySelectorAll("[data-file]").forEach(el => el.addEventListener("change", () => {
    readPhotos(el.dataset.file, [...el.files]);
  }));
  sheet.querySelectorAll("[data-x]").forEach(el => el.addEventListener("change", () => {
    ORDER.extras[el.dataset.x] = el.checked; refreshSummary(true);
  }));
  bindPreview(sheet.querySelector(".preview-pane"));
  sheet.addEventListener("click", e => {
    const t = e.target.closest(".pv-tab");
    if(!t) return;
    ORDER.preview = t.dataset.tab;
    rebuildPreview();
  });
  sheet.querySelector("#bBack").onclick = () => openDetail(ORDER.w);
  sheet.querySelector("#bCancel").onclick = closeSheet;
  const cPd = sheet.querySelector("#cPd"), cOffer = sheet.querySelector("#cOffer");
  const sendBtns = [sheet.querySelector("#bNext"), sheet.querySelector("#bNextVk")];
  [cPd, cOffer].forEach(el => el.addEventListener("change", () => {
    ORDER.consentPd = cPd.checked;
    ORDER.consentOffer = cOffer.checked;
    sendBtns.forEach(b => b.disabled = !canSend());
  }));
  const validate = () => {
    let bad = null;
    ORDER.w.fields.forEach(f => {
      if(!req(f) || isFile(f) || isNote(f) || isInfo(f)) return;
      const box = sheet.querySelector(`.field[data-k="${f.key}"]`);
      const val = (ORDER.values[f.key] || "").trim();
      const incomplete = f.type === "datetime" && !/T\d/.test(val);
      const empty = isGroup(f) ? !fieldFilled(f) : (!val || incomplete);
      if(empty){ box.classList.add("err"); bad = bad || box; }
    });
    if(bad){ bad.scrollIntoView({behavior:"smooth", block:"center"}); return false; }
    return true;
  };
  sheet.querySelector("#bNext").onclick   = () => { if(validate()) handoff("tg"); };
  sheet.querySelector("#bNextVk").onclick = () => { if(validate()) handoff("vk"); };
}

/* ── сборка сообщения ──────────────────────────────── */
function buildMessage(){
  const w = ORDER.w;
  const out = [];
  out.push(`Здравствуйте, хочу купить открытку «${w.title}»`);
  out.push("");
  out.push("Данные которые необходимо заполнить:");
  let i = 1;
  w.fields.forEach(f => {
    if(isOmitted(f)){ out.push(`${i++}. ${f.label}: не нужно`); return; }
    if(isInfo(f)) return;                            /* пояснение в заказ не тащим */
    if(isNote(f)){ out.push(`${i++}. ${f.label}: ${f.sent}`); return; }
    if(isFile(f)){
      const names = ORDER.files[f.key] || [];
      out.push(`${i++}. ${f.label}: ${names.length ? names.join(", ") + " — пришлю файлы следом" : "пришлю файлы следом"}`);
      return;
    }
    if(isGroup(f)){
      const n = groupCount(f);
      const vals = groupVals(f);
      if(isDefault(f)){ out.push(`${i++}. ${f.label} (${n}): все по умолчанию`); return; }
      /* в сообщение уходят только заполненные строки, остальные — одной пометкой */
      const rows = [];
      for(let k = 0; k < n; k++){
        const v = (vals[k] || "").trim();
        if(v) rows.push(`   ${itemLabel(f, k)}: ${v}`);
      }
      if(!rows.length){ out.push(`${i++}. ${f.label} (${n}): все по умолчанию`); return; }
      out.push(`${i++}. ${f.label} — заполнено ${rows.length} из ${n}:`);
      out.push(rows.join("\n"));
      if(rows.length < n) out.push(`   остальные ${n - rows.length} — по умолчанию`);
      return;
    }
    if(isDefault(f)){ out.push(`${i++}. ${f.label}: по умолчанию`); return; }
    const raw = (ORDER.values[f.key] || "").trim();
    if(!raw) return;                                 /* пустые необязательные не тащим */
    const v = humanValue(f, raw);
    out.push(v.includes("\n") ? `${i++}. ${f.label}:\n${v}` : `${i++}. ${f.label}: ${v}`);
  });
  const ex = EXTRAS.filter(e => ORDER.extras[e.id]);
  if(ex.length){
    out.push("");
    out.push("Дополнительно: " + ex.map(e => `${e.name} (+${fmt(e.price)} ₽)`).join(", "));
  }
  out.push("");
  out.push(`Итого по прайсу: ${fmt(total())} ₽`);
  return out.join("\n");
}

function copyText(text){
  if(navigator.clipboard && window.isSecureContext){
    return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}
function fallbackCopy(text){
  try{
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch(e){ return false; }
}

/* ── шаг 2: передача в Telegram ────────────────────── */
/* ВК не умеет подставлять текст в диалог, поэтому там несём его через буфер обмена */
const chatUrl = (ch, msg) => ch === "vk" ? VK_MSG : TG + "?text=" + encodeURIComponent(msg);

function handoff(ch){
  const msg = buildMessage();
  /* Копируем первыми: на iOS доступ к буферу разрешён только внутри
     пользовательского жеста, а открытие вкладки его завершает. */
  const copying = copyText(msg);
  /* В Telegram текст подставляется сам — открываем сразу, тем же кликом,
     иначе браузер сочтёт окно всплывающим. Во ВКонтакте текст надо вставить
     руками, поэтому сперва показываем инструкцию, а чат человек откроет кнопкой. */
  if(ch !== "vk") window.open(chatUrl(ch, msg), "_blank");
  stepSent(msg, ch);
  copying.then(ok => {
    const n = sheet.querySelector(".copied");
    if(n) n.textContent = ok
      ? "✓ Текст заказа скопирован в буфер обмена"
      : "Скопировать автоматически не вышло — нажмите «Скопировать текст»";
  });
}

function stepSent(msg, ch){
  const isVk = ch === "vk";
  const lead = isVk
    ? "Текст заказа скопирован в буфер обмена. Прочитайте, что делать дальше, и открывайте диалог — вставить нужно будет вручную."
    : "Мы открыли чат с @madebyamilima и подставили туда это сообщение — вам осталось нажать «отправить». Если текст не подставился, скопируйте его отсюда.";
  /* ВКонтакте не умеет принимать текст ссылкой, как Telegram, — остаётся вставка */
  const paste = isVk ? `
      <div class="paste">
        <b>Что делать после нажатия кнопки:</b>
        <span>Откроется диалог с сообществом amilima.</span>
        <span>На телефоне — долгое нажатие на поле ввода, затем «Вставить». На компьютере — Ctrl + V, на Mac — ⌘ + V.</span>
        <span>Отправьте сообщение — мы ответим в этом же чате.</span>
        <i>ВКонтакте не умеет получать текст прямо по ссылке, поэтому один шаг остаётся за вами.
           В Telegram сообщение подставляется само.</i>
      </div>` : "";
  show(`
    <button class="back" id="sBack">← Вернуться в конструктор</button>
    ${stepsBar(1, ch)}
    <div class="sent">
      <div class="ok">✓</div>
      <h3>Заказ собран</h3>
      <p class="lead">${lead}</p>
      ${paste}
      <div class="msgbox" id="msgbox">${esc(msg)}</div>
      <div class="copied"></div>
      <div class="row">
        <button class="btn ${isVk ? "btn-neon" : "btn-blush"}" id="sOpen">
          ${isVk ? "Открыть диалог во ВКонтакте" : "Открыть Telegram ещё раз"}
        </button>
        <button class="btn btn-ghost" id="sCopy">Скопировать текст</button>
        <button class="btn btn-ghost" id="sAlt">Отправить ${isVk ? "в Telegram" : "во ВКонтакте"}</button>
      </div>
      <div class="row" style="margin-top:10px">
        <button class="btn btn-ghost" id="sClose">Вернуться в каталог</button>
      </div>
    </div>`, true);
  sheet.querySelector("#sBack").onclick  = stepBuilder;
  sheet.querySelector("#sClose").onclick = closeSheet;
  sheet.querySelector("#sOpen").onclick  = () => window.open(chatUrl(ch, msg), "_blank");
  sheet.querySelector("#sAlt").onclick   = () => handoff(isVk ? "tg" : "vk");
  sheet.querySelector("#sCopy").onclick  = () => copyText(msg).then(ok => {
    sheet.querySelector(".copied").textContent =
      ok ? "Текст заказа скопирован в буфер обмена" : "Не вышло скопировать — выделите текст вручную";
  });
}

/* ══════════════════════════════════════════════════════
   Документы
   ══════════════════════════════════════════════════════ */
/* The three legal documents are prose, not behaviour, and they are the least-read bytes on the
   site — inline they were 42% of this file, downloaded by every visitor. They live in data/legal/
   as plain HTML the partner can edit without touching code, and are fetched the first time a
   visitor actually opens one. The requisites appear in all three, so they stay a single value
   here and are substituted in. */
const OPERATOR = `Ларченков Даниил Викторович, плательщик налога на профессиональный доход
(самозанятый), ИНН 780451234675, телефон: +7 994 420-74-31, почта для связи: contact@amilima.ru,
электронная почта: larik23_99@mail.ru`;

const RES = `сайту <span class="fill">https://amilima.ru</span>, изготовленным по заказу
интерактивным веб-страницам, а также официальным каналам связи — Telegram @madebyamilima
и сообществу ВКонтакте vk.ru/madebyamilima`;

const LEGAL = {
  privacy: {t: "Политика обработки персональных данных", file: "legal/privacy.html"},
  consent: {t: "Согласие на сбор и обработку персональных данных", file: "legal/consent.html"},
  offer:   {t: "Публичная оферта о заключении договора об оказании услуг", file: "legal/offer.html"},
};

const legalCache = {};
function legalBody(key){
  if(legalCache[key]) return Promise.resolve(legalCache[key]);
  return fetch(LEGAL[key].file)
    .then(r => r.ok ? r.text() : Promise.reject(new Error(`${LEGAL[key].file}: ${r.status}`)))
    .then(html => (legalCache[key] = html.replace(/\{\{operator\}\}/g, OPERATOR)
                                        .replace(/\{\{resources\}\}/g, RES)));
}

/* документ открывается поверх текущего экрана; из конструктора возвращаемся в него —
   всё введённое лежит в ORDER, поэтому ничего не теряется */
let legalBack = null;
document.addEventListener("click", e => {
  const a = e.target.closest("[data-legal]");
  if(!a) return;
  e.preventDefault();
  const doc = LEGAL[a.dataset.legal];
  if(!doc) return;
  legalBack = (ov.classList.contains("open") && ORDER) ? stepBuilder : null;
  const frame = body => {
    show(`<h3>${doc.t}</h3><div class="legal">${body}</div>
      <div class="wnav"><span></span>
        <button class="btn btn-blush" id="lClose">Закрыть документ</button></div>`);
    sheet.querySelector("#lClose").onclick = backFromLegal;
    sheet.querySelector(".x").onclick = backFromLegal;
  };
  frame(`<p class="date">Загружаем документ…</p>`);
  legalBody(a.dataset.legal).then(frame).catch(err => {
    console.error(err);
    /* A document that will not load must not read as one that does not exist: the visitor is
       about to tick a box saying they have read it. */
    frame(`<p>Документ не загрузился. Напишите нам — пришлём его текстом:
      <a href="${TG}" target="_blank" rel="noopener">@madebyamilima</a>.</p>`);
  });
});

/* ══════════════════════════════════════════════════════
   Каталог приезжает данными
   ══════════════════════════════════════════════════════ */
fetch("works.json")
  .then(r => r.ok ? r.json() : Promise.reject(new Error(`works.json: ${r.status}`)))
  .then(catalogue => {
    WORKS = catalogue.works;
    SECTIONS = catalogue.sections;
    buildFilters();
    renderTiers();
    render();
    fillMarquee();
  })
  .catch(err => {
    console.error(err);
    grid.innerHTML = `<div class="ph">Работы не загрузились. Напишите нам в Telegram —
      <a href="${TG}">@madebyamilima</a>.</div>`;
  });
function backFromLegal(){
  const f = legalBack; legalBack = null;
  if(f) f(); else closeSheet();
}