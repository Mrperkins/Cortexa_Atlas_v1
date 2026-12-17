# GitHub Pages interface preview

Preview URL: https://mrperkins.github.io/Cortexa_Atlas_v1/

The former Pages deployment ran Jekyll against `main`. Atlas's HTML entry is
`client/index.html`, with uncompiled TSX, so that deployment could succeed while
the repository-root URL returned 404. Pages must publish the compiled browser
bundle, not the source tree.

`Atlas Pages preview` builds `dist/public` from the integration branch
`agent/atlas-delivery-20261107` (and from main after merge), verifies the compiled
site in Chrome, then deploys with GitHub Actions. In Settings → Pages, set
**Source → GitHub Actions**. If the github-pages environment restricts deployment
branches, permit the integration branch as well. No merge is needed to preview.

The `pages` Vite mode sets `/Cortexa_Atlas_v1/` as the asset base and uses hash
routes, e.g. `/#/feed` under the repository URL. Reloading or sharing those URLs
keeps the request at the static site's index. The production server build keeps
its existing root base, routing and service worker.

Pages hosts only the interface. The preview banner states that server features
are unavailable and patient information must not be entered. API reads and
writes return explicit local 503 responses (except preview runtime metadata);
no API requests are transmitted. SSE and service-worker registration are off.
There is no database, AI service, ingestion, saved changes or live clinical data.
A full interactive deployment requires an Express/PostgreSQL host.

Local validation:

```sh
npm ci --ignore-scripts --no-audit --no-fund
node scripts/build-pages.mjs
node scripts/verify-pages-preview-browser.mjs
npm run check
```

The browser check requires Chrome/Chromium, optionally configured with
`ATLAS_BROWSER_EXECUTABLE`. It verifies the actual compiled bundle at the
repository subpath, navigation, the visible limitation banner, blocked mutations,
zero API network requests and absence of service-worker registration. CI also
retains every existing proof, dependency, database, build and browser check.
