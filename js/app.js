// 6/45 number picker. Numbers never leave this page: they are not in the address, the shared text or any event.
(() => {
  "use strict";
  const STORAGE_KEY = "lottery_saved_v2";
  const TOP = 45, SIZE = 6, MAX_KEPT = 5;
  const $ = id => document.getElementById(id);
  const t = key => i18n.t(key);
  const number = value => value.toLocaleString(i18n.currentLang);
  const touch = () => matchMedia("(pointer: coarse)").matches;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const sent = new Set();
  function track(name, detail = {}) {
    if (sent.has(name) || typeof gtag !== "function") return;
    sent.add(name);
    gtag("event", name, { event_category: "lottery_random", app_language: i18n.currentLang, ...detail });
  }

  // Random numbers from the browser, with values past the last whole block thrown away so that every number is equally likely.
  const buffer = new Uint32Array(4096);
  let next = buffer.length;
  function randomInt(max) {
    const limit = 0x100000000 - (0x100000000 % max);
    let value;
    do {
      if (next === buffer.length) { crypto.getRandomValues(buffer); next = 0; }
      value = buffer[next++];
    } while (value >= limit);
    return value % max;
  }
  let kept = [];
  function createSet() {
    const pool = Array.from({ length: TOP }, (_, i) => i + 1).filter(n => !kept.includes(n));
    const picked = [...kept];
    while (picked.length < SIZE) picked.push(pool.splice(randomInt(pool.length), 1)[0]);
    return picked.sort((a, b) => a - b);
  }

  let sets = [];
  let saved = loadSaved();
  function loadSaved() {
    const valid = set => Array.isArray(set) && set.length === SIZE && new Set(set).size === SIZE && set.every(n => Number.isInteger(n) && n >= 1 && n <= TOP);
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]").filter(valid).slice(0, 24); } catch (_) { return []; }
  }
  function store() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); } catch (_) { /* storage is off */ } }
  const same = (a, b) => a.join() === b.join();

  function row(numbers, action, onAction, label) {
    const line = document.createElement("div");
    line.className = "lt-set";
    const balls = document.createElement("div");
    balls.className = "lt-balls";
    numbers.forEach((n, i) => {
      const ball = document.createElement("span");
      ball.className = `lt-ball c${n ? Math.ceil(n / 10) : 0}`;
      ball.style.setProperty("--i", i);
      ball.textContent = n || "?";
      balls.append(ball);
    });
    line.append(balls);
    if (action) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "lt-text";
      button.textContent = action;
      if (label) button.setAttribute("aria-label", label);
      button.addEventListener("click", onAction);
      line.append(button);
    }
    return line;
  }
  function renderSets(fresh) {
    $("generateBtn").textContent = t(sets.length ? "app.again" : "app.pick");
    $("generateBtn").classList.toggle("done", sets.length > 0);
    $("results").classList.toggle("fresh", Boolean(fresh) && !calm);
    $("results").replaceChildren(...(sets.length ? sets.map(set => {
      const has = saved.some(other => same(other, set));
      return row(set, has ? "★" : "☆", () => {
        if (has) return;
        saved = [set, ...saved].slice(0, 24);
        store();
        track("lottery_random_save");
        renderSets();
        renderSaved();
      }, t(has ? "save.saved" : "save.save"));
    }) : [row(Array(SIZE).fill(0))]));
  }
  function renderSaved() {
    $("saved").hidden = !saved.length;
    $("savedList").replaceChildren(...saved.map((set, index) => row(set, "×", () => { saved.splice(index, 1); store(); renderSets(); renderSaved(); }, t("saved.remove"))));
  }
  function generate() {
    $("errorMessage").textContent = "";
    try {
      sets = Array.from({ length: Number(document.querySelector("[name=count]:checked").value) }, createSet);
    } catch (error) {
      console.warn("random", error);
      $("errorMessage").textContent = t("app.error");
      return;
    }
    renderSets(true);
    resetSimulation(0);
    $("simulation").hidden = false;
    $("after").hidden = false;
    track("lottery_random_generate");
  }

  // The same set is played again and again; only the totals are kept.
  let played = 0, draws = 0, hits = [];
  function resetSimulation(index) {
    played = index;
    draws = 0;
    hits = Array(SIZE + 1).fill(0);
    renderSimulation();
  }
  function run(times) {
    const mine = new Set(sets[played]);
    const pool = Array.from({ length: TOP }, (_, i) => i + 1);
    for (let d = 0; d < times; d += 1) {
      let match = 0;
      for (let i = 0; i < SIZE; i += 1) {
        const j = i + randomInt(TOP - i);
        const drawn = pool[j];
        pool[j] = pool[i];
        pool[i] = drawn;
        if (mine.has(drawn)) match += 1;
      }
      hits[match] += 1;
    }
    draws += times;
    renderSimulation();
    track("lottery_random_simulate");
  }
  function renderSimulation() {
    $("simPick").hidden = sets.length < 2;
    $("simPick").replaceChildren(...(sets.length < 2 ? [] : sets.map((set, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = index + 1;
      button.setAttribute("aria-pressed", String(index === played));
      button.setAttribute("aria-label", set.join(", "));
      button.addEventListener("click", () => { resetSimulation(index); $("simPick").children[index].focus(); });
      return button;
    })));
    const box = $("simResult");
    box.replaceChildren();
    if (!draws) return;
    const total = document.createElement("p");
    total.textContent = t("sim.total").replace("{n}", number(draws)).replace("{y}", number(Math.round(draws / 52.18)));
    const table = document.createElement("dl");
    [3, 4, 5, 6].forEach(match => {
      const line = document.createElement("div");
      const name = document.createElement("dt");
      const count = document.createElement("dd");
      name.textContent = t("sim.match").replace("{n}", match);
      count.textContent = number(hits[match]);
      line.append(name, count);
      table.append(line);
    });
    const note = document.createElement("p");
    note.textContent = t(hits[6] ? "sim.hit" : "sim.none");
    box.append(total, table, note);
  }

  function renderKept() {
    $("kept").textContent = kept.join(", ");
    [...$("numberPicker").children].forEach(button => {
      const on = kept.includes(Number(button.textContent));
      button.setAttribute("aria-pressed", String(on));
      button.disabled = !on && kept.length === MAX_KEPT;
    });
  }
  $("numberPicker").append(...Array.from({ length: TOP }, (_, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = i + 1;
    button.addEventListener("click", () => {
      kept = kept.includes(i + 1) ? kept.filter(n => n !== i + 1) : [...kept, i + 1].sort((a, b) => a - b);
      renderKept();
    });
    return button;
  }));

  async function share() {
    const url = new URL("https://dopabrain.com/lottery/");
    url.searchParams.set("lang", i18n.currentLang);
    const data = { title: t("app.title"), text: t("share.text"), url: url.href };
    const copy = async () => { await navigator.clipboard.writeText(`${data.text} ${data.url}`); return t("share.copied"); };
    const native = async () => { await navigator.share(data); return ""; };
    for (const way of touch() ? [native, copy] : [copy, native]) {
      try {
        $("shareStatus").textContent = await way();
        track("lottery_random_share");
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    $("shareStatus").textContent = t("share.error");
  }

  function syncLanguage() {
    document.querySelectorAll('a[href^="/"]:not([data-fixed])').forEach(link => {
      const url = new URL(link.getAttribute("href"), location.origin);
      url.searchParams.set("lang", i18n.currentLang);
      link.setAttribute("href", url.pathname + url.search);
    });
    $("guideLine").hidden = i18n.currentLang !== "id"; // the guide is written in Indonesian
    renderSets();
    renderSaved();
    renderKept();
    if (sets.length) renderSimulation();
  }

  const root = document.documentElement;
  const themeIcon = () => { $("themeToggle").textContent = root.dataset.theme === "light" ? "🌙" : "☀️"; };
  try { root.dataset.theme = localStorage.getItem("theme") || root.dataset.theme; } catch (_) { /* storage is off */ }
  themeIcon();
  $("themeToggle").addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (_) { /* storage is off */ }
    themeIcon();
  });
  const menu = $("langMenu");
  const openMenu = open => { menu.hidden = !open; $("langBtn").setAttribute("aria-expanded", String(open)); };
  $("langBtn").addEventListener("click", () => openMenu(menu.hidden));
  document.addEventListener("click", event => { if (!event.target.closest(".lt-lang")) openMenu(false); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !menu.hidden) { openMenu(false); $("langBtn").focus(); } });
  menu.querySelectorAll("button").forEach(button => button.addEventListener("click", async () => {
    await i18n.setLanguage(button.dataset.lang);
    openMenu(false);
    $("langBtn").focus();
    syncLanguage();
  }));

  $("generateBtn").addEventListener("click", generate);
  $("run1").addEventListener("click", () => run(10000));
  $("run2").addEventListener("click", () => run(100000));
  $("shareBtn").addEventListener("click", share);
  $("clearSavedBtn").addEventListener("click", () => { saved = []; store(); renderSets(); renderSaved(); });
  document.querySelectorAll("[data-target-slug]").forEach(link => link.addEventListener("click", () => {
    track("lottery_random_related_click", { target_slug: link.dataset.targetSlug });
    track("content_cta_click", { cta_surface: "lottery_related", destination: link.pathname });
  }));

  i18n.init().then(() => { syncLanguage(); track("lottery_random_view"); }).catch(error => console.warn("i18n", error)).finally(() => $("app-loader").remove());
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/lottery/sw.js", { scope: "/lottery/" }).catch(() => {});
})();
