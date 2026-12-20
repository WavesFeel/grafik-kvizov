(function () {
"use strict";
const CFG = Object.assign({ NEED_PHOTO: 1, NEED_HELPER: 4, NEED_HOST: 1, ADMIN_LOGIN_DOMAIN: "example.com", TITLE: "График квизов" }, window.APP_CONFIG || {});
const DEMO = !(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);

const MONTHS = ["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];
const MONTHS_G = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const WD = ["вс","пн","вт","ср","чт","пт","сб"];
const WD_FULL = ["воскресенье","понедельник","вторник","среда","четверг","пятница","суббота"];
const ROLES = ["host", "photo", "helper"];
const ROLE = { host: "Ведущие", photo: "Фотографы", helper: "Помощники админа" };
const ROLE_SHORT = { host: "Ведущий", photo: "Фотографы", helper: "Помощники" };
const ROLE_NEED = { host: "нужен ведущий", photo: "нужен фотограф", helper: "нужен помощник" };
const ROLE1 = { host: "ведущий", photo: "фотограф", helper: "помощник админа" };

// ---------- утилиты ----------
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} },
};
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") { e.className = v; if (/(^| )(btn|iconbtn|join|me-btn|dbox|toast)( |$)/.test(v)) e.classList.add("pxb"); }
    else if (k === "style") e.style.cssText = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "value") e.value = v;
    else if (k === "checked") e.checked = !!v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return e;
}
// Пиксельные иконки: каждая строка — ряд пикселей, символ задаёт цвет ("#" = текущий цвет текста, "." = пусто).
const PIX = {
  cam: ["...####.....","############","############","####....####","###..##..###","###.####.###","###..##..###","####....####","############"],
  star: ["....#....","...###...","#########",".#######.","..#####..","..##.##..",".##...##."],
  pin: [".#####.","##...##","##.#.##","##...##",".#####.","..###..","...#..."],
  left: ["...##","..##.",".##..","##...",".##..","..##.","...##"],
  right: ["##...",".##..","..##.","...##","..##.",".##..","##..."],
  close: ["##...##",".##.##.","..###..","..###..",".##.##.","##...##"],
  check: [".......##","......##.","##...##..",".##.##...","..###....","...#....."],
  plus: ["..##..","..##..","######","######","..##..","..##.."],
  lock: ["..###..",".#...#.",".#...#.","#######","###.###","###.###","#######"],
  upload: ["############","#..........#","#.##.......#","#.##....#..#","#......###.#","#..#..#####","#.###.#####","############"],
  cal: [".#....#.","########","#......#","########","#.#.#..#","########","#.#.#..#","########"],
  mush: ["....PPPP....","..PPPWPPPP..",".PPWWPPPPWP.","PPPPPPPPWWPP","PPWPPPPPPPPP",".PPPPPPPPPP.","....CCCC....","....CCCC....","...CCCCCC...","....CCCC...."],
  mush2: ["...MMMM...",".MMWMMMMM.","MMMMMMWMMM","MMWMMMMMMM",".MMMMMMMM.","...CCCC...","...CCCC...","..CCCCCC.."],
  sprout: ["...G.G...","..GG.GG..","...GGG...","....G....","....G...."],
};
const PIX_COLORS = { "#": "currentColor", P: "#E6A0AC", W: "#F4EAD8", C: "#D9D3B8", M: "#C98A96", G: "#9CC47A" };
function pixSvg(name, scale) {
  const rows = PIX[name], w = rows[0].length, hgt = rows.length, s = scale || 2;
  let paths = {};
  rows.forEach((r, y) => { for (let x = 0; x < w; x++) { const c = r[x]; if (c === ".") continue; (paths[c] = paths[c] || []).push("M" + x + " " + y + "h1v1h-1z"); } });
  const body = Object.entries(paths).map(([c, d]) => '<path fill="' + PIX_COLORS[c] + '" d="' + d.join("") + '"/>').join("");
  return '<svg width="' + w * s + '" height="' + hgt * s + '" viewBox="0 0 ' + w + " " + hgt + '" shape-rendering="crispEdges" aria-hidden="true">' + body + "</svg>";
}
const ICON_SCALE = { upload: 3, cal: 3, mush: 4, mush2: 3, sprout: 3 };
const GLYPH = { plus: "+", check: "✓", left: "‹", right: "›", close: "✕" };
function icon(n) { const s = document.createElement("span"); s.style.display = "inline-flex"; s.setAttribute("aria-hidden", "true"); s.textContent = GLYPH[n] || ""; if (!GLYPH[n]) s.style.display = "none"; return s; }
const pad = (n) => String(n).padStart(2, "0");
const iso = (y, m, d) => y + "-" + pad(m + 1) + "-" + pad(d);
const todayIso = () => { const t = new Date(); return iso(t.getFullYear(), t.getMonth(), t.getDate()); };
const parseIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const initials = (name) => (name || "?").trim().split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id" + Date.now() + Math.random().toString(16).slice(2));
let toastTimer;
function toast(msg) {
  document.querySelectorAll(".toast").forEach(t => t.remove());
  const t = h("div", { class: "toast", role: "status" }, msg);
  document.body.append(t);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 2600);
}

// ---------- хранилище: демо (этот браузер) или Supabase ----------
function demoApi() {
  const KEY = "qz_demo_db";
  const seed = () => ({
    people: [["Артём","host"],["Бекжан","photo"],["Фиалка","photo"],["Лера","helper"],["Тая","helper"],["Алтынай","helper"],["Наиль","helper"]]
      .map(([name, role], i) => ({ id: uid(), name, role, active: true, created_at: i })),
    games: [], signups: [],
  });
  let db; try { db = JSON.parse(store.get(KEY)); } catch (e) {}
  if (!db || !db.people) db = seed();
  const save = () => store.set(KEY, JSON.stringify(db));
  save();
  let admin = store.get("qz_demo_admin") === "1";
  return {
    async load() { return JSON.parse(JSON.stringify(db)); },
    async signup(game_id, person_id) { if (!db.signups.some(s => s.game_id === game_id && s.person_id === person_id)) db.signups.push({ id: uid(), game_id, person_id, created_at: Date.now() }); save(); },
    async unsignup(game_id, person_id) { db.signups = db.signups.filter(s => !(s.game_id === game_id && s.person_id === person_id)); save(); },
    async login(l, p) { if (l === "admin" && p === "admin") { admin = true; store.set("qz_demo_admin", "1"); return; } throw new Error("Неверный логин или пароль. В демо-режиме: admin / admin"); },
    async logout() { admin = false; store.set("qz_demo_admin", null); },
    async isAdmin() { return admin; },
    async addPerson(name, role) { db.people.push({ id: uid(), name, role, active: true, created_at: Date.now() }); save(); },
    async setPersonActive(id, active) { const p = db.people.find(x => x.id === id); if (p) p.active = active; save(); },
    async renamePerson(id, name) { const p = db.people.find(x => x.id === id); if (p) p.name = name; save(); },
    async addGames(list) { for (const g of list) db.games.push(Object.assign({ id: uid(), created_at: Date.now() }, g)); save(); },
    async updateGame(id, patch) { const g = db.games.find(x => x.id === id); if (g) Object.assign(g, patch); save(); },
    async deleteGame(id) { db.games = db.games.filter(g => g.id !== id); db.signups = db.signups.filter(s => s.game_id !== id); save(); },
  };
}

