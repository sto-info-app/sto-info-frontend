# Security overrides

This document explains the dependency overrides currently in use in this repository.

Source of truth: `package.json` `overrides` section.

## Why overrides are used

Overrides force safe dependency versions when a vulnerable or undesired version would otherwise be selected by the dependency tree.

Use overrides when:

- A transitive dependency range allows a vulnerable version.
- Upstream packages have not yet updated their dependency constraints.
- We need consistent dependency resolution across local, CI, and release builds.

## Active overrides

| Override key                 | Forced version                               | Scope                              | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------- | -------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `glob@>=9.0.0 <14.0.6`       | `^14.0.6`                                    | Vulnerable versions only           | GHSA-3g3m-2fjr-6pw4 (moderate; an aborted glob walk keeps traversing the filesystem) covers `glob` `9.0.0` to `13.0.6` and `14.0.0` to `14.0.1`. GHSA-qxr8-q827-836c (moderate, published 2026-12-01; `ignore` patterns skip the brace-expansion limit) covers `13.0.5` to `14.0.5`, and GHSA-c6wh-w8c3-cv3g (moderate, published 2026-12-04; an absolute `ignore` pattern is skipped when the `root` or `cwd` path contains braces) every release up to `14.0.5`, so `14.0.6` is the only fixed line and a `glob@^10` or `glob@^13` consumer has no fix of its own. `test-exclude@7.0.2` (under `babel-plugin-istanbul`) asks for `glob@^10.4.1`, and `@jest/reporters`, `jest-config` and `jest-runtime` `30.5.2` for `glob@^13.0.6`. Added 2026-11-13; the key's upper bound was raised from `<14.0.2` on 2026-12-02 to cover the second advisory. Dev tree only.                                                                                                                                                                                                                                                                    |
| `jest-environment-jsdom`     | `jsdom`: `$jsdom`, `@types/jsdom`: `^30.0.0` | Scoped to `jest-environment-jsdom` | GHSA-wp8c-jm64-5g84 (high; incorrect low-surrogate pairing lets crafted HTML hang the parser) covers `parse5` `7.0.0` to `8.1.0`, fixed in `8.1.1`. `jest-environment-jsdom@30.5.2`, the newest release and the environment every spec runs in, depends on `jsdom@^26.1.0` → `parse5@7.3.0`, and on `@types/jsdom@^21.1.7`, which also asks for `parse5@^7`. Neither has a 7.x fix. The override points the environment at the `jsdom@31.3.0` the project already declares (which uses `parse5@8.1.1`), and at the matching types. Added 2026-12-23. Dev tree only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `minimatch@>=7.0.0 <11.0.10` | `^11.0.10`                                   | Vulnerable versions only           | GHSA-g3hv-75wg-m249 (moderate; denial of service through pattern-part amplification) covers `minimatch` `7.0.0` to `11.0.0`, GHSA-c859-jr93-m5j4 (moderate, published 2026-12-01; `minimatch.escape()` output can match more or less than its input) covers `7.4.0` to `11.0.7`, and GHSA-3924-r96c-gp9w (low, published 2026-12-04; a `__proto__` pattern bypasses the matcher cache's key weighting) covers `11.0.6` to `11.0.9`. None was backported to 9.x or 10.x. `eslint@10.14.0`, `@eslint/config-array`, `@typescript-eslint/typescript-estree`, `test-exclude` and `@stryker-mutator/core@10.1.1` all ask for `minimatch@^10`. `serve-handler` keeps its own `minimatch@3.1.5`, which is outside every advisory and outside the key's range. Added 2026-11-13; raised from `^11.0.8` on 2026-11-24 to track the current release; the key's upper bound was raised from `<11.0.1` on 2026-12-02 for the second advisory, and to `<11.0.10` with a `^11.0.10` floor on 2026-12-09 for the third. The installed copy was already `11.0.10`; the floor keeps a stale lock from bringing back `11.0.6` to `11.0.9`. Dev tree only. |
| `qs`                         | `6.17.1`                                     | Global                             | `typed-rest-client@2.3.1`, which `@stryker-mutator/core@10.1.1` still pins (`~2.3.0`), exact-pins `qs@6.15.1` (GHSA-q8mj-m7cp-5q26, GHSA-x5fp-wj9c-mxmx, GHSA-4mjr-xmp4-gh2g, GHSA-6pq8-jhm2-2vcw; vulnerable up to `6.16.0`). `typed-rest-client` moved to `qs@^6.16.0` in `3.1.1`; `3.1.0` and earlier are still flagged. Raised from `6.17.0` on 2026-11-13 to track the current release. Dev tree only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

The `glob` and `minimatch` keys carry a version range, so each applies
only to copies inside its advisories. Once every consumer asks for a fixed
release the key matches nothing and can be deleted. Both keys move a
dependency across a major version from what its parent declared, so lint, the
build, the full Jest suite with coverage and the fuzz suite were run against
them on 2026-11-13.

The `jest-environment-jsdom` entry moves every spec from `jsdom` 26 to 31. Lint, both builds, the spec and e2e type-checks, the full Jest suite with coverage and the fuzz suite were run against it on 2026-12-23. jsdom 31 is closer to a browser in two ways the suite noticed. It refuses focus inside `[hidden]` content, which exposed a real bug: Settings focused a setting inside a folded section before the section had unfolded, so the focus was lost in browsers too. Settings now waits for the next render. It also implements `matchMedia`, so the header spec now removes it explicitly to cover browsers without it.

**When the `jest-environment-jsdom` override can go**: when `jest-environment-jsdom` depends on `jsdom@27.0.1` or later and `@types/jsdom@28.0.2` or later, the first releases on `parse5@^8`. Check with:

```sh
npm view jest-environment-jsdom@latest dependencies
npm ls parse5 jsdom
```

On 2026-12-29 `jest-preset-angular` moved to `18.0.0`. Its only breaking changes drop Angular 20 and Node 20, and it builds on `@jest/environment-jsdom-abstract@30.5.2`, which uses the project's `jsdom@31.3.0` either way. `jest-environment-jsdom@30.5.2` is still the newest release and still depends on `jsdom@^26.1.0`, so the override stays.

### Override removed on 2026-12-29

- `ws@>=8.0.0 <8.23.0` (`^8.23.1`), added 2026-12-02 for GHSA-37g9-w4hg-h9qr
  (high; unbounded pong replies to a ping flood), because
  `socket.io-client@4.8.4` → `engine.io-client@6.6.8` pinned `ws@~8.21.0`. It
  was the only override the production audit gate depended on.
  `engine.io-client@6.6.9` (2026-12-11) asks for `ws@^8.23.0`, and
  `puppeteer-core@26.3.0` for `ws@^8.23.1`, so with the lock file updated
  every copy resolves to `ws@8.23.4` without the entry, and both audits stay
  at zero.

### Overrides removed on 2026-11-13

- `argparse` (`^2.0.1`) existed to drop `sprintf-js` from the tree for
  GHSA-hp3w-g68c-fv3c. GitHub withdrew that advisory on 2026-10-22. `js-yaml@3`
  (under `@istanbuljs/load-nyc-config`) is back on the `argparse@1` it
  declares, `sprintf-js@1.0.3` is installed again, and `npm audit` does not
  report it.
- `compression` (`1.8.2`): `serve@14.2.8` pins `compression@1.8.2` itself.
- `vite` (`8.3.5`): `@angular/build@22.2.7` pins `vite@8.3.5` itself.

Each was checked by deleting the entry, resolving the tree again and
re-running `npm audit`.

### Overrides removed with Lighthouse CI (2026-10-27)

`@lhci/cli@0.15.1` exact-pinned `lighthouse@12.6.1`, whose
`puppeteer-core@24` → `chromium-bidi@14` chain carries `zod@3`
(GHSA-mrhx-c7xc-m3w5, no `zod@3` fix). `@lhci/cli` had no release since June
2025, so it was replaced by `scripts/lighthouse-audit.mjs` driving
`lighthouse@13` directly. That removed the whole chain, and with it the
`@puppeteer/browsers`, `basic-ftp`, `tmp` and `uuid` overrides, which existed
only for it: `puppeteer-core@25` already depends on `@puppeteer/browsers@3`
(so `extract-zip` stays out of the tree), and `jest-junit` resolves a patched
`uuid@14` without help.

## Known advisory with no remediation

### `deepmerge` (GHSA-gcqx-w48m-w2h4) — withdrawn 2026-11-16

`jest` → `jest-config` → `deepmerge@4.3.1` was flagged at **low** severity
for prototype poisoning of the object `mergeObject()` returns. GitHub withdrew
the advisory on 2026-11-16, so `npm audit` no longer reports it. No fixed
release was published: `4.3.1` is still the newest `deepmerge`.

### `braces` (GHSA-vfj7-8cjw-p6xm) — dev tree only, no fixed release

`stylelint@17.16.0` → `micromatch@4.0.8` → `braces@3.0.3` is flagged at **high**
severity for stack exhaustion on deeply nested brace patterns. `3.0.3` is the
newest `braces` ever published and the advisory covers `<=3.0.3`, so there is
nothing to pin to and nothing to override; the audit's only suggestion is a
downgrade to `stylelint@7.7.0`. `braces` is reached only through Stylelint's
file globbing of the project's own `src/**/*.scss` patterns, never from
untrusted input, and `npm audit --omit=dev` does not see it. As of 2026-10-27
`npm audit` no longer reports it although `braces@3.0.3` is still installed
(still true on 2026-11-13), so re-check before deleting this note.

**When it can be remediated**: when `braces` publishes a fix or `micromatch`
drops it. Check with:

```sh
npm view braces@latest version
npm ls braces
```

## Pinned-by-upstream dependencies (not overrides)

These are not `overrides` entries, but they are the reason `npm outdated` shows a
newer `latest` that this project deliberately does not take.

### `typescript` stays on `~6.0.3` (re-checked 2026-12-29)

On 2026-12-29 `typescript@7.1.2` is the latest release, and the gates below
still hold: `@angular/compiler-cli@22.3.4` declares `>=6.0 <6.1`,
`typescript-eslint@8.79.0` `<6.1.0` and `ts-jest@29.4.16` `<7`.

`typescript@7.0.2` is published, but it no longer ships the JavaScript compiler
API (only `unstable/*` entry points), and the tools that load that API all gate
on 6.x: `@angular/compiler-cli@22.3.0` and `typescript-eslint@8.74.0` declare
`>=6.0 <6.1` / `<6.1.0`, and `ts-jest@29.4.15` `<7`. Dependabot ignores
TypeScript majors for that reason (`.github/dependabot.yml`).

The code itself is ready: `tsc -p tsconfig.spec.json --noEmit` passes on
`typescript@7.0.2`, and the tsconfigs no longer need `ignoreDeprecations`
(`baseUrl` is gone; `src/*` is an explicit `paths` alias).

**When it can be retried**: when Angular, `typescript-eslint` and `ts-jest`
all declare a `typescript@7` peer range. Check with:

```sh
npm view @angular/compiler-cli@latest peerDependencies.typescript
npm view typescript-eslint@latest peerDependencies.typescript
npm view ts-jest@latest peerDependencies.typescript
```

### `fast-check` stays on 4.x (checked 2026-12-29)

`fast-check@5.0.1` is published (Dependabot PR #1298), but the fuzz specs stay
on `^4.11.1`. 5.x is not a security release, and in 5.x `fc.assert` always
returns a promise: none of the 42 `fc.assert` calls in the specs is awaited,
so a failing property would no longer fail its test. 5.x also drops the
CommonJS bundle that Jest loads here, and moves several runner options into
plugins. Retry as a change of its own: await every `fc.assert` (the 5.x
migration guide offers `@fast-check/codemod`), then run `npm run test:fuzz`
and the full suite.

### Unused dependencies removed (2026-09-03)

A dependency audit (`depcheck`, then a manual check of every candidate against
`src/`, the SCSS entry points, `angular.json`, the npm scripts, and every config
file) removed seventeen packages that nothing referenced. Each removal was
confirmed with `npm run lint`, `npm run lint:style`, `npm run build`,
`npm run test:cov`, and `npm run test:fuzz`.

**Runtime dependencies** — none of these were imported anywhere in `src/`, and
none appear in the SCSS entry points listed in `angular.json`:

| Removed                             | Note                                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `@angular/platform-browser-dynamic` | Deprecated by Angular. Not imported; `setup-jest.ts` bootstraps through `jest-preset-angular/setup-env/zone`. |
| `moment`                            | The 23 `grep` hits for "moment" in `src/` are all the English word in comments and message strings.           |
| `ngx-toastr`                        | No import and no stylesheet reference.                                                                        |
| `ngx-pagination`                    | No import.                                                                                                    |
| `lru-cache`                         | No import.                                                                                                    |
| `glob`                              | No import — the `glob` hits in `angular.json` are asset-glob keys, and those in `src/` are `globalThis`.      |
| `rimraf`                            | No import and not referenced by any npm script.                                                               |
| `http-proxy-middleware`             | No import; the project defines no `proxyConfig` in `angular.json`.                                            |
| `@eslint/config-array`              | Not referenced by `eslint.config.mjs`; leftover from an old transitive-deprecation workaround.                |
| `@eslint/object-schema`             | Same.                                                                                                         |

**Dev dependencies** — redundant because the meta-package already pins them at
the identical version:

| Removed                                  | Provided instead by                                                      |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| `@angular-eslint/builder`                | `angular-eslint@22.2.0`, which depends on it at exactly `22.2.0`         |
| `@angular-eslint/eslint-plugin`          | `angular-eslint@22.2.0`                                                  |
| `@angular-eslint/eslint-plugin-template` | `angular-eslint@22.2.0`                                                  |
| `@angular-eslint/template-parser`        | `angular-eslint@22.2.0`                                                  |
| `@typescript-eslint/eslint-plugin`       | `typescript-eslint@8.69.0`, which depends on it at exactly `8.69.0`      |
| `@typescript-eslint/parser`              | `typescript-eslint@8.69.0`                                               |
| `@eslint/eslintrc`                       | Nothing — not imported by `eslint.config.mjs`, which is pure flat config |

**Verified against CI**: no workflow in `.github/` references any removed
package, and none of the removals touch a command the workflows run.

#### Kept despite being flagged

`depcheck` also flagged these; each was checked and **kept**:

| Package                                                               | Why it stays                                                                                                                         |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `jest-environment-jsdom`                                              | Required. Removing it fails every spec with `Test environment jest-environment-jsdom cannot be found` — Jest 28+ no longer ships it. |
| `tslib`                                                               | Required. `tsconfig.json` sets `"importHelpers": true`, so the compiler emits `tslib` imports.                                       |
| `@angular/build`                                                      | The builder for every target in `angular.json` (`@angular/build:application`).                                                       |
| `cross-env`                                                           | Used by five npm scripts.                                                                                                            |
| `stylelint-config-standard-scss`                                      | Extended by `.stylelintrc`.                                                                                                          |
| `@stryker-mutator/jest-runner`, `@stryker-mutator/typescript-checker` | Resolved by name from `stryker.config.json` (`testRunner: "jest"`, `checkers: ["typescript"]`).                                      |

### Dead Prettier option removed (2026-09-03)

`.prettierrc` carried `"arrayBracketSpacing": true`, which is not a Prettier
option (it is an ESLint rule name). Prettier logged
`Ignored unknown option { arrayBracketSpacing: true }` on every run, including
every format-on-save in VS Code. Removed here and from the backend, which had
the same key.

### `@angular/animations` — deprecated but not removable

`npm install` prints one Angular deprecation notice:

```
@angular/animations is deprecated. Use `animate.enter` and `animate.leave` instead.
```

The package is current (`22.1.4`, the `latest` tag) and **cannot** be dropped:
`@angular/platform-browser@22.1.4` depends on it, and the app imports through
that path — `provideAnimationsAsync` from `@angular/platform-browser/animations`
in [src/main.ts](../src/main.ts), plus `NoopAnimationsModule` /
`provideNoopAnimations` across the specs. Migrating to `animate.enter` /
`animate.leave` is an application change, not dependency maintenance.

`@angular/platform-browser-dynamic`, which carried the same kind of notice, _was_
unused and has been removed — see [Unused dependencies removed](#unused-dependencies-removed-2026-09-03).

## Removed overrides

The following overrides were removed because they are no longer required:

- **2026-12-29**: `ws` — `engine.io-client@6.6.9` and `puppeteer-core@26.3.0` now ask for a fixed `ws` themselves. See [Override removed on 2026-12-29](#override-removed-on-2026-12-29).

- **2026-11-13**: `argparse`, `compression`, `vite` — the `sprintf-js` advisory behind `argparse` was withdrawn, and `serve@14.2.8` and `@angular/build@22.2.7` now pin the patched `compression` and `vite` themselves. See [Overrides removed on 2026-11-13](#overrides-removed-on-2026-11-13).

- **2026-10-27**: `@puppeteer/browsers`, `basic-ftp`, `tmp`, `uuid` — removed with `@lhci/cli`. See [Overrides removed with Lighthouse CI](#overrides-removed-with-lighthouse-ci-2026-10-27).

- **2026-09-03**: `@hono/node-server` — `@angular/cli@22.1.7` now pulls `@modelcontextprotocol/sdk@1.30.0`, which resolves `@hono/node-server@2.0.11` on its own. Verified by deleting the entry, reinstalling, and confirming `npm ls @hono/node-server` still reports `2.0.11` with `npm audit` at 0.

- **2026-08-05**: `brace-expansion`, `esbuild`, `js-yaml` — Verified redundant by removing overrides, reinstalling, and re-running `npm audit` + `npm audit --omit=dev`. Both audits remain at 0 with these entries removed.

- **2026-07-21**: `@babel/core`, `basic-ftp`, `piscina`, `undici`, `ws`, `picomatch`, `express → path-to-regexp`, `router → path-to-regexp` — Verified redundant by removing every override, reinstalling, and auditing: the tree now resolves all of these to non-vulnerable versions naturally, and `npm audit` stays at 0 with only the active overrides listed above restored. Build, lint, and the full test suite pass without them.
- **2026-05-27**: `handlebars`, `lodash`, `lodash-es`, `yaml` — Upstream dependency ranges now resolve to patched releases without an override.
- **2026-03-21**: `flatted: 3.4.1` — Removed; the pin was itself in the vulnerable range (GHSA-rf6f-7fwh-wjgh, prototype pollution in `<=3.4.1`). `flat-cache`'s `^3.2.9` constraint now naturally resolves to `3.4.2` which contains the fix.
- **2026-03-17**: `eslint: 9.37.0` — Upgraded to eslint@^10.0.3. Peer-dependencies are now properly resolved in v10.x.
- **2026-03-17**: `minimatch@<3.1.4` — No longer needed; eslint v10.x and other dependencies now resolve properly.

## Verification

Use these commands to confirm overrides are applied:

```bash
npm ls glob minimatch qs ws parse5 compression vite
npm audit --omit=dev
npm audit
```

If `npm ls` shows versions outside the table above, the lockfile may be stale or dependency constraints changed. No `glob` should be between `9.0.0` and `14.0.5`, no `minimatch` between `7.0.0` and `11.0.9`, no `parse5` below `8.1.1`, and no `ws` between `8.0.0` and `8.22.x` (now without an override); `compression` should be `1.8.2` or later and `vite` `8.3.5` or later without an override.

Current expected audit state (last verified 2026-12-29):

- `npm audit --omit=dev`: `0 vulnerabilities`, with no override in the production tree since the `ws` entry went on 2026-12-29.
- `npm audit`: `0 vulnerabilities`. On 2026-12-17 a lock refresh cleared two development-tree advisories without an override: `css-what` `8.0.0` → `8.1.0` (under `@angular/build` → `beasties`) for [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4), and the `semver@6` copies under Jest and Istanbul `6.3.1` → `6.3.2` for [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6). Both are moderate. The `deepmerge` advisory it used to report was withdrawn on 2026-11-16; see [Known advisory with no remediation](#known-advisory-with-no-remediation).
- The active overrides only cover dependencies that still need forced versions; removing any one of the four reintroduces an advisory. This was re-confirmed on 2026-12-29 by removing each entry in turn, resolving the lock file again and re-auditing: without `glob` the audit reports its advisories, without `minimatch` its advisories, without `jest-environment-jsdom` GHSA-wp8c-jm64-5g84 (high) in `parse5` under `jsdom@26`, and without `qs` its four advisories. Without `ws` the audit stayed at zero, so that entry was removed. It was also checked on 2026-12-09 by removing each entry in turn, resolving the lock file again and re-auditing: without `glob` the audit reports GHSA-3g3m-2fjr-6pw4, GHSA-qxr8-q827-836c and GHSA-c6wh-w8c3-cv3g, without `minimatch` GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4, without `qs` its four advisories, and without `ws` GHSA-37g9-w4hg-h9qr.

## Update process

1. Confirm the vulnerability or policy reason for a change.
2. Update `package.json` `overrides`.
3. Rebuild lockfile (`npm install`).
4. Run verification (`npm ls` and `npm audit`).
5. Run project checks (`npm run verify`).
6. Update this document with the new override entry and rationale.

## Ownership

- Security and dependency maintenance are handled through normal PR review.
- Any override addition or removal should be treated as a security-relevant change.
