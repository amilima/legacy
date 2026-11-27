/* Storefront behaviour.
 *
 * The prototype carried its catalogue and every asset inline as base64 — 3.3 MB that arrived
 * before a visitor saw one card, and a staged blob/data-URI fallback in the player to work
 * around it. All of that is gone: the catalogue is fetched as data, media is fetched by URL,
 * and a video is only requested when its card is opened.
 */

const TELEGRAM = "https://t.me/madebyamilima";
const MEDIA = (document.querySelector('meta[name="media-base"]')?.content || "/media").replace(/\/$/, "");

const board = document.getElementById("board");
const chips = document.getElementById("chips");
const overlay = document.getElementById("overlay");
const modal = document.getElementById("modal");
const lightbox = document.getElementById("lightbox");

const fmt = n => n.toLocaleString("ru-RU");
const price = w => (w.oldPrice ? `<s>${fmt(w.oldPrice)} ₽</s> ${fmt(w.price)} ₽` : `${fmt(w.price)} ₽`);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const openTelegram = () => window.open(TELEGRAM, "_blank", "noopener");

/* A screenshot key in the catalogue ("shots/w0-1.jpg") names the master; the built derivatives
   sit flat in MEDIA under the same stem. AVIF with a JPEG rung — a cover is the first thing a
   visitor sees, so it must not depend on one format being supported. */
const stem = key => key.split("/").pop().replace(/\.[^.]+$/, "");
const picture = (key, alt, extra = "") => {
  const s = `${MEDIA}/${stem(key)}`;
  return `<picture><source srcset="${s}.avif" type="image/avif"><img src="${s}.jpg" alt="${esc(alt)}"${extra}></picture>`;
};

document.addEventListener("click", e => {
  if (e.target.closest("[data-order]")) openTelegram();
});

/* While a modal is open the page beneath is pinned. Without this a swipe inside the modal
   scrolls the background on a phone, and closing it leaves the visitor somewhere else. */
let lockY = 0, locks = 0;
function lockScroll() {
  if (locks++ > 0) return;
  lockY = window.scrollY || document.documentElement.scrollTop || 0;
  const bar = window.innerWidth - document.documentElement.clientWidth;
  Object.assign(document.body.style, {
    position: "fixed", top: `${-lockY}px`, left: "0", right: "0", width: "100%",
    paddingRight: bar > 0 ? `${bar}px` : "",
  });
}
function unlockScroll() {
  if (locks === 0 || --locks > 0) return;
  const b = document.body.style;
  b.position = b.top = b.left = b.right = b.width = b.paddingRight = "";
  const html = document.documentElement;
  const prev = html.style.scrollBehavior;
  html.style.scrollBehavior = "auto";   // no smooth animation on the way back
  window.scrollTo(0, lockY);
  html.style.scrollBehavior = prev;
}

function showModal(html) {
  modal.innerHTML = `<button class="x" aria-label="Закрыть">×</button>${html}`;
  modal.querySelector(".x").onclick = closeModal;
  const wasOpen = overlay.classList.contains("open");
  overlay.classList.add("open");
  overlay.scrollTop = 0;
  if (!wasOpen) lockScroll();
}
function closeModal() {
  if (!overlay.classList.contains("open")) return;
  overlay.classList.remove("open");
  unlockScroll();
}
overlay.addEventListener("click", e => { if (e.target === overlay) closeModal(); });

function openLightbox(src, caption) {
  lightbox.querySelector("img").src = src;
  lightbox.querySelector(".lb-cap").textContent = caption;
  const wasOpen = lightbox.classList.contains("open");
  lightbox.classList.add("open");
  if (!wasOpen) lockScroll();
}
function closeLightbox() {
  if (!lightbox.classList.contains("open")) return;
  lightbox.classList.remove("open");
  unlockScroll();
}
lightbox.addEventListener("click", closeLightbox);
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  lightbox.classList.contains("open") ? closeLightbox() : closeModal();
});

function mountVideo(work, figure) {
  const video = figure.querySelector("video");
  const play = figure.querySelector(".playov");
  const sound = figure.querySelector(".sndbtn");

  // Autoplay is only permitted while muted, and browsers may refuse even then.
  video.play().catch(() => play.classList.add("show"));
  video.addEventListener("playing", () => play.classList.remove("show"));
  play.onclick = () => { video.muted = true; syncSound(); video.play().catch(() => {}); };

  function syncSound() {
    if (sound) sound.textContent = video.muted ? "🔇 Включить звук" : "🔊 Звук включён";
  }
  if (sound) {
    sound.onclick = () => {
      video.muted = !video.muted;
      if (!video.muted) video.play().catch(() => { video.muted = true; syncSound(); });
      syncSound();
    };
  }
  syncSound();

  // A missing derivative should cost the visitor the demo, not the whole card.
  video.addEventListener("error", () => { figure.style.display = "none"; }, { once: true });
}

