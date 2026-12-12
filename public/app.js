import { FONTS, ICON, MODERN, PARTS, SIZES, oklch, parseOptions, parseTarget, renderCard, toLch, toQuery } from "./card.js";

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

const paint = CSS.supports(MODERN) ? oklch : (hex, alpha = 1) => hex + Math.round(alpha * 255).toString(16).padStart(2, "0");
const NAMES = { github: "GitHub", gitlab: "GitLab" };

// The URL holds the profile and every setting (?user=github/name&theme=dark…), so reloading or sharing keeps them.
const params = new URLSearchParams(location.search);
const linked = parseTarget((params.get("user") ?? "").replace(/^(github|gitlab)\//, "$1.com/"));
let options = parseOptions(params);
let frame = ["680", ""].includes(params.get("frame")) ? params.get("frame") : "448"; // embed width in pixels, "" = full width
let site = linked?.source ?? "github";
let user = linked?.user ?? "";
let data = null; // null on the start screen and when the profile wasn't found
let shown = false;
let loaded = options.period; // the period `data` belongs to
let latest = 0; // the newest request; answers to older ones are ignored

// Analytics counts every history.replaceState() as a page view, so a slider would add dozens. The prototype's isn't watched.
const setUrl = (method, url) => History.prototype[method].call(history, null, "", url);
const track = (event) => window.gtag?.("event", event, { platform: data.source });

// A shadow root keeps the page's styles and the card's apart.
const shadow = $("preview").attachShadow({ mode: "open" });
shadow.innerHTML = `<div class="card"></div>`;
const card = shadow.firstChild;

const check = `<svg aria-hidden="true"><use href="#check"/></svg>`;
for (const el of document.querySelectorAll("[data-icon]")) el.innerHTML = ICON[el.dataset.icon];
$("parts").innerHTML = SWITCHES.map(([key, label]) => `<button type="button" value="${key}"><span class="tick">${check}</span>${label}</button>`).join("");
$("palettes").innerHTML = PALETTES.map(([name, color, tones]) => `<button type="button" value="${color}"><span class="tones">${[...tones, color].map((t) => `<i style="background:${paint(t)}"></i>`).join("")}</span>${name}${check}</button>`).join("");
$("sizes").innerHTML = SIZES.map(([key, label, , min, max, step]) => `<div class="range-row"><label for="${key}">${label}</label><input type="range" id="${key}" name="${key}" min="${min}" max="${max}" step="${step}"><output for="${key}"></output></div>`).join("");
const sizeText = { size: (v) => (v === 1 ? "Fit" : `${v}×`), radius: (v) => `${v * 10}%` };

// Background garden: a full grid, plus layers of scattered squares that fade in and out.
// Every layer has its own size, so the repetition doesn't show, and its own turn, so some squares are always lit.
const tile = (cols, rows, share) => {
  const squares = Array.from({ length: cols * rows }, (_, i) => (Math.random() < share ? `<rect x="${(i % cols) * 18 + 2}" y="${Math.floor(i / cols) * 18 + 2}" width="14" height="14" rx="3"/>` : ""));
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * 18}" height="${rows * 18}">${squares.join("")}</svg>`)}")`;
};
$("garden").innerHTML = [[1, 1, 1], [37, 29, 0.05], [31, 23, 0.05], [41, 19, 0.05], [29, 31, 0.05], [43, 27, 0.05], [33, 35, 0.05]]
  .map(([cols, rows, share], i) => `<i style='--tile:${tile(cols, rows, share)};--turn:${i / 6}'></i>`)
  .join("");

form.elements.font.innerHTML = FONTS.map(([key, label]) => `<option value="${key}">${label}</option>`).join("");

const press = (box, on) => { for (const b of $(box).querySelectorAll("button")) b.setAttribute("aria-pressed", on(b.value)); };
const cardUrl = () => `${location.origin}/embed/${data.source}/${data.user}${toQuery(options)}`;

function draw() {
  press("site", (v) => v === site);
  document.querySelector("[data-site]").textContent = NAMES[site];
  press("parts", (v) => options.show.has(v));
  for (const b of $("parts").children) {
    b.disabled = !!data && b.value in data && data[b.value] == null;
    b.title = b.disabled ? "Not available for this profile" : "";
  }
  press("palettes", (v) => v === options.color);
  press("frame", (v) => v === frame);
  for (const key of ["font", "theme", "period", "start", "color"]) form.elements[key].value = options[key];
  for (const [key] of SIZES) {
    form.elements[key].value = options[key];
    form.elements[key].nextElementSibling.value = sizeText[key]?.(options[key]) ?? `${options[key]}px`;
  }
  $("hex").value = options.color;
  const page = document.documentElement.style;
  page.setProperty("--user-color", paint(options.color));
  page.setProperty("--user-glow", paint(options.color, 0.48));
  page.setProperty("--on-color", paint(toLch(options.color)[0] > 0.75 ? "#1f2328" : "#ffffff"));
  press("platform", (v) => v === site);
  $("whoUser").textContent = user;
  if (!data) return;
  const settings = [toQuery(options).slice(1), frame !== "448" && `frame=${frame}`].filter(Boolean).join("&");
  setUrl("replaceState", `?user=${data.source}/${data.user}${settings && `&${settings}`}`);
  $("preview").style.width = frame ? `${frame}px` : "100%";
  card.innerHTML = renderCard(data, options);
  writeCode();
}

function writeCode() {
  if (!data) return;
  // On small screens the preview is narrower than the embed, so measure the height at the embed's width.
  $("preview").style.maxWidth = frame ? "none" : "";
  const height = Math.ceil(card.getBoundingClientRect().height);
  $("preview").style.maxWidth = "";
  $("code").textContent = `<iframe src="${cardUrl().replace(/&/g, "&amp;")}" title="${data.user}'s contributions" width="${frame || "100%"}" height="${height}" style="border:0;max-width:100%;color-scheme:light" loading="lazy"></iframe>`;
}
new ResizeObserver(writeCode).observe(card);

function showPeriods() {
  const now = new Date().getFullYear();
  // GitLab only provides the last 12 months.
  const years = data?.source === "github" ? Array.from({ length: now - (data.since ?? now) }, (_, i) => String(now - 1 - i)) : [];
  if (Number(options.period) && !years.includes(options.period)) options.period = "12m";
  form.elements.period.innerHTML = `<option value="12m">Last 12 months</option><option value="year">This year</option><option value="6m">Last 6 months</option>${years.map((y) => `<option>${y}</option>`).join("")}`;
}

function showStart(on) {
  const page = document.documentElement.classList;
  if (page.contains("empty") === on) return;
  const change = () => {
    page.toggle("empty", on);
    if (on && matchMedia("(hover: hover)").matches) $("handle").focus(); // would open the keyboard on phones
  };
  document.startViewTransition ? document.startViewTransition(change) : change();
}

function setStatus(text, live = false) {
  $("status").textContent = text;
  $("status").classList.toggle("live", live);
}

/** Shows a message in place of the card, or the card again if there's no message. */
function showMissing(message = "") {
  $("missing").querySelector("p").textContent = message;
  $("missing").parentElement.classList.toggle("missing", !!message);
  for (const b of COPIES) b.disabled = !!message;
  if (message) $("code").textContent = "";
}

async function load() {
  const mine = ++latest;
  $("message").textContent = "Loading…";
  setStatus("Loading…");
  const year = Number(options.period) && site === "github" ? `?period=${options.period}` : "";
  const answer = await fetch(`/api/${site}/${encodeURIComponent(user)}${year}`).then((r) => r.json()).catch(() => ({ error: "Couldn't connect. Try again." }));
  if (mine !== latest) return;
  const started = document.documentElement.classList.contains("empty");
  if (answer.error) {
    $("message").textContent = answer.error;
    if (data && data.source === site && data.user.toLowerCase() === user.toLowerCase()) {
      options.period = loaded; // keep the card that's already showing
      setStatus(answer.error);
    } else {
      data = null;
      setStatus("");
      showMissing(answer.error);
      if (!shown) showStart(true);
    }
    return draw();
  }
  if (started) setUrl("pushState", location.href); // lets Back return to the start screen
  const isNew = data?.source !== answer.source || data.user !== answer.user;
  data = answer;
  if (isNew) track("open_card");
  user = data.user;
  shown = true;
  $("message").textContent = "";
  setStatus(answer.partial ? "Some numbers are missing, try again later" : "Live", !answer.partial);
  showMissing();
  showPeriods();
  loaded = options.period;
  draw();
  showStart(false);
}

$("account").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("handle").value;
  if (!text.trim()) return $("handle").focus();
  const found = parseTarget(text, site);
  if (!found) return void ($("message").textContent = `That isn't a valid ${NAMES[site]} handle`);
  ({ source: site, user } = found);
  $("handle").value = user;
  $("handle").blur();
  draw();
  load();
});
$("site").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  site = button.value;
  $("message").textContent = "";
  draw();
});
$("platform").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button || button.value === site) return;
  site = button.value;
  press("platform", (v) => v === site);
  load();
});
$("home").addEventListener("click", (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  latest++;
  if (!document.documentElement.classList.contains("empty")) setUrl("pushState", "/");
  data = null;
  shown = false;
  $("handle").value = "";
  $("message").textContent = "";
  draw();
  showStart(true);
});
addEventListener("popstate", () => location.reload());

