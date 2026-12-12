// The card itself: data + options → HTML. Used by the worker (the iframe) and by the configurator (its preview),
// so both always look the same.

export const USERNAME = { github: /^[a-z\d][a-z\d-]{0,38}$/i, gitlab: /^[a-z\d_][\w.-]{0,254}$/i };
export const ICON = {
  github: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.23c-3.22.7-3.9-1.37-3.9-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.78 1.2 1.78 1.2 1.04 1.77 2.71 1.26 3.38.96.1-.75.4-1.26.74-1.55-2.57-.3-5.27-1.29-5.27-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.16 1.18A10.9 10.9 0 0 1 12 6.13a11 11 0 0 1 2.88.38c2.19-1.49 3.15-1.18 3.15-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.41-2.71 5.39-5.29 5.68.42.36.79 1.06.79 2.14v3.26c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .7Z"/></svg>`,
  gitlab: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m22.64 14.05-1.3-4a.64.64 0 0 0-.02-.07L18.7 1.9a1.08 1.08 0 0 0-2.06 0l-2.5 7.7H9.86l-2.5-7.7a1.08 1.08 0 0 0-2.06 0L2.68 9.98l-.02.07-1.3 4a1.8 1.8 0 0 0 .65 2.01l9.66 7.02a.55.55 0 0 0 .66 0l9.66-7.02a1.8 1.8 0 0 0 .65-2.01ZM12 21.2 4.19 15.52l5.67-4.12h4.28l5.67 4.12L12 21.2Z"/></svg>`,
};
export const COLOR = "#2da44e";

/** Fonts every device already has: [key, label, CSS]. */
export const FONTS = [
  ["default", "Platform default", `-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif`],
  ["sans", "Clean sans", "Arial, Helvetica, sans-serif"],
  ["serif", "Classic serif", `Georgia, "Times New Roman", serif`],
  ["mono", "Developer mono", "ui-monospace, SFMono-Regular, Menlo, monospace"],
];

/** Everything that can be switched on or off: [key, label, shown by default]. */
export const PARTS = [
  ["avatar", "Avatar", true],
  ["name", "Name", true],
  ["handle", "Handle", true],
  ["bio", "Bio", false],
  ["location", "Location", false],
  ["followers", "Followers", true],
  ["following", "Following", false],
  ["stars", "Stars", true],
  ["repos", "Repositories", true],
  ["streak", "Best streak", true],
  ["calendar", "Calendar", true],
  ["months", "Months", true],
  ["weekdays", "Weekdays", true],
  ["total", "Total", true],
  ["legend", "Legend", true],
  ["animate", "Animate", true],
  ["background", "Background", true],
];

/** Number options: [key, label, default, min, max]. */
export const SIZES = [
  ["width", "Width", 448, 448, 760], // 448 = two columns on Looop; 760 = a whole year at the default square size
  ["size", "Square size", 10, 6, 14],
  ["gap", "Gap", 3, 1, 7],
  ["radius", "Square radius", 2, 0, 7],
  ["card", "Card radius", 12, 0, 24],
  ["text", "Text size", 12, 9, 16],
];

const defaultShow = PARTS.filter((p) => p[2]).map((p) => p[0]);

