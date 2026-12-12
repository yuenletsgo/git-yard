// The card itself: data + options → HTML. Used by the worker (the iframe) and by the configurator (its preview),
// so both always look the same.

export const USERNAME = { github: /^[a-z\d][a-z\d-]{0,38}$/i, gitlab: /^[a-z\d_][\w.-]{0,254}$/i };
export const BRAND = { github: "#2da44e", gitlab: "#fc6d26" };

/** Everything that can be switched on or off: [key, label, shown by default]. */
export const PARTS = [
  ["avatar", "Photo", true],
  ["name", "Name", true],
  ["handle", "Handle", true],
  ["bio", "Bio", false],
  ["location", "Location", false],
  ["followers", "Followers", true],
  ["following", "Following", false],
  ["stars", "Stars", true],
  ["repos", "Repositories", true],
  ["streak", "Longest streak", false],
  ["calendar", "Calendar", true],
  ["months", "Months", true],
  ["weekdays", "Weekdays", true],
  ["total", "Total", true],
  ["legend", "Legend", true],
  ["background", "Background", true],
];

/** Number options: [key, label, default, min, max]. */
export const SIZES = [
  ["size", "Square size", 11, 6, 20],
  ["gap", "Spacing", 3, 0, 8],
  ["radius", "Roundness", 2, 0, 10],
  ["font", "Text size", 13, 10, 20],
];

const defaultShow = PARTS.filter((p) => p[2]).map((p) => p[0]);

