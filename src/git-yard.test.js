import { expect, test } from "bun:test";
import { fillGitlabCalendar, parseGithubCalendar } from "./sources.js";
import worker from "./worker.js";
import { daysIn, longestStreak, oklch, parseOptions, parseTarget, renderCard, toQuery } from "../public/card.js";

const options = (q = "") => parseOptions(new URLSearchParams(q));

test("links, handles and plain names all find the profile", () => {
  for (const text of ["https://github.com/octo-cat", "github.com/octo-cat/repo?tab=x", "@octo-cat", " octo-cat ", "Github https://github.com/octo-cat contributions"])
    expect(parseTarget(text)).toEqual({ source: "github", user: "octo-cat" });
  expect(parseTarget("https://gitlab.com/some.one")).toEqual({ source: "gitlab", user: "some.one" });
  expect(parseTarget("not a user")).toBeNull();
  expect(parseTarget("")).toBeNull();
});

test("GitHub's calendar HTML gives dates in order, with counts and levels", () => {
  const cell = (id, date, level, tip) =>
    `<td style="width: 10px" data-date="${date}" id="${id}" data-level="${level}" class="ContributionCalendar-day"></td>\n<tool-tip id="t" for="${id}" popover="manual">${tip} on X.</tool-tip>`;
  expect(
    parseGithubCalendar(cell("c1", "2026-01-11", 4, "1,204 contributions") + cell("c0", "2026-01-04", 1, "1 contribution") + cell("c2", "2026-01-05", 0, "No contributions")),
  ).toEqual([
    { date: "2026-01-04", count: 1, level: 1 },
    { date: "2026-01-05", count: 0, level: 0 },
    { date: "2026-01-11", count: 1204, level: 4 },
  ]);
});

test("GitLab's calendar is filled to 365 days", () => {
  const days = fillGitlabCalendar({ "2026-12-12": 25, "2026-12-11": 1 }, "2026-12-12");
  expect(days.length).toBe(365);
  expect(days.slice(-3).map((d) => d.level)).toEqual([0, 1, 3]);
});

test("options survive the round trip, and bad ones become defaults", () => {
  const q = "?show=name,calendar&period=2024&theme=dark&color=ff0088&font=mono&start=mon&size=1.5&radius=5";
  expect(toQuery(options(q))).toBe(q);
  expect(toQuery(options("color=red;}&theme=x&size=abc&period=1&font=x&show="))).toBe("?show=");
  expect(options("size=9999").size).toBe(3);
});

test("a bare name belongs to the chosen site, a link to its own", () => {
  expect(parseTarget("some.one", "gitlab")).toEqual({ source: "gitlab", user: "some.one" });
  expect(parseTarget("https://github.com/octo-cat", "gitlab").source).toBe("github");
});

test("periods cut the days", () => {
  const days = fillGitlabCalendar({}, "2026-03-02");
  expect(daysIn(days, "12m").length).toBe(365);
  expect(daysIn(days, "6m").length).toBe(182);
  expect(daysIn(days, "year").length).toBe(61);
});

test("longest streak", () => {
  expect(longestStreak([1, 2, 0, 1, 1, 1].map((count) => ({ count })))).toBe(3);
});

test("profile text can't inject HTML", () => {
  const data = { source: "github", user: "x", name: `<img src=x onerror="a">`, bio: "<script>", avatar: `"><b>`, url: "https://github.com/x", days: [{ date: "2026-01-01", count: 1, level: 1 }] };
  const html = renderCard(data, options("show=avatar,name,bio,calendar"));
  expect(html).not.toContain("<script>");
  expect(html).not.toContain("<img src=x");
  expect(html).not.toContain(`""><b>`);
});

test("invalid usernames never reach GitHub", async () => {
  const res = await worker.fetch(new Request("http://x/api/github/a%2Fb"), {}, {});
  expect(res.status).toBe(404);
});

test("colours come as OKLCH, with hex for older browsers", () => {
  expect(oklch("#2da44e")).toBe("oklch(0.6343 0.162 148.39)");
  expect(oklch("#ffffff")).toBe("oklch(1 0 0)");
  const [old, modern] = renderCard({ source: "github", user: "a", days: [] }, options("theme=dark")).split("@supports");
  expect(old).toContain("--bg: #22272e;");
  expect(old).not.toMatch(/oklch|light-dark/);
  expect(modern).toContain("--accent: oklch(0.6343 0.162 148.39);");
});
