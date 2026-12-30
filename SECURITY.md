# Security Policy

This document outlines the security policy for the `sto-info-frontend` repository.

## Supported Versions

We provide security updates for the following versions:

| Version             | Supported          |
| :------------------ | :----------------- |
| development         | :white_check_mark: |
| production releases | :white_check_mark: |

Please ensure you are using the latest tagged release or the `development` branch for the most secure experience.

## Automated Security Testing

Automated security testing is performed on every pull request and on a regular schedule.

### Static Analysis Security Testing (SAST)

**Tool:** [GitHub CodeQL](https://codeql.github.com/)

- **What it does**: Scans the source code for common vulnerabilities, security hotspots, and coding errors using data flow analysis.
- **When it runs**:
  - On every push to `development` and `production`.
  - On pull requests targeting `development` or `production` (smart skips if no code changes).
  - Weekly full scan for deep analysis.

### Dependency Auditing

**Tool:** `npm audit`

- **What it does**: Checks the dependency tree for known vulnerabilities in third-party packages.
- **When it runs**:
  - On pull requests that modify `package.json` or `package-lock.json`.
  - Weekly on a schedule to catch newly discovered vulnerabilities.
- **Action**: Fails the build if "High" or "Critical" vulnerabilities are found in production dependencies.

## Known Dependency Advisory Follow-up

Both the production audit gate (`npm audit --audit-level=high --omit=dev`) and the full dependency audit (`npm audit`) report **zero advisories at any severity** (last verified 2026-12-29). On 2026-12-29 Dependabot had no open alerts. The `ws` override was removed, because `engine.io-client@6.6.9` now asks for a fixed `ws` itself, and Node.js moved to `24.24.0` (see below). On 2026-12-23 a new `jest-environment-jsdom` override moved the test environment from `jsdom` 26 to the project's own `jsdom@31.3.0`, taking `parse5` from `7.3.0` to `8.1.1` for GHSA-wp8c-jm64-5g84 (high, development tree). On 2026-12-17 a lock refresh moved `css-what` (under `@angular/build`) to `8.1.0` for GHSA-4x64-245j-54h4 and the `semver@6` copies under Jest and Istanbul to `6.3.2` for GHSA-rfgr-cjwv-66j6, both moderate and in the development tree, without an override. The `deepmerge` advisory (GHSA-gcqx-w48m-w2h4), which Jest still brings in through `jest-config`, was withdrawn on 2026-11-16. `braces` via `stylelint` (GHSA-vfj7-8cjw-p6xm) is not reported, although `braces@3.0.3` is still installed. See `docs/security.md` for both.

Active overrides are intentionally limited to advisories that still require forced transitive versions. All four are in the development tree:

- `glob` (versions `9.0.0` to `14.0.5` only) for GHSA-3g3m-2fjr-6pw4, GHSA-qxr8-q827-836c and GHSA-c6wh-w8c3-cv3g.
- `minimatch` (versions `7.0.0` to `11.0.9` only) for GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4 and GHSA-3924-r96c-gp9w.
- `jest-environment-jsdom` (its `jsdom` and `@types/jsdom` only) for GHSA-wp8c-jm64-5g84, in `parse5` under `jsdom@26`.
- `qs` for GHSA-q8mj-m7cp-5q26, GHSA-x5fp-wj9c-mxmx, GHSA-4mjr-xmp4-gh2g and GHSA-6pq8-jhm2-2vcw.

The `ws` override (GHSA-37g9-w4hg-h9qr, added 2026-12-02) was removed on 2026-12-29: every copy now resolves to `ws@8.23.4` without it. The `argparse`, `compression` and `vite` overrides were removed on 2026-11-13: the `sprintf-js` advisory behind `argparse` (GHSA-hp3w-g68c-fv3c) was withdrawn, and `serve` and `@angular/build` now pin the patched `compression` and `vite` themselves. The `@puppeteer/browsers`, `basic-ftp`, `tmp` and `uuid` overrides existed only for `@lhci/cli` and were removed with it on 2026-10-27.

### Runtime and CA trust (2026-10-27)

In October 2026 the private keys of eight eMudhra (emSign) intermediate certificates were confirmed compromised, and Node.js shipped security releases that distrust them. The frontend is a static site, so the runtime exposure is in the build and tooling, which run on Node: development, CI and the Render build all moved to **Node.js `24.22.1`** (`.nvmrc`, the engine range and every workflow), and the SonarQube scan action to `v8.4.0`. Font Awesome is now bundled from a committed stylesheet (`vendor/font-awesome/kit.css`) rather than loaded from `kit.fontawesome.com` at runtime, which removes one third-party script from every page.

### Node.js 24.22.3 (2026-11-22)

Node.js 24.22.3, released on 2026-11-10, is a security release fixing nine high-severity TLS and HTTP/2 flaws, among them a remotely reachable TLS server crash (CVE-2026-126051) and TLS resumption or renegotiation changing the SNI (CVE-2026-123872). Development, CI and the Render build moved to **Node.js `24.22.3`** (`.nvmrc`, the engine range, every workflow and the setup-project action).

### Node.js 24.24.0 (2026-12-29)

Node.js 24.24.0, released on 2026-12-07, is a security release with four high-severity fixes: an HTTP/2 use-after-free while a file is being sent (CVE-2026-143941), TLS renegotiation keeping a stale `authorized` flag (CVE-2026-143942), bracketed IPv6 server identities in TLS hostname checks (CVE-2026-143943) and prompts while parsing public PEM keys (CVE-2026-143948), plus eleven moderate TLS, HTTP/2 and HTTPS fixes. Development, CI and the Render build moved to **Node.js `24.24.0`** (`.nvmrc`, the engine range, every workflow and the setup-project action).

The current override inventory, rationale, and removal criteria are documented in `docs/security.md`.

### Property-based fuzz testing with fast-check

**What it does:**
Property-based fuzz testing generates thousands of random inputs to test code behaviour under unexpected conditions. This helps identify edge cases, crashes, and unhandled exceptions.

**When it runs:**

- **Pull requests**: Lightweight tests (~50 iterations per property) to provide fast feedback
- **Weekly schedule**: Comprehensive tests (~1000 iterations per property) for deep analysis
- **Manual trigger**: Available via workflow_dispatch with configurable iteration counts

**How to run locally:**

```bash
# Lightweight (fast feedback)
npm run test:fuzz

# Comprehensive (deep analysis)
npm run test:fuzz:full

# Custom iteration count
FUZZ_NUM_RUNS=500 npm run test:fuzz
```

**Current test coverage:**

- URL parsing and query parameter handling
- Environment configuration validation
- String manipulation utilities

### OWASP ZAP DAST scanning

**What it does:**
ZAP (Zed Attack Proxy) performs Dynamic Application Security Testing by actively scanning the running application for common web vulnerabilities.

**When it runs:**

- **Pull requests**: ZAP baseline scan against a **local build** (fast feedback on code changes).
- **Environment updates (Push)**: ZAP baseline scan against the **deployed site** (Development or Production) after a version bump. Uses a smart polling loop for up to 10 minutes to wait for the new version to be live.
- **Weekly schedule**: ZAP full scan against the development site for deep analysis.
- **Manual trigger**: Baseline or full scans can be triggered manually via `workflow_dispatch`.

**Scan execution details:**

- **Local scans**: Application built and served via `npx serve` on `localhost:4202`.
- **Remote scans**: Performed against `dev.startrekonline.info` or `startrekonline.info`.
- **WAF Bypass**: Scans use a custom `User-Agent` to bypass edge protection and WAF blocking.
- **Artifacts**: Reports stored as workflow artifacts for 30 days.

**Failure criteria:**

- Scan fails on Medium or High severity findings
- Low and Informational findings logged but do not fail the build

**Limitations:**

- **Authentication**: Scans run against unauthenticated endpoints only; authenticated user flows are not currently tested
- **Coverage**: Full scan uses automated spider which may not discover all routes; consider adding authenticated scan contexts in future
- **False positives**: Some findings may be false positives; tune via `.zap/rules.tsv`

**Tuning false positives:**

Edit `.zap/rules.tsv` to suppress known false positives:

```tsv
# Format: <scanId>	<action>	<url>
10202	IGNORE	https://example.com/known-safe-endpoint
```

Common scan IDs are documented in `.zap/rules.tsv`.

**How to interpret results:**

1. Download ZAP report artifact from workflow run
2. Open `index.html` in browser
3. Review findings by severity
4. Investigate Medium/High findings first
5. Add legitimate false positives to `.zap/rules.tsv`

### Continuous updates

Both fast-check and ZAP are updated regularly via Dependabot to ensure the latest vulnerability signatures and testing capabilities.

## Reporting a Vulnerability

If you discover a potential security vulnerability, please report it privately. Do **not** create public issues for security-related findings.

### How to Report

- Email: `support@startrekonline.info`
- Please provide a detailed summary of the vulnerability, including steps to reproduce.

### What Not to Include

- Do not include any Personal Identifiable Information (PII) or secrets in your report.
- Do not post details of the vulnerability in public GitHub issues or discussions.

### Response Expectations

- We aim to acknowledge your report within 48 to 72 hours.
- We will provide a timeline for a fix if the vulnerability is confirmed.
- We appreciate your patience and cooperation in protecting the project.
