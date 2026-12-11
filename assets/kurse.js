// The Courses page: the pile of printouts that flies apart on scroll, and the app clips.
// Runs after app.js, which fills in the texts and tells us about a language change ("deus:render").
(function () {
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const motion = !calm && matchMedia("(min-height: 520px)").matches && "IntersectionObserver" in window;
  if (motion) root.classList.add("story-motion");

  // The clips exist in English, Russian and Uzbek; German visitors see the English ones.
  const clipLang = () => (["en", "ru", "uz"].includes(root.lang) ? root.lang : "en");
  const clipBase = (name) => (name === "languages" ? "/assets/clips/languages" : `/assets/clips/${name}-${clipLang()}`);

  // The phones are an iPhone Pro seen from the front: above the app the status bar with the time,
  // the Dynamic Island in the middle, signal, Wi-Fi and battery on the right.
  const STATUS_BAR = `<div class="sbar" aria-hidden="true"><span>9:41</span><i>`
    + `<svg viewBox="0 0 17 11"><rect y="7" width="3" height="4" rx=".9"/><rect x="4.6" y="5" width="3" height="6" rx=".9"/><rect x="9.2" y="2.6" width="3" height="8.4" rx=".9"/><rect x="13.8" width="3" height="11" rx=".9"/></svg>`
    + `<svg viewBox="0 0 15 11"><path d="M7.5 2.3c2.1 0 4 .8 5.5 2.1l1.1-1.2A9.7 9.7 0 0 0 7.5.6 9.7 9.7 0 0 0 .9 3.2L2 4.4a8 8 0 0 1 5.5-2.1Zm0 3.3c1.2 0 2.3.4 3.2 1.2l1.1-1.2a6.4 6.4 0 0 0-8.6 0l1.1 1.2c.9-.8 2-1.2 3.2-1.2Zm0 3.3c.4 0 .8.1 1.1.4l-1.1 1.3-1.1-1.3c.3-.3.7-.4 1.1-.4Z"/></svg>`
    + `<svg viewBox="0 0 25 12"><rect x=".5" y=".5" width="21" height="11" rx="3.3" fill="none" stroke="currentColor" stroke-opacity=".35"/><rect x="2" y="2" width="18" height="8" rx="2"/><path d="M23 4.2v3.6c.8-.3 1.3-1 1.3-1.8s-.5-1.5-1.3-1.8Z" fill-opacity=".4"/></svg>`
    + `</i></div>`;
  document.querySelectorAll(".sh-phone .screen").forEach((screen) => screen.insertAdjacentHTML("afterbegin", STATUS_BAR));
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ramp = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (x) => x * x * (3 - 2 * x);

  // ---------- 1. the hero ----------
  const shot = document.querySelector(".sh-shot");
  const setShot = () => shot && (shot.src = clipBase("program") + ".jpg");
  setShot();

  // Worksheets as everyone knows them. x, y: place in the pile (in paper widths and heights);
  // r: tilt; a: the direction it flies off in (degrees, 0 = right, 90 = down); s: spin on the way.
  const PAPERS = [
    { x: -1.42, y: -0.2, r: -21, a: 192, s: -38, h: "Kopiervorlage 15", bars: 12, grey: 1 },
    { x: 1.44, y: -0.22, r: 19, a: -12, s: 44, h: "Lesetext", bars: 12, staple: 1 },
    { x: -0.86, y: 0.3, r: 7, a: 158, s: -30, h: "Grammatik: Dativ", table: 1 },
    { x: 0.9, y: 0.33, r: -8, a: 22, s: 30, h: "Hörverstehen · Track 23", bars: 10 },
    { x: -1.12, y: 0.08, r: -15, a: 205, s: -34, h: "Wortschatz A2", sub: "Seite 3 von 9", cols: 1 },
    { x: 1.1, y: 0.05, r: 13, a: -24, s: 38, h: "Test", lines: ["Name: ______________", "Datum: __________"], bars: 7, pen: ["4−", "62%", "8%"] },
    { x: 0.02, y: 0.24, r: 3, a: 92, s: 14, h: "Präpositionen", lines: ["mit · nach · aus · zu · von · bei", "durch · für · gegen · ohne · um"], bars: 6 },
    { x: -0.56, y: -0.12, r: -7, a: 232, s: -26, h: "Lückentext", lines: ["Ich ______ jeden Tag zur Schule.", "Wir ______ am Wochenende Fußball."], bars: 6, pen: ["?!", "70%", "30%"] },
    { x: 0.56, y: -0.14, r: 9, a: -48, s: 30, h: "Lektion 12 · Übung 4", bars: 9, stamp: "KOPIE" },
    { x: -0.24, y: -0.04, r: -3, a: 250, s: -18, h: "Hausaufgabe", bars: 8, ring: 1, pen: ["bis Montag!!", "42%", "18%"] },
    { x: 0.3, y: 0.03, r: 5, a: -72, s: 22, h: "Übung 9b", bars: 9, pen: ["???", "64%", "54%"] },
    { x: 0.03, y: -0.02, r: -2, a: 108, s: -12, h: "Arbeitsblatt 7", lines: ["Ergänzen Sie: der, die oder das?", "1. ___ Tisch", "2. ___ Lampe", "3. ___ Fenster", "4. ___ Stuhl", "5. ___ Mädchen"], bars: 3 },
  ];

  function paperHTML(p, i) {
    let seed = i * 9301 + 49297;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const bar = () => `<i style="width:${Math.round(55 + rnd() * 45)}%"></i>`;
    const bars = (n) => Array.from({ length: n }, bar).join("");
    let body = `<h4>${p.h}</h4>`;
    if (p.sub) body += `<p>${p.sub}</p>`;
    if (p.lines) body += p.lines.map((line) => `<p>${line}</p>`).join("");
    if (p.cols) body += `<div class="cols"><div>${bars(13)}</div><div>${bars(13)}</div></div>`;
    if (p.table) body += `${bars(3)}<div class="table">${"<span></span>".repeat(24)}</div>`;
    if (p.bars) body += bars(p.bars);
    if (p.stamp) body += `<span class="stamp">${p.stamp}</span>`;
    if (p.pen) body += `<span class="pen" style="left:${p.pen[1]};top:${p.pen[2]}">${p.pen[0]}</span>`;
    if (p.ring) body += `<span class="ring"></span>`;
    if (p.staple) body += `<span class="staple"></span>`;
    return `<div class="paper${p.grey ? " grey" : ""}">${body}</div>`;
  }

  const hero = document.querySelector(".sh");
  if (motion && hero) {
    const stage = hero.querySelector(".sh-stage");
    const pile = hero.querySelector(".sh-papers");
    pile.innerHTML = PAPERS.map(paperHTML).join("");
    const papers = [...pile.children];
    const lineA = hero.querySelector(".sh-a");
    const lineB = hero.querySelector(".sh-b");
    const more = hero.querySelector(".sh-more");
    const phone = hero.querySelector(".sh-phone .device");
    const cue = hero.querySelector(".sh-cue");
    let w = 0, h = 0, far = 0, ticking = false;

    const measure = () => {
      w = papers[0].offsetWidth;
      h = papers[0].offsetHeight;
      far = Math.max(innerWidth, innerHeight) * 1.15;
    };

    const draw = () => {
      ticking = false;
      const box = hero.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(stage).top) || 0;
      const p = clamp((top - box.top) / Math.max(1, box.height - stage.offsetHeight));
      // the top sheet goes first, the bottom ones follow
      papers.forEach((el, i) => {
        const d = PAPERS[i];
        const k = papers.length - 1 - i;
        const e = Math.pow(ramp(p, 0.03 + k * 0.024, 0.36 + k * 0.024), 2);
        const rad = (d.a * Math.PI) / 180;
        const x = d.x * w + Math.cos(rad) * far * e;
        const y = d.y * h + Math.sin(rad) * far * e;
        el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(d.r + d.s * e).toFixed(2)}deg) scale(${(1 + 0.18 * e).toFixed(3)})`;
        el.style.opacity = String(1 - ramp(e, 0.75, 1));
      });
      const a = ease(ramp(p, 0.1, 0.32));
      lineA.style.opacity = String(1 - a);
      lineA.style.transform = `translateY(${(-26 * a).toFixed(1)}px)`;
      const b = ease(ramp(p, 0.36, 0.56));
      [lineB, more].forEach((el) => {
        el.style.opacity = String(b);
        el.style.transform = `translateY(${(26 * (1 - b)).toFixed(1)}px)`;
      });
      const f = ease(ramp(p, 0.3, 0.74));
      phone.style.opacity = String(Math.min(1, f * 1.8));
      phone.style.transform = `translateY(${(60 * (1 - f)).toFixed(2)}%) scale(${(0.9 + 0.1 * f).toFixed(3)})`;
      cue.style.opacity = String(1 - ramp(p, 0, 0.06));
      more.style.pointerEvents = b > 0.5 ? "" : "none";
    };

    const request = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(draw);
      }
    };
    measure();
    draw();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", () => { measure(); request(); });
  }

  // ---------- the floating "Book a class" button (phones): not at the start, only once the app has
  // been shown - from the teacher chapter on, until the pace picker with its own button ----------
  const float = document.querySelector(".float-cta");
  const floatFrom = document.querySelector(".story-band");
  const floatUntil = document.getElementById("pace") || document.getElementById("prices");
  if (float && floatFrom && floatUntil) {
    let raf = 0;
    const place = () => {
      raf = 0;
      const on = floatFrom.getBoundingClientRect().top < innerHeight * 0.5 && floatUntil.getBoundingClientRect().top > innerHeight;
      float.classList.toggle("on", on);
      float.setAttribute("aria-hidden", String(!on));
      float.tabIndex = on ? 0 : -1;
    };
    addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(place); }, { passive: true });
    place();
  }

  // ---------- 2. fade-ins ----------
  if (motion) {
    const io = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      io.unobserve(entry.target);
    }), { threshold: 0.15, rootMargin: "0px 0px -60px 0px" });
    document.querySelectorAll("[data-rv]").forEach((el) => io.observe(el));
  }

  // ---------- 3. the clips: each plays once when it is well in view; the button pauses or replays ----------
  // Without motion or with "save data" on, nothing plays by itself: the poster shows and the button starts it.
  const autoplay = motion && !saveData;
  const ICONS = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M7 4.5v15l13-7.5z"/><path class="i-pause" d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/><path class="i-replay" d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/></svg>`;
  const LABELS = {
    play: { en: "Play", ru: "Смотреть", uz: "Ko'rish", de: "Abspielen" },
    pause: { en: "Pause", ru: "Пауза", uz: "To'xtatish", de: "Pause" },
    replay: { en: "Watch again", ru: "Посмотреть ещё раз", uz: "Yana ko'rish", de: "Nochmal ansehen" },
  };
  const clips = [];

  function setupClip(fig) {
    const name = fig.dataset.clip;
    fig.innerHTML = `<div class="device"><div class="screen">${STATUS_BAR}<video muted playsinline preload="none" disablepictureinpicture aria-hidden="true"></video></div></div>
      <button class="clip-ctl" type="button"><svg class="ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20"/></svg>${ICONS}</button>`;
    const video = fig.querySelector("video");
    const button = fig.querySelector(".clip-ctl");
    const clip = { fig, name, video, button, loaded: false, visible: false, stopped: false, base: "" };
    video.muted = true;   // iOS wants the property, not only the attribute

    const state = (s) => {
      button.dataset.state = s;
      button.setAttribute("aria-label", (LABELS[s][root.lang] || LABELS[s].en));
    };
    const progress = () => {
      if (video.duration) button.style.setProperty("--p", (video.currentTime / video.duration).toFixed(4));
      if (!video.paused && !video.ended) requestAnimationFrame(progress);
    };
    clip.load = () => {
      if (clip.loaded) return;
      clip.loaded = true;
      video.preload = "auto";
      video.src = clip.base + ".mp4";
    };
    clip.play = (fromStart) => {
      clip.load();
      if (fromStart || video.ended) {
        try { video.currentTime = 0; } catch (e) {}
      }
      const started = video.play();
      if (started && started.catch) started.catch(() => state("play"));
    };
    clip.setSource = () => {
      const base = clipBase(name);
      if (base === clip.base) return;
      clip.base = base;
      if (clip.near) video.poster = base + ".jpg";
      if (clip.loaded) {
        video.src = base + ".mp4";
        if (clip.visible && autoplay && !clip.stopped) clip.play(true);
      }
    };

    video.addEventListener("play", () => { state("pause"); requestAnimationFrame(progress); });
    video.addEventListener("pause", () => { if (!video.ended) state("play"); });
    video.addEventListener("ended", () => { state("replay"); button.style.setProperty("--p", "1"); });
    button.addEventListener("click", () => {
      if (!video.paused && !video.ended) {
        clip.stopped = true;
        video.pause();
      } else {
        clip.stopped = false;
        clip.play(video.ended);
      }
    });
    state("play");
    clip.setSource();
    clips.push(clip);
  }

  document.querySelectorAll("[data-clip]").forEach(setupClip);

  if ("IntersectionObserver" in window) {
    // start loading a little before a clip comes into view
    // the poster too: nothing of a clip is fetched before the visitor gets close to it
    const near = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const clip = clips.find((c) => c.fig === entry.target);
      clip.near = true;
      clip.video.poster = clip.base + ".jpg";
      if (autoplay) clip.load();
      near.unobserve(entry.target);
    }), { rootMargin: "600px 0px" });
    // play from the start when well in view, pause when it leaves
    const view = new IntersectionObserver((entries) => entries.forEach((entry) => {
      const clip = clips.find((c) => c.fig === entry.target);
      if (entry.intersectionRatio >= 0.55) {
        if (clip.visible) return;
        clip.visible = true;
        if (autoplay && !clip.stopped) clip.play(true);
      } else if (entry.intersectionRatio < 0.2 && clip.visible) {
        clip.visible = false;
        if (!clip.video.paused) clip.video.pause();
        clip.stopped = false;
      }
    }), { threshold: [0, 0.2, 0.55] });
    clips.forEach((clip) => { near.observe(clip.fig); view.observe(clip.fig); });
  } else {
    clips.forEach((clip) => { clip.near = true; clip.video.poster = clip.base + ".jpg"; });
  }

  // ---------- a new language: other clips and button labels ----------
  document.addEventListener("deus:render", () => {
    setShot();
    clips.forEach((clip) => {
      clip.setSource();
      clip.button.setAttribute("aria-label", LABELS[clip.button.dataset.state][root.lang] || LABELS[clip.button.dataset.state].en);
    });
  });
})();
