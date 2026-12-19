# Security policy

## Supported versions

Security fixes target the latest [Starflow release](https://github.com/alex-manko-official/starflow/releases/latest). If you run an unpacked copy, replace its files with the latest release, reload the extension and refresh open GitHub tabs.

## Report a concern privately

1. Open the repository’s [Security tab](https://github.com/alex-manko-official/starflow/security). If **Report a vulnerability** is available, use it to contact the maintainer privately.
2. If that option is unavailable, contact the maintainer through the private channel used to invite you. If you have no private channel, open an issue titled **Request for a private reporting channel** and ask only how to make contact. Keep all details private until a secure channel is available.
3. In the private report, include the affected version, platform, impact and the shortest steps that reproduce the problem on a test account. Use invented data. Mention any immediate mitigation you have verified.

Never include a real token, session cookie, private repository name, account export or unredacted screenshot. Avoid posting a proof of concept in a public pull request. Coordinate disclosure with the maintainer so users can update first.

## What to report

- A repository description or README preview that can execute code in the feed.
- An extension message that exposes credentials or reads data across accounts.
- Unexpected network requests, private data in recommendations, or activity recorded after its setting is disabled.
- A release that differs unexpectedly from its source or contains sensitive information.

## If you exposed a token

Revoke the token in [GitHub developer settings](https://github.com/settings/tokens) immediately. In Starflow, select **API token and advanced settings → Remove token**. Review recent account activity. Removing a local copy does not revoke the token at GitHub.

If a secret entered Git history, treat it as compromised even after removing it from the latest commit. Rotate it first. Coordinate any history rewrite with maintainers and collaborators. Check copies in logs, release archives and forks separately.

## Data boundaries

Starflow reads public project metadata and rendered README documents through GitHub’s API. The reader copies supported markup into new DOM nodes and limits automatic image requests to GitHub hosts. See the [privacy policy](PRIVACY.md). The optional token belongs in extension session storage and is sent only to `api.github.com`. Prefer the smallest read-only permissions. Never grant write access for recommendations. **Reset local data** clears the local recommendation cache, feedback, bookmarks and reading position. Use **Remove token** separately. See [Privacy and controls](README.md#privacy-and-controls) for the other settings.
