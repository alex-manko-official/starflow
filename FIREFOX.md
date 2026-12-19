# Firefox distribution

Starflow 1.6.3 targets Firefox Desktop 140+ and Firefox for Android 142+ on tablets and phones. Firefox for iOS and iPadOS does not support these extensions. The desktop and Android packages share an ID and a single listing. The same signed XPI can be downloaded from GitHub Releases. Never rename a ZIP to XPI or disable signature enforcement.

## Review notes

The package contains readable JavaScript, CSS, HTML, and local icons. It uses no bundler, runtime CDN, remote executable code or telemetry. Python 3.10+ and the standard library are enough to rebuild all browser packages with `python3 package.py ../dist`. The Firefox variant uses an MV3 event page with a fixed add-on ID. The build script copies the listed files without transforming the JavaScript.

1. Open a personal dashboard at https://github.com/ while signed in. Starflow replaces the central feed and preserves navigation and sidebars. Dashboard restores GitHub’s original content. Signed-out pages remain unchanged.
2. Select topics or skip the picker. No token is needed. Use a public GitHub username in Feed settings to select a profile. No Starflow account or payment is required.
3. Click README on a recommendation. GitHub renders the document. Starflow builds a new, restricted DOM tree from the response. Scripts, frames, raw event handlers, arbitrary CSS, remote fonts and arbitrary image origins are excluded. Open the original for unsupported media.
4. Save or hide a card, change views, and try the J and K keys. Open advanced settings to inspect the bundled privacy policy, manage an optional token, or reset local data.
5. Repository visits are off by default. In advanced settings, enable visits and save to request optional Firefox browsing activity permission. Test permission revocation in about:addons. Other feed features continue to work.

The extension needs storage for profile and recommendation state, activeTab for the toolbar action, GitHub page access for Home integration and optional public repository detection, and api.github.com for GitHub REST requests. The [privacy policy](PRIVACY.md) describes all data flows. The required Firefox categories cover usernames and optional authentication, website metadata and discovery search terms. The optional browsing activity permission covers public repository visits. Ranking, reading hints and explicit feedback are processed locally.

## How to ship an update

A push runs tests. It does not publish an extension. Never commit signing keys, credentials or session tokens.

1. Increase the version in `manifest.json`. Run `node --test tests/*.test.js` and `python3 package.py ../dist`. Keep the existing add-on ID. Check both desktop and touch layouts on GitHub Home before release.
2. Open [Mozilla Developer Hub](https://addons.mozilla.org/developers/). Choose **Starflow → Manage Status & Versions → Upload a New Version → On this site**. Upload **Starflow-VERSION-Firefox-AMO.zip**. Check both Firefox and Firefox for Android. The listed build must omit the custom update URL.
3. Attach the source and build instructions. Include the release commit, Linux, Python 3.10+ with zlib and the build command above. Verify a fresh build before submitting. Wait for approval and download the signed XPI. For a pending review, keep the previous signed release and update feed intact.
4. From the matching source checkout run `python3 firefox_update.py PATH_TO_SIGNED_XPI ../channel --listed`. This checks the build inputs against the signed package and generates a byte-identical XPI copy with its SHA-256 digest in `updates.json`. Firefox verifies the actual signature.
5. Attach the XPI and Chrome ZIP to the matching vVERSION release. Keep older builds available. Verify the public download and digest before committing the new `updates.json` at the repository root. Update installation links and check the raw URL after cache propagation. Test an upgrade in a clean Firefox profile.

## How updates reach users

The original 1.6.2 XPI checks [updates.json](https://raw.githubusercontent.com/alex-manko-official/starflow/main/updates.json). It can receive the signed catalog build via GitHub. From that version onward, Firefox uses Mozilla's update service even for a copy downloaded from GitHub. Users can disable automatic updates in the browser. Firefox checks periodically, so delivery is not instant.

The plain Firefox ZIP with a custom update URL is retained for self-hosted testing. Only the AMO ZIP is intended for the public catalog. The Chrome ZIP is for manual installation. See [Mozilla update guidance](https://extensionworkshop.com/documentation/manage/updating-your-extension/).

## Verification

On pushes to upstream main, CI fetches the published XPI without credentials, verifies its release URL, digest, manifest version, update settings and ID, then installs it in a disposable Firefox profile. For 1.6.3 it also tests installation over the original signed 1.6.2 release. Pull requests check packaging without installing contributed binaries permanently. Touch emulation checks phone and tablet widths, both color schemes and opening a README. It does not replace testing on physical Android hardware.
