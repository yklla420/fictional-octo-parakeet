/* ============================================================
   Lumière — client-side logic (vanilla JS, localStorage only)
   ============================================================ */
(function () {
  "use strict";

  const STORE = {
    theme: "lum.theme",
    accent: "lum.accent",
    mood: "lum.mood",            // { 'YYYY-MM-DD': 'radiant' }
    moodNotes: "lum.moodNotes",  // { 'YYYY-MM-DD': '...' }
    affirmIdx: "lum.affirm",
    favs: "lum.favs",            // string[]
    custom: "lum.customAffirms", // string[]
    entries: "lum.entries",      // [{id,title,body,date,tag}]
    ritual: "lum.ritual",        // { date, keys:{...} }
    ritualHist: "lum.ritualHist",// ['YYYY-MM-DD' that hit 100%]
    water: "lum.water",          // { date, count }
    intents: "lum.intents",      // [{id,text,done}]
    gratitude: "lum.gratitude",  // [{id,text,date}]
    gratHist: "lum.gratHist",    // ['YYYY-MM-DD' that logged ≥1]
    pomo: "lum.pomo",            // { date, count }
  };

  const load = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const todayKey = () => new Date().toISOString().slice(0, 10);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  /* ---------- Toast ---------- */
  const toastEl = $("#toast");
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2400);
  }

  /* ---------- Theme + Accent ---------- */
  const html = document.documentElement;
  const applyTheme = (t) => { html.setAttribute("data-theme", t); save(STORE.theme, t); };
  const applyAccent = (a) => { html.setAttribute("data-accent", a); save(STORE.accent, a); };
  applyTheme(load(STORE.theme, null) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  applyAccent(load(STORE.accent, "plum"));
  $("#themeToggle").addEventListener("click", () =>
    applyTheme(html.getAttribute("data-theme") === "dark" ? "light" : "dark"));

  const accentPop = $("#accentPop");
  $("#accentBtn").addEventListener("click", (e) => { e.stopPropagation(); accentPop.hidden = !accentPop.hidden; });
  document.addEventListener("click", (e) => {
    if (!accentPop.hidden && !accentPop.contains(e.target) && e.target.id !== "accentBtn") accentPop.hidden = true;
  });
  accentPop.querySelectorAll("button").forEach(b =>
    b.addEventListener("click", () => { applyAccent(b.dataset.accent); accentPop.hidden = true; toast("Palette updated ✿"); }));

  /* ---------- Date + year ---------- */
  const opts = { weekday: "long", month: "long", day: "numeric" };
  $("#todayDate").textContent = "today is " + new Date().toLocaleDateString(undefined, opts);
  $("#year").textContent = new Date().getFullYear();

  /* ---------- Mood ---------- */
  const moods = load(STORE.mood, {});
  const moodNotes = load(STORE.moodNotes, {});
  const moodNoteEl = $("#moodNote");
  moodNoteEl.value = moodNotes[todayKey()] || "";
  moodNoteEl.addEventListener("input", () => {
    moodNotes[todayKey()] = moodNoteEl.value;
    save(STORE.moodNotes, moodNotes);
  });

  const moodButtons = $$(".mood");
  function renderMood() {
    const today = moods[todayKey()];
    moodButtons.forEach((b) => b.setAttribute("aria-checked", b.dataset.mood === today ? "true" : "false"));
    const row = $("#weekRow"); row.innerHTML = "";
    const days = ["S", "M", "T", "W", "T", "F", "S"];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = d.toISOString().slice(0, 10);
      const el = document.createElement("div");
      el.className = "day"; el.textContent = days[d.getDay()];
      if (moods[k]) el.dataset.mood = moods[k];
      el.title = d.toLocaleDateString(undefined, opts) + (moods[k] ? " · " + moods[k] : "");
      row.appendChild(el);
    }
    // 30-day grid
    const grid = $("#monthGrid"); grid.innerHTML = "";
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = d.toISOString().slice(0, 10);
      const el = document.createElement("div");
      el.className = "month-cell";
      if (moods[k]) el.dataset.mood = moods[k];
      el.title = d.toLocaleDateString(undefined, opts) + (moods[k] ? " · " + moods[k] : "");
      grid.appendChild(el);
    }
  }
  moodButtons.forEach((b) => b.addEventListener("click", () => {
    moods[todayKey()] = b.dataset.mood;
    save(STORE.mood, moods);
    renderMood(); refreshStats();
    toast("Mood saved — be gentle with yourself.");
  }));
  renderMood();

  /* ---------- Affirmations ---------- */
  const BUILTIN_AFFIRMS = [
    "You are allowed to take up space.",
    "Your softness is a strength, not a flaw.",
    "You don’t have to earn rest. You deserve it already.",
    "You are becoming exactly who you’re meant to be.",
    "Your voice matters, even when it shakes.",
    "You can be both a masterpiece and a work in progress.",
    "Slow is still moving forward.",
    "You are not behind. You are on your own timeline.",
    "Your body has carried you through every hard day. Thank it.",
    "You are allowed to outgrow people, places, and old versions of yourself.",
    "Confidence is built one kept promise to yourself at a time.",
    "The way you speak to yourself matters. Choose tenderness.",
    "You don’t need permission to be proud of yourself.",
    "Feeling deeply is a gift, not a burden.",
    "You are the love of your own life — first.",
    "Boundaries are how you keep loving people without losing yourself.",
    "Your dreams are not too much. The world is just sometimes too small.",
    "You are allowed to change your mind. About anything.",
    "Rest is productive. Joy is productive. You are enough.",
    "Today, choose the version of you who is brave.",
    "You are not too much. You are just enough — and then some.",
    "Bloom in your own season.",
    "You are safe to be soft here.",
  ];
  const customAffirms = load(STORE.custom, []);
  const allAffirms = () => [...BUILTIN_AFFIRMS, ...customAffirms];
  const affirmEl = $("#affirmText");
  let idx = Number(load(STORE.affirmIdx, 0)) % allAffirms().length;
  const setAffirm = () => { affirmEl.textContent = "“" + allAffirms()[idx] + "”"; };
  setAffirm();
  $("#newAffirm").addEventListener("click", () => {
    const A = allAffirms();
    let next; do { next = Math.floor(Math.random() * A.length); } while (next === idx && A.length > 1);
    idx = next; save(STORE.affirmIdx, idx); setAffirm();
  });
  $("#copyAffirm").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(allAffirms()[idx]); toast("Copied ✦"); }
    catch { toast("Couldn’t copy — long-press to select."); }
  });
  $("#shareAffirm").addEventListener("click", async () => {
    const text = allAffirms()[idx];
    if (navigator.share) { try { await navigator.share({ text: text + " — from Lumière" }); } catch {} }
    else { try { await navigator.clipboard.writeText(text); toast("Copied to clipboard ✦"); } catch { toast("Share unavailable."); } }
  });

  const favs = load(STORE.favs, []);
  const favList = $("#favList"); const favCount = $("#favCount");
  function renderFavs() {
    favCount.textContent = favs.length;
    favList.innerHTML = "";
    if (!favs.length) {
      const li = document.createElement("li");
      li.textContent = "Nothing saved yet. Save the ones that speak to you."; li.style.fontStyle = "normal";
      favList.appendChild(li); return;
    }
    favs.forEach((text, i) => {
      const li = document.createElement("li");
      const span = document.createElement("span"); span.textContent = "“" + text + "”";
      const btn = document.createElement("button");
      btn.type = "button"; btn.setAttribute("aria-label", "Remove"); btn.textContent = "✕";
      btn.addEventListener("click", () => { favs.splice(i, 1); save(STORE.favs, favs); renderFavs(); });
      li.append(span, btn); favList.appendChild(li);
    });
  }
  $("#saveAffirm").addEventListener("click", () => {
    const text = allAffirms()[idx];
    if (favs.includes(text)) return toast("Already in your favorites ♡");
    favs.unshift(text); save(STORE.favs, favs); renderFavs(); toast("Saved to favorites ♡");
  });
  $("#customAffirmForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#customAffirmInput");
    const v = input.value.trim();
    if (!v) return;
    customAffirms.push(v); save(STORE.custom, customAffirms);
    input.value = "";
    idx = allAffirms().length - 1; save(STORE.affirmIdx, idx); setAffirm();
    toast("Your affirmation is now in the rotation ✿");
  });
  renderFavs();

  /* ---------- Breathing ---------- */
  const orb = $("#breatheOrb");
  const breatheLabel = $("#breatheLabel");
  const startBtn = $("#breatheStart"); const stopBtn = $("#breatheStop");
  let breatheCtrl = null;
  function parsePattern(s) { return s.split("-").map(Number); }
  async function runBreathing() {
    const [inS, hold1, outS, hold2] = parsePattern($("#breathePattern").value);
    const rounds = Number($("#breatheRounds").value);
    startBtn.hidden = true; stopBtn.hidden = false;
    let cancelled = false;
    breatheCtrl = { cancel: () => { cancelled = true; } };
    const wait = (ms) => new Promise((res) => { const t = setTimeout(res, ms); breatheCtrl._t = t; });
    const phase = (cls, secs, label) => {
      if (!secs) return Promise.resolve();
      orb.style.setProperty("--phase", secs + "s");
      orb.classList.remove("in","out","hold"); void orb.offsetWidth;
      orb.classList.add(cls);
      breatheLabel.textContent = label;
      return wait(secs * 1000);
    };
    for (let r = 1; r <= rounds && !cancelled; r++) {
      breatheLabel.textContent = `Round ${r} / ${rounds}`;
      await wait(600); if (cancelled) break;
      await phase("in", inS, "Breathe in");      if (cancelled) break;
      await phase("hold", hold1, "Hold");        if (cancelled) break;
      await phase("out", outS, "Breathe out");   if (cancelled) break;
      await phase("hold", hold2, "Hold");
    }
    orb.classList.remove("in","out","hold");
    breatheLabel.textContent = cancelled ? "Paused" : "Beautiful ✿";
    startBtn.hidden = false; stopBtn.hidden = true;
    if (!cancelled) toast("You did it. Notice how you feel.");
  }
  startBtn.addEventListener("click", runBreathing);
  stopBtn.addEventListener("click", () => { breatheCtrl?.cancel(); clearTimeout(breatheCtrl?._t); });

  /* ---------- Journal ---------- */
  const entries = load(STORE.entries, []);
  const entriesEl = $("#entries");
  const titleEl = $("#journalTitle");
  const bodyEl = $("#journalBody");
  const charEl = $("#charCount");

  const PROMPTS = [
    "What made you feel most like yourself today?",
    "What is one small thing you're proud of?",
    "What is taking up too much space in your mind?",
    "If today had a color, what would it be — and why?",
    "Name three sensations from today (sound, taste, touch).",
    "What did you need today that you didn't ask for?",
    "Write a letter to yourself one year from now.",
    "What is one boundary you want to honor this week?",
    "Who are you grateful to have in your life right now?",
    "What story are you ready to stop telling yourself?",
  ];
  const promptList = $("#promptList");
  PROMPTS.forEach(p => {
    const li = document.createElement("li"); li.textContent = p;
    li.addEventListener("click", () => {
      if (!titleEl.value) titleEl.value = p.length > 50 ? p.slice(0, 50) + "…" : p;
      bodyEl.focus(); bodyEl.value = bodyEl.value + (bodyEl.value ? "\n\n" : "") + p + "\n";
      charEl.textContent = bodyEl.value.length + " / 4000";
    });
    promptList.appendChild(li);
  });

  bodyEl.addEventListener("input", () => { charEl.textContent = bodyEl.value.length + " / 4000"; });

  function escapeHTML(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function renderEntries() {
    const q = $("#entrySearch").value.toLowerCase().trim();
    const tagF = $("#entryFilter").value;
    entriesEl.innerHTML = "";
    const filtered = entries.filter(e => {
      if (tagF && e.tag !== tagF) return false;
      if (q && !((e.title + " " + e.body).toLowerCase().includes(q))) return false;
      return true;
    });
    if (!filtered.length) {
      entriesEl.innerHTML = '<p class="hint" style="text-align:center;padding:1rem 0;">'
        + (entries.length ? "No entries match your search." : "No entries yet — your first page awaits.") + '</p>';
      return;
    }
    filtered.forEach((e) => {
      const wrap = document.createElement("article");
      wrap.className = "entry";
      wrap.innerHTML = `
        <div class="entry-head">
          <h3>${escapeHTML(e.title)}${e.tag ? `<span class="tag-badge">${escapeHTML(e.tag)}</span>` : ""}</h3>
          <time>${new Date(e.date).toLocaleDateString(undefined, opts)}</time>
        </div>
        <p>${escapeHTML(e.body)}</p>
        <button class="del" type="button">Delete entry</button>`;
      wrap.querySelector(".del").addEventListener("click", () => {
        if (!confirm("Delete this entry? This cannot be undone.")) return;
        const i = entries.findIndex((x) => x.id === e.id);
        if (i >= 0) { entries.splice(i, 1); save(STORE.entries, entries); renderEntries(); refreshStats(); }
      });
      entriesEl.appendChild(wrap);
    });
  }
  $("#journalForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const title = titleEl.value.trim();
    const body = bodyEl.value.trim();
    const tag = document.querySelector('input[name="tag"]:checked')?.value || "";
    if (!title || !body) return;
    entries.unshift({ id: uid(), title, body, tag, date: Date.now() });
    save(STORE.entries, entries);
    titleEl.value = ""; bodyEl.value = ""; charEl.textContent = "0 / 4000";
    document.querySelectorAll('input[name="tag"]').forEach(r => r.checked = false);
    renderEntries(); refreshStats();
    toast("Entry saved to your journal ✦");
  });
  $("#entrySearch").addEventListener("input", renderEntries);
  $("#entryFilter").addEventListener("change", renderEntries);
  renderEntries();

  /* ---------- Gratitude ---------- */
  const gratitude = load(STORE.gratitude, []);
  const gratHist = load(STORE.gratHist, []);
  const jarFill = $("#jarFill"); const jarCount = $("#jarCount");
  const jarList = $("#jarList");
  function renderGratitude() {
    const n = gratitude.length;
    jarCount.textContent = n;
    const pct = Math.min(100, (n % 30) / 30 * 100 + (n >= 30 ? 0 : 5));
    jarFill.style.height = (n === 0 ? 0 : Math.min(100, 10 + (n % 30) * 3)) + "%";
    jarList.innerHTML = "";
    gratitude.slice(0, 30).forEach((g) => {
      const li = document.createElement("li");
      const span = document.createElement("span");
      span.textContent = "“" + g.text + "” — " + new Date(g.date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const btn = document.createElement("button");
      btn.type = "button"; btn.setAttribute("aria-label", "Remove"); btn.textContent = "✕";
      btn.addEventListener("click", () => {
        const i = gratitude.findIndex(x => x.id === g.id);
        if (i >= 0) { gratitude.splice(i, 1); save(STORE.gratitude, gratitude); renderGratitude(); refreshStats(); }
      });
      li.append(span, btn); jarList.appendChild(li);
    });
    $("#gratStreak").textContent = computeStreak(gratHist);
  }
  function computeStreak(dates) {
    if (!dates.length) return 0;
    const set = new Set(dates);
    let streak = 0;
    let d = new Date();
    // allow today OR yesterday as the start (so checking late doesn't break it)
    let dk = d.toISOString().slice(0,10);
    if (!set.has(dk)) {
      d.setDate(d.getDate() - 1);
      dk = d.toISOString().slice(0,10);
      if (!set.has(dk)) return 0;
    }
    while (set.has(d.toISOString().slice(0,10))) {
      streak++; d.setDate(d.getDate() - 1);
    }
    return streak;
  }
  $("#gratitudeForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const inputs = ev.target.querySelectorAll("input");
    let added = 0;
    inputs.forEach((inp) => {
      const v = inp.value.trim();
      if (v) {
        gratitude.unshift({ id: uid(), text: v, date: Date.now() });
        added++; inp.value = "";
      }
    });
    if (!added) return toast("Write at least one good thing ✿");
    save(STORE.gratitude, gratitude);
    const k = todayKey();
    if (!gratHist.includes(k)) { gratHist.push(k); save(STORE.gratHist, gratHist); }
    renderGratitude(); refreshStats();
    toast(`${added} good thing${added > 1 ? "s" : ""} into the jar ✿`);
  });
  renderGratitude();

  /* ---------- Water tracker ---------- */
  let water = load(STORE.water, { date: todayKey(), count: 0 });
  if (water.date !== todayKey()) water = { date: todayKey(), count: 0 };
  const waterRow = $("#waterRow"); const waterCountEl = $("#waterCount");
  function renderWater() {
    waterRow.innerHTML = "";
    for (let i = 0; i < 8; i++) {
      const g = document.createElement("div");
      g.className = "glass" + (i < water.count ? " full" : "");
      g.textContent = i < water.count ? "💧" : "";
      g.addEventListener("click", () => { water.count = (i < water.count) ? i : i + 1; save(STORE.water, water); renderWater(); });
      waterRow.appendChild(g);
    }
    waterCountEl.textContent = water.count;
  }
  $("#waterPlus").addEventListener("click", () => { if (water.count < 8) { water.count++; save(STORE.water, water); renderWater(); if (water.count === 8) toast("Hydrated! 💧"); } });
  $("#waterMinus").addEventListener("click", () => { if (water.count > 0) { water.count--; save(STORE.water, water); renderWater(); } });
  renderWater();

  /* ---------- Ritual + streaks ---------- */
  let ritual = load(STORE.ritual, { date: todayKey(), keys: {} });
  if (ritual.date !== todayKey()) ritual = { date: todayKey(), keys: {} };
  const ritualHist = load(STORE.ritualHist, []);
  const checks = $$(".ritual-list input");
  const fill = $("#progressFill"); const label = $("#progressLabel");
  function renderRitual() {
    let done = 0;
    checks.forEach((c) => { c.checked = !!ritual.keys[c.dataset.key]; if (c.checked) done++; });
    const pct = (done / checks.length) * 100;
    fill.style.width = pct + "%";
    label.textContent = `${done} of ${checks.length} complete`;
    // streak stats
    $("#ritualStreak").textContent = computeStreak(ritualHist);
    $("#ritualBest").textContent = bestStreak(ritualHist);
    $("#ritualTotal").textContent = ritualHist.length;
  }
  function bestStreak(dates) {
    if (!dates.length) return 0;
    const sorted = [...new Set(dates)].sort();
    let best = 1, cur = 1;
    for (let i = 1; i < sorted.length; i++) {
      const prev = new Date(sorted[i-1]); prev.setDate(prev.getDate() + 1);
      if (prev.toISOString().slice(0,10) === sorted[i]) { cur++; best = Math.max(best, cur); }
      else cur = 1;
    }
    return best;
  }
  checks.forEach((c) => c.addEventListener("change", () => {
    ritual.keys[c.dataset.key] = c.checked;
    save(STORE.ritual, ritual);
    const allDone = Object.values(ritual.keys).filter(Boolean).length === checks.length;
    if (allDone) {
      const k = todayKey();
      if (!ritualHist.includes(k)) { ritualHist.push(k); save(STORE.ritualHist, ritualHist); }
      toast("Ritual complete. You showed up for yourself today ✿");
    }
    renderRitual(); refreshStats();
  }));
  renderRitual();

  /* ---------- Focus / Pomodoro ---------- */
  let pomo = load(STORE.pomo, { date: todayKey(), count: 0 });
  if (pomo.date !== todayKey()) pomo = { date: todayKey(), count: 0 };
  $("#pomoCount").textContent = pomo.count;

  const ringFg = $("#ringFg");
  const timerRing = $("#timerRing");
  const timerDisplay = $("#timerDisplay");
  const timerPhase = $("#timerPhase");
  const startTimerBtn = $("#timerStart");
  const resetTimerBtn = $("#timerReset");
  const C = 2 * Math.PI * 54;
  let timerInt = null, secsLeft = 25*60, total = 25*60, isBreak = false, running = false;

  function fmt(s) { const m = Math.floor(s/60), r = s%60; return `${String(m).padStart(2,"0")}:${String(r).padStart(2,"0")}`; }
  function renderTimer() {
    timerDisplay.textContent = fmt(secsLeft);
    timerPhase.textContent = isBreak ? "break" : "focus";
    ringFg.style.strokeDashoffset = C * (1 - secsLeft/total);
    timerRing.classList.toggle("break", isBreak);
  }
  function setupPhase() {
    total = (isBreak ? Number($("#breakLen").value) : Number($("#focusLen").value)) * 60;
    secsLeft = total; renderTimer();
  }
  function ding() {
    try {
      const ctx = new (window.AudioContext||window.webkitAudioContext)();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = isBreak ? 660 : 880; o.type = "sine";
      g.gain.setValueAtTime(.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(.25, ctx.currentTime + .02);
      g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + 1.2);
      o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 1.3);
    } catch {}
  }
  function tick() {
    if (secsLeft > 0) { secsLeft--; renderTimer(); return; }
    clearInterval(timerInt); timerInt = null; running = false;
    ding();
    if (!isBreak) {
      pomo.count++; save(STORE.pomo, pomo); $("#pomoCount").textContent = pomo.count;
      toast("Focus complete — take a soft break.");
      isBreak = true; setupPhase();
    } else {
      toast("Break over — gently back to it when you’re ready.");
      isBreak = false; setupPhase();
    }
    startTimerBtn.textContent = "Start";
  }
  startTimerBtn.addEventListener("click", () => {
    if (running) {
      clearInterval(timerInt); timerInt = null; running = false; startTimerBtn.textContent = "Resume";
    } else {
      running = true; startTimerBtn.textContent = "Pause";
      timerInt = setInterval(tick, 1000);
    }
  });
  resetTimerBtn.addEventListener("click", () => {
    clearInterval(timerInt); timerInt = null; running = false;
    isBreak = false; setupPhase(); startTimerBtn.textContent = "Start";
  });
  $("#focusLen").addEventListener("change", () => { if (!running && !isBreak) setupPhase(); });
  $("#breakLen").addEventListener("change", () => { if (!running && isBreak) setupPhase(); });
  ringFg.style.strokeDasharray = C; setupPhase();

  /* ---------- Intentions ---------- */
  const intents = load(STORE.intents, []);
  const intentList = $("#intentList");
  const intentInput = $("#intentInput");
  function renderIntents() {
    intentList.innerHTML = "";
    if (!intents.length) {
      intentList.innerHTML = '<li style="border:0;background:transparent;color:var(--ink-soft);font-style:italic;padding:.5rem 0;">No intentions yet — plant your first seed above.</li>';
      return;
    }
    intents.forEach((it) => {
      const li = document.createElement("li");
      if (it.done) li.classList.add("done");
      const chk = document.createElement("input");
      chk.type = "checkbox"; chk.checked = !!it.done;
      chk.addEventListener("change", () => { it.done = chk.checked; save(STORE.intents, intents); renderIntents(); });
      const span = document.createElement("span"); span.textContent = it.text;
      const del = document.createElement("button");
      del.type = "button"; del.textContent = "✕"; del.setAttribute("aria-label", "Remove");
      del.addEventListener("click", () => {
        const i = intents.findIndex((x) => x.id === it.id);
        if (i >= 0) { intents.splice(i, 1); save(STORE.intents, intents); renderIntents(); }
      });
      li.append(chk, span, del); intentList.appendChild(li);
    });
  }
  $("#intentForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const text = intentInput.value.trim();
    if (!text) return;
    intents.unshift({ id: uid(), text, done: false });
    save(STORE.intents, intents); intentInput.value = "";
    renderIntents(); toast("Intention planted 🌱");
  });
  renderIntents();

  /* ---------- Stats strip ---------- */
  function refreshStats() {
    $("#statStreak").textContent = computeStreak(ritualHist);
    $("#statEntries").textContent = entries.length;
    $("#statGratitude").textContent = gratitude.length;
    $("#statRituals").textContent = ritualHist.length;
  }
  refreshStats();

  /* ---------- Settings dialog: export / import / clear ---------- */
  const dlg = $("#settingsDialog");
  $("#settingsBtn").addEventListener("click", () => dlg.showModal());
  $("#exportBtn").addEventListener("click", () => {
    const dump = {};
    Object.values(STORE).forEach(k => { const v = localStorage.getItem(k); if (v !== null) dump[k] = JSON.parse(v); });
    const blob = new Blob([JSON.stringify({ app: "Lumière", exportedAt: new Date().toISOString(), data: dump }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `lumiere-backup-${todayKey()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Backup downloaded ✦");
  });
  $("#importInput").addEventListener("change", async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const data = parsed.data || parsed;
      const valid = Object.values(STORE);
      let n = 0;
      Object.keys(data).forEach(k => { if (valid.includes(k)) { localStorage.setItem(k, JSON.stringify(data[k])); n++; } });
      toast(`Imported ${n} sections — reloading…`);
      setTimeout(() => location.reload(), 800);
    } catch { toast("That file didn’t look right ✗"); }
    e.target.value = "";
  });
  $("#clearBtn").addEventListener("click", () => {
    if (!confirm("Erase ALL Lumière data on this device? This cannot be undone.")) return;
    Object.values(STORE).forEach(k => localStorage.removeItem(k));
    toast("All data cleared — reloading…");
    setTimeout(() => location.reload(), 700);
  });

  /* ---------- Ambient sound (Web Audio) ---------- */
  let audioCtx = null, ambientNodes = null, ambientOn = false;
  const soundBtn = $("#soundBtn");
  function startAmbient() {
    audioCtx = audioCtx || new (window.AudioContext||window.webkitAudioContext)();
    const ctx = audioCtx;
    // Pink-ish noise via filtered white noise
    const bufferSize = 2 * ctx.sampleRate;
    const noise = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const out = noise.getChannelData(0);
    let b0=0,b1=0,b2=0;
    for (let i = 0; i < bufferSize; i++) {
      const w = Math.random()*2-1;
      b0 = 0.99765*b0 + w*0.099046;
      b1 = 0.96300*b1 + w*0.2965164;
      b2 = 0.57000*b2 + w*1.0526913;
      out[i] = (b0+b1+b2+w*0.1848) * 0.18;
    }
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700;
    const gain = ctx.createGain(); gain.gain.value = 0.0001;
    src.connect(lp).connect(gain).connect(ctx.destination);
    src.start();
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 1.2);
    ambientNodes = { src, gain };
  }
  function stopAmbient() {
    if (!ambientNodes) return;
    const { src, gain } = ambientNodes;
    try {
      gain.gain.cancelScheduledValues(audioCtx.currentTime);
      gain.gain.setValueAtTime(gain.gain.value, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.8);
      setTimeout(() => { try { src.stop(); } catch {} }, 900);
    } catch {}
    ambientNodes = null;
  }
  soundBtn.addEventListener("click", () => {
    ambientOn = !ambientOn;
    soundBtn.classList.toggle("active", ambientOn);
    if (ambientOn) { startAmbient(); toast("Soft rain on ♪"); }
    else { stopAmbient(); toast("Ambient sound off"); }
  });

  /* ---------- Smooth scroll + scroll-spy ---------- */
  $$('a[href^="#"]').forEach((a) =>
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length > 1) {
        const el = document.querySelector(id);
        if (el) { e.preventDefault(); el.scrollIntoView({ behavior: "smooth", block: "start" }); }
      }
    })
  );
  const sections = ["mood","breathe","affirmation","journal","gratitude","ritual","focus","intentions"];
  const navLinks = $$('.nav a, .nav-mobile a');
  const io = new IntersectionObserver((es) => {
    es.forEach(en => {
      if (en.isIntersecting) {
        navLinks.forEach(n => n.classList.toggle("active", n.getAttribute("href") === "#" + en.target.id));
      }
    });
  }, { rootMargin: "-40% 0px -55% 0px" });
  sections.forEach(s => { const el = document.getElementById(s); if (el) io.observe(el); });

  /* ---------- Keyboard shortcuts ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select")) return;
    if (e.key === "t") $("#themeToggle").click();
    if (e.key === "n") $("#newAffirm").click();
    if (e.key === "/") { e.preventDefault(); $("#entrySearch").focus(); }
  });
})();
