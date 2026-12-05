# Thai National ID Generator

[![CI](https://github.com/eakkz/thai-id-generator/actions/workflows/ci.yml/badge.svg)](https://github.com/eakkz/thai-id-generator/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178c6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PWA](https://img.shields.io/badge/PWA-installable%20%2B%20offline-5A0FC8.svg)](https://web.dev/progressive-web-apps/)

An educational single-page web app that demonstrates the checksum algorithm of the 13-digit Thai national ID.

> [!WARNING]
> Educational use only. The numbers this tool produces satisfy the official Thai national ID checksum so that readers can inspect and test the algorithm. They are not real identities. Do not use them to impersonate any person, complete real forms, commit fraud, or otherwise compromise another person's identity.

## Demo

The live site runs at <https://eakkz.github.io/thai-id-generator/>.

## Features

- Generates a 13-digit number that satisfies the check-digit formula of the Department of Provincial Administration. A number is ready on page load, so one tap on Copy places its 13 digits, without separators, on the clipboard.
- Keeps a one-line misuse warning directly under the Copy button. The warning expands in place to the full educational-use disclaimer.
- Shows the checksum math step by step: each digit's weight and product, the sum, and the remainder modulo 11.
- Breaks the ID into colour-coded segments that explain each position, including the eight person-type codes for position 1.
- Opens in Thai by default. Header toggles switch the language between Thai and English and the theme between light and dark, and both choices persist across visits.
- Installs as a Progressive Web App (PWA) and works offline through a Workbox service worker.

## Tech stack

| Component | Version | Role |
| --- | --- | --- |
| `Bun` | `>= 1.1.0` | Package manager and script runner |
| `Vite` | `^8.4.1` | Bundler and dev server, built on Rolldown since v8 |
| `TypeScript` | `^6.0.3` | Strict type checking |
| `Tailwind CSS` | `^4.3.5` | Design tokens and utilities via `@tailwindcss/vite` |
| `vite-plugin-pwa` | `^1.3.0` | Service worker and web manifest via Workbox |
| `Vitest` | `^4.1.12` | Test runner |
| `happy-dom` | `^21.0.4` | Headless Document Object Model (DOM) environment for tests |

## Architecture

All source modules sit directly under `src/`, with no sub-folders, and each file's name says what it does:

- `src/generator.ts`: the check-digit algorithm. It never touches the DOM or `localStorage`, so it also runs outside the browser, in Bun or Node.
- `src/dom.ts`: helpers that build elements with `createElement` and `textContent`, so no renderer parses markup strings.
- `src/algorithm-view.ts` and `src/digits-view.ts`: DOM renderers, each exporting a `render*` and `clear*` pair. `src/update-banner.ts` renders the update toast through `showUpdateBanner` and `hideUpdateBanner`.
- `src/i18n.ts`, `src/theme.ts`, `src/logger.ts`, `src/sw-register.ts`: browser integrations for the string table, theme persistence, console logging, and service worker registration.
- `src/main.ts`: the composition root, which wires the algorithm, the renderers, and the browser integrations to the markup in `index.html`.

[`CLAUDE.md`](./CLAUDE.md) lists the full conventions that code review enforces.

## Project structure

```text
thai-id-generator/
├── .github/workflows/ci.yml         CI: audit, typecheck, test, build, deploy
├── public/
│   ├── fonts/                       Self-hosted woff2 subsets
│   ├── icons/                       icon.svg master, favicon.svg small-size cut, generated PNG/ICO set
│   └── theme-init.js                Theme-flash prevention (loaded before bundle)
├── src/
│   ├── generator.ts                 checkDigit, generateThaiId, formatThaiId, traceCheckDigit
│   ├── algorithm-view.ts            Step-by-step checksum table
│   ├── digits-view.ts               Colour-coded segment breakdown
│   ├── update-banner.ts             "New version available" toast
│   ├── dom.ts                       Shared safe DOM builders
│   ├── i18n.ts                      Bilingual EN/TH string table
│   ├── theme.ts                     Light / dark theme persistence
│   ├── logger.ts                    Dependency-free console logging wrapper
│   ├── sw-register.ts               Service worker registration wrapper
│   ├── style.css                    Tailwind v4 @theme tokens + @utility classes
│   └── main.ts                      Composition root + bootstrap
├── tests/setup.ts                   Vitest globals (matchMedia, localStorage shim, clipboard)
├── index.html                       Markup with strict CSP + iOS meta tags
├── package.json, tsconfig.json, vite.config.ts, vitest.config.ts, bun.lock
├── pwa-assets.config.ts             Icon generator preset (zero padding, blue full-bleed maskable/Apple)
├── CLAUDE.md                        Conventions for AI assistants and contributors
└── LICENSE                          MIT
```

## Prerequisites

| Requirement | Version |
| --- | --- |
| `Bun` | `>= 1.1.0`. The continuous integration (CI) workflow uses the version pinned in `.bun-version`. |
| `Git` | Any release; required only for `git clone` |
| Browser | Chromium, Firefox, or Safari at the current `Baseline Widely Available` level |

## Getting started

### Installation

```bash
git clone https://github.com/eakkz/thai-id-generator.git
cd thai-id-generator
bun install
```

### Development

```bash
bun run dev          # serves http://localhost:5173/thai-id-generator/
```

### Testing

```bash
bun run typecheck        # tsc --noEmit
bun run test             # watch mode
bun run test:run         # single run
bun run test:coverage    # enforces the 90% gate locally
```

### Build

```bash
bun run build            # production output written to dist/
bun run preview          # serves dist/ locally on http://localhost:4173/
```

### Deploy

The CI workflow in `.github/workflows/ci.yml` runs on every pull request, on every push to `main`, and on manual runs from the Actions tab. It audits dependencies, type-checks the code, runs the tests with the 90% coverage gate, and builds the site. Only pushes to `main` publish the site to GitHub Pages.

To publish a fork on GitHub Pages:

1. Push the repository to GitHub.
2. Open the repository's Settings, select Pages, and under Build and deployment set Source to GitHub Actions.
3. If the repository name differs from `thai-id-generator`, set `base` in `vite.config.ts`, and `start_url` and `scope` in the `VitePWA` manifest block, to `/<repository-name>/`.
4. Push to `main`. The deploy job publishes the site at `https://<username>.github.io/<repository-name>/`.

GitHub Pages serves the site under the account name, so renaming the account or transferring the repository moves the site to a new origin, and GitHub does not redirect the old `github.io` address. A browser ties an installed PWA to the origin it came from. Installs from the old address keep a stale cached copy or fail to load, and users must reinstall from the new address.

## Browser support

The project targets `Baseline Widely Available` features and uses a newly available feature only when an in-tree fallback of fewer than 20 lines, with no external polyfill, covers older browsers. Tested viewports include:

| Viewport | Device |
| --- | --- |
| 375×667 | iPhone SE |
| 390×844 | iPhone 14 |
| 768×1024 | iPad |
| 1024×1366 | iPad Pro |
| 1440×900 | Desktop |

## Privacy and security

- The app has no analytics, telemetry, or tracking pixels, and makes no third-party network requests at runtime. Fonts and icons ship with the site under `public/`.
- `localStorage` holds only two preferences: the theme (`thai-id-theme`) and the language (`thai-id-lang`).
- The `Content-Security-Policy` meta tag in `index.html` blocks inline scripts and restricts every resource to the site's own origin, plus inline `data:` images.
- Random ID digits come from `crypto.getRandomValues`, with rejection sampling so that every digit value is equally likely.
- The service worker's scope is `/thai-id-generator/`. Workbox runs with `clientsClaim: false` and `skipWaiting: false`, so a new version takes over only after the user presses the reload button on the update banner or closes every tab of the app.

## License

This project uses the MIT License; the full text is in [`LICENSE`](./LICENSE).

## Acknowledgements

- The Department of Provincial Administration, Ministry of Interior, Thailand, for the official check-digit specification.
- Noto Sans Thai Looped (`@fontsource-variable/noto-sans-thai-looped`) and JetBrains Mono (`@fontsource-variable/jetbrains-mono`) for the bundled fonts.
- `vite-plugin-pwa` and Workbox for service worker generation.
