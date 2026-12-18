# RepoCurrent

RepoCurrent adds a personalized repository feed to the center of your GitHub homepage in Chrome. It uses your public stars, your own projects and your feedback to suggest repositories and explain why they appear. Recommendations run on your device. You can start without an API token or a separate server.

[Download the latest release](https://github.com/alex-manko-official/repo-current/releases/latest) · [Report an issue](https://github.com/alex-manko-official/repo-current/issues)

## Install in Chrome

1. Download **RepoCurrent-1.3.0.zip** from the [release assets](https://github.com/alex-manko-official/repo-current/releases/tag/v1.3.0) and extract it to a permanent folder.
2. Open `chrome://extensions` in Chrome 120 or later and turn on **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Sign in to [GitHub](https://github.com/) and refresh your homepage. **For you** appears in the center of the page, alongside **Dashboard** and **Saved**.
5. Click the gear icon next to the language filter to open **Feed settings**. Check your username and add up to 12 topics, such as `rust, cli, machine-learning`.

Keep the extracted folder in place. To upgrade an existing unpacked installation, replace the extension files in the same folder, click **Reload** on the RepoCurrent card in `chrome://extensions`, then refresh GitHub.

You can also load the root of a local checkout directly. No build step is required.

## Explore the homepage

Use **For you** to browse recommendations. Choose **Dashboard** to reveal GitHub’s original widgets, including Copilot, pull requests and issues, without leaving the page. The header, sidebars and page scrollbar stay in place. The extension follows the current GitHub theme.

**Saved** shows bookmarks from this device. The toolbar icon opens GitHub Home from other pages, leaving your current tab intact. Repository pages have no floating launcher or overlay.

### Filters and views

| View | What you will find |
| --- | --- |
| **For you** | Personalized picks based on your stars, projects and feedback |
| **New projects** | Repositories created in the past year |
| **Hidden gems** | Projects with 5 to 1,000 stars |
| **Saved** | Repositories you have bookmarked on this device |

Click the circular arrow next to the language filter for a new mix. Reopening Home also redraws the feed. Recent results get lower priority when similarly relevant alternatives exist. Narrow filters and small pools can still produce repeats. Saved bookmarks keep their usual order.

Filter by programming language or scroll to load up to 12 more results. Each card shows why the project appeared, its star and fork counts, and the time of its latest push. Open the repository to read the full details on GitHub.

Open **README** for a short text preview right in the card. **More like this** inserts up to three related projects underneath it. They must share a topic or have similar names or descriptions. Your filters still apply. You can keep exploring from any new card.

When you come back to Home, **Continue from** restores the last project or README you opened in For you, followed by up to 11 more cards from that visit. It also restores your filters. The fresh feed remains the default. Choose **×** to forget this position or turn off **Continue on return** in Feed settings. Unavailable, hidden or newly excluded cards may be skipped.

Choose **Interested** to encourage similar recommendations, **Save** to keep a local bookmark, or **Hide** to remove a project from future recommendations. You can undo a hide from the notification. Saving a project leaves your GitHub stars unchanged.

## How recommendations work

1. **Build a profile.** RepoCurrent imports up to 300 recent public stars without a token or 500 with one, plus up to 100 of your own public repositories. It also uses your chosen topics, likes, saves, clicks and optional visits. Older stars and feedback gradually carry less weight.
2. **Find candidates.** GitHub Search provides matches for your top topics and languages, alongside active and recently created projects. RepoCurrent merges results across queries and removes duplicates.
3. **Compare content.** The engine builds TF-IDF vectors from repository names, descriptions, topics and languages. It measures cosine similarity to your positive preferences and reduces scores for projects similar to those you have hidden.
4. **Find shared interests.** Optional collaborative filtering samples stargazers from up to two projects you starred. It compares up to three other users’ recent public stars with yours. A larger overlap gives their other projects more weight.
5. **Rank by fit.** Content relevance contributes 60% of the base score, shared stars 15%, activity 11%, popularity 8% and freshness 6%. Similarity to hidden projects can subtract up to 23 percentage points. With a profile, candidates need a topic, language, description or collaborative match. Selecting a language explicitly counts as a match.
6. **Adapt during browsing.** The next batch takes up to eight distinct recent projects into account. Interested, Save and More like this count more than opening a repository or previewing its README. Hide takes precedence. The extra weight fades with time and subsequent actions. It expires after 30 minutes. As similar projects fill the batch, their extra boost shrinks to leave room for other interests. Existing cards stay in place.
7. **Draw a fresh mix.** For each slot, the engine shortlists projects close to the strongest remaining personal match and the best overall score in that group. It favors projects missing from recent batches. A weighted random draw then balances score, similarity to earlier cards and repeated owners. The engine removes each pick before drawing again. An exceptional match can still return when no close alternative exists.

When you have no profile history, the feed starts with active, popular and recently created projects. New feedback influences subsequent batches. The model uses hand-tuned weights and a small sample of public activity. The model uses repository metadata. README text is only used for display.

## Privacy and permissions

- **GitHub access.** A content script on `github.com` detects navigation and reads your username on the homepage. It displays the feed only on a recognized, signed-in personal dashboard. The toolbar action uses `activeTab` to open GitHub Home.
- **Network requests.** The extension reads public repository data from `api.github.com`. GitHub receives the relevant usernames, repository names and search terms. RepoCurrent has no separate analytics service.
- **Reading and discovery.** Opening a preview requests the README from the GitHub API. The worker keeps up to 24 short plain-text excerpts in memory for reuse for up to 30 minutes. It loads no embedded images or scripts. A similarity request can run one additional GitHub search. Both features count against GitHub API limits.
- **Session and resume.** The short-term ranking context stays in the current page. Your usual feedback and project clicks still update your local profile. With Continue on return enabled (default), Chrome stores one position with project names, filters and a timestamp, discarded on the first check after seven days. No scroll timing or external analytics are collected.
- **Local storage.** Chrome stores your profile, feedback, saved projects and recommendation cache. To reduce repeats, the extension keeps up to 20 recent batches of repository names, filter settings and timestamps locally. It ignores batches older than 72 hours and removes them on the next feed request. This history is separate from optional visit tracking, which is off by default. Turning this option off stops new collection. Use **Reset local data** to clear previous feedback and bookmarks.
- **Profile changes.** Changing the username clears local recommendations, feedback and saved projects for the previous profile.
- **Optional token.** Under **API token and advanced settings**, use a fine-grained, read-only token limited to public resources. Reading your own stars may require read access to **Starring**. Chrome keeps the token in extension session storage until the browser restarts or the extension reloads.

## Troubleshooting

**The homepage looks unchanged.** Check that you are signed in to github.com and viewing your personal homepage. Confirm the extension is enabled and reload the tab after installation or an update. RepoCurrent leaves pages without a recognized dashboard container untouched. Changes to GitHub’s markup may require an extension update.

**The first load takes time.** RepoCurrent requests your public profile data and searches several sources. It caches the results for later visits. If your profile has few public stars, add topics manually.

**Results stop loading.** GitHub limits search requests and caps each query at 1,000 results. Wait for the rate limit to reset, change filters or try another topic. Stars outside the imported history can appear in the feed again.

See GitHub’s documentation on [stars](https://docs.github.com/en/rest/activity/starring), [search](https://docs.github.com/en/rest/search/search) and [REST API limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api).

## Development

| Files | Purpose |
| --- | --- |
| `manifest.json`, `icons/` | Chrome Manifest V3 configuration and toolbar icons |
| `background.js` | GitHub API calls, caching, profile updates and feedback |
| `recommender.js` | Content scoring, collaborative signals and diversity ranking |
| `content.js`, `feed.css`, `home.css` | Inline feed, theme styles and native dashboard visibility |
| `options.html`, `options.css`, `options.js` | Profile, token and data settings |
| `tests/` | Ranking, service worker and browser tests |

Run the automated tests from the repository root with Node.js 20 or later.

```sh
node --test tests/*.test.js
```

Homepage tests exercise the content script with a small DOM fixture. Service worker tests use mock GitHub responses. The optional browser smoke test requires Playwright and a Chromium build that supports unpacked extensions. Set `CHROMIUM` to your browser executable if it differs from `/usr/bin/chromium`.

```sh
node tests/browser-test.cjs
```

The browser test loads a synthetic GitHub page and mocked API responses. To check a live installation, switch between For you and Dashboard, scroll through several batches, save and hide a project, switch languages, and verify Saved. Visit a repository and navigate back to check that the feed appears only once.
