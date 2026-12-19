# Starflow 1.6.0 validation

## Ranking comparison

We ran both engines on the same 320 synthetic projects, 40 deterministic draws per profile, 12 cards per draw and four warm-up rounds. Catalog labels distinguish two direct topics, two related topics and four unrelated topics. We counted unique repositories across draws without feeding impressions back. The benchmark separately checks the Hidden gems filter.

| Stars supplied to ranker | Unique in 1.5 | Unique in 1.6 | 1.6 direct / related / outside | 1.5 median | 1.6 median |
| ---: | ---: | ---: | --- | ---: | ---: |
| 0 | 102 | 102 | No target | 3.07 ms | 2.81 ms |
| 10 | 59 | 80 | 83.3% / 16.7% / 0% | 2.47 ms | 2.20 ms |
| 100 | 61 | 86 | 83.3% / 16.7% / 0% | 2.27 ms | 2.09 ms |
| 1,000 | 62 | 83 | 83.3% / 16.7% / 0% | 6.38 ms | 5.13 ms |

1.5 returned only direct matches for nonempty profiles. The tradeoff in 1.6 was two adjacent projects in place of two direct matches. Interpreting adjacent projects as relevant is a design assumption. Both versions already selected early projects in every Hidden gems slot on this fixture, so the test cannot establish a gain there.

Times include profile construction and ranking on one Node.js host. The 95th percentile at 10 stars rose from 4.67 to 8.00 ms and at 100 stars from 2.99 to 4.04 ms. Browser rendering, storage and network time are excluded. This experiment measures neither retention nor real-world preference. See [reproduction steps](CONTRIBUTING.md#build-and-test-both-browsers).

## GitHub API budget

The worker test uses synthetic GitHub responses with 100 results per star page, three search requests, one owner request and empty stargazer lists. Counts are for a cold visit without a token. The warm column counts only API calls required to return cached cards before background refresh.

| Public stars | Imported | Cold requests | Warm requests |
| ---: | ---: | ---: | ---: |
| 0 | 0 | 5 | 0 |
| 10 | 10 | 7 | 0 |
| 100 | 100 | 8 | 0 |
| 1,000 | 300 | 9 | 0 |

An exactly full page can require another request to establish the end. Shared-star sampling may read up to three additional accounts. Following is opt-in and may add four requests. A token permits up to 500 imported stars. The 1,000-star benchmark above passes the full synthetic profile directly to the ranker to exercise a larger workload. It does not reflect the import cap. Preparing a provisional page spends no network budget and records no impressions.

## Browser coverage

- The signed-in GitHub Home structure was inspected separately. The central target was a 644 px wide `main #dashboard > .news` with a header and two independent sidebars.
- Chromium exercises the extension with a synthetic signed-in dashboard and mocked GitHub responses. The suite checks keyboard navigation, onboarding, reactions, pagination, weekly picks, trending, theme variables and narrow widths.
- CI pushes also open real signed-out GitHub Home in clean profiles. The Firefox smoke test installs the temporary archive and uses a synthetic dashboard on the GitHub origin for positive-path checks. No account is logged into CI. Live API availability can vary. A visible empty or rate-limit state is accepted when GitHub cannot return cards.
- A full end-to-end session in an authenticated personal browser and feedback from beta testers are still needed.

## Security and privacy review

- No extra Chrome permissions. The browser packages include only the runtime allowlist. Firefox uses a separate MV3 background declaration. Its ZIP is unsigned.
- GitHub API calls omit ambient cookies and reject redirects. Token entry is limited to the extension options page. Session storage keeps the optional token out of the persistent profile. GitHub still receives the requested usernames, search terms and repository identifiers.
- Existing local feedback is migrated on use. Hidden projects stay excluded. Old passive activity is removed during feed cleanup after 30 days. The account guard pauses a previously bound feed on login changes. Use separate browser profiles on shared devices. The guard does not protect against local access to browser storage.
- The worker keeps provisional results in memory and invalidates them on feedback. In 1.6.0 README snippets and repository metadata rendered as text. Starting in 1.6.1 the browser suite also checks the restricted HTML reader. No external analytics or remote executable code is included.
- The CI workflow scans reachable history with a redacted audit and Gitleaks. Author email metadata remains visible by design. These checks cover known patterns and regressions, without guaranteeing the absence of all vulnerabilities or personal information.
