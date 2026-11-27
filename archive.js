/* Every archived version loads this first. It says the page is a keepsake and makes sure nothing
   can be ordered from it: the old pages order by opening a chat, so chats are not opened. */
(() => {
  const me = document.currentScript, date = me.dataset.date || "", home = me.dataset.home || "../";
  const NOTE = "Это архивная версия сайта: заказы здесь не принимаются. Действующий магазин — amilima.ru";
  const chat = url => /^(mailto:|tel:)/i.test(url) || /(^|\/\/|\.)(t\.me|telegram\.me|vk\.me|vk\.ru|vk\.com|wa\.me)(\/|$)/i.test(url);

  let toast, timer;
  const say = () => {
    if(!toast){
      toast = document.createElement("div");
      toast.setAttribute("role", "status");
      toast.style.cssText = "position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:2147483647;max-width:min(92vw,460px);padding:14px 18px;border-radius:14px;background:#120F14;color:#F4EAEB;border:1px solid #FF8FA3;font:15px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)";
      document.body.appendChild(toast);
    }
    toast.textContent = NOTE;
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { toast.hidden = true; }, 4500);
  };

  const open = window.open;
  window.open = function(url, ...rest){
    if(url && chat(String(url))){ say(); return null; }
    return open.call(window, url, ...rest);
  };
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a[href]");
    if(a && chat(a.href)){ e.preventDefault(); e.stopImmediatePropagation(); say(); }
  }, true);

  addEventListener("DOMContentLoaded", () => {
    const bar = document.createElement("div");
    bar.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:2147483646;display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;align-items:center;padding:10px 16px;background:rgba(10,8,11,.94);border-top:1px solid rgba(255,143,163,.4);color:#CDBFC2;font:14px/1.4 system-ui,sans-serif";
    const link = "color:#F7C9CD;text-decoration:underline";
    bar.innerHTML = `<span>Архивная версия${date ? " от " + date : ""}. Заказы здесь не принимаются.</span>
      <span><a style="${link}" href="${home}">Все версии</a> · <a style="${link}" href="https://amilima.ru">Действующий сайт</a></span>`;
    document.body.appendChild(bar);
    document.body.style.paddingBottom = `calc(${getComputedStyle(document.body).paddingBottom} + 48px)`;
  });
})();