function openWork(work) {
  const shots = work.shots.map(s =>
    `<figure class="shot">${picture(s.key, s.caption)}<figcaption>${esc(s.caption)}</figcaption></figure>`).join("");

  showModal(`
    <div class="detail">
      <h3>${esc(work.title)}</h3>
      <div class="tl">${esc(work.tagline)}</div>
      <div class="sec-label">Как это работает</div>
      <figure class="vid">
        <div class="vwrap">
          <!-- preload="auto" and not "none": this element is created the moment the visitor asks
               to watch, so there is nothing to defer — the catalogue page never holds a video. -->
          <video muted loop playsinline autoplay preload="auto"
                 poster="${MEDIA}/${work.slug}.avif" src="${MEDIA}/${work.slug}.mp4"></video>
          <button class="playov" aria-label="Воспроизвести">▶</button>
          ${work.audio ? `<button class="sndbtn" type="button"></button>` : ""}
        </div>
      </figure>
      ${work.shots.length ? `<div class="sec-label">Скриншоты</div><div class="shots-grid">${shots}</div>` : ""}
      <div class="sec-label">Описание</div>
      <p class="desc">${work.desc}</p>
      <div class="custom-note">Все тексты, имена и детали заменим на ваши — обсудим их в Telegram при заказе.</div>
      <div class="buy-row">
        <span class="price">${price(work)}</span>
        <button class="order-btn" data-order>Заказать в Telegram</button>
      </div>
    </div>`);

  mountVideo(work, modal.querySelector(".vid"));
  modal.querySelectorAll(".shots-grid img").forEach(img => {
    img.onclick = () => openLightbox(img.currentSrc || img.src,
      img.closest("figure").querySelector("figcaption").textContent);
  });
}

function render(catalogue) {
  const tilts = [-1.2, .9, -.7, 1.3, -1.6, .6];
  let t = 0;
  board.innerHTML = "";

  for (const [id, section] of Object.entries(catalogue.sections)) {
    const works = catalogue.works.filter(w => w.section === id);
    if (!works.length) continue;

    const chip = document.createElement("button");
    chip.className = "chip";
    chip.textContent = `${section.emoji} ${section.name}`;
    chip.onclick = () => {
      document.getElementById(`cat-${id}`).scrollIntoView({ behavior: "smooth" });
      document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
    };
    chips.appendChild(chip);

    const head = document.createElement("div");
    head.className = "cat-head";
    head.id = `cat-${id}`;
    head.innerHTML = `<h2>${section.emoji} ${esc(section.name)}</h2><p>${esc(section.subtitle)}</p>`;
    board.appendChild(head);

    const grid = document.createElement("div");
    grid.className = "grid";
    for (const w of works) {
      const el = document.createElement("article");
      el.className = "work";
      el.tabIndex = 0;
      el.setAttribute("role", "button");
      el.style.setProperty("--tilt", `${tilts[t++ % tilts.length]}deg`);
      el.dataset.slug = w.slug;
      el.innerHTML = `
        <span class="badge">${esc(w.badge)}</span>
        <div class="cover">${w.shots.length ? picture(w.shots[0].key, w.title, ' loading="lazy" decoding="async"') : ""}</div>
        <h3>${esc(w.title)}</h3>
        <div class="tl">${esc(w.tagline)}</div>
        <div class="meta">
          <span class="price">${price(w)}</span>
          <span class="more">Подробнее →</span>
        </div>`;
      el.onkeydown = e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWork(w); }
      };
      grid.appendChild(el);
    }
    board.appendChild(grid);
  }

  board.addEventListener("click", e => {
    const card = e.target.closest(".work");
    if (!card) return;
    const work = catalogue.works.find(w => w.slug === card.dataset.slug);
    if (work) openWork(work);
  });
}

function fitHero() {
  const hero = document.querySelector("header.hero");
  hero.style.minHeight = `${Math.max(420, window.innerHeight - chips.offsetHeight)}px`;
}
window.addEventListener("resize", fitHero);

fetch("works.json")
  .then(r => r.ok ? r.json() : Promise.reject(new Error(`works.json: ${r.status}`)))
  .then(catalogue => { render(catalogue); fitHero(); })
  .catch(err => {
    console.error(err);
    board.innerHTML = `<div class="loading">Работы не загрузились. Напишите нам в Telegram —
      <a href="${TELEGRAM}" style="color:var(--cyan)">@madebyamilima</a>.</div>`;
  });
