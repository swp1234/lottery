// Number picker for 6/45 and other lottery formats. Numbers never leave this page: they are not in the address, the shared text or any event.
(() => {
  "use strict";
  const STORAGE_KEY = "lottery_saved_v3", OLD_KEY = "lottery_saved_v2", GAME_KEY = "lottery_game";
  // [name, how many, up to, how many extra, extra up to, languages that see it first]. Formats checked on 2026-12-26.
  const GAMES = {
    "6-45": ["", 6, 45, 0, 0, ""],
    "6-33-1-16": ["双色球", 6, 33, 1, 16, "zh"],
    "5-35-2-12": ["大乐透", 5, 35, 2, 12, "zh"],
    "5-36-1-4": ["5 из 36", 5, 36, 1, 4, "ru"],
    "5-69-1-26": ["Powerball", 5, 69, 1, 26, "en"],
    "5-70-1-24": ["Mega Millions", 5, 70, 1, 24, "en"],
    "6-49": ["LOTTO 6aus49, La Primitiva", 6, 49, 0, 0, "de es"],
    "5-49-1-10": ["Loto (France)", 5, 49, 1, 10, "fr"],
    "5-50-2-12": ["EuroMillions, Eurojackpot", 5, 50, 2, 12, "de es fr"],
    "6-59": ["Lotto (UK)", 6, 59, 0, 0, ""],
    "6-43": ["ロト6", 6, 43, 0, 0, "ja"],
    "7-37": ["ロト7", 7, 37, 0, 0, "ja"],
    "6-60": ["Mega-Sena, Süper Loto", 6, 60, 0, 0, "pt tr"],
    "6-90": ["Çılgın Sayısal Loto", 6, 90, 0, 0, "tr"]
  };
  let game = "6-45", SIZE, TOP, EXTRA, EXTRA_TOP;
  function useGame(key) {
    game = Object.hasOwn(GAMES, key) ? key : "6-45";
    [, SIZE, TOP, EXTRA, EXTRA_TOP] = GAMES[game];
  }
  try { useGame(localStorage.getItem(GAME_KEY)); } catch (_) { useGame("6-45"); }
  const format = key => { const [, n, top, m, extraTop] = GAMES[key]; return `${n}/${top}${m ? ` + ${m}/${extraTop}` : ""}`; };
  // Lotteries are not allowed in Indonesia, so that page shows the formats without names.
  const gameName = key => (GAMES[key][0] && i18n.currentLang !== "id" ? `${GAMES[key][0]} (${format(key)})` : format(key));
  const fill = (key, values) => Object.entries(values).reduce((text, [name, value]) => text.replace(`{${name}}`, value), t(key));
  const ways = (n, top) => { let total = 1; for (let i = 0; i < n; i += 1) total = total * (top - i) / (i + 1); return Math.round(total); };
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
  function pick(count, top, start = []) {
    const pool = Array.from({ length: top }, (_, i) => i + 1).filter(n => !start.includes(n));
    const picked = [...start];
    while (picked.length < count) picked.push(pool.splice(randomInt(pool.length), 1)[0]);
    return picked.sort((a, b) => a - b);
  }
  // A set is { g: format, n: main numbers, e: extra numbers }.
  const createSet = () => ({ g: game, n: pick(SIZE, TOP, kept), e: pick(EXTRA, EXTRA_TOP) });

  let sets = [];
  let saved = loadSaved();
  function loadSaved() {
    const fits = (list, size, top) => Array.isArray(list) && list.length === size && new Set(list).size === size && list.every(n => Number.isInteger(n) && n >= 1 && n <= top);
    const valid = set => set && Object.hasOwn(GAMES, set.g) && fits(set.n, GAMES[set.g][1], GAMES[set.g][2]) && fits(set.e, GAMES[set.g][3], GAMES[set.g][4]);
    try {
      const now = localStorage.getItem(STORAGE_KEY);
      const list = now ? JSON.parse(now) : JSON.parse(localStorage.getItem(OLD_KEY) || "[]").map(n => ({ g: "6-45", n, e: [] }));
      return list.filter(valid).slice(0, 24);
    } catch (_) { return []; }
  }
  function store() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); } catch (_) { /* storage is off */ } }
  const same = (a, b) => a.g === b.g && a.n.join() === b.n.join() && a.e.join() === b.e.join();

  function row(set, action, onAction, label) {
    const line = document.createElement("div");
    line.className = "lt-set";
    const balls = document.createElement("div");
    balls.className = "lt-balls";
    if (set.n.length + set.e.length > 6) line.classList.add("many");
    [...set.n, ...set.e].forEach((n, i) => {
      if (i === set.n.length) {
        const plus = document.createElement("span");
        plus.className = "lt-plus";
        plus.textContent = "+";
        balls.append(plus);
      }
      const ball = document.createElement("span");
      ball.className = `lt-ball c${n ? Math.ceil(n / 10 - 1) % 5 + 1 : 0}${i >= set.n.length ? " extra" : ""}`;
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
    }) : [row({ n: Array(SIZE).fill(0), e: Array(EXTRA).fill(0) })]));
  }
  function renderSaved() {
    $("saved").hidden = !saved.length;
    $("savedList").replaceChildren(...saved.map((set, index) => {
      const line = row(set, "×", () => { saved.splice(index, 1); store(); renderSets(); renderSaved(); }, t("saved.remove"));
      if (saved.every(other => other.g === "6-45")) return line;
      const item = document.createElement("div");
      const name = document.createElement("p");
      name.className = "lt-small";
      name.textContent = gameName(set.g);
      item.append(name, line);
      return item;
    }));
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
    track("lottery_random_generate", { lottery_format: game });
  }

  // The same set is played again and again; only the totals are kept.
  let played = 0, draws = 0, hits = [];
  function resetSimulation(index) {
    played = index;
    draws = 0;
    hits = Array(SIZE + 2).fill(0); // the last place counts draws where the extra numbers matched too
    renderSimulation();
  }
  function run(times) {
    const mine = new Set(sets[played].n);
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
      const all = EXTRA && match === SIZE && pick(EXTRA, EXTRA_TOP).join() === sets[played].e.join();
      hits[all ? SIZE + 1 : match] += 1;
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
      button.setAttribute("aria-label", [...set.n, ...set.e].join(", "));
      button.addEventListener("click", () => { resetSimulation(index); $("simPick").children[index].focus(); });
      return button;
    })));
    const box = $("simResult");
    box.replaceChildren();
    if (!draws) return;
    const total = document.createElement("p");
    total.textContent = t("sim.total").replace("{n}", number(draws)).replace("{y}", number(Math.round(draws / 52.18)));
    const table = document.createElement("dl");
    const jackpot = EXTRA ? SIZE + 1 : SIZE;
    for (let match = 3; match <= jackpot; match += 1) {
      const line = document.createElement("div");
      const name = document.createElement("dt");
      const count = document.createElement("dd");
      name.textContent = match > SIZE ? t("sim.all") : fill("sim.match", { n: match });
      count.textContent = number(hits[match]);
      line.append(name, count);
      table.append(line);
    }
    const note = document.createElement("p");
    note.textContent = fill(hits[jackpot] ? "sim.hit" : "sim.none", { o: number(ways(SIZE, TOP) * ways(EXTRA, EXTRA_TOP)) });
    box.append(total, table, note);
  }

  function renderKept() {
    $("kept").textContent = kept.join(", ");
    [...$("numberPicker").children].forEach(button => {
      const on = kept.includes(Number(button.textContent));
      button.setAttribute("aria-pressed", String(on));
      button.disabled = !on && kept.length === SIZE - 1;
    });
  }
  const renderPicker = () => $("numberPicker").replaceChildren(...Array.from({ length: TOP }, (_, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = i + 1;
    button.addEventListener("click", () => {
      kept = kept.includes(i + 1) ? kept.filter(n => n !== i + 1) : [...kept, i + 1].sort((a, b) => a - b);
      renderKept();
    });
    return button;
  }));

  function renderGame() {
    const first = key => (key === "6-45" ? 0 : GAMES[key][5].split(" ").includes(i18n.currentLang) ? 1 : 2);
    $("game").replaceChildren(...Object.keys(GAMES).sort((a, b) => first(a) - first(b)).map(key => new Option(gameName(key), key, false, key === game)));
    $("lead").textContent = game === "6-45" ? t("app.lead") : [fill("game.info", { n: SIZE, b: TOP }), EXTRA ? fill("game.extra", { n: EXTRA, b: EXTRA_TOP }) : ""].filter(Boolean).join(" ");
    $("gameNote").hidden = game === "6-45";
    $("keepNote").textContent = fill("options.keepNote", { n: SIZE - 1 });
  }
  $("game").addEventListener("change", () => {
    useGame($("game").value);
    try { localStorage.setItem(GAME_KEY, game); } catch (_) { /* storage is off */ }
    kept = kept.filter(n => n <= TOP).slice(0, SIZE - 1);
    sets = [];
    $("simulation").hidden = true;
    renderGame();
    renderPicker();
    renderKept();
    renderSets();
  });

  async function share() {
    const url = new URL("https://dopabrain.com/lottery/");
    url.searchParams.set("lang", i18n.currentLang);
    const data = { title: t("app.title"), text: t("share.text"), url: url.href };
    const copy = async () => { if (!await SaveShare.copy(`${data.text} ${data.url}`)) throw new DOMException("", "AbortError"); return t("share.copied"); };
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
    renderGame();
    renderSets();
    renderSaved();
    renderKept();
    if (sets.length) renderSimulation();
  }

  renderPicker();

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