function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("Не загрузилось: " + src)); document.head.append(s); });
}

async function supabaseApi() {
  await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js");
  const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
  const ok = (r) => { if (r.error) throw r.error; return r.data; };
  return {
    async load() {
      const [p, g, s] = await Promise.all([
        sb.from("people").select("*").order("created_at"),
        sb.from("games").select("*").order("date").order("time"),
        sb.from("signups").select("*"),
      ]);
      return { people: ok(p), games: ok(g), signups: ok(s) };
    },
    async signup(game_id, person_id) { const r = await sb.from("signups").insert({ game_id, person_id }); if (r.error && r.error.code !== "23505") throw r.error; },
    async unsignup(game_id, person_id) { ok(await sb.from("signups").delete().eq("game_id", game_id).eq("person_id", person_id)); },
    async login(l, p) {
      const email = l.includes("@") ? l : l + "@" + CFG.ADMIN_LOGIN_DOMAIN;
      const r = await sb.auth.signInWithPassword({ email, password: p });
      if (r.error) throw new Error("Неверный логин или пароль");
    },
    async logout() { await sb.auth.signOut(); },
    async isAdmin() { const r = await sb.auth.getSession(); return !!(r.data && r.data.session); },
    async addPerson(name, role) { ok(await sb.from("people").insert({ name, role })); },
    async setPersonActive(id, active) { ok(await sb.from("people").update({ active }).eq("id", id)); },
    async renamePerson(id, name) { ok(await sb.from("people").update({ name }).eq("id", id)); },
    async addGames(list) { ok(await sb.from("games").insert(list)); },
    async updateGame(id, patch) { ok(await sb.from("games").update(patch).eq("id", id)); },
    async deleteGame(id) { ok(await sb.from("games").delete().eq("id", id)); },
  };
}

// ---------- состояние ----------
const now = new Date();
const S = {
  api: null, people: [], games: [], signups: [], admin: false,
  me: store.get("qz_me"), y: now.getFullYear(), m: now.getMonth(),
  filter: store.get("qz_filter") || "all", sel: null, error: null, loaded: false,
};
const person = (id) => S.people.find(p => p.id === id);
const meP = () => { const p = person(S.me); return p && p.active ? p : null; };
const signupsOf = (gid) => S.signups.filter(s => s.game_id === gid).map(s => Object.assign({}, s, { p: person(s.person_id) })).filter(s => s.p).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
const needOf = (g, role) => role === "photo" ? (g.need_photo ?? CFG.NEED_PHOTO) : role === "host" ? (g.need_host ?? CFG.NEED_HOST) : (g.need_helper ?? CFG.NEED_HELPER);
function status(g) {
  const su = signupsOf(g.id);
  const ph = su.filter(s => s.p.role === "photo").length, he = su.filter(s => s.p.role === "helper").length, ho = su.filter(s => s.p.role === "host").length;
  const np = needOf(g, "photo"), nh = needOf(g, "helper"), nho = needOf(g, "host");
  const have = { photo: ph, helper: he, host: ho }, need = { photo: np, helper: nh, host: nho };
  const miss = Math.max(0, np - ph) + Math.max(0, nh - he) + Math.max(0, nho - ho);
  return { ph, he, ho, np, nh, nho, have, need, miss, cancelled: !!g.cancelled, full: !g.cancelled && miss === 0, mine: !!S.me && su.some(s => s.person_id === S.me) };
}
const monthGames = () => { const pre = S.y + "-" + pad(S.m + 1) + "-"; return S.games.filter(g => g.date.startsWith(pre)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)); };

async function refresh(silent) {
  try {
    const d = await S.api.load();
    S.people = d.people; S.games = d.games; S.signups = d.signups;
    S.admin = await S.api.isAdmin();
    S.error = null; S.loaded = true;
  } catch (e) {
    console.error(e);
    if (!silent || !S.loaded) S.error = "Не удалось загрузить данные. Проверь интернет и обнови страницу.";
  }
  render();
}

// ---------- рендер ----------
function render() {
  const app = document.getElementById("app");
  const keepScroll = window.scrollY;
  app.replaceChildren(...header(), ...banners(), S.loaded ? h("div", { class: "layout" + (S.introDone ? "" : " rise"), style: "--rd:.5s" }, h("div", { class: "cal-col" }, calendar()), listCol()) : h("div", { class: "empty" }, h("span", { class: "spin" })), footer());
  window.scrollTo(0, keepScroll);
  if (S.loaded && !S.introDone) setTimeout(() => { S.introDone = true; }, 0);
  if (S._modalRender) S._modalRender();
}

function header() {
  const me = meP();
  const btn = me
    ? h("button", { class: "me-btn", onclick: pickMe, title: "Сменить" },
        h("span", { class: "av " + me.role }, initials(me.name)),
        h("span", { style: "display:flex;flex-direction:column;align-items:flex-start;line-height:1.15;min-width:0" }, h("span", { class: "nm" }, me.name), h("span", { class: "rl" }, ROLE1[me.role])))
    : h("button", { class: "me-btn empty", onclick: pickMe }, "Выбери, кто ты");
  const words = CFG.TITLE.split(" ");
  const intro = !S.introDone;
  let ci = 0;
  const chars = (w) => intro ? [...w].map(c => h("span", { class: "ch", style: "--i:" + (ci++) }, c)) : w;
  const mg = monthGames(), t = todayIso();
  const needN = mg.filter(g => g.date >= t && !g.cancelled && !status(g).full).length;
  const kick = MONTHS[S.m] + " · " + mg.length + " " + plural(mg.length, "игра", "игры", "игр") + (needN ? " · " + needN + " " + plural(needN, "ждёт", "ждут", "ждут") + " людей" : "");
  return [
    h("div", { class: "top" + (intro ? " rise" : "") }, h("div", { class: "brand" }, h("span", { class: "logo" }), h("span", { class: "btxt" }, "смены команды")),
      h("div", { class: "topr" },
        S.admin ? h("button", { class: "adm on", onclick: openAdmin, "aria-label": "Админ-панель" }, h("span", { class: "dot" }), "Админ")
                : h("button", { class: "adm", onclick: openLogin, "aria-label": "Вход для админа" }, "Админ"),
        btn)),
    h("div", { class: "hero" },
      h("div", { class: "kicker" + (intro ? " rise" : ""), style: "--rd:.05s" }, kick),
      h("h1", null, chars(words[0]), words.length > 1 ? [h("br"), h("span", { class: "accent" }, chars(words.slice(1).join(" ")))] : null),
      S.loaded ? h("div", { class: intro ? "rise" : "", style: "--rd:.35s" }, nextCard()) : null),
  ];
}

