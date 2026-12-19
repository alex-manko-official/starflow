# Contributing to Starflow

A useful first contribution is a small example of something the feed gets wrong. For instance, can a hidden repository return after you change languages? A reproducible case helps even if you have no patch yet.

## Start with a report

- Search [existing issues](https://github.com/alex-manko-official/starflow/issues) first. For a bug, include the extension and browser versions, operating system, steps, expected behavior and actual result.
- For a ranking issue, describe the topics and filters and give a few **public** example projects. Replace personal activity with synthetic data.
- For design changes, include a light and dark screenshot when useful. Crop out names, private projects, notifications and tokens.
- For a possible vulnerability or unintended disclosure, use the [security policy](SECURITY.md) before sharing any details.

## Send a patch

1. [Fork Starflow](https://github.com/alex-manko-official/starflow/fork) and clone your fork. Create a branch from `main` for one change.
2. Run the tests below. Push your branch to your fork and [open a pull request](https://github.com/alex-manko-official/starflow/compare) against `alex-manko-official/starflow:main`.
3. Link a related issue if one exists. Explain how a reviewer can reproduce the problem and verify your fix. Watch the checks and respond to review comments.

You can work on documentation, sample data or tests without signing a browser package. Leave version numbers, signed binaries and the update manifest to the release maintainer.

## Run locally

1. Open a terminal in your local Starflow checkout.
2. Open `chrome://extensions` in a separate Chrome profile. Enable **Developer mode**, choose **Load unpacked** and select the directory containing `manifest.json`. No build step is required.
3. Sign in to GitHub in that profile and visit [Home](https://github.com/). You can test without supplying a token. After each change, reload the extension and refresh the page.

Use Node.js 22 to match CI. Run the following from the project root.

```sh
node --test tests/*.test.js
node tests/compare.cjs
```

The first command exercises the ranking engine, the Home UI and the service worker with fixtures. The second runs a repeatable comparison across six synthetic topics. Use it to catch ranking regressions. Real engagement needs separate evidence.

## Exercise the unpacked extension

The smoke test uses Playwright, a fresh Chromium profile, a test page at the GitHub Home URL and local API responses. No GitHub login is needed. The following example keeps test dependencies outside the extension directory on macOS and Linux.

```sh
tools="$(mktemp -d)"
npm install --prefix "$tools" --ignore-scripts --no-audit --no-fund playwright@1.56.1
export NODE_PATH="$tools/node_modules"
"$tools/node_modules/.bin/playwright" install chromium
node tests/browser-test.cjs
```

Set `CHROMIUM` to an extension-capable browser binary to override Playwright's browser. To capture the demo, set `STARFLOW_FRAMES` to an empty output directory when running the browser test. The [Tests workflow](.github/workflows/tests.yml) includes the FFmpeg command. Maintainers can run it manually from Actions to generate a fresh demo artifact.

## Before opening a pull request

- Keep changes focused. Explain the problem, your approach and the tests you ran. Mention any impact on permissions, storage, network traffic or ranking.
- Add a regression test for behavior changes. For ranking tests, control the clock and random seed. Compare both useful and misleading signals.
- For UI changes, check scrolling, keyboard focus, light and dark themes, switching to Dashboard, saving, hiding and undoing. Navigate away and back to check for duplicate mounts.
- Keep interface text and documentation in English. Avoid remote scripts, analytics and unnecessary permissions. Use text nodes for untrusted repository content.
- Review your staged diff and commit identity. If you want to keep your address private, configure a GitHub-provided no-reply address **before** committing.

## History review

Run `node tests/history-audit.cjs` in a full clone with the relevant refs fetched. It checks paths, messages, author metadata, tags and content reachable from local refs. It reports categories and object IDs without printing matches. Direct author addresses produce a privacy warning. Suspected sensitive content fails the check. CI also runs Gitleaks with redaction across all fetched refs.

Review warnings privately. Never post raw scanner output containing secrets. A clean scan cannot rule out every kind of personal data. Inspect media and release artifacts separately before publication.

Contributions are covered by the [MIT License](LICENSE).

## Build and test both browsers

Run `python3 package.py ../dist` with Python 3.10+ to build the Chrome, Firefox self-hosted and Firefox AMO archives from the runtime allowlist. See [Firefox distribution](FIREFOX.md) for signing and update instructions. Firefox uses an MV3 background page that loads the engine first. For temporary desktop testing, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select the Firefox AMO ZIP. Use a disposable profile.

With Firefox and geckodriver on PATH, `python3 -B tests/firefox.py` temporarily installs the Firefox AMO archive in a clean headless profile. Add `STARFLOW_LIVE=1` to check signed-out GitHub Home, then render sample dashboard markup in that disposable browser and check the worker and Dashboard switch. The live test may make public GitHub API calls. It needs no credentials. The Chromium suite runs this additional check on CI pushes and uses a mocked feed for deterministic interaction tests.

For the version comparison, extract the previous engine and keep it outside the extension folder.

```sh
git show v1.5.0:recommender.js > ../v150.cjs
node tests/benchmark.cjs ../v150.cjs
```
