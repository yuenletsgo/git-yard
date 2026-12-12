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

const paint = CSS.supports(MODERN) ? oklch : (hex, alpha = 1) => hex + Math.round(alpha * 255).toString(16).padStart(2, "0"); // OKLCH, or hex for older browsers
const NAMES = { github: "GitHub", gitlab: "GitLab" };

// This page's address holds the profile and every setting (?user=github/name&theme=dark…), so a reload keeps them.
const params = new URLSearchParams(location.search);
const linked = parseTarget((params.get("user") ?? "").replace(/^(github|gitlab)\//, "$1.com/"));
let options = parseOptions(params);
let frame = ["680", ""].includes(params.get("frame")) ? params.get("frame") : "448"; // the embed's width in pixels, "" = all the space there is
let site = linked?.source ?? "github";
let user = linked?.user ?? "";
let data = null; // the profile on screen; null = the start screen, or nobody by that name
let shown = false; // has any card been on screen yet
let loaded = options.period; // the period `data` was loaded for
let latest = 0; // which request the page is waiting for: a slow older one must not win

// Draw into a shadow root, so this page's styles and the card's can't touch each other.
const shadow = $("preview").attachShadow({ mode: "open" });
shadow.innerHTML = `<div class="card"></div>`;
const card = shadow.firstChild;

const check = `<svg aria-hidden="true"><use href="#check"/></svg>`;
for (const el of document.querySelectorAll("[data-icon]")) el.innerHTML = ICON[el.dataset.icon];
$("parts").innerHTML = SWITCHES.map(([key, label]) => `<button type="button" value="${key}"><span class="tick">${check}</span>${label}</button>`).join("");
$("palettes").innerHTML = PALETTES.map(([name, color, tones]) => `<button type="button" value="${color}"><span class="tones">${[...tones, color].map((t) => `<i style="background:${paint(t)}"></i>`).join("")}</span>${name}${check}</button>`).join("");
$("sizes").innerHTML = SIZES.map(([key, label, , min, max, step]) => `<div class="range-row"><label for="${key}">${label}</label><input type="range" id="${key}" name="${key}" min="${min}" max="${max}" step="${step}"><output for="${key}"></output></div>`).join("");
const sizeText = { size: (v) => (v === 1 ? "Fit" : `${v}×`), radius: (v) => `${v * 10}%` };

// The page's background garden: one tile with every square, then a few with scattered ones that fade in and out.
// Each tile repeats at its own size and speed, so no pattern shows.
const tile = (cols, rows, share) => {
  const squares = Array.from({ length: cols * rows }, (_, i) => (Math.random() < share ? `<rect x="${(i % cols) * 18 + 2}" y="${Math.floor(i / cols) * 18 + 2}" width="14" height="14" rx="3"/>` : ""));
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * 18}" height="${rows * 18}">${squares.join("")}</svg>`)}")`;
};
$("garden").innerHTML = [[1, 1, 1], [37, 29, 0.06], [31, 23, 0.06], [41, 19, 0.06], [29, 31, 0.06]]
  .map(([cols, rows, share], i) => `<i style='--tile:${tile(cols, rows, share)};animation-duration:${10 + i * 3}s;animation-delay:${i * -5}s'></i>`)
  .join("");

form.elements.font.innerHTML = FONTS.map(([key, label]) => `<option value="${key}">${label}</option>`).join("");

const press = (box, on) => { for (const b of $(box).querySelectorAll("button")) b.setAttribute("aria-pressed", on(b.value)); };
const cardUrl = () => `${location.origin}/embed/${data.source}/${data.user}${toQuery(options)}`;

/** Makes the whole page match the settings and the profile. */
function draw() {
  press("site", (v) => v === site);
  document.querySelector("[data-site]").textContent = NAMES[site];
  press("parts", (v) => options.show.has(v));
  for (const b of $("parts").children) {
    b.disabled = !!data && b.value in data && data[b.value] == null; // GitLab keeps followers private, or there's no bio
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
  page.setProperty("--on-color", paint(toLch(options.color)[0] > 0.75 ? "#1f2328" : "#ffffff")); // readable on pale colours
  press("platform", (v) => v === site);
  $("whoUser").textContent = user;
  if (!data) return;
  const settings = [toQuery(options).slice(1), frame !== "448" && `frame=${frame}`].filter(Boolean).join("&");
  history.replaceState(null, "", `?user=${data.source}/${data.user}${settings && `&${settings}`}`);
  $("preview").style.width = frame ? `${frame}px` : "100%";
  card.innerHTML = renderCard(data, options);
  writeCode();
}

function writeCode() {
  if (!data) return;
  // On a small screen the preview is narrower than the embed will be, so measure at the real width.
  $("preview").style.maxWidth = frame ? "none" : "";
  const height = Math.ceil(card.getBoundingClientRect().height);
  $("preview").style.maxWidth = "";
  $("code").textContent = `<iframe src="${cardUrl().replace(/&/g, "&amp;")}" title="${data.user}'s contributions" width="${frame || "100%"}" height="${height}" style="border:0;max-width:100%;color-scheme:light" loading="lazy"></iframe>`;
}
new ResizeObserver(writeCode).observe(card); // the code's height follows the preview's

function showPeriods() {
  const now = new Date().getFullYear();
  // GitLab only gives the last 12 months, so past years are for GitHub.
  const years = data?.source === "github" ? Array.from({ length: now - (data.since ?? now) }, (_, i) => String(now - 1 - i)) : [];
  if (Number(options.period) && !years.includes(options.period)) options.period = "12m";
  form.elements.period.innerHTML = `<option value="12m">Last 12 months</option><option value="year">This year</option><option value="6m">Last 6 months</option>${years.map((y) => `<option>${y}</option>`).join("")}`;
}

/** Moves between the start screen and the whole page. */
function showStart(on) {
  const page = document.documentElement.classList;
  if (page.contains("empty") === on) return;
  const change = () => {
    page.toggle("empty", on);
    if (on && matchMedia("(hover: hover)").matches) $("handle").focus(); // on phones this would pop the keyboard up
  };
  document.startViewTransition ? document.startViewTransition(change) : change();
}

function setStatus(text, live = false) {
  $("status").textContent = text;
  $("status").classList.toggle("live", live);
}

/** Shows a message where the card would be; no message = the card is back. */
function showMissing(message = "") {
  $("missing").querySelector("p").textContent = message;
  $("missing").parentElement.classList.toggle("missing", !!message);
  for (const b of COPIES) b.disabled = !!message;
  if (message) $("code").textContent = "";
}

/** Loads `user` on `site` and shows the card. */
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
      options.period = loaded; // a year that didn't load: keep showing what's there
      setStatus(answer.error);
    } else {
      data = null;
      setStatus("");
      showMissing(answer.error);
      if (!shown) showStart(true); // a link to someone who isn't there
    }
    return draw();
  }
  if (started) history.pushState(null, "", location.href); // so Back returns to the start screen
  data = answer;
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

// --- Start screen: a handle, or a pasted github.com / gitlab.com link ---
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
// The same handle on the other site.
$("platform").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button || button.value === site) return;
  site = button.value;
  press("platform", (v) => v === site);
  load();
});
// Starting over keeps the styling you chose.
$("home").addEventListener("click", (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  latest++;
  if (!document.documentElement.classList.contains("empty")) history.pushState(null, "", "/");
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
$("reset").addEventListener("click", () => {
  const hadYear = Number(options.period);
  options = parseOptions(new URLSearchParams());
  frame = "448";
  if (hadYear) load();
  else draw();
});

// --- Page theme: Light, Dark or the device's own ---
const showTheme = () => press("pageTheme", (v) => v === document.documentElement.style.colorScheme);
$("pageTheme").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  setTheme(button.value); // in index.html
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
if (!linked) showPeriods();
draw();
if (linked) {
  $("handle").value = linked.user;
  load();
} else {
  document.documentElement.classList.add("empty"); // an address with a broken ?user=
  if (matchMedia("(hover: hover)").matches) $("handle").focus();
}