function nextCard() {
  const t = todayIso(), me = meP();
  const up = S.games.filter(g => g.date >= t && !g.cancelled).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (!up.length) return null;
  const mineNext = me ? up.find(g => status(g).mine) : null;
  let g, label, right, rightCls = "";
  if (mineNext) {
    g = mineNext; label = "твоя ближайшая смена";
    const st = status(g), miss = st.miss;
    right = st.full ? "все ✓" : "нужно ещё " + miss; rightCls = st.full ? "" : " need";
  } else if (me) {
    const needMe = (x) => { const st = status(x); return st.have[me.role] < st.need[me.role]; };
    g = up.find(needMe);
    if (g) { label = "у тебя пока нет смен · можно взять"; right = ROLE_NEED[me.role]; rightCls = " need"; }
    else { g = up[0]; label = "у тебя пока нет смен"; right = "везде хватает"; }
  } else {
    g = up[0]; label = "ближайшая игра";
    const st = status(g), miss = st.miss;
    right = st.full ? "все ✓" : "нужно " + miss; rightCls = st.full ? "" : " need";
  }
  const d = parseIso(g.date);
  return h("button", { class: "next" + (mineNext ? "" : " free"), onclick: () => { S.y = d.getFullYear(); S.m = d.getMonth(); openDay(g.date); } },
    h("div", { class: "nd" }, h("b", null, d.getDate()), h("span", null, WD[d.getDay()])),
    h("div", { class: "nb" }, h("small", null, label),
      h("b", null, (g.time ? g.time + " · " : "") + (g.title || "Игра")), h("em", null, g.venue || "")),
    h("div", { class: "ns" + rightCls }, right));
}

function banners() {
  const out = [];
  if (S.error) out.push(h("div", { class: "banner err" }, S.error));
  if (DEMO) out.push(h("div", { class: "banner" }, "Демо-режим: всё сохраняется только в этом браузере. Чтобы видели все, подключи базу (ИНСТРУКЦИЯ.md). Вход для админа в демо: admin / admin."));
  return out;
}

