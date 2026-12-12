import { FONTS, ICON, PARTS, SIZES, parseOptions, parseTarget, renderCard, toQuery } from "./card.js";

const $ = (id) => document.getElementById(id);
const form = $("settings");
const COPIES = document.querySelectorAll("[data-copy]");
const PALETTES = [
  ["Matcha", "#2da44e", ["#c9f2d4", "#78d891", "#45bd68"]],
  ["Lilac", "#8957e5", ["#eadfff", "#c4a7fa", "#a475ef"]],
  ["Berry", "#e25587", ["#ffdce9", "#f5a4c0", "#ec78a1"]],
  ["Lagoon", "#009c95", ["#c7f4ef", "#69d8ce", "#24bdb5"]],
];
const SWITCHES = PARTS.filter(([key]) => key !== "calendar");

// This page's address holds the profile and every setting (?user=github/name&theme=dark…), so a reload keeps them.
const params = new URLSearchParams(location.search);
let options = parseOptions(params);
let target = parseTarget((params.get("user") ?? "").replace(/^(github|gitlab)\//, "$1.com/")) ?? { source: "github", user: "" }; // no user = the start screen
let data = null;
let latest = 0; // which request the page is waiting for: a slow older one must not win

// Draw into a shadow root, so this page's styles and the card's can't touch each other.
const shadow = $("preview").attachShadow({ mode: "open" });
shadow.innerHTML = `<div class="card"></div>`;
const card = shadow.firstChild;

const check = `<svg aria-hidden="true"><use href="#check"/></svg>`;
for (const el of document.querySelectorAll("[data-icon]")) el.innerHTML = ICON[el.dataset.icon];
$("parts").innerHTML = SWITCHES.map(([key, label]) => `<button type="button" value="${key}"><span class="tick">${check}</span>${label}</button>`).join("");
$("palettes").innerHTML = PALETTES.map(([name, color, tones]) => `<button type="button" value="${color}"><span class="tones">${[...tones, color].map((t) => `<i style="background:${t}"></i>`).join("")}</span>${name}${check}</button>`).join("");
$("sizes").innerHTML = SIZES.map(([key, label, , min, max]) => `<div class="range-row"><label for="${key}">${label}</label><input type="range" id="${key}" name="${key}" min="${min}" max="${max}"><output for="${key}"></output></div>`).join("");
form.elements.font.innerHTML = FONTS.map(([key, label]) => `<option value="${key}">${label}</option>`).join("");

const press = (box, on) => { for (const b of $(box).querySelectorAll("button")) b.setAttribute("aria-pressed", on(b.value)); };
const cardUrl = () => `${location.origin}/embed/${data.source}/${data.user}${toQuery(options)}`;

/** Makes the whole page match `target`, `options` and `data`. */
function draw() {
  press("site", (v) => v === target.source);
  press("parts", (v) => options.show.has(v));
  for (const b of $("parts").children) {
    b.disabled = !!data && b.value in data && data[b.value] == null; // GitLab keeps followers private, or there's no bio
    b.title = b.disabled ? "Not available for this profile" : "";
  }
  press("palettes", (v) => v === options.color);
  for (const key of ["font", "theme", "period", "start", "color"]) form.elements[key].value = options[key];
  for (const [key] of SIZES) {
    form.elements[key].value = options[key];
    form.elements[key].nextElementSibling.value = `${options[key]}px`;
  }
  press("fill", (v) => options.fill === !!v);
  form.elements.width.disabled = options.fill;
  $("hex").value = options.color;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(options.color.slice(i, i + 2), 16));
  document.documentElement.style.setProperty("--user-color", options.color);
  document.documentElement.style.setProperty("--on-color", r * 0.299 + g * 0.587 + b * 0.114 > 170 ? "#1f2328" : "#fff"); // readable on pale colours
  if (!target.user) return;
  $("profile").href = `https://${target.source}.com/${target.user}`;
  if (!data) return;
  history.replaceState(null, "", `?user=${target.source}/${target.user}${toQuery(options).replace("?", "&")}`);
  card.innerHTML = renderCard(data, options);
  writeCode();
}

function writeCode() {
  if (!data) return;
  $("code").textContent = `<iframe src="${cardUrl().replace(/&/g, "&amp;")}" title="${data.user}'s contributions" width="100%" height="${Math.ceil(card.getBoundingClientRect().height)}" style="border:0;color-scheme:light" loading="lazy"></iframe>`;
}
new ResizeObserver(writeCode).observe(card); // the code's height follows the preview's

function showPeriods() {
  const now = new Date().getFullYear();
  // GitLab only gives the last 12 months, so past years are for GitHub.
  const since = target.source === "github" ? (data?.since ?? now) : now;
  const years = Array.from({ length: now - since }, (_, i) => String(now - 1 - i));
  if ((data || target.source === "gitlab") && Number(options.period) && !years.includes(options.period)) options.period = "12m";
  form.elements.period.innerHTML = `<option value="12m">Last 12 months</option><option value="year">This year</option><option value="6m">Last 6 months</option>${years.map((y) => `<option>${y}</option>`).join("")}`;
}

const isStart = () => document.documentElement.classList.contains("empty");
/** Moves between the start screen and the whole page. */
function showStart(on) {
  if (isStart() === on) return;
  const change = () => document.documentElement.classList.toggle("empty", on);
  document.startViewTransition ? document.startViewTransition(change) : change();
}

function setStatus(text, live = false) {
  $("status").textContent = $("message").textContent = text;
  $("status").classList.toggle("live", live);
}

function fail(message) {
  latest++;
  data = null;
  card.innerHTML = renderCard(null, options, message);
  $("code").textContent = "";
  for (const b of COPIES) b.disabled = true;
  press("site", (v) => v === target.source);
  setStatus("Couldn't load");
  $("message").textContent = message;
}

async function load() {
  const mine = ++latest;
  const { source, user } = target;
  setStatus("Loading…");
  press("site", (v) => v === source);
  const year = Number(options.period) && source === "github" ? `?period=${options.period}` : "";
  const answer = await fetch(`/api/${source}/${encodeURIComponent(user)}${year}`).then((r) => r.json()).catch(() => ({ error: "Couldn't connect. Try again." }));
  if (mine !== latest) return;
  if (answer.error) fail(answer.error);
  else {
    data = answer;
    for (const b of COPIES) b.disabled = false;
    showStart(false);
    setStatus(answer.partial ? "Some numbers are missing, try again later" : "Live", !answer.partial);
  }
  showPeriods();
  draw();
}

// --- Who: a handle, or a pasted github.com / gitlab.com link ---
let typing;
function find() {
  clearTimeout(typing);
  const text = $("handle").value;
  if (!text.trim()) {
    latest++;
    data = null;
    target.user = "";
    setStatus("");
    history.replaceState(null, "", location.pathname);
    return showStart(true);
  }
  const found = parseTarget(text, target.source);
  if (!found) return fail(`That isn't a valid ${target.source === "gitlab" ? "GitLab" : "GitHub"} handle`);
  if (text !== found.user && /[/@\s]/.test(text)) $("handle").value = found.user;
  if (data && found.source === target.source && found.user === target.user) return;
  target = found;
  load();
}
$("handle").value = target.user;
$("handle").addEventListener("input", () => {
  clearTimeout(typing);
  if (!isStart()) typing = setTimeout(find, 700); // the start screen waits for Enter or the button
});
$("account").addEventListener("submit", (e) => { e.preventDefault(); find(); $("handle").blur(); });
$("site").addEventListener("click", (e) => {
  const source = e.target.closest("button")?.value;
  if (!source || source === target.source) return;
  target = { ...target, source };
  data = null;
  if (isStart()) press("site", (v) => v === source);
  else find();
});

// --- Settings ---
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("input", (e) => {
  const { name, value, type } = e.target;
  if (!name) return; // the hex field waits until you leave it
  const before = options.period;
  options[name] = type === "range" ? Number(value) : value;
  if (name === "period" && (Number(value) || Number(before))) load(); // a past year has its own data
  else draw();
});
$("hex").addEventListener("change", (e) => {
  const hex = e.target.value.trim().replace(/^#?/, "#").toLowerCase();
  if (/^#[\da-f]{6}$/.test(hex)) options.color = hex;
  draw();
});
$("hex").addEventListener("keydown", (e) => e.key === "Enter" && e.target.blur());
$("palettes").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (button) { options.color = button.value; draw(); }
});
$("parts").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  options.show[options.show.has(button.value) ? "delete" : "add"](button.value);
  draw();
});
$("fill").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (button) { options.fill = !!button.value; draw(); }
});
$("reset").addEventListener("click", () => {
  const hadYear = Number(options.period);
  options = parseOptions(new URLSearchParams());
  if (hadYear) load();
  else draw();
});

