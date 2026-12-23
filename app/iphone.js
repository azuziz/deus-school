/* DEUS Lernen on an iPhone's Home Screen: the small things a browser or Telegram does around the page, and nobody
   does there (docs/app_plan/packages/A-iphone.md in the bot's repo). app.js loads this file only when the app was
   opened from its icon; Telegram, browsers and the Android app never see it. */
(() => {
  "use strict";

  const { view, platform: P } = window.DEUS.core;
  const root = document.documentElement;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ---- A swipe from the left edge: one screen back, like in every iPhone app. It presses the «back» that is on the
  // screen (#back, or the log-in's own), so it does exactly what a tap on it does, and nothing where there is none.
  // The lessons' sideways swipe (app.js) starts further in: it leaves the edges alone.
  const EDGE = 24;
  let pull = null;

  const backButton = () => {
    const own = document.body.classList.contains("login-open") ? view.querySelector(".login-back") : document.getElementById("back");
    return own && !own.hidden && !own.disabled ? own : null;
  };

  function pullEnd(back) {
    const { node, button } = pull;
    drop();
    const rest = () => { node.style.transition = node.style.transform = ""; document.body.style.overflowX = ""; };
    if (still.matches) { rest(); if (back) button.click(); return; }
    node.style.transition = `transform ${back ? ".16s ease-in" : ".24s cubic-bezier(.2, .7, .2, 1)"}`;
    node.style.transform = back ? "translateX(100%)" : "translateX(0)";
    setTimeout(() => {
      rest();
      if (!back) return;
      button.click();
      // the screen before slides in from a little to the left, as iPhone apps do
      if (!view.querySelector(".sx")) view.animate([{ transform: "translateX(-18%)", opacity: 0.3 }, { transform: "none", opacity: 1 }], { duration: 220, easing: "cubic-bezier(.2, .7, .2, 1)" });
    }, back ? 150 : 250);
  }

  function pullMove(event) {
    const point = event.touches[0];
    const dx = point.clientX - pull.x, dy = point.clientY - pull.y;
    if (event.touches.length > 1) { if (pull.on) pullEnd(false); else drop(); return; }
    if (!pull.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > dx) { drop(); return; }   // a scroll
      if (dx < 8) return;
      pull.on = true;
      pull.node.style.transition = "none";
      document.body.style.overflowX = "clip";
    }
    if (event.cancelable) event.preventDefault();   // sideways now: the page doesn't scroll along
    pull.speed = (point.clientX - pull.lastX) / Math.max(1, event.timeStamp - pull.lastAt);
    pull.lastX = point.clientX;
    pull.lastAt = event.timeStamp;
    pull.dx = Math.max(0, dx);
    pull.node.style.transform = `translateX(${pull.dx}px)`;
  }

  function pullStop(event) {
    if (!pull.on) { drop(); return; }
    pullEnd(event.type === "touchend" && (pull.dx > window.innerWidth * 0.35 || (pull.dx > 36 && pull.speed > 0.4)));
  }

  function drop() {
    document.removeEventListener("touchmove", pullMove);
    document.removeEventListener("touchend", pullStop);
    document.removeEventListener("touchcancel", pullStop);
    pull = null;
  }

  document.addEventListener("touchstart", (event) => {
    const point = event.touches[0];
    if (pull || event.touches.length !== 1 || point.clientX > EDGE || document.querySelector(".sc-zoom")) return;
    const deck = view.querySelector(".sx-track");
    if (deck && deck.scrollLeft > 4) return;   // an intro past its first page: the swipe turns the page back
    const button = backButton();
    if (!button) return;
    pull = { x: point.clientX, y: point.clientY, lastX: point.clientX, lastAt: event.timeStamp, dx: 0, speed: 0, on: false, button, node: view.querySelector(".sx") || view };
    document.addEventListener("touchmove", pullMove, { passive: false });
    document.addEventListener("touchend", pullStop);
    document.addEventListener("touchcancel", pullStop);
  }, { passive: true });

  // ---- The phone's own text size (Settings → Display → Text Size), up to 130 % like in the Android app: the app's
  // screens are made for that much and not for more.
  function textSize() {
    if (!window.CSS || !CSS.supports("font", "-apple-system-body")) return;
    const probe = document.createElement("p");
    probe.style.cssText = "font: -apple-system-body; -webkit-text-size-adjust: 100%; position: absolute; visibility: hidden";
    document.body.appendChild(probe);
    const share = Math.min(1.3, Math.max(1, (parseFloat(getComputedStyle(probe).fontSize) || 17) / 17));   // 17 is the normal size
    probe.remove();
    root.style.webkitTextSizeAdjust = `${Math.round(share * 100)}%`;
  }
  textSize();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) textSize(); });

  // ---- The strip behind the clock has the colour of the page. The full-screen intros are darker than the app.
  const strip = () => P.setColors(document.body.classList.contains("deck-open") ? "#050507" : getComputedStyle(root).getPropertyValue("--bg").trim());
  new MutationObserver(strip).observe(document.body, { attributes: true, attributeFilter: ["class"] });
})();