function calendar() {
  const first = new Date(S.y, S.m, 1), dim = new Date(S.y, S.m + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7, t = todayIso();
  const byDay = {};
  for (const g of monthGames()) (byDay[g.date] = byDay[g.date] || []).push(g);
  const cells = [];
  ["пн","вт","ср","чт","пт","сб","вс"].forEach((w, i) => cells.push(h("div", { class: "wd" + (i >= 5 ? " we" : "") }, w)));
  for (let i = 0; i < lead; i++) cells.push(h("div", { class: "day out" }));
  for (let d = 1; d <= dim; d++) {
    const key = iso(S.y, S.m, d), gs = byDay[key] || [];
    const cls = ["day"];
    if (key === t) cls.push("today");
    if (key < t) cls.push("past");
    if (S.sel === key) cls.push("sel");
    let label = d + " " + MONTHS_G[S.m];
    const kids = [h("span", { class: "n" }, d)];
    const live = gs.filter(g => !g.cancelled);
    if (gs.length && !live.length) {
      cls.push("has", "cancel");
      kids.push(h("span", { class: "t" }, "отмена"));
      label += ", игра отменена";
    } else if (gs.length) {
      cls.push("has");
      const sts = live.map(status);
      const full = sts.every(s => s.full), mine = sts.some(s => s.mine);
      if (full) cls.push("full");
      kids.push(h("span", { class: "t" }, live.length > 1 ? live.length + " игры" : live[0].time));
      const st = sts[0];
      const bars = [];
      for (let i = 0; i < st.nho; i++) bars.push(h("i", { class: i < st.ho ? "ok" : "" }));
      for (let i = 0; i < st.np; i++) bars.push(h("i", { class: i < st.ph ? "ok" : "" }));
      for (let i = 0; i < st.nh; i++) bars.push(h("i", { class: i < st.he ? "ok" : "" }));
      kids.push(h("span", { class: "bars" }, bars));
      if (mine) kids.push(h("span", { class: "mine", title: "Ты в смене" }, "✓"));
      label += ", игра " + live.map(g => g.time).join(", ") + (full ? ", все на месте" : ", не хватает людей") + (mine ? ", ты записан" : "");
    }
    cells.push(h("button", { class: cls.join(" "), "aria-label": label, disabled: !gs.length || null, onclick: () => openDay(key) }, kids));
  }
  const shift = (k) => { const dt = new Date(S.y, S.m + k, 1); S.y = dt.getFullYear(); S.m = dt.getMonth(); S.sel = null; render(); };
  return h("div", { class: "card cal" },
    h("div", { class: "mnav" },
      h("button", { class: "iconbtn", "aria-label": "Прошлый месяц", onclick: () => shift(-1) }, icon("left")),
      h("h2", null, MONTHS[S.m], h("small", null, S.y)),
      h("button", { class: "iconbtn", "aria-label": "Следующий месяц", onclick: () => shift(1) }, icon("right"))),
    h("div", { class: "grid" }, cells),
    h("div", { class: "legend" },
      h("span", null, h("i", { class: "sw", style: "background:var(--rose-bg);border:1px solid var(--rose-line)" }), "нужны люди"),
      h("span", null, h("i", { class: "sw", style: "background:var(--moss-bg);border:1px solid var(--moss-line)" }), "все на месте"),
      h("span", null, h("i", { class: "sw", style: "background:var(--lamp);border-radius:50%;box-shadow:0 0 8px #FFD978" }), "ты в смене"),
      h("span", null, h("i", { class: "sw", style: "border:1px dashed var(--dim)" }), "отмена"),
      h("span", null, "полоски: ведущий · фотограф · помощники")));
}

function listCol() {
  const all = monthGames(), t = todayIso();
  const mine = all.filter(g => status(g).mine), need = all.filter(g => g.date >= t && !g.cancelled && !status(g).full);
  let list = S.filter === "mine" ? mine : S.filter === "need" ? need : all;
  const chip = (k, txt, n) => h("button", { class: "chipbtn", "aria-pressed": String(S.filter === k), onclick: () => { S.filter = k; store.set("qz_filter", k); render(); } }, txt, h("span", { class: "cnt" }, n));
  let body;
  if (!all.length) body = h("div", { class: "card empty" }, h("b", null, "В " + MONTHS_G[S.m].replace(/я$/, "е").replace(/а$/, "е") + " игр пока нет"), S.admin ? "Загрузи фото расписания в админке ниже." : "Админ скоро загрузит расписание.");
  else if (!list.length) body = h("div", { class: "card empty" }, S.filter === "mine" ? (meP() ? "Ты пока никуда не записан в этом месяце." : "Сначала выбери сверху, кто ты.") : "Везде хватает людей.");
  else {
    const past = list.filter(g => g.date < t), upcoming = list.filter(g => g.date >= t);
    const selPast = S.sel && S.sel < t;
    body = [];
    if (past.length) body.push(h("button", { class: "btn sm", style: "margin-bottom:10px", onclick: () => { if (S.showPast || selPast) { S.showPast = false; S.sel = null; } else S.showPast = true; render(); } },
      (S.showPast || selPast ? "Скрыть прошедшие (" : "Показать прошедшие (") + past.length + ")"));
    if (S.showPast || selPast) body.push(past.map(g => gameCard(g)));
    if (!upcoming.length && !(S.showPast || selPast)) body.push(h("div", { class: "card empty" }, "Предстоящих игр в этом месяце больше нет."));
    body.push(upcoming.map(g => gameCard(g)));
  }
  return h("div", null,
    h("div", { class: "list-head" }, h("h3", null, "Игры месяца"),
      h("div", { class: "chips" }, chip("all", "Все", all.length), chip("mine", "Мои смены", mine.length), chip("need", "Нужны люди", need.length))),
    body);
}

function gameCard(g) {
  const st = status(g), d = parseIso(g.date), t = todayIso(), me = meP();
  const su = signupsOf(g.id);
  const roleBox = (role) => {
    const list = su.filter(s => s.p.role === role);
    const need = needOf(g, role), ok = list.length >= need;
    const iAmHere = me && me.role === role && list.some(s => s.person_id === me.id);
    const kids = list.map(s => h("span", { class: "pchip" + (s.person_id === S.me ? " me" : "") },
      h("span", { class: "av " + role }, initials(s.p.name)), s.p.name + (s.p.active ? "" : " (нет в команде)"),
      S.admin ? h("button", { class: "x", "aria-label": "Убрать " + s.p.name, onclick: (e) => { e.stopPropagation(); toggle(g, s.p, false); } }, "×") : null));
    if (!list.length) kids.push(h("span", { class: "nobody" }, "пока никого"));
    if (S.admin) {
      const free = S.people.filter(p => p.active && p.role === role && !list.some(s => s.person_id === p.id));
      if (free.length) {
        const sel = h("select", { class: "addsel", "aria-label": "Добавить человека", onchange: (e) => { const p = person(e.target.value); if (p) toggle(g, p, true); } },
          h("option", { value: "" }, "+ добавить"), free.map(p => h("option", { value: p.id }, p.name)));
        kids.push(sel);
      }
    }
    let btn = null;
    if (me && me.role === role && !g.cancelled) {
      btn = h("button", { class: "join" + (iAmHere ? " on" : ""), onclick: (e) => { if (!iAmHere) burst(e.currentTarget); toggle(g, me, !iAmHere); } },
        iAmHere ? [icon("check"), "Ты в смене · отменить"] : [icon("plus"), "Я буду"]);
    }
    return h("div", { class: "role" + (ok ? " ok" : "") },
      h("div", { class: "rh" }, h("span", { class: "lbl" }, ROLE_SHORT[role]),
        h("span", { class: "need" }, ok ? "✓ " + list.length + "/" + need : list.length + "/" + need)),
      h("div", { class: "people" }, kids), btn);
  };
  const adminBar = S.admin ? h("div", { class: "gadmin" },
    h("button", { class: "btn sm" + (g.cancelled ? "" : " danger"), onclick: () => setCancelled(g, !g.cancelled) }, g.cancelled ? "Вернуть игру" : "Отменить игру")) : null;
  return h("div", { class: "card game" + (g.date < t ? " past" : "") + (g.cancelled ? " cancelled" : ""), id: "g-" + g.id, "data-date": g.date },
    h("div", { class: "dbox" }, h("b", null, d.getDate()), h("span", null, WD[d.getDay()])),
    h("div", { style: "min-width:0" },
      g.cancelled ? h("div", { class: "ctag" }, "Игра отменена") : null,
      h("div", { class: "ghead" }, h("span", { class: "gtime" }, g.time || "—"), h("span", { class: "gtitle" }, g.title || "Игра")),
      g.subtitle ? h("div", { class: "gsub" }, g.subtitle) : null,
      g.venue ? h("span", { class: "gvenue" }, g.venue) : null),
    h("div", { class: "roles" }, ROLES.map(roleBox)), adminBar);
}

async function setCancelled(g, val) {
  const d = parseIso(g.date), when = d.getDate() + " " + MONTHS_G[d.getMonth()] + " " + (g.time || "");
  if (!askSure((val ? "Отменить игру " : "Вернуть игру ") + when + "?")) return;
  try {
    await S.api.updateGame(g.id, { cancelled: val, cancelled_at: val ? new Date().toISOString() : null });
    await refresh(true);
    toast(val ? "Игра " + when + " отменена" : "Игра " + when + " снова в графике");
  } catch (e) { console.error(e); toast("Не сохранилось. Проверь интернет."); }
}

function footer() {
  return h("div", { class: "foot" },
    S.admin
      ? [h("button", { class: "btn dark", onclick: openAdmin }, "Админ-панель"), h("button", { class: "btn", onclick: logoutAdmin }, "Выйти из админки")]
      : null);
}
async function logoutAdmin() { await S.api.logout(); S.admin = false; if (S._modalClose) S._modalClose(); render(); toast("Вышел из админки");
}

// ---------- действия ----------
let busy = false;
async function toggle(g, p, on) {
  if (busy) return; busy = true;
  // сразу показать, потом сохранить
  if (on) S.signups.push({ id: "tmp", game_id: g.id, person_id: p.id, created_at: new Date().toISOString() });
  else S.signups = S.signups.filter(s => !(s.game_id === g.id && s.person_id === p.id));
  render();
  try {
    if (on) await S.api.signup(g.id, p.id); else await S.api.unsignup(g.id, p.id);
    const d = parseIso(g.date);
    toast(on ? (p.id === S.me ? "Записал тебя на " : p.name + " записан(а) на ") + d.getDate() + " " + MONTHS_G[d.getMonth()] : "Убрал из смены " + d.getDate() + " " + MONTHS_G[d.getMonth()]);
  } catch (e) { console.error(e); toast("Не сохранилось. Проверь интернет."); }
  busy = false;
  await refresh(true);
}

function openDay(key) {
  S.sel = key; render();
  const el = document.querySelector('.game[data-date="' + key + '"]');
  if (S.filter !== "all" && !el) { S.filter = "all"; render(); }
  const target = document.querySelector('.game[data-date="' + key + '"]');
  if (target) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    document.querySelectorAll('.game[data-date="' + key + '"]').forEach(x => { x.classList.add("flash"); setTimeout(() => x.classList.remove("flash"), 1600); });
  }
}

