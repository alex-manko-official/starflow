![Starflow — a coral pixel star trailing five retro stripes on cream](banner.png)

# Starflow

**Turn your GitHub stars into a feed of projects worth exploring.**

Starflow brings personalized recommendations to the center of [GitHub Home](https://github.com/) in Chrome and Firefox. Preview a README, follow a trail of related tools and save the ones you want to try. Your regular dashboard is one click away.

**[Download Starflow 1.6.2 for Chrome](https://github.com/alex-manko-official/starflow/releases/download/v1.6.2/Starflow-1.6.2.zip)** · **[Download for Firefox Desktop](https://github.com/alex-manko-official/starflow/releases/download/v1.6.2/Starflow-1.6.2.xpi)** · [Chrome setup](#install-in-chrome) · [Firefox setup](#install-in-firefox) · [Privacy](#privacy-and-controls) · [Tests](https://github.com/alex-manko-official/starflow/actions/workflows/tests.yml) · [Contribute](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [MIT](LICENSE)

![Starflow on GitHub Home. Preview delta, use More like this to find Zellij, then bookmark it and open Saved.](demo.gif)

**[Watch the 16-second Retro film with sound](Starflow.mp4)** · [Record a Chromium demo](CONTRIBUTING.md#exercise-the-unpacked-extension)

*The animation uses sample GitHub data from a Starflow test session.*

## Tune your feed · development preview

On this branch, select the explanation under a recommendation to see **Why this recommendation?**. It shows the signals behind that card, such as a topic you chose, a match with your stars or a connection between two topics. Select **Adjust feed settings** to change the mix. Press **Escape** to close the explanation.

| Feed variety | What changes in For you |
| --- | --- |
| Focused | Direct matches only. No slots for new topics. |
| Balanced (default) | Up to two related discoveries per 12 cards. |
| Curious | Up to three related discoveries per 12 cards, with a stronger preference for different topics among close matches. |

Choose a mode in **Feed settings** or extension options. If you previously turned off **Explore nearby topics**, Starflow starts in Focused. Chosen topics take priority in searches and get a bounded boost so they still count in a large collection of stars. Repeated topic tags count once. Hidden projects stay excluded and language filters always apply.

The release downloads below point to stable builds. To try the preview in Chrome, download this branch, extract it, then use **Load unpacked** on the folder containing `manifest.json`. See [Contributing](CONTRIBUTING.md) for temporary Firefox installs.

## Phones and tablets · 1.6.3

Larger touch targets, responsive filters and a separate settings tab make the feed easier to use on Android. Tap **README** to read within a card. Bookmarks and preferences stay on each device. If session storage is unavailable, the feed works without a token.

## Open beta · 1.6.2

[Report a bug](https://github.com/alex-manko-official/starflow/issues/new?template=bug.yml) · [Suggest a feature](https://github.com/alex-manko-official/starflow/issues/new?template=feature.yml) · [Send a patch](CONTRIBUTING.md#send-a-patch)

Try the feed with your favorite topics. If a recommendation seems out of place, tell us which public project appeared, which filters you used and what you expected. Keep private repository names, tokens and personal activity out of reports.

## README and Firefox update · 1.6.1

Open **README** on a card to view GitHub-rendered headings, links, lists, tables, highlighted code, quotes, badges and supported images. Expand details, follow section links, or use **Collapse README** to get back to the feed. The reader scrolls within the card and follows GitHub’s theme.

The extension reconstructs supported elements and excludes active content. Images from other hosts remain links. For diagrams, complex embeds or documents larger than 2 MiB, use **Read on GitHub**. A plain-text fallback is available for older JSON responses.

[Privacy policy](PRIVACY.md) · [Firefox review and signing notes](FIREFOX.md)

## Intelligence Update · 1.6.0

A terminal project can lead you to a shell profiler in a language you have never tried. Look for an **Explore … via …** explanation under the card. Choose **Focused** in Feed settings to stick to direct matches.

- **Interest graph.** Starflow looks for topics that occur together across projects from at least two owners. The graph lives in memory. In Balanced mode, up to two slots in a full 12-card batch can explore related topics. They keep the same language, activity, privacy and exclusion filters. An expansion search may send a related topic to GitHub.
- **Two time scales.** Stars, your projects, selected topics, saves and explicit feedback shape long-term preferences. Opening or visiting a project fades on a seven-day scale and stops contributing after 30 days. Reading hints stay temporary. Reopening a saved project does not renew the save’s original weight.
- **Hidden gems.** Small projects get extra credit for recent pushes, early star growth, fork activity and youth. This is a ranking heuristic. It cannot predict which project will become popular.
- **Smoother scrolling.** While you approach the next page, Starflow can rank cached candidates ahead of time. This uses no additional API calls. The worker keeps one provisional page for up to 20 seconds and checks the context again on delivery. Reduced motion is respected.

[See the comparison, API budgets and security review](VALIDATION.md)

## Discovery features

**Start anywhere.** Choose topics on your first visit or skip straight to a varied mix of active projects. On return visits, Starflow can show a fresh selection from the local cache while it checks for updates. The cards already on screen stay in place.

**Pick your pace.** Open the repository filter to switch between two new views.

| View | What you get |
| --- | --- |
| Trending for you | Active projects matched to your interests. Starflow measures daily star growth between local observations one to seven days apart. For projects up to 90 days old without a recent measurement, it estimates the pace since launch. Each card labels its signal. This is Starflow’s own ranking. |
| Weekly picks | Up to seven matches, selected on your first visit to this view each week. The list resets Monday at 00:00 UTC. Filtering by language narrows the same list. Hiding or starring a project can remove it. Changing topics or discovery sources starts a new selection. |

**Browse from the keyboard.** Press **J** to focus the next project, **K** to go back and **Enter** to open the focused link. Shortcuts pause in form controls, feed settings and Dashboard.

## From one star to your next tool

Suppose you like Rust command-line tools. A card for **delta** catches your eye because it highlights Git diffs. Open **README** to see how to try it. Choose **More like this** to explore up to three related projects right below the card. **Save** a terminal workspace like **Zellij** for later. Your GitHub stars stay exactly as they were.

| When you want to… | Try this |
| --- | --- |
| Find something early | Pick **New projects** for repositories created in the past year, or **Hidden gems** for projects with 5 to 1,000 stars. |
| Steer the next batch | Filter by language, mark a project **Interested**, or choose **Hide**. You can undo a hide from the notification. |
| Get a fresh selection | Click the circular arrow. Recent picks give way to similarly relevant alternatives when available. |
| Pick up where you left off | Open **Saved** for local bookmarks or **Continue from** to revisit your last project with its filters. |
| Get back to work | Select **Dashboard** for GitHub’s original widgets. The header, sidebars, theme and page scroll stay familiar. |

## Install in Chrome

You need Chrome 120 or later and a signed-in GitHub account. The extension runs without a token, a separate account or a build step.

1. Download **[Starflow-1.6.2.zip](https://github.com/alex-manko-official/starflow/releases/download/v1.6.2/Starflow-1.6.2.zip)**. Extract it to a folder you can keep in place.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Refresh [GitHub Home](https://github.com/). Open **For you**, then use the gear icon to check your username and add up to 12 topics. Try `rust, cli, terminal`.

**Updating an existing install?** Replace the files in the same folder, click **Reload** on the Starflow card in `chrome://extensions` and refresh GitHub.

## Install in Firefox

**Release status.** Version 1.6.3 has been submitted to Mozilla for desktop and Android. The listing may remain private during review. Until approval, [the signed 1.6.2 desktop release](https://github.com/alex-manko-official/starflow/releases/download/v1.6.2/Starflow-1.6.2.xpi) is the current download. It does not target Android.

**Firefox Add-ons** · On Firefox Desktop 140+ or Firefox for Android 142+, open [Starflow in the Mozilla catalog](https://addons.mozilla.org/firefox/addon/starflow-github-discovery/) and choose **Add to Firefox** when the listing is available. This includes Android phones and tablets. Firefox for iPhone and iPad cannot install Firefox extensions.

**GitHub Releases** · Download the signed 1.6.3 XPI once available from [Releases](https://github.com/alex-manko-official/starflow/releases). Use the XPI for permanent installation. A development ZIP is only for temporary desktop testing.

- **Desktop** · Open `about:addons`, choose **Extensions**, click the gear icon, then **Install Add-on From File…** and select the XPI.
- **Android** · Save the XPI. In Firefox open **Settings → About Firefox**, tap the Firefox logo five times, then return to **Settings → Install Extension from File** and select the file. [Mozilla’s instructions](https://extensionworkshop.com/documentation/publish/install-self-distributed/)

Allow access to GitHub and its API when prompted. Sign in to [GitHub Home](https://github.com/) in Firefox and refresh the page. If you have been testing the temporary ZIP, restart Firefox before installing the XPI.

### How updates work

A GitHub push runs tests. Release builds go through Mozilla signing. The catalog build uses Firefox automatic updates whether installed from Mozilla or from a mirror of that same XPI on GitHub. Users with automatic updates disabled can check manually in the browser.

The earlier 1.6.2 desktop build checks the [GitHub update manifest](https://raw.githubusercontent.com/alex-manko-official/starflow/main/updates.json). It can move to the catalog build once the signed release is mirrored. There is no need to uninstall it first. [Maintainer instructions](FIREFOX.md#how-to-ship-an-update)

## How recommendations work

Starflow builds a profile from your public stars, projects and feedback. It searches GitHub for candidates and ranks them on your device. Each card explains a match. If you have few stars, start with a couple of topics and use **Interested** to guide the next batch.

The feed mixes close matches so each visit can surface something new. A narrow filter can still produce repeats. You can scroll for up to 12 more cards at a time.

<details>
<summary><strong>See the ranking signals and weights</strong></summary>

1. **Build a profile.** Starflow imports up to 300 recent public stars without a token or 500 with one, plus up to 100 of your own public repositories. It also uses your chosen topics, likes, saves, clicks and optional visits. Older stars and feedback gradually carry less weight.
2. **Find candidates.** GitHub Search provides matches for your top topics and languages, alongside active and recently created projects. Starflow merges results across queries and removes duplicates.
3. **Compare content.** The engine builds TF-IDF vectors from repository names, descriptions, topics and languages. It measures cosine similarity to your positive preferences and reduces scores for projects similar to those you have hidden.
4. **Find shared interests.** Optional collaborative filtering samples stargazers from up to two projects you starred. It compares up to three other users’ recent public stars with yours. A larger overlap gives their other projects more weight.
5. **Rank by fit.** Content relevance contributes 60% of the base score, shared stars 15%, activity 11%, popularity 8% and freshness 6%. Similarity to hidden projects can subtract up to 23 percentage points. For direct picks with a profile, candidates need a topic, language, description or collaborative match. Selecting a language explicitly counts as a match.
6. **Adapt during browsing.** The next batch takes up to eight distinct recent projects into account. Interested, Save and More like this count more than opening a repository or previewing its README. Hide takes precedence. The extra weight fades with time and subsequent actions. It expires after 30 minutes. As similar projects fill the batch, their extra boost shrinks to leave room for other interests. Existing cards stay in place.
7. **Estimate reading interest.** With **Active reading time** enabled, the next batch can lightly favor projects like those you paused to read. A pause is a noisy signal. The extra adjustment is capped at 0.01488 of the base score scale. Explicit feedback on the same project takes priority. The reading signal cannot bypass filters, exclusions or the relevance gate.
8. **Draw a fresh mix.** For each slot, the engine shortlists projects close to the strongest remaining personal match and the best overall score in that group. It favors projects missing from recent batches. A weighted random draw then balances score, similarity to earlier cards and repeated owners. The engine removes each pick before drawing again. A project delivered twice in the last 20 batches within 72 hours sits out new draws. Projects with a known last push or update over a year ago also sit out. Saved bookmarks remain accessible.

When you have no profile history, the feed combines active projects, recent launches and a rotating topic. It favors different languages among close matches in the first six slots. New feedback influences subsequent batches. Ranking uses hand-tuned weights, repository metadata and a small sample of public activity. README text is only used for display.

</details>

<details>
<summary><strong>How reading pauses affect the feed, with a reproducible comparison</strong></summary>

After a wheel, touch or keyboard scroll, Starflow waits 400 ms for movement to settle. It samples one card near the center of the viewport every 200 ms. At least 65% of the card height must be visible, relative to the viewport for very tall cards. The page must be visible and focused. Hiding the tab, opening settings, navigating away or stalling the timer interrupts the measurement.

Scrolling again confirms a pause. A continuous look of at least 2.5 seconds gives a small hint, with a second level at 6.5 seconds. After 12 seconds without a navigation gesture, the unconfirmed pause is discarded. Fast skips never count against a repository. The feature starts enabled. Turn off **Feed settings → Active reading time** to stop collecting these hints.

### Offline comparison with 1.3.0

Each scenario used the same 2,000 random seeds, 96 synthetic projects split across six balanced topics and batches of 12. The test assigned one target topic per run. It measured how often the first pick matched that topic. All six topics appeared in each batch in this controlled setup.

| Scenario | First pick matched the target |
| --- | ---: |
| Previous engine or expired hints | 17.05% |
| Two pauses on the target topic | 23.65% |
| One correct pause and one unrelated pause | 20.05% |
| Two pauses on an unrelated topic | 15.05% |

These results show the cost of mistaken pauses as well as the benefit of informative ones. They do not measure user retention or establish real-world accuracy. Run `node tests/compare.cjs` to compare with hints disabled. To use the historical engine, run `git show v1.3.0:recommender.js > ../baseline.cjs` followed by `node tests/compare.cjs ../baseline.cjs`.

</details>

## Privacy and controls

Recommendations run locally. GitHub receives the API requests needed to find and display projects. Starflow has no separate analytics service.

- **People you follow** is off by default. When enabled, Starflow samples up to three accounts a day from the first 100 people you follow and reads up to 30 recent public stars per account. Their picks get a boost. The worker stores the sampled projects locally. Turning this off clears the source cache and resets Weekly picks. Your explicit feedback stays in place.
- **Active reading time** is on by default. A confirmed pause can slightly influence later cards. Hints expire after 15 minutes or when you leave Home. You can turn this off in **Feed settings**.
- **Continue on return** remembers one reading position for up to seven days. Click **×** to forget it. Visit tracking is a separate option and starts off.
- **Reset local data** clears your profile data, including bookmarks and feedback. Switching usernames also clears your saved projects and feedback. Use **Remove token** separately if you added one.

<details>
<summary><strong>Permissions, API requests and storage lifetimes</strong></summary>

- **GitHub access.** A content script on `github.com` detects navigation and reads your username on the homepage. It displays the feed only on a recognized, signed-in personal dashboard. The toolbar action uses `activeTab` to open GitHub Home.
- **Network requests.** The extension reads public repository data from `api.github.com`. GitHub receives the relevant usernames, repository names and search terms.
- **Reading and discovery.** Opening a preview requests the README from the GitHub API. The worker reuses up to 24 rendered documents in memory for up to 30 minutes. Supported images load from GitHub and selected GitHub asset hosts without a referrer. Scripts are discarded. A similarity request can run one additional GitHub search. Both features count against GitHub API limits.
- **Session and resume.** The page sends short-lived ranking context to the local worker. A provisional page can keep it in worker memory for up to 20 seconds. Your usual feedback and project clicks still update your local profile. With Continue on return enabled (default), Your browser stores one position with project names, filters and a timestamp, discarded on the first check after seven days. The page keeps up to four temporary reading hints in memory. Each contains repository metadata, a coarse level and a timestamp for decay. These expire after 15 minutes or when you leave Home. The extension sends hints to its local worker only. It never writes raw timing events to storage or sends them to GitHub.
- **Local storage.** Your browser stores your profile, feedback, saved projects, cached repository metadata, star count samples and weekly project IDs. The weekly list expires at the next Monday boundary and is cleared on the next feed request. To reduce repeats, the extension keeps up to 20 recent batches of repository names, filter settings and timestamps locally. It ignores batches older than 72 hours and removes them on the next feed request. This history is separate from optional visit tracking, which is off by default. Turning this option off stops new collection. Use **Reset local data** to clear previous feedback and bookmarks.
- **Profile changes.** After a GitHub account switch, Home pauses the feed to protect local bookmarks. Use a separate browser profile for each account. Changing the username clears local recommendations, feedback and saved projects for the previous profile.
- **Optional token.** Under **API token and advanced settings**, use a fine-grained, read-only token limited to public resources. Reading your own stars may require read access to **Starring**. Your browser keeps the token in extension session storage until the browser restarts or the extension reloads.

</details>

## Troubleshooting

**The homepage looks unchanged.** Check that you are signed in to github.com and viewing your personal homepage. Confirm the extension is enabled and reload the tab after installation or an update. Starflow leaves pages without a recognized dashboard container untouched. Changes to GitHub’s markup may require an extension update.

**The first load takes time.** Starflow requests your public profile data and searches several sources. It caches the results for later visits. If your profile has few public stars, add topics manually.

**Results stop loading.** GitHub limits search requests and caps each query at 1,000 results. Wait for the rate limit to reset, change filters or try another topic. Stars outside the imported history can appear in the feed again.

See GitHub’s documentation on [stars](https://docs.github.com/en/rest/activity/starring), [search](https://docs.github.com/en/rest/search/search) and [REST API limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api).

## Contribute

See the [roadmap](ROADMAP.md) for what we are testing next. Found a recommendation that keeps coming back? [Open an issue](https://github.com/alex-manko-official/starflow/issues) with your filters and a public example. For a privacy or security concern, follow the [security policy](SECURITY.md) before sharing details.

To start developing, load the repository root as an unpacked extension. Run these checks with Node.js 22.

```sh
node --test tests/*.test.js
node tests/compare.cjs
```

[GitHub Actions](.github/workflows/tests.yml) also runs an unpacked Chromium test and scans the fetched history on pushes and pull requests. The [contributing guide](CONTRIBUTING.md) covers browser tests, demo recording and pull requests.

<details>
<summary><strong>Code map</strong></summary>

| Files | Purpose |
| --- | --- |
| `package.py` | Reproducible Chrome and Firefox packages with separate background declarations |
| `manifest.json`, `icons/` | Manifest V3 configuration, SVG source and toolbar icons |
| `background.js` | GitHub API calls, caching, profile updates and feedback |
| `attention.js` | Visibility checks and reading pause detection |
| `recommender.js` | Content scoring, collaborative signals and diversity ranking |
| `content.js`, `feed.css`, `home.css` | Inline feed, theme styles and native dashboard visibility |
| `options.html`, `options.css`, `options.js` | Profile, token and data settings |
| `tests/` | Ranking, service worker and browser tests |

</details>

## License

[MIT](LICENSE) © 2026 Starflow contributors.
