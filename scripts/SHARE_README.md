# Black Ram (Demo) - the share build

Live: https://cd866.github.io/hotshotrate/share/

A copy of the app that is safe to show friends. It looks and works like the real app
(purple theme, Rig 360, 3D cargo, delivered-load photos, maps, load board), but every
money figure is an illustrative SAMPLE, and nothing private is shipped or fetched.

## How the numbers are labeled
* Header pill on every screen: `SAMPLE NUMBERS` (tap/hover title: "Sample numbers for
  demo, not actual financials").
* Footer line on every money screen (Today, Finance, Scoreboard, Reports, Targets,
  Delivered, Rate Check, Load Boards) and inside every open sheet:
  "Sample numbers for demo, not actual financials."
* Finance subtitle, About sheet, manifest description and the data files say the same.
These tags are required. Do not remove them.

## Rebuild (keep it in sync with the main app)
    cd /workspace/hotshot-rate
    python3 scripts/build_share.py          # rebuild share/ and run the leak check
    python3 scripts/share/verify_share.py   # headless: zero relay requests, no page errors
    python3 scripts/share/verify_share.py --shots /workspace/black-ram/screens-share   # + screenshots
Then commit `share/` (and any change under scripts/share/) without [skip ci] so Pages
deploys. Rebuild after each app release so the demo picks up new screens; sample dates
are laid out from the build day.

Optional auto-sync (not installed: the box's GitHub token has no `workflow` scope, so it
cannot edit workflow files). Add this step to .github/workflows/pages.yml after
"Setup Pages" from GitHub's web editor to rebuild the demo on every deploy. The build is
atomic: if the leak check fails, the committed share/ is published unchanged.

      - name: Rebuild the share/demo copy (sample numbers)
        continue-on-error: true
        run: python3 scripts/build_share.py

`build_share.py` exits non-zero (2) if the leak check finds a real figure or PII.

## What the build does
* Copies the app shell from the repo root: index.html, all *.js (except backups, `_*`
  and sw.js), styles.css, desktop.css, fonts/, icons/, vendor/, gallery/ (PII-blurred
  photos), brand/ (rig art and logos only; partner portraits are left out).
* Data (share/data/):
  * feed.json, gallery.json: SAMPLE ledger from `scripts/share/sample_data.py`
    (fixed seed 272+, first seed that meets the profile). Profile: about $2.60-3.00 per
    loaded mile, last full months $14-18K gross, 35-45% net after fee, fuel, costs and
    monthly bills, rising month to month, plus a few booked loads ahead of today. Dates
    are laid out from the build day (America/Chicago) so the demo always looks current.
    Gallery keeps the real cargo photos and 3D cargo specs, with sample lanes and money.
  * load_searches.json: the public board scan with broker emails, phones, load numbers
    and links removed.
  * maintenance.json: units and odometer only. dot_ready, tax, actions, crm,
    broker_vetting: empty shells.
  * stops, diesel prices, pull status: public, copied as is.
* demo-fin.js: SAMPLE stand-in for the private relay `/financials` payload (bank,
  bills, money coming in, projection, per-load costs, driver pay, cash-on-cash).
* demo.js (loaded first):
  * localStorage/sessionStorage are namespaced `brdemo:` so the demo never reads or
    writes the real app's PIN, caches or settings (same github.io origin).
  * Every call to *.workers.dev (relay, Direct Freight worker) is answered locally:
    /financials from demo-fin.js, everything else refused. Other hosts: only public
    map, weather and routing (arcgisonline, open-meteo, OSRM, OpenStreetMap, komoot).
    Same-origin requests outside /share/ are refused.
  * Actions off: load pulls/Refresh, bank/insurance refresh, booking, call/text/
    email links, check-offs, PIN forms, deliver/picked-up posts.
  * More tabs are included (CRM, Team, Bills, Loans, Tax, Insurance, Maintenance,
    DOT, Driver 360, Action items, Accounting, Daily PDFs, Call Sheet) and filled
    with seeded fake sample data only. Fake names, 555-01xx phones, example.com
    emails, VIN-free maintenance, fake brokers/lenders/insurer. Every money screen
    (and these tabs) carries the Sample numbers tag.
* Tab scripts ship with name and figure swaps (truck/trailer/insurance defaults,
  driver pay target, card digits, partner names, lenders, "Bluevine"). Real
  portraits are replaced with initials avatars. Daily PDFs are a one-page sample
  report answered locally from demo-fin.js (BR_DEMO_REPORTS).
* Own manifest: "Black Ram (Demo)", id/start_url/scope ./ (= /hotshotrate/share/).
* Own service worker share/sw.js: cache `blackram-demo-<ver>-<date>`, scope /share/,
  only ever deletes older `blackram-demo-*` caches. Installing the demo never touches
  the real app's cache. (The real app's sw.js deletes every cache that is not its own,
  so a real-app update can clear the demo's offline copy; the demo just re-downloads.)

## Leak check
Builds a token list of real figures from the repo's own data/feed.json (loads,
expenses, fixed costs) and, when run on the box, from the private files
/workspace/bigtex/bluevine/financials.json and /workspace/bigtex/dashboard/data.json
(read only, never copied). Extra private amounts that are not in the public feed
come from `SHARE_SCRUB_AMOUNTS` (comma-separated), `SHARE_SCRUB_FILE`, or an
untracked local file (`scripts/share/scrub-amounts.local.json`,
`.share-scrub-amounts.json`, or `.share-scrub-amounts.txt`). Those amounts stay
off this public repo. Any amount with cents is searched
in $1,234.56 / 1234.56 / 1234.5 forms in every share text file (public stop lists, map
geometry, vendor and 3D files excluded). Also flags phones, emails, VIN-shaped strings,
card endings, and a curated list of real partner, driver, broker, insurer and lender names plus contacts found in those private files. The sample generator avoids every real figure.
Round-dollar figures (e.g. 870) are too common to test blindly: check them by hand
(grep -rn 870 share/data) - expected hits are map coordinates and public board math.

## Files
* scripts/build_share.py - the build + leak check
* scripts/share/sample_data.py - sample ledger, gallery and financials
* scripts/share/demo.js, demo.css - guard, tags and hiding
* scripts/share/verify_share.py - headless network/console check and screenshots
* share/ - generated output (do not edit by hand)