// --- Page theme: Light, Dark or the device's own ---
const root = document.documentElement.style;
const showTheme = () => press("pageTheme", (v) => v === (root.colorScheme || "light dark"));
$("pageTheme").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  root.colorScheme = button.value;
  try { localStorage.theme = button.value; } catch {}
  showTheme();
});

// --- Copy ---
for (const button of COPIES) {
  const [icon, label] = [button.querySelector("use"), button.querySelector("span")];
  const idle = label.textContent;
  let timer;
  button.addEventListener("click", async () => {
    const text = button.dataset.copy === "code" ? $("code").textContent : cardUrl();
    let copied = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard blocked: show the text selected, ready for a manual copy.
      $("code").textContent = text;
      getSelection().selectAllChildren($("code"));
      copied = document.execCommand("copy");
      if (copied) getSelection().removeAllRanges();
    }
    label.textContent = copied ? "Copied!" : "Press ⌘/Ctrl+C";
    icon.setAttribute("href", copied ? "#check" : "#copy");
    button.classList.add("copied");
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = idle; icon.setAttribute("href", "#copy"); button.classList.remove("copied"); }, 1400);
  });
}

showTheme();
showPeriods();
draw();
if (target.user) load();
else {
  document.documentElement.classList.add("empty");
  if (matchMedia("(hover: hover)").matches) $("handle").focus(); // on phones this would pop the keyboard up
}