// ---------- модалки ----------
function modal(title, buildBody, wide) {
  const close = () => { ov.remove(); S._modalRender = null; document.removeEventListener("keydown", esc); };
  const esc = (e) => { if (e.key === "Escape") close(); };
  const body = h("div");
  const sheet = h("div", { class: "sheet" + (wide ? " wide" : ""), role: "dialog", "aria-modal": "true", "aria-label": title },
    h("div", { class: "sh-head" }, h("h3", null, title), h("button", { class: "iconbtn", "aria-label": "Закрыть", onclick: close }, icon("close"))), body);
  const ov = h("div", { class: "ov", onclick: (e) => { if (e.target === ov) close(); } }, sheet);
  document.body.append(ov);
  document.addEventListener("keydown", esc);
  const rerender = () => body.replaceChildren(...[].concat(buildBody(close, rerender)).flat(Infinity).filter(x => x != null && x !== false));
  rerender();
  return { close, rerender, body };
}

function pickMe() {
  modal("Кто ты?", (close) => {
    const group = (role) => {
      const list = S.people.filter(p => p.active && p.role === role);
      return h("div", { class: "who-group" }, h("h4", null, ROLE[role]),
        list.length ? h("div", { class: "who-list" }, list.map(p => h("button", { class: "who-item" + (p.id === S.me ? " sel" : ""), onclick: () => { S.me = p.id; store.set("qz_me", p.id); close(); render(); toast("Привет, " + p.name + "!"); } },
          h("span", { class: "av " + role }, initials(p.name)), p.name))) : h("div", { class: "hint" }, "Пока никого. Админ добавит людей."));
    };
    return [h("div", { class: "hint" }, "Выбери себя один раз, телефон запомнит. Потом просто жми «Я буду» на нужных играх."),
      ROLES.map(group),
      S.me ? h("div", { style: "margin-top:16px" }, h("button", { class: "btn sm", onclick: () => { S.me = null; store.set("qz_me", null); close(); render(); } }, "Это не я, сбросить")) : null];
  });
}

function openLogin() {
  let err = "", loading = false;
  const m = modal("Вход для админа", (close, rerender) => {
    const l = h("input", { class: "inp", id: "lg", autocomplete: "username", autocapitalize: "off", value: DEMO ? "admin" : "" });
    const p = h("input", { class: "inp", id: "pw", type: "password", autocomplete: "current-password" });
    const go = async (e) => {
      e.preventDefault(); if (loading) return;
      loading = true; err = ""; const lv = l.value.trim(), pv = p.value;
      try { await S.api.login(lv, pv); S.admin = true; close(); render(); toast("Ты вошёл как админ"); openAdmin(); }
      catch (ex) { err = ex.message || "Ошибка входа"; loading = false; rerender(); setTimeout(() => { const x = document.getElementById("lg"); if (x) x.value = lv; }, 0); }
    };
    setTimeout(() => (DEMO ? p : l).focus(), 50);
    return h("form", { onsubmit: go },
      h("div", { class: "field" }, h("label", { for: "lg" }, "Логин"), l),
      h("div", { class: "field" }, h("label", { for: "pw" }, "Пароль"), p),
      err ? h("div", { class: "banner err" }, err) : null,
      h("button", { class: "btn pri", type: "submit", style: "width:100%;justify-content:center" }, loading ? h("span", { class: "spin" }) : "Войти"));
  });
  return m;
}

// ---------- админка ----------
const AD = { tab: "upload", files: [], rows: null, y: null, m: null, progress: null, err: "", editing: null };

function openAdmin() {
  AD.y = AD.y ?? S.y; AD.m = AD.m ?? S.m;
  const m = modal("Админ-панель", (close, rerender) => {
    S._modalRender = rerender;
    const tab = (k, t) => h("button", { role: "tab", "aria-selected": String(AD.tab === k), onclick: () => { AD.tab = k; rerender(); } }, t);
    const content = AD.tab === "upload" ? adminUpload(rerender, close) : AD.tab === "games" ? adminGames(rerender) : AD.tab === "stats" ? adminStats(rerender) : adminTeam(rerender);
    S._modalClose = close;
    return [h("div", { class: "tabs", role: "tablist" }, tab("upload", "Расписание"), tab("games", "Игры"), tab("stats", "Статистика"), tab("team", "Команда")), content,
      h("div", { style: "display:flex;justify-content:center;margin-top:22px" }, h("button", { class: "btn sm", onclick: logoutAdmin }, "Выйти из админки"))];
  }, true);
}

function monthPicker(y, m, onChange) {
  const opts = [];
  for (let k = -3; k <= 6; k++) { const d = new Date(now.getFullYear(), now.getMonth() + k, 1); opts.push(h("option", { value: d.getFullYear() + "-" + d.getMonth(), selected: d.getFullYear() === y && d.getMonth() === m || null }, MONTHS[d.getMonth()] + " " + d.getFullYear())); }
  return h("select", { class: "inp", style: "width:auto", onchange: (e) => { const [yy, mm] = e.target.value.split("-").map(Number); onChange(yy, mm); } }, opts);
}

