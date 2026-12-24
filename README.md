# Arsh Vhora's portfolio

The site, the CV and the social preview image are all generated from one file: [`content/site.json`](content/site.json).

**Address:** https://arsh871-bot.github.io/Portfolio-/

## Change something

`main` is what's live, so nobody edits it directly. Every change goes through a pull request:

1. Start a branch: `git switch -c update-job-title`
2. Edit `content/site.json`, and set `updated` to today's date.
3. Run `npm run ready`. It rebuilds everything and tests it.
4. Commit, push the branch and open a pull request.
5. When the `test` and `browsers` checks pass, merge. GitHub publishes the site and deletes the branch.

On github.com, editing `content/site.json` offers to create the branch and pull request for you.

Keep each commit to one change, and say what it does: `feat:` for something visitors see, `fix:` for a repair, then `docs:`, `test:`, `ci:` or `chore:`. To undo a change, open its pull request and press **Revert**.

| To change | Edit |
| --- | --- |
| A job | `experience`. Use `"end": null` while you still work there |
| Take a project off, or bring it back | Add `"hidden": true` to it in `projects` or `moreProjects`, or remove that line. This covers the site and the CV |
| A project | `projects`. `featured` puts it in the main section, `demo` gives it a sign, and `points` appear on the CV |
| Study | `education`, newest first |
| A certification | `certifications`. Add a public share link as `url`. The tests warn you 180 days before `expires` |
| What you're looking for | `lookingFor`, `workRights`, `contactNote` and `cvSummary` |
| What a sign says or does | `scripts/demos.mjs` for the words, `assets/site.js` for the behaviour. Keep them true to the real project |
| A drawing | `scripts/scenes.mjs`. A project picks one with `scene`; its colours are in `assets/site.css` |
| Web address | `url`. Links, the sitemap and the 404 page follow it |

This repository is public. Never commit certificates, transcripts, letters, ID numbers, or a phone number or home address.

## Set up

You need Node 22 or later, and Chrome or Edge. Run `npm install` once.

| Command | What it does |
| --- | --- |
| `npm run ready` | Build, then test |
| `npm run test:browsers` | Play the site in Safari's engine, Firefox and Chrome, and check what is really drawn. Run `npx playwright install webkit firefox` once first |
| `npm run preview` | Open the built site on your computer |
| `npm run test:links` | Check that links to other websites still work |
| `npm run build:email` | Rebuild the contact email and commit the result. Then paste it into the EmailJS template yourself |

## How it's published

`npm run build` writes the website to `_site/`, which Git ignores. GitHub builds its own copy, so built files never need committing. The workflow in `.github/workflows/deploy.yml` needs **Settings > Pages > Source** set to **GitHub Actions**.

The pages load nothing from other websites. The contact form sends through EmailJS, and only when someone presses Send.

## Licence

The Overpass typeface is under the [SIL Open Font License](assets/overpass-OFL.txt).
