# <img src="docs/icon.svg" width="26" alt="">&nbsp; Git Yard

Turn a GitHub or GitLab contribution graph into a card you can embed on any site.

[🌾 Open Git Yard ⤴](https://git-yard.yuendev-s.workers.dev?ref=github)

![The Git Yard editor, with a contribution card in the preview and its settings on the right](docs/preview.png)

- Choose what the card shows: avatar, stats, best streak, calendar and more
- Pick a palette or any color, plus the font, sizes and corners
- Light, dark, or matching each visitor's device
- Stays up to date: numbers are looked up when someone views a card, then reused for an hour
- No sign-in, no dependencies, and no tracking in the cards (only the editor page uses Google Analytics)

![The same editor in dark mode with a wider, blue card](docs/preview-dark.png)

## Use it

1. Open [Git Yard](https://git-yard.yuendev-s.workers.dev?ref=github) and enter a handle, or paste a profile link.
2. Style the card.
3. Select **Copy embed** and paste the code into your site.

The code looks like this:

```html
<iframe src="https://git-yard.yuendev-s.workers.dev/embed/github/octocat" title="octocat's contributions"
  width="448" height="216" style="border:0;max-width:100%;color-scheme:light" loading="lazy"></iframe>
```

## Run it locally

You need [Bun](https://bun.sh). There is nothing to install.

```bash
bun run dev    # http://localhost:5185
bun test
```

## Host your own

<details>
<summary>Deploy to Cloudflare Workers (free)</summary>

1. Fork this repository.
2. In Cloudflare, go to **Workers & Pages > Create application**, connect GitHub, and choose your fork.
3. Name it `git-yard`, keep the other settings as they are, and deploy.
   Then replace `git-yard.yuendev-s.workers.dev` in `public/` with your own address,
   and the Google Analytics ID in `public/index.html` with yours (or remove that script and the cookie banner).
4. In the new Worker, go to **Settings > Variables and Secrets** and add `GITHUB_TOKEN` with the type **Secret**: a
   [GitHub token](https://github.com/settings/personal-access-tokens/new) with no extra permissions. It's optional, but
   without it followers, stars and repositories can go missing when the site is busy.

</details>

## Card options

The editor writes these for you.

<details>
<summary>See all options</summary>

To build a card address by hand, start with `/embed/github/<handle>` or
`/embed/gitlab/<handle>` and add any of them, for example `?theme=dark&color=8957e5`.

| Option | Values | Default |
| --- | --- | --- |
| `show` | A comma-separated list of parts (below) | All except `bio`, `location`, `following` and `weekdays` |
| `period` | `12m`, `6m`, `year` (this year), or a past year such as `2024` (GitHub only) | `12m` |
| `theme` | `auto`, `light`, `dark` | `auto` |
| `color` | A hex color without `#` | `2da44e` |
| `start` | `sun`, `mon` | `sun` |
| `font` | `default`, `sans`, `serif`, `mono` | `default` |
| `size` | `1` to `3`. At `1` the whole period fits; larger squares scroll sideways | `1` |
| `radius` | Square corners, from `0` to `5` (a circle) | `2` |
| `card` | Card corners, `0` to `24` pixels | `16` |
| `text` | Text size, `9` to `16` pixels | `12` |

Parts for `show`: `avatar`, `name`, `handle`, `bio`, `location`, `followers`, `following`, `stars`, `repos`, `streak`,
`calendar`, `months`, `weekdays`, `total`, `legend`, `animate`, `background`.

The card fills the width of its iframe. On sites that use
[iframe-resizer](https://github.com/davidjbradshaw/iframe-resizer), the height adjusts by itself.

</details>

## Where the data comes from

Git Yard only reads public data.

| | GitHub | GitLab |
| --- | --- | --- |
| Calendar | Any year | Last 12 months |
| Stars | Top 100 repositories | Top 100 projects |
| Repositories | Yes | Yes |
| Followers, following, bio, location | Yes | No, GitLab requires a sign-in |

Private contributions count if you show them on your GitHub profile. The card catches up within an hour or two.

## Project structure

| Path | What it does |
| --- | --- |
| `public/` | The editor. `card.js` draws the card for both the editor and the embed |
| `src/` | Reads GitHub and GitLab, and answers card requests |
| `wrangler.jsonc` | Cloudflare settings |
| `dev.js` | The local server |

## Contributing

Contributions are welcome! Saw something weird? [Open an issue](https://github.com/yuenletsgo/git-yard/issues) with the
card's address and a screenshot. Want to fix or add something?

1. Fork the repository
2. Create a branch (`git checkout -b my-feature`)
3. Commit your changes (`git commit -m "Add my feature"`)
4. Push the branch (`git push origin my-feature`)
5. Open a pull request

### Development notes

- Run `bun test` before you open a pull request, and check the page on a phone-sized screen
- There are no dependencies and no build step; please keep it that way
- `public/card.js` draws both the preview and the embed, so a change there affects every card
- `parseGithubCalendar` in `src/sources.js` reads GitHub's public profile page, so check it first if calendars stop working

## License

[MIT](LICENSE)
