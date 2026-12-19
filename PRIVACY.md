# Starflow privacy policy

Effective December 19, 2026 · Chrome desktop, Firefox desktop and Firefox for Android

Starflow recommends public repositories on GitHub Home. Ranking runs inside your browser. The extension has no Starflow account, analytics endpoint, advertising service or data broker. The developer does not receive your profile, browsing history, token, feedback or reading time.

## What goes to GitHub

Starflow reads the signed-in GitHub username on GitHub pages to select a profile and detect account changes. You can set a different public username in settings. To find projects, the extension sends usernames, public repository names, GitHub topic and language search terms and activity filters to api.github.com. It requests recent public stars and repositories. Personal feedback can affect later topic and language searches. The GitHub API receives standard network information, including your IP address. API requests omit browser cookies and reject redirects.

Collaborative filtering is on by default. It samples public stargazers and their stars. People you follow is off by default. Enabling it requests your public following list and recent public stars from up to three accounts per day. Both controls are in Feed settings.

Repository visits are off by default. If enabled, Starflow recognizes public repository pages and can send their names to GitHub to look up metadata for ranking. Firefox asks separately for browsing activity permission. Disabling visits stops new collection. Reset local data to clear earlier feedback. Starflow does not request the browser history permission.

Opening a README requests the rendered document from GitHub. Supported images and badges load from GitHub and selected GitHub asset hosts, including the GitHub image proxy, without a referrer. Other image hosts are not contacted automatically. Following links opens the destination website in a new tab. GitHub and linked websites apply their own privacy policies.

## Your token

A token is optional. If supplied, it is verified with GitHub and stored in extension session storage. It is sent only to api.github.com. Use a read-only token limited to public resources. Remove token clears it separately from Reset local data. Browser restart or extension reload clears session storage. Removing the local token does not revoke it at GitHub.

## What stays on this device

Your browser stores settings, the account identifier, imported public metadata, selected interests, search cache, sampled star counts, bookmarks and feedback locally. Saved projects, explicit interests and hidden items remain until changed or reset. Opens and optional visits stop affecting ranking after 30 days and are cleaned up during feed requests. Weekly selections refresh on Mondays at 00:00 UTC. Recent recommendations are limited to 20 batches and 72 hours. Continue on return remembers one reading position for up to seven days. Expired records are removed on subsequent checks.

Reading hints are enabled by default. They use focused, visible reading pauses to adjust upcoming cards. The tab keeps up to four hints for 15 minutes. Session actions expire within 30 minutes. Closing the page clears its temporary ranking context. A provisional page may retain a copy in worker memory for up to 20 seconds. The worker reuses up to 24 rendered README responses in memory for up to 30 minutes. Older responses can remain in memory until cache cleanup or worker shutdown. Raw timing events are never sent to GitHub or stored on disk by Starflow.

## Controls and contact

Use Feed settings to turn off active reading time, position memory and personalization sources. Advanced settings lets you reset cached recommendations, feedback and bookmarks. The reset keeps your settings and username. Changing the configured username clears the old profile and saved projects. Uninstalling removes the extension and its local storage. Use separate browser profiles on shared devices.

Browser-managed installation and update checks are separate from recommendation requests. Firefox may contact Mozilla or the configured update host for release metadata and packages, sharing ordinary network information. Starflow does not attach recommendation data to update requests.

For privacy questions, contact the developer through the channel where you received Starflow or the GitHub project security page. Do not send tokens, private repository names or browsing history.