function adminUpload(rerender, close) {
  const out = [];
  if (!AD.rows) {
    const inp = h("input", { type: "file", accept: "image/*", multiple: true, class: "sr", id: "files", onchange: (e) => { AD.files.push(...e.target.files); rerender(); } });
    const drop = h("label", { class: "drop", for: "files",
      ondragover: (e) => { e.preventDefault(); drop.classList.add("over"); }, ondragleave: () => drop.classList.remove("over"),
      ondrop: (e) => { e.preventDefault(); AD.files.push(...[...e.dataTransfer.files].filter(f => f.type.startsWith("image/"))); rerender(); } },
      h("span", { style: "color:var(--pink)" }, icon("upload")), h("b", null, "Выбери фото расписания"), h("small", null, "Можно сразу несколько картинок за месяц"));
    out.push(inp, drop);
    if (AD.files.length) {
      out.push(h("div", { class: "thumbs" }, AD.files.map((f, i) => {
        const url = URL.createObjectURL(f);
        return h("div", null, h("img", { src: url, alt: "фото " + (i + 1) }), h("button", { "aria-label": "Убрать", onclick: () => { AD.files.splice(i, 1); rerender(); } }, "×"));
      })));
      if (AD.progress) {
        out.push(h("div", { class: "prog" }, h("i", { style: "width:" + AD.progress.pct + "%" })), h("div", { class: "hint" }, AD.progress.text));
      } else {
        out.push(h("button", { class: "btn pri", style: "width:100%;justify-content:center", onclick: () => runOcr(rerender) }, "Распознать игры с фото"));
      }
    }
    if (AD.err) out.push(h("div", { class: "banner err" }, AD.err));
    out.push(h("p", { class: "hint", style: "margin-top:14px" }, "Сайт сам найдёт даты, время, названия и места. Перед сохранением всё покажет, чтобы ты проверил. Можно и вручную во вкладке «Игры»."));
    return out;
  }
  // проверка распознанного
  const rows = AD.rows;
  const exists = (r) => S.games.some(g => g.date === iso(AD.y, AD.m, r.day) && g.time === r.time);
  const dim = new Date(AD.y, AD.m + 1, 0).getDate();
  out.push(h("div", { class: "flex", style: "margin-bottom:10px;justify-content:space-between" },
    h("div", { class: "flex" }, h("b", null, "Месяц:"), monthPicker(AD.y, AD.m, (y, m) => { AD.y = y; AD.m = m; rerender(); })),
    h("span", { class: "hint" }, "Найдено игр: " + rows.length)));
  if (AD.matched != null) out.push(h("div", { class: "hint", style: "margin-bottom:10px" }, AD.matched ? "Месяц определил по дням недели на картинке. Если не тот, поменяй." : "Месяц не определился, проверь его."));
  rows.forEach((r, i) => {
    const notes = [];
    if (!r.day || r.day > dim) notes.push("проверь число");
    else if (r.weekday != null && parseIso(iso(AD.y, AD.m, r.day)).getDay() !== r.weekday) notes.push("день недели на фото другой (" + WD[r.weekday] + "), проверь число");
    if (!/^\d{2}:\d{2}$/.test(r.time || "")) notes.push("проверь время");
    if (r.day && exists(r)) notes.push("такая игра уже есть");
    const set = (k) => (e) => { r[k] = k === "day" ? Number(e.target.value) || null : e.target.value; };
    out.push(h("div", { class: "prow" + (r.on ? "" : " off") + (notes.length ? " warn" : "") },
      h("input", { type: "checkbox", checked: r.on, "aria-label": "Добавлять эту игру", onchange: (e) => { r.on = e.target.checked; rerender(); } }),
      h("input", { class: "inp", type: "number", min: 1, max: 31, value: r.day ?? "", "aria-label": "Число", placeholder: "число", onchange: (e) => { set("day")(e); rerender(); } }),
      h("input", { class: "inp", value: r.time, "aria-label": "Время", placeholder: "18:30", oninput: set("time") }),
      h("div", { class: "wide", style: "grid-column:4" }),
      h("div", { class: "wide" },
        h("input", { class: "inp", value: r.title, "aria-label": "Название", placeholder: "Название", oninput: set("title") }),
        h("input", { class: "inp", value: r.subtitle, "aria-label": "Подзаголовок", placeholder: "Тема / подзаголовок", oninput: set("subtitle") }),
        h("input", { class: "inp", value: r.venue, "aria-label": "Место", placeholder: "Место", oninput: set("venue") })),
      notes.length ? h("div", { class: "note" }, "⚠ " + notes.join(" · ")) : null));
  });
  const n = rows.filter(r => r.on && r.day && r.day <= dim).length;
  out.push(h("div", { class: "flex", style: "margin-top:12px" },
    h("button", { class: "btn sm", onclick: () => { rows.push({ day: null, time: "", title: "", subtitle: "", venue: "", on: true }); rerender(); } }, icon("plus"), "Строка"),
    h("button", { class: "btn sm", onclick: () => { AD.rows = null; AD.files = []; rerender(); } }, "Отмена")),
    h("button", { class: "btn pri", style: "width:100%;justify-content:center;margin-top:12px", disabled: !n || null, onclick: async (e) => {
      e.target.disabled = true;
      const list = rows.filter(r => r.on && r.day && r.day <= dim).map(r => ({ date: iso(AD.y, AD.m, r.day), time: (r.time || "").trim(), title: (r.title || "").trim(), subtitle: (r.subtitle || "").trim(), venue: (r.venue || "").trim(), need_photo: CFG.NEED_PHOTO, need_helper: CFG.NEED_HELPER, need_host: CFG.NEED_HOST }));
      try {
        await S.api.addGames(list);
        S.y = AD.y; S.m = AD.m; AD.rows = null; AD.files = [];
        await refresh(); close(); toast("Добавлено игр: " + list.length);
      } catch (ex) { console.error(ex); toast("Не сохранилось: " + (ex.message || "ошибка")); e.target.disabled = false; }
    } }, "Сохранить " + n + " " + plural(n, "игру", "игры", "игр") + " за " + MONTHS[AD.m]));
  return out;
}
function plural(n, a, b, c) { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c; }

async function runOcr(rerender) {
  AD.err = ""; AD.progress = { pct: 2, text: "Загружаю распознавание текста (первый раз может занять полминуты)…" }; rerender();
  try {
    if (!window.Tesseract) await loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js");
    const res = await window.QuizOCR.recognize(AD.files, (fi, fn, i, n) => {
      AD.progress = { pct: Math.round(((fi - 1) + i / n) / fn * 100), text: "Фото " + fi + " из " + fn + ": строка " + i + " из " + n }; rerender();
    }, window.TESS_OPTS);
    AD.progress = null;
    if (!res.rows.length) { AD.err = "Не нашёл игр на фото. Это точно расписание в обычном оформлении? Можно добавить игры вручную во вкладке «Игры»."; rerender(); return; }
    AD.rows = res.rows.map(r => Object.assign({ on: true }, r)).sort((a, b) => (a.day || 99) - (b.day || 99) || a.time.localeCompare(b.time));
    AD.y = res.year; AD.m = res.month; AD.matched = res.matched;
    rerender();
  } catch (e) {
    console.error(e); AD.progress = null; AD.err = "Распознавание не сработало: " + (e.message || e) + ". Попробуй ещё раз или добавь игры вручную."; rerender();
  }
}