/** Address settings → options. Anything missing or invalid becomes its default. */
export function parseOptions(params) {
  const year = Number(params.get("year"));
  const options = {
    show: new Set(params.has("show") ? params.get("show").split(",").filter((k) => PARTS.some((p) => p[0] === k)) : defaultShow),
    year: Number.isInteger(year) && year >= 2005 && year <= new Date().getUTCFullYear() ? year : null, // null = last 12 months
    theme: ["light", "dark"].includes(params.get("theme")) ? params.get("theme") : "auto",
    color: /^[\da-f]{6}$/i.test(params.get("color") ?? "") ? `#${params.get("color").toLowerCase()}` : null, // null = the site's own colour
    start: params.get("start") === "mon" ? "mon" : "sun",
  };
  for (const [key, , def, min, max] of SIZES) {
    const n = Number(params.get(key) || NaN);
    options[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
  }
  return options;
}

/** Options → address settings, leaving out everything that's still the default. */
export function toQuery(options) {
  const q = [];
  const show = PARTS.map((p) => p[0]).filter((k) => options.show.has(k));
  if (show.join() !== defaultShow.join()) q.push(`show=${show.join()}`);
  if (options.year) q.push(`year=${options.year}`);
  if (options.theme !== "auto") q.push(`theme=${options.theme}`);
  if (options.color) q.push(`color=${options.color.slice(1)}`);
  if (options.start !== "sun") q.push(`start=${options.start}`);
  for (const [key, , def] of SIZES) if (options[key] !== def) q.push(`${key}=${options[key]}`);
  return q.length ? `?${q.join("&")}` : "";
}

/** "https://github.com/someone/repo", "gitlab.com/someone", "@someone" or "someone" → { source, user }, or null. */
export function parseTarget(text) {
  const [, host, name] = text.match(/(github|gitlab)\.com\/(?:users\/)?@?([\w.-]+)/i) ?? [, "github", text.trim().replace(/^@/, "")];
  const source = host.toLowerCase();
  return USERNAME[source].test(name) ? { source, user: name } : null;
}

export function longestStreak(days) {
  let best = 0, run = 0;
  for (const d of days) best = Math.max(best, (run = d.count ? run + 1 : 0));
  return best;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en");
const plural = (n, one, many = `${one}s`) => (n === 1 ? one : many);
// Made once, not per day: creating these is slow, and Cloudflare's free plan allows 10 ms of work per card.
const monthName = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

function calendar(days, options) {
  const { show } = options;
  const first = options.start === "mon" ? 1 : 0;
  const row = (date) => (new Date(date).getUTCDay() - first + 7) % 7;

  const weeks = [];
  for (const d of days) {
    if (!weeks.length || row(d.date) === 0) weeks.push([]);
    weeks.at(-1).push(d);
  }
  // A month is named above the first week that starts in it, if there's room before the next name or the edge.
  const month = weeks.map((w) => w[0].date.slice(0, 7));
  const named = month.flatMap((m, i) => (m === month[i - 1] ? [] : [i]));
  const labels = new Set(named.filter((i, n) => (named[n + 1] ?? weeks.length) - i > 2));

  const column = (week, i) =>
    `<div class="week">${show.has("months") ? `<span class="month">${labels.has(i) ? monthName.format(new Date(week[0].date)) : ""}</span>` : ""}${week
      .map(
        (d, n) =>
          `<i data-l="${d.level}"${n === 0 && i === 0 ? ` style="margin-top:calc(${row(d.date)}*(var(--cell) + var(--gap)))"` : ""} title="${d.count ? full.format(d.count) : "No"} ${plural(d.count, "contribution")} on ${longDate.format(new Date(d.date))}"></i>`,
      )
      .join("")}</div>`;

  const weekdays = Array.from({ length: 7 }, (_, r) => ["", "Mon", "", "Wed", "", "Fri", ""][(r + first) % 7]);
  // Newest week first, laid out right to left: weeks that don't fit wrap onto a hidden line, so a narrow card
  // keeps the most recent ones, whole.
  return `<div class="calendar" style="--weeks:${weeks.length}">${
    show.has("weekdays") ? `<div class="weekdays">${show.has("months") ? `<span class="month"></span>` : ""}${weekdays.map((d) => `<span>${d}</span>`).join("")}</div>` : ""
  }<div class="weeks" role="img" aria-label="Contribution calendar">${weeks.map(column).reverse().join("")}</div></div>`;
}

function body(data, options) {
  const { show } = options;
  const on = (key) => show.has(key) && data[key] != null && data[key] !== "";
  const link = (html, cls) => `<a class="${cls}" href="${esc(data.url)}" target="_blank" rel="noopener">${html}</a>`;

  const title = show.has("name") ? link(esc(data.name || data.user), "name") : "";
  const handle = show.has("handle") ? link(esc(`${data.source}.com/${data.user}`), "muted") : "";
  const avatar = show.has("avatar") ? `<img src="${esc(data.avatar)}" alt="" width="44" height="44">` : "";

  const stat = (n, one, many) => `<span><b>${short.format(n)}</b> ${plural(n, one, many)}</span>`;
  const streak = longestStreak(data.days);
  const stats = [
    on("followers") && stat(data.followers, "follower"),
    on("following") && stat(data.following, "following", "following"),
    on("stars") && stat(data.stars, "star"),
    on("repos") && stat(data.repos, data.source === "gitlab" ? "project" : "repository", data.source === "gitlab" ? "projects" : "repositories"),
    show.has("streak") && `<span>Longest streak <b>${streak}</b> ${plural(streak, "day")}</span>`,
  ].filter(Boolean);

  const total = data.days.reduce((n, d) => n + d.count, 0);
  const foot = [
    show.has("total") && `<span><b>${full.format(total)}</b> ${plural(total, "contribution")} ${options.year && data.source === "github" ? `in ${options.year}` : "in the last year"}</span>`,
    show.has("legend") && show.has("calendar") && `<span class="legend">Less ${[0, 1, 2, 3, 4].map((l) => `<i data-l="${l}"></i>`).join("")} More</span>`,
  ].filter(Boolean);

  return [
    (avatar || title || handle) && `<header>${avatar}<div>${title}${handle}</div></header>`,
    on("bio") && `<p>${esc(data.bio)}</p>`,
    on("location") && `<p class="muted">${esc(data.location)}</p>`,
    stats.length && `<div class="row muted">${stats.join("")}</div>`,
    show.has("calendar") && calendar(data.days, options),
    foot.length && `<div class="row foot muted">${foot.join("")}</div>`,
  ]
    .filter(Boolean)
    .join("");
}

/** The card's HTML with its own styles. `error` replaces the content with a message. */
export function renderCard(data, options, error) {
  const scheme = options.theme === "auto" ? "light dark" : options.theme;
  const color = options.color ?? BRAND[data?.source] ?? BRAND.github;
  const labelled = options.show.has("weekdays");
  // The default size shrinks (to 8px) to fit more weeks in; a size someone picked stays exactly that.
  const smallest = options.size === SIZES[0][2] ? 8 : options.size;
  return `<style>
.card, .card * { box-sizing: border-box; margin: 0; }
.card {
  --bg: light-dark(#ffffff, #0d1117); --text: light-dark(#1f2328, #f0f6fc); --muted: light-dark(#59636e, #9198a1);
  --empty: light-dark(#eff2f5, #1c222b); --accent: ${color}; --gap: ${options.gap}px;
  color-scheme: ${scheme}; container-type: inline-size; display: grid; gap: 12px; padding: 16px; width: 100%;
  color: var(--text); ${options.show.has("background") ? "background: var(--bg);" : ""}
  font: ${options.font}px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; overflow-wrap: anywhere;
}
.card a { color: inherit; text-decoration: none; display: block; }
.card a:hover { text-decoration: underline; }
.card a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 2px; }
.card header { display: flex; align-items: center; gap: 12px; }
.card header > div { min-width: 0; }
.card img { border-radius: 50%; flex: none; background: var(--empty); }
.card .name { font-size: 1.25em; font-weight: 600; line-height: 1.25; }
.card .muted { color: var(--muted); }
.card b { color: var(--text); font-weight: 600; font-variant-numeric: tabular-nums; }
.card .row { display: flex; flex-wrap: wrap; gap: 4px 16px; }
.card .foot { justify-content: space-between; }
.card i { display: block; width: var(--cell); height: var(--cell); border-radius: ${options.radius}px; background: var(--empty); flex: none; }
.card i[data-l="1"] { background: color-mix(in srgb, var(--accent) 35%, var(--empty)); }
.card i[data-l="2"] { background: color-mix(in srgb, var(--accent) 60%, var(--empty)); }
.card i[data-l="3"] { background: color-mix(in srgb, var(--accent) 80%, var(--empty)); }
.card i[data-l="4"] { background: var(--accent); }
.card .calendar, .card .legend {
  --side: ${labelled ? "2.6em" : "0px"};
  --cell: clamp(${smallest}px, (100cqi - var(--side)) / var(--weeks, 1) - var(--gap), ${options.size}px);
}
.card .calendar { display: flex; font-size: .85em; line-height: 1; color: var(--muted); }
.card .weekdays, .card .week { display: flex; flex-direction: column; gap: var(--gap); flex: none; }
.card .weekdays { width: var(--side); }
.card .weekdays span:not(.month) { height: var(--cell); display: flex; align-items: center; white-space: nowrap; }
.card .month { height: 1.2em; white-space: nowrap; width: 0; }
.card .weeks {
  display: flex; flex-flow: row-reverse wrap; align-content: flex-start; gap: 60px var(--gap); min-width: 0; overflow: hidden;
  height: calc(7 * var(--cell) + 6 * var(--gap)${options.show.has("months") ? " + 1.2em + var(--gap)" : ""});
}
.card .week { width: var(--cell); }
.card .legend { --cell: ${Math.min(options.size, 12)}px; display: flex; align-items: center; gap: max(2px, var(--gap)); margin-left: auto; }
</style>${error ? `<p class="muted">${esc(error)}</p>` : body(data, options)}`;
}

/** A whole page holding one card: what the iframe loads. */
export function renderPage(data, options, error) {
  const scheme = options.theme === "auto" ? "light dark" : options.theme;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(error ?? `${data.name || data.user}'s contributions`)}</title>
<style>:root { color-scheme: ${scheme}; ${options.show.has("background") ? "background: light-dark(#ffffff, #0d1117);" : ""} }
body { margin: 0; min-height: 100vh; display: grid; align-items: center; }</style></head>
<body><div class="card">${renderCard(data, options, error)}</div><script type="module" src="/embed.js"></script></body></html>`;
}
