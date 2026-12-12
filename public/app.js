import { BRAND, PARTS, SIZES, parseOptions, parseTarget, renderCard, toQuery } from "./card.js";

const $ = (id) => document.getElementById(id);
const form = $("controls");
const COLORS = [["Green", "#2da44e"], ["Orange", "#fc6d26"], ["Blue", "#2f81f7"], ["Purple", "#8957e5"], ["Pink", "#db61a2"], ["Grey", "#7d8590"]];

// This page's address holds the profile and every setting (?user=github/name&theme=dark…), so a reload keeps them.
const params = new URLSearchParams(location.search);
let options = parseOptions(params);
let data = null;
let latest = 0; // which request the page is waiting for: a slow older one must not win

// Draw into a shadow root, so this page's styles and the card's can't touch each other.
const shadow = $("preview").attachShadow({ mode: "open" });
shadow.innerHTML = `<div class="card"></div>`;
const card = shadow.firstChild;

$("parts").innerHTML = PARTS.map(([key, label]) => `<label><input type="checkbox" name="show" value="${key}">${label}</label>`).join("");
$("sizes").innerHTML = SIZES.map(([key, label, , min, max]) => `<label class="line">${label} <input type="range" name="${key}" min="${min}" max="${max}"></label>`).join("");
$("swatches").insertAdjacentHTML("afterbegin", COLORS.map(([name, hex]) => `<button type="button" data-color="${hex}" style="background:${hex}" aria-label="${name}" title="${name}"></button>`).join(""));

const cardUrl = () => `${location.origin}/embed/${data.source}/${data.user}${toQuery(options)}`;

function showControls() {
  for (const box of form.elements.show) {
    box.checked = options.show.has(box.value);
    // Switched off when there's nothing to show: GitLab keeps followers private, or the profile has no bio.
    box.disabled = box.value in data && data[box.value] == null;
    box.parentElement.title = box.disabled ? "Not available for this profile" : "";
  }
  form.elements.theme.value = options.theme;
  form.elements.start.value = options.start;
  for (const [key] of SIZES) form.elements[key].value = options[key];

  const now = new Date().getFullYear();
  const since = data.since ?? now - 5;
  form.elements.year.innerHTML = `<option value="">Last 12 months</option>${Array.from({ length: now - since + 1 }, (_, i) => `<option>${now - i}</option>`).join("")}`;
  form.elements.year.value = options.year ?? "";
  $("yearLine").hidden = data.source === "gitlab"; // GitLab only gives the last 12 months
}

function draw() {
  card.innerHTML = renderCard(data, options);
  const color = options.color ?? BRAND[data.source];
  form.elements.color.value = color;
  for (const b of $("swatches").querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.color === color);

  const query = toQuery(options);
  history.replaceState(null, "", `?user=${data.source}/${data.user}${query.replace("?", "&")}`);
  $("open").href = cardUrl();
  writeCode();
}

function writeCode() {
  if (!data) return;
  // A fixed theme needs the same color-scheme on the iframe, or browsers paint a solid page behind a see-through card.
  const scheme = options.theme === "auto" ? "" : `;color-scheme:${options.theme}`;
  const height = Math.ceil(card.getBoundingClientRect().height);
  $("code").value = `<iframe src="${cardUrl().replace(/&/g, "&amp;")}" title="${data.user}'s contributions" width="100%" height="${height}" style="border:0;border-radius:12px${scheme}" loading="lazy"></iframe>`;
}
new ResizeObserver(writeCode).observe(card); // the code's height follows the width you drag the preview to

async function find(source, user) {
  const mine = ++latest;
  $("message").textContent = "Loading…";
  const year = options.year && source === "github" ? `?year=${options.year}` : "";
  const answer = await fetch(`/api/${source}/${encodeURIComponent(user)}${year}`).then((r) => r.json()).catch(() => ({ error: "Couldn't connect. Try again." }));
  if (mine !== latest) return;
  if (answer.error) return void ($("message").textContent = answer.error);
  $("message").textContent = answer.partial ? "Some numbers are missing because the request limit was reached. Try again in a few minutes." : "";
  data = answer;
  if (source === "gitlab") options.year = null;
  $("work").hidden = false;
  showControls();
  draw();
}

$("find").addEventListener("submit", (e) => {
  e.preventDefault();
  const target = parseTarget($("target").value);
  if (target) return find(target.source, target.user);
  latest++;
  $("message").textContent = "Paste a github.com or gitlab.com profile link, or a GitHub username.";
});

form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("input", (e) => {
  const { name, value } = e.target;
  if (name === "show") options.show[e.target.checked ? "add" : "delete"](value);
  else if (name === "year") {
    options.year = value ? Number(value) : null;
    return find(data.source, data.user);
  } else if (name === "theme" || name === "start" || name === "color") options[name] = value;
  else options[name] = Number(value);
  draw();
});
$("swatches").addEventListener("click", (e) => {
  if (!e.target.dataset.color) return;
  options.color = e.target.dataset.color === BRAND[data.source] ? null : e.target.dataset.color;
  draw();
});

document.querySelector(".actions").addEventListener("click", async (e) => {
  const what = e.target.dataset.copy;
  if (!what) return;
  const label = e.target.textContent;
  const text = what === "code" ? $("code").value : cardUrl();
  try {
    await navigator.clipboard.writeText(text);
    e.target.textContent = "Copied";
  } catch {
    $("code").value = text; // clipboard blocked: at least select it for ⌘C
    $("code").select();
    e.target.textContent = "Press ⌘C / Ctrl+C";
  }
  e.target.disabled = true;
  setTimeout(() => { e.target.textContent = label; e.target.disabled = false; }, 1500);
});

const start = parseTarget((params.get("user") ?? "").replace(/^(github|gitlab)\//, "$1.com/"));
if (start) {
  $("target").value = `https://${start.source}.com/${start.user}`;
  find(start.source, start.user);
}