function gameForm(g, onSave, onCancel) {
  const v = Object.assign({ date: iso(S.y, S.m, 1), time: "", title: "", subtitle: "", venue: "", need_photo: CFG.NEED_PHOTO, need_helper: CFG.NEED_HELPER, need_host: CFG.NEED_HOST }, g || {});
  const f = (k, type, label, extra) => h("div", { class: "field", style: "margin:0" }, h("label", null, label), h("input", Object.assign({ class: "inp", type: type || "text", value: v[k] ?? "", oninput: (e) => { v[k] = type === "number" ? Number(e.target.value) : e.target.value; } }, extra || {})));
  return h("div", { class: "card", style: "padding:12px;margin-bottom:10px;display:grid;gap:10px;grid-template-columns:1fr 1fr" },
    f("date", "date", "Дата"), f("time", "time", "Время"),
    h("div", { style: "grid-column:1/-1" }, f("title", "text", "Название")),
    h("div", { style: "grid-column:1/-1" }, f("subtitle", "text", "Тема / подзаголовок")),
    h("div", { style: "grid-column:1/-1" }, f("venue", "text", "Место")),
    f("need_host", "number", "Нужно ведущих", { min: 0, max: 3 }), f("need_photo", "number", "Нужно фотографов", { min: 0, max: 5 }), f("need_helper", "number", "Нужно помощников", { min: 0, max: 10 }),
    h("div", { class: "flex", style: "grid-column:1/-1" },
      h("button", { class: "btn pri sm", onclick: () => { if (!v.date) return toast("Укажи дату"); onSave({ date: v.date, time: v.time, title: v.title.trim(), subtitle: (v.subtitle || "").trim(), venue: (v.venue || "").trim(), need_photo: v.need_photo, need_helper: v.need_helper, need_host: v.need_host }); } }, "Сохранить"),
      h("button", { class: "btn sm", onclick: onCancel }, "Отмена")));
}

