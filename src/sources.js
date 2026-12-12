// Where the numbers come from. Both sources return the same shape; a value that couldn't be read is null,
// and the card leaves it out.

const get = (url, token) =>
  fetch(url, { headers: { "User-Agent": "git-yard", ...(token && { Authorization: `Bearer ${token}` }) } });

const json = async (res) => (res.ok ? res.json() : null);
const sum = (list, key) => list.reduce((n, item) => n + item[key], 0);
const today = () => new Date().toISOString().slice(0, 10);

export class NotFound extends Error {}

/** github.com/users/<name>/contributions (the calendar GitHub shows on a profile) → [{ date, count, level }]. */
export function parseGithubCalendar(html) {
  const counts = new Map(
    [...html.matchAll(/<tool-tip[^>]*\sfor="([^"]+)"[^>]*>\s*([\d,]+|No) contribution/g)].map(([, id, n]) => [
      id,
      n === "No" ? 0 : Number(n.replace(/,/g, "")),
    ]),
  );
  return [...html.matchAll(/<td[^>]*\sdata-date="[^>]*>/g)]
    .map(([td]) => {
      const attr = (name) => td.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
      return { date: attr("data-date"), count: counts.get(attr("id")) ?? 0, level: Number(attr("data-level")) };
    })
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

async function github(user, year, env) {
  const range = year ? `?from=${year}-01-01&to=${year}-12-31` : "";
  const api = "https://api.github.com";
  const [page, profile, repos] = await Promise.all([
    get(`https://github.com/users/${user}/contributions${range}`),
    get(`${api}/users/${user}`, env.GITHUB_TOKEN).then(json),
    // ponytail: stars = the 100 most-starred repos (own, not forks). Read every page if that's ever too few.
    get(`${api}/search/repositories?q=user:${user}&sort=stars&per_page=100`, env.GITHUB_TOKEN),
  ]);
  if (page.status === 404) throw new NotFound(`We can't find @${user} on GitHub`);
  if (!page.ok) throw new Error(`GitHub answered ${page.status}`);
  const days = parseGithubCalendar(await page.text()).filter((d) => d.date <= today());
  if (!days.length && year !== new Date().getUTCFullYear()) throw new Error("GitHub's calendar couldn't be read");

  return {
    user: profile?.login ?? user,
    name: profile?.name ?? null,
    avatar: profile?.avatar_url ?? `https://github.com/${user}.png`,
    bio: profile?.bio ?? null,
    location: profile?.location ?? null,
    url: `https://github.com/${user}`,
    followers: profile?.followers ?? null,
    following: profile?.following ?? null,
    repos: profile?.public_repos ?? null,
    // 422 = the account has no public repos to search
    stars: repos.status === 422 ? 0 : repos.ok ? sum((await repos.json()).items, "stargazers_count") : null,
    since: profile ? Number(profile.created_at.slice(0, 4)) : null,
    days,
    partial: !profile || !(repos.ok || repos.status === 422), // rate-limited: don't keep this answer for long
  };
}

/** GitLab's { "2026-01-16": 2 } (only days with activity, last 12 months) → every day, with GitLab's own four levels. */
export function fillGitlabCalendar(calendar, end = today()) {
  const last = Date.parse(end);
  return Array.from({ length: 365 }, (_, i) => {
    const date = new Date(last - (364 - i) * 864e5).toISOString().slice(0, 10);
    const count = calendar[date] ?? 0;
    return { date, count, level: count === 0 ? 0 : Math.min(4, 1 + Math.floor(count / 10)) };
  });
}

// GitLab shows followers, bio and older years only to signed-in apps, so those stay null.
async function gitlab(user) {
  const api = "https://gitlab.com/api/v4";
  const [found, calendar] = await Promise.all([
    get(`${api}/users?username=${user}`),
    get(`https://gitlab.com/users/${user}/calendar.json`),
  ]);
  if (!found.ok) throw new Error(`GitLab answered ${found.status}`);
  const [profile] = await found.json();
  if (!profile) throw new NotFound(`We can't find @${user} on GitLab`);
  // A private profile sends the calendar request to the sign-in page instead.
  if (!calendar.ok || !calendar.headers.get("content-type")?.includes("json")) throw new NotFound(`@${user} keeps their GitLab activity private`);

  const projects = await get(`${api}/users/${profile.id}/projects?order_by=star_count&per_page=100&simple=true`);
  return {
    user: profile.username,
    name: profile.name,
    avatar: profile.avatar_url,
    bio: null,
    location: null,
    url: profile.web_url,
    followers: null,
    following: null,
    repos: projects.ok ? Number(projects.headers.get("x-total")) : null,
    stars: projects.ok ? sum(await projects.json(), "star_count") : null,
    since: null,
    days: fillGitlabCalendar(await calendar.json()),
    partial: !projects.ok,
  };
}

const sources = { github, gitlab };
export const load = async (source, user, year, env) => ({ source, ...(await sources[source](user, year, env)) });