/** Address settings → options. Anything missing or invalid becomes its default. */
export function parseOptions(params) {
  const period = params.get("period") ?? "";
  const options = {
    fill: params.get("width") === "fill", // as wide as the space it's given, instead of stopping at `width`
    show: new Set(params.has("show") ? params.get("show").split(",").filter((k) => PARTS.some((p) => p[0] === k)) : defaultShow),
    // "12m", "6m", "year" (this one so far), or a past year such as "2024"
    period: /^(6m|year)$/.test(period) || (/^20\d\d$/.test(period) && period >= 2005 && period <= new Date().getUTCFullYear()) ? period : "12m",
    font: FONTS.some((f) => f[0] === params.get("font")) ? params.get("font") : "default",
    theme: ["light", "dark"].includes(params.get("theme")) ? params.get("theme") : "auto",
    color: /^[\da-f]{6}$/i.test(params.get("color") ?? "") ? `#${params.get("color").toLowerCase()}` : COLOR,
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
  if (options.period !== "12m") q.push(`period=${options.period}`);
  if (options.theme !== "auto") q.push(`theme=${options.theme}`);
  if (options.color !== COLOR) q.push(`color=${options.color.slice(1)}`);
  if (options.font !== "default") q.push(`font=${options.font}`);
  if (options.start !== "sun") q.push(`start=${options.start}`);
  if (options.fill) q.push("width=fill");
  for (const [key, , def] of SIZES) if (options[key] !== def && !(key === "width" && options.fill)) q.push(`${key}=${options[key]}`);
  return q.length ? `?${q.join("&")}` : "";
}

/** "https://github.com/someone/repo", "gitlab.com/someone", "@someone" or "someone" → { source, user }, or null.
 *  A bare name belongs to `site`. */
export function parseTarget(text, site = "github") {
  const [, host, name] = text.match(/(github|gitlab)\.com\/(?:users\/)?@?([\w.-]+)/i) ?? [, site, text.trim().replace(/^@/, "")];
  const source = host.toLowerCase();
  return USERNAME[source].test(name) ? { source, user: name } : null;
}

/** The part of the loaded days that a period covers. Past years are loaded as just that year already. */
export function daysIn(days, period) {
  if (period === "6m") return days.slice(-182);
  if (period === "year") return days.filter((d) => d.date.slice(0, 4) === days.at(-1).date.slice(0, 4));
  return days;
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
  const labels = named.filter((i, n) => (named[n + 1] ?? weeks.length) - i > 3);

  const column = (week, i) =>
    `<div class="week">${show.has("months") ? `<span class="month${labels.indexOf(i) % 2 === 1 ? " extra" : ""}">${labels.includes(i) ? monthName.format(new Date(week[0].date)) : ""}</span>` : ""}${week
      .map(
        (d, n) =>
          `<i data-l="${d.level}" style="${n === 0 && i === 0 ? `margin-top:calc(${row(d.date)}*(var(--cell) + var(--gap)));` : ""}${d.level && show.has("animate") ? `animation-delay:${((i * 7 + n) % 17) * 110}ms` : ""}" title="${d.count ? full.format(d.count) : "No"} ${plural(d.count, "contribution")} on ${longDate.format(new Date(d.date))}"></i>`,
      )
      .join("")}</div>`;

  const weekdays = Array.from({ length: 7 }, (_, r) => ["", "Mon", "", "Wed", "", "Fri", ""][(r + first) % 7]);
  return `<div class="calendar${show.has("animate") ? " animated" : ""}" style="--weeks:${weeks.length}">${
    show.has("weekdays") ? `<div class="weekdays">${show.has("months") ? `<span class="month"></span>` : ""}${weekdays.map((d) => `<span${d === "Wed" ? ` class="extra"` : ""}>${d}</span>`).join("")}</div>` : ""
  }<div class="weeks" role="img" aria-label="Contribution calendar">${weeks.map(column).join("")}</div></div>`;
}

function body(data, days, options) {
  const { show } = options;
  const on = (key) => show.has(key) && data[key] != null && data[key] !== "";
  const link = (html, attrs) => `<a ${attrs} href="${esc(data.url)}" target="_blank" rel="noopener">${html}</a>`;

  const avatar = on("avatar") ? `<img src="${esc(data.avatar)}" alt="">` : "";
  const title = show.has("name") ? link(esc(data.name || data.user), `class="name"`) : "";
  const handle = show.has("handle") ? link(`@${esc(data.user)}`, `class="handle"`) : "";
  const site = data.source === "gitlab" ? "GitLab" : "GitHub";
  const mark = link(ICON[data.source], `class="mark" title="${site}" aria-label="Open on ${site}"`);

  const stat = (n, one, many) => `<span><b>${short.format(n)}</b> ${plural(n, one, many)}</span>`;
  const streak = longestStreak(days);
  const stats = [
    on("followers") && stat(data.followers, "follower"),
    on("following") && stat(data.following, "following", "following"),
    on("stars") && stat(data.stars, "star"),
    on("repos") && stat(data.repos, data.source === "gitlab" ? "project" : "repo", data.source === "gitlab" ? "projects" : "repos"),
    show.has("streak") && stat(streak, "day best streak", "day best streak"),
  ].filter(Boolean);

  const total = days.reduce((n, d) => n + d.count, 0);
  const foot = [
    show.has("total") && `<span><b>${full.format(total)}</b> ${plural(total, "contribution")}</span>`,
    show.has("legend") && show.has("calendar") && `<span class="legend">Less${[0, 1, 2, 3, 4].map((l) => `<i data-l="${l}"></i>`).join("")}More</span>`,
  ].filter(Boolean);

  return [
    `<header>${avatar}<div>${title}${handle}</div>${mark}</header>`,
    on("bio") && `<p>${esc(data.bio)}</p>`,
    on("location") && `<p class="muted">${esc(data.location)}</p>`,
    stats.length && `<div class="stats">${stats.join("")}</div>`,
    show.has("calendar") && calendar(days, options),
    foot.length && `<footer>${foot.join("")}</footer>`,
  ]
    .filter(Boolean)
    .join("");
}

/** The card's HTML with its own styles. `error` replaces the content with a message. */
export function renderCard(data, options, error) {
  const { show, size, gap } = options;
  const days = error ? [] : daysIn(data.days, options.period);
  return `<style>
.card, .card * { box-sizing: border-box; margin: 0; }
.card {
  --text: light-dark(#1f2328, #f0f3f6); --muted: light-dark(#59636e, #c0c6cd); --empty: light-dark(#ebedf0, #30363d);
  --accent: ${options.color}; --size: ${options.text}px; 
  color-scheme: ${options.theme === "auto" ? "light dark" : options.theme}; container-type: inline-size; width: 100%; max-width: ${options.fill ? "none" : `${options.width}px`}; padding: 16px;
  border: 1px solid light-dark(#d0d7de, #444c56); border-radius: ${options.card}px; color: var(--text);
  ${show.has("background") ? "background: light-dark(#ffffff, #22272e);" : ""}
  font: var(--size)/1.5 ${FONTS.find((f) => f[0] === options.font)[2]}; letter-spacing: ${options.font === "mono" ? "-.03em" : "-.015em"}; overflow-wrap: anywhere; text-align: left;
  -webkit-font-smoothing: antialiased; -webkit-text-size-adjust: 100%;
}
.card a { color: inherit; text-decoration: none; display: block; }
.card a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 2px; }
.card p { margin-top: 12px; }
.card p + p { margin-top: 2px; }
.card b { color: var(--text); font-weight: 650; font-variant-numeric: tabular-nums; }
.card header { position: relative; display: flex; align-items: center; gap: 1em; min-height: 20px; padding-right: 30px; }
.card header > div { min-width: 0; }
.card img { flex: none; width: 3.5em; height: 3.5em; border-radius: 50%; object-fit: cover; background: var(--empty); }
.card .name { font-size: 1.4em; font-weight: 650; line-height: 1.2; letter-spacing: -.02em; }
.card .handle { line-height: 1.5; }
.card .handle, .card .muted, .card .stats, .card .calendar, .card footer, .card .mark { color: var(--muted); }
.card .mark { position: absolute; top: 0; right: 0; }
.card .mark svg { display: block; width: 20px; height: 20px; }
.card .stats { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px .9em; margin-top: 12px; }
.card .stats span { white-space: nowrap; }
.card .stats b, .card footer b { font-size: 1.2em; line-height: 1.2; letter-spacing: -.02em; }
.card i { display: block; width: var(--cell); height: var(--cell); border-radius: var(--round); background: var(--empty); flex: none; }
${[1, 2, 3, 4].map((l) => `.card i[data-l="${l}"] { background: color-mix(in srgb, var(--accent) ${44 + l * 14}%, white); }`).join("\n")}
/* Every week always fits: --pitch is one square plus its gap, at most the chosen size, less when the card is too narrow. */
.card .calendar {
  --side: ${show.has("weekdays") ? "calc(var(--size) * 1.95 + 8px)" : "0px"};
  --pitch: min(${size + gap}px, (100cqi - var(--side)) / var(--weeks));
  --cell: calc(var(--pitch) * ${size / (size + gap)}); --gap: calc(var(--pitch) * ${gap / (size + gap)}); --round: calc(var(--pitch) * ${options.radius / (size + gap)});
  --month: calc(var(--size) * .9 + 6px); display: flex; gap: 8px; margin-top: 14px; font-size: .78em; font-weight: 500; line-height: 1.3; }
.card .weekdays, .card .week { display: flex; flex-direction: column; gap: var(--gap); flex: none; }
.card .weekdays { width: 2.5em; }
.card .weekdays span:not(.month) { height: var(--cell); display: flex; align-items: center; white-space: nowrap; }
.card .month { height: calc(var(--month) - var(--gap)); white-space: nowrap; width: 0; }
.card .weeks {
  flex: 1; min-width: 0; max-width: calc(var(--weeks) * max(16px, var(--pitch) + var(--gap))); display: flex; justify-content: space-between;
  height: calc(7 * var(--cell) + 6 * var(--gap)${show.has("months") ? " + var(--month)" : ""});
}
@container (max-width: ${options.text * 30}px) { .card .extra { visibility: hidden; } } /* no room for every name */
.card .week { width: var(--cell); }
.card footer { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 1.2em; margin-top: 10px; }
.card .legend { --cell: 9px; display: flex; align-items: center; gap: 3px; margin-left: auto; font-size: .85em; }
.card .legend i { --round: 2px; }
@media (prefers-reduced-motion: no-preference) { .card .animated i:not([data-l="0"]) { animation: glimmer 4.8s ease-in-out infinite; } }
@keyframes glimmer {
  0%, 82%, 100% { filter: none; box-shadow: none; transform: none; }
  88% { filter: brightness(1.22); box-shadow: 0 0 7px color-mix(in srgb, var(--accent) 45%, transparent); transform: scale(1.08); }
}
</style>${error ? `<p class="muted" style="margin:0">${esc(error)}</p>` : body(data, days, options)}`;
}

/** A whole page holding one card: what the iframe loads. Only the card has a colour scheme, never the page: a page whose
 *  scheme differs from the iframe's gets a solid background from the browser, which would show around the round corners. */
export function renderPage(data, options, error) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(error ?? `${data.name || data.user}'s contributions`)}</title>
<style>body { margin: 0; min-height: 100vh; display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; }</style></head>
<body><div class="card">${renderCard(data, options, error)}</div><script type="module" src="/embed.js"></script></body></html>`;
}