function adminGames(rerender) {
  const pre = AD.y + "-" + pad(AD.m + 1) + "-";
  const list = S.games.filter(g => g.date.startsWith(pre)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const out = [h("div", { class: "flex", style: "justify-content:space-between;margin-bottom:12px" },
    monthPicker(AD.y, AD.m, (y, m) => { AD.y = y; AD.m = m; AD.editing = null; rerender(); }),
    h("button", { class: "btn pri sm", onclick: () => { AD.editing = "new"; rerender(); } }, icon("plus"), "Игра"))];
  if (AD.editing === "new") out.push(gameForm({ date: iso(AD.y, AD.m, 1) }, async (v) => { try { await S.api.addGames([v]); AD.editing = null; await refresh(); toast("Игра добавлена"); } catch (e) { toast("Не сохранилось"); } }, () => { AD.editing = null; rerender(); }));
  if (!list.length) out.push(h("div", { class: "empty" }, "В этом месяце игр нет."));
  for (const g of list) {
    if (AD.editing === g.id) { out.push(gameForm(g, async (v) => { try { await S.api.updateGame(g.id, v); AD.editing = null; await refresh(); toast("Сохранено"); } catch (e) { toast("Не сохранилось"); } }, () => { AD.editing = null; rerender(); })); continue; }
    const d = parseIso(g.date), st = status(g);
    out.push(h("div", { class: "rowline" },
      h("div", { class: "l" }, h("div", { class: "dbox", style: "width:46px;height:46px;flex:none;border-radius:11px" }, h("b", { style: "font-size:17px" }, d.getDate()), h("span", { style: "font-size:10px" }, WD[d.getDay()])),
        h("div", null, h("b", null, (g.cancelled ? "ОТМЕНА · " : "") + g.time + " · " + (g.title || "Игра")), h("small", null, (g.venue || "") + " · вед. " + st.ho + "/" + st.nho + ", фото " + st.ph + "/" + st.np + ", помощн. " + st.he + "/" + st.nh))),
      h("div", { class: "flex", style: "flex-wrap:nowrap" },
        h("button", { class: "btn sm", onclick: () => { AD.editing = g.id; rerender(); } }, "Изм."),
        h("button", { class: "btn sm", onclick: () => setCancelled(g, !g.cancelled) }, g.cancelled ? "Вернуть" : "Отменить"),
        h("button", { class: "btn sm danger", onclick: async () => {
          if (!confirmInline(g)) return;
        } }, "Удалить"))));
  }
  if (list.length) out.push(h("button", { class: "btn sm danger", style: "margin-top:10px", onclick: async () => {
    if (!askSure("Удалить ВСЕ игры за " + MONTHS[AD.m] + " (" + list.length + ") вместе с отметками?")) return;
    try { for (const g of list) await S.api.deleteGame(g.id); await refresh(); toast("Месяц очищен"); } catch (e) { toast("Не получилось"); }
  } }, "Очистить месяц"));
  return out;

  function confirmInline(g) {
    const d = parseIso(g.date);
    if (!askSure("Удалить игру " + d.getDate() + " " + MONTHS_G[d.getMonth()] + " " + g.time + "? Отметки людей на неё тоже удалятся.")) return false;
    S.api.deleteGame(g.id).then(() => refresh()).then(() => toast("Игра удалена")).catch(() => toast("Не получилось удалить"));
    return true;
  }
}
function adminStats(rerender) {
  const pre = AD.y + "-" + pad(AD.m + 1) + "-", t = todayIso();
  const list = S.games.filter(g => g.date.startsWith(pre));
  const ids = new Set(list.map(g => g.id)), gById = Object.fromEntries(list.map(g => [g.id, g]));
  const cancelled = list.filter(g => g.cancelled), held = list.filter(g => !g.cancelled && g.date < t), ahead = list.filter(g => !g.cancelled && g.date >= t);
  const rows = S.people.map(p => {
    const mine = S.signups.filter(s => s.person_id === p.id && ids.has(s.game_id)).map(s => gById[s.game_id]);
    return { p, held: mine.filter(g => !g.cancelled && g.date < t).length, ahead: mine.filter(g => !g.cancelled && g.date >= t).length, canc: mine.filter(g => g.cancelled).length };
  }).filter(r => r.p.active || r.held || r.ahead || r.canc).sort((a, b) => b.held - a.held || b.ahead - a.ahead || a.p.name.localeCompare(b.p.name));
  const max = Math.max(1, ...rows.map(r => r.held + r.ahead));
  const tile = (n, label, cls) => h("div", { class: "stile" + (cls ? " " + cls : "") }, h("b", null, n), h("span", null, label));
  const out = [
    h("div", { class: "flex", style: "margin-bottom:14px" }, monthPicker(AD.y, AD.m, (y, m) => { AD.y = y; AD.m = m; rerender(); })),
    h("div", { class: "stiles" }, tile(list.length, "игр в расписании"), tile(held.length, "проведено", "ok"), tile(cancelled.length, "отменено", "bad"), tile(ahead.length, "впереди")),
    h("h4", { class: "shead" }, "Кто сколько отработал"),
  ];
  if (!rows.length) out.push(h("div", { class: "hint" }, "Пока никого в команде."));
  for (const r of rows) {
    out.push(h("div", { class: "srow" },
      h("span", { class: "av " + r.p.role }, initials(r.p.name)),
      h("div", { class: "sinfo" },
        h("div", { class: "sname" }, h("b", null, r.p.name), h("small", null, ROLE1[r.p.role])),
        h("div", { class: "sbar" }, h("i", { class: "h", style: "width:" + (r.held / max * 100) + "%" }), h("i", { class: "a", style: "width:" + (r.ahead / max * 100) + "%" }))),
      h("div", { class: "snum" }, h("b", null, r.held), h("small", null, r.ahead ? "+" + r.ahead + " впереди" : (r.canc ? r.canc + " отмен." : "")))));
  }
  out.push(h("p", { class: "hint", style: "margin-top:10px" }, "Проведено — смены на прошедших играх (без отменённых). Светлая часть полоски — смены, на которые человек уже записан."));
  if (cancelled.length) {
    out.push(h("h4", { class: "shead" }, "Отменённые игры"));
    for (const g of cancelled.sort((a, b) => a.date.localeCompare(b.date))) {
      const d = parseIso(g.date);
      out.push(h("div", { class: "rowline" }, h("div", { class: "l" }, h("div", null, h("b", null, d.getDate() + " " + MONTHS_G[d.getMonth()] + " · " + (g.time || "") + " · " + (g.title || "Игра")), h("small", null, g.venue || ""))),
        h("button", { class: "btn sm", onclick: () => setCancelled(g, false) }, "Вернуть")));
    }
  }
  return out;
}
function askSure(msg) { try { return window.confirm(msg); } catch (e) { return true; } }

function adminTeam(rerender) {
  let name = "", role = "photo";
  const nameInp = h("input", { class: "inp", placeholder: "Имя", oninput: (e) => { name = e.target.value; } });
  const roleSel = h("select", { class: "inp", style: "width:auto", onchange: (e) => { role = e.target.value; } }, h("option", { value: "photo" }, "Фотограф"), h("option", { value: "helper" }, "Помощник админа"), h("option", { value: "host" }, "Ведущий"));
  const add = async (e) => {
    e.preventDefault(); const n = name.trim(); if (!n) return nameInp.focus();
    try { await S.api.addPerson(n, role); await refresh(); toast(n + " добавлен(а)"); } catch (ex) { toast("Не сохранилось"); }
  };
  const out = [h("form", { class: "flex", style: "margin-bottom:14px;flex-wrap:nowrap", onsubmit: add }, nameInp, roleSel, h("button", { class: "btn pri sm", type: "submit" }, icon("plus"), "Добавить"))];
  for (const r of ROLES) {
    out.push(h("h4", { style: "margin:16px 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)" }, ROLE[r]));
    const list = S.people.filter(p => p.role === r);
    if (!list.length) out.push(h("div", { class: "hint" }, "Никого"));
    for (const p of list) {
      const cnt = S.signups.filter(s => s.person_id === p.id).length;
      out.push(h("div", { class: "rowline", style: p.active ? "" : "opacity:.55" },
        h("div", { class: "l" }, h("span", { class: "av " + r, style: "width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:13px;flex:none" }, initials(p.name)),
          h("div", null, h("b", null, p.name), h("small", null, p.active ? "смен: " + cnt : "убран из команды"))),
        h("div", { class: "flex", style: "flex-wrap:nowrap" },
          p.active ? h("button", { class: "btn sm", onclick: async () => { const nn = prompt("Новое имя", p.name); if (nn && nn.trim()) { await S.api.renamePerson(p.id, nn.trim()); await refresh(); } } }, "Имя") : null,
          p.active
            ? h("button", { class: "btn sm danger", onclick: async () => { if (!askSure("Убрать " + p.name + " из команды? Старые отметки останутся.")) return; await S.api.setPersonActive(p.id, false); await refresh(); toast(p.name + " убран(а)"); } }, "Убрать")
            : h("button", { class: "btn sm", onclick: async () => { await S.api.setPersonActive(p.id, true); await refresh(); } }, "Вернуть"))));
    }
  }
  return out;
}

// ---------- старт ----------
function flies() {
  const box = document.getElementById("flies"); if (!box) return;
  const n = window.innerWidth < 600 ? 14 : 22;
  for (let i = 0; i < n; i++) {
    const f = document.createElement("i");
    const big = Math.random() < .25;
    const sz = big ? 18 + Math.random() * 26 : 4 + Math.random() * 6;
    f.style.cssText = "left:" + (Math.random() * 100).toFixed(1) + "%;top:" + (Math.random() * 100).toFixed(1) + "%;--s:" + sz.toFixed(0) + "px;--b:" + (big ? 3 + Math.random() * 3 : 0).toFixed(1) + "px;--o:" + (big ? .35 : .9) + ";--d:" + (8 + Math.random() * 9).toFixed(1) + "s;--del:" + (-Math.random() * 12).toFixed(1) + "s;--dx:" + Math.round(Math.random() * 90 - 45) + "px;--dy:" + Math.round(-30 - Math.random() * 70) + "px";
    box.append(f);
  }
}
function burst(el) {
  try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < 12; i++) {
    const s = document.createElement("i"); s.className = "spark";
    const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70;
    s.style.cssText = "left:" + (cx - 3) + "px;top:" + (cy - 3) + "px;--sx:" + (Math.cos(a) * d).toFixed(0) + "px;--sy:" + (Math.sin(a) * d - 20).toFixed(0) + "px;animation-delay:" + (Math.random() * .08).toFixed(2) + "s";
    document.body.append(s); setTimeout(() => s.remove(), 1000);
  }
}
flies();

(async () => {
  try { S.api = DEMO ? demoApi() : await supabaseApi(); }
  catch (e) { S.error = "Не удалось подключиться к базе. Проверь интернет."; S.api = demoApi(); }
  await refresh();
  // если в этом месяце игры уже закончились, а в следующем есть — показать следующий
  const t = todayIso();
  if (!monthGames().some(g => g.date >= t)) {
    const nx = new Date(S.y, S.m + 1, 1), pre = nx.getFullYear() + "-" + pad(nx.getMonth() + 1) + "-";
    if (S.games.some(g => g.date.startsWith(pre))) { S.y = nx.getFullYear(); S.m = nx.getMonth(); render(); }
  }
  setInterval(() => { if (document.visibilityState === "visible" && !document.querySelector(".ov")) refresh(true); }, 20000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refresh(true); });
})();
})();
