# Firefox distribution

Starflow 1.6.2 targets Firefox Desktop 140+. Use the [Mozilla-signed XPI](https://github.com/alex-manko-official/starflow/releases/download/v1.6.2/Starflow-1.6.2.xpi) for permanent installation. The ZIP is for development and submission to Mozilla. Do not rename the ZIP or disable signature enforcement.

## Review notes

The package contains readable JavaScript, CSS, HTML, and local icons. It uses no bundler, runtime CDN, remote executable code or telemetry. Python 3.10+ and the standard library are enough to rebuild both browser packages with `python3 package.py ../dist`. The Firefox variant uses an MV3 event page with a fixed add-on ID. The build script copies the listed files without transforming the JavaScript.

1. Open a personal dashboard at https://github.com/ while signed in. Starflow replaces the central feed and preserves navigation and sidebars. Dashboard restores GitHub’s original content. Signed-out pages remain unchanged.
2. Select topics or skip the picker. No token is needed. Use a public GitHub username in Feed settings to select a profile. No Starflow account or payment is required.
3. Click README on a recommendation. GitHub renders the document. Starflow builds a new, restricted DOM tree from the response. Scripts, frames, raw event handlers, arbitrary CSS, remote fonts and arbitrary image origins are excluded. Open the original for unsupported media.
4. Save or hide a card, change views, and try the J and K keys. Open advanced settings to inspect the bundled privacy policy, manage an optional token, or reset local data.
5. Repository visits are off by default. In advanced settings, enable visits and save to request optional Firefox browsing activity permission. Test permission revocation in about:addons. Other feed features continue to work.

The extension needs storage for profile and recommendation state, activeTab for the toolbar action, GitHub page access for Home integration and optional public repository detection, and api.github.com for GitHub REST requests. The [privacy policy](PRIVACY.md) describes all data flows. The required Firefox categories cover usernames and optional authentication, website metadata and discovery search terms. The optional browsing activity permission covers public repository visits. Ranking, reading hints and explicit feedback are processed locally.

## Unlisted signing and update checks

Use [Mozilla Developer Hub](https://addons.mozilla.org/developers/) and select **On your own**. The self-distributed archive includes an HTTPS update manifest URL. Keep the same add-on ID and update URL in subsequent versions. Never commit signing credentials, API keys, session cookies or passwords. A listed build must omit the custom update URL and use Mozilla's update service.

Run `web-ext lint --self-hosted --source-dir PATH_TO_EXTRACTED_FIREFOX_ZIP` before submission. The integrated browser test runs this validation on GitHub Actions. Supply this review guide and the privacy policy when requested. A first submission can require acceptance of the developer agreement by the account owner.

After Mozilla returns the signed package, use `python3 firefox_update.py PATH_TO_SIGNED_XPI ../channel`. The script rejects a ZIP missing Mozilla signature metadata or a payload that differs from the release. It emits the XPI and updates.json with its SHA-256 digest. Firefox verifies the actual signature. The update manifest is read from the public main branch at https://raw.githubusercontent.com/alex-manko-official/starflow/main/updates.json. Only include published, signed builds.

Attach the generated Starflow-VERSION.xpi to the matching vVERSION release. Keep older builds available. Download the asset without credentials and verify the SHA-256 digest before committing the generated updates.json at the repository root. Check the raw URL after cache propagation. Test a version upgrade in a clean Firefox profile. If signing is pending, leave the last published update in place. The feed starts empty. See [Mozilla update guidance](https://extensionworkshop.com/documentation/manage/updating-your-extension/).

On pushes to the upstream main branch, the Firefox integration test downloads the XPI referenced by the committed feed without credentials. It verifies the release URL, digest, manifest version, update URL and ID, then asks Firefox to install it as a permanent extension in a disposable profile. Pull requests validate the manifest locally without installing a contributed binary.