$("frame").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (button) { frame = button.value; draw(); }
});

form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("input", (e) => {
  const { name, value, type } = e.target;
  if (!name) return; // the hex field is handled on blur
  const before = options.period;
  options[name] = type === "range" ? Number(value) : value;
  if (name === "period" && (Number(value) || Number(before))) load(); // past years are loaded separately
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
$("reset").addEventListener("click", () => {
  const hadYear = Number(options.period);
  options = parseOptions(new URLSearchParams());
  frame = "448";
  if (hadYear) load();
  else draw();
});

const showTheme = () => press("pageTheme", (v) => v === document.documentElement.style.colorScheme);
$("pageTheme").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  setTheme(button.value); // defined in index.html
  try { localStorage.theme = button.value; } catch {}
  showTheme();
});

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
      // The clipboard is blocked: select the text for a manual copy.
      $("code").textContent = text;
      getSelection().selectAllChildren($("code"));
      copied = document.execCommand("copy");
      if (copied) getSelection().removeAllRanges();
    }
    if (copied) track(button.dataset.copy === "code" ? "copy_embed" : "copy_link");
    label.textContent = copied ? "Copied!" : "Press ⌘/Ctrl+C";
    icon.setAttribute("href", copied ? "#check" : "#copy");
    button.classList.add("copied");
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = idle; icon.setAttribute("href", "#copy"); button.classList.remove("copied"); }, 1400);
  });
}

