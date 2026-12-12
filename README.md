# Git Yard

Type a GitHub or GitLab handle, style the card, and embed your contributions on any site.

```html
<iframe src="https://YOUR-DOMAIN/embed/github/torvalds" title="torvalds's contributions"
  width="448" height="219" style="border:0;max-width:100%;color-scheme:light" loading="lazy"></iframe>
```

## Run it

Needs [Bun](https://bun.sh). There is nothing to install.

```bash
bun run dev    # http://localhost:5185
bun test
```

## Card address

`/embed/github/<user>` or `/embed/gitlab/<user>`, plus any of these. The page writes them for you.

| Setting | Values |
| --- | --- |
| `show` | Comma-separated: `avatar` `name` `handle` `bio` `location` `followers` `following` `stars` `repos` `streak` `calendar` `months` `weekdays` `total` `legend` `animate` `background` |
| `period` | `6m`, `year` (this year so far), or a past year such as `2024` (GitHub only). Default: last 12 months |
| `theme` | `light` or `dark`. Default: the visitor's own |
| `color` | Six-digit hex without `#` |
| `start` | `mon`. Default: Sunday |
| `font` | `sans`, `serif` or `mono`. Default: the device's own |
| `size` | Squares, `1` to `3`. At `1` (the default) every week fits the card; bigger ones scroll sideways, starting at the newest |
| `radius` | Square corners, `0` to `5`. `5` is a circle |
| `card` `text` | Card corner radius and text size, in pixels |

The card is as wide as its iframe. Pages that support
[iframe-resizer](https://github.com/davidjbradshaw/iframe-resizer) get the card's exact height automatically.

## What each site gives

| | GitHub | GitLab |
| --- | --- | --- |
| Calendar | Any year | Last 12 months |
| Stars, repositories | Yes (top 100 repositories) | Yes (top 100 projects) |
| Followers, following, bio, location | Yes | No, GitLab requires a login |

Only public data is read. GitHub's calendar comes from the public profile page, not an official API, so it can
break if GitHub changes that page (`parseGithubCalendar` in `src/sources.js`). GitLab can take several seconds the
first time it's asked about a very active user.

## Host it

Cloudflare Pages, straight from this repository. There is no build step and nothing to install.

1. In Cloudflare: Workers & Pages → Create → Pages → Connect to Git, and pick this repository.
2. Leave the build command empty and set the build output directory to `public`.
3. Add a secret called `GITHUB_TOKEN`: a GitHub token with no permissions. Without it, GitHub allows 60 profile
   requests an hour per server, and the follower, star and repository numbers disappear once that's used up
   (the calendar keeps working).

You get a free `<project>.pages.dev` address, and can add your own domain later. Each profile is cached for an hour.

GitHub Pages can't host this: it only serves files, and the cards need a small server to read the contribution data.

## License

MIT