let seen;
try { seen = localStorage.cookies; } catch {}
// Kartoffel wears his Christmas tree from December 1 through New Year's Day, every year, by the visitor's own clock.
const today = new Date();
$("cat").classList.toggle("xmas", today.getMonth() === 11 || (today.getMonth() === 0 && today.getDate() === 1));
$("cookies").hidden = !!seen;
$("cookiesOk").addEventListener("click", () => {
  $("cookies").hidden = true;
  try { localStorage.cookies = "ok"; } catch {}
});
// Kartoffel kneads twice as fast while he's lifted, however that came about (mouse, keyboard or tap).
$("cat").addEventListener("transitionrun", () => {
  const rate = $("cat").matches(":hover, :focus-visible, .hi") ? 2 : 1;
  for (const a of $("cat").firstElementChild.getAnimations()) if (a.animationName === "knead") a.updatePlaybackRate(rate);
});
// Touch screens can't hover: the first tap shows the bubble, the next one opens the link.
$("cat").addEventListener("click", (e) => {
  if (matchMedia("(hover: hover)").matches || $("cat").classList.contains("hi")) return;
  e.preventDefault();
  $("cat").classList.add("hi");
});
addEventListener("click", (e) => { if (!$("cat").contains(e.target)) $("cat").classList.remove("hi"); });

showTheme();
if (!linked) showPeriods();
draw();
if (linked) {
  $("handle").value = linked.user;
  load();
} else {
  document.documentElement.classList.add("empty");
  if (matchMedia("(hover: hover)").matches) $("handle").focus();
}
