# Black Ram Logistics

Installable phone app for Sand Lily Pad LLC’s hotshot business, doing business as **Black Ram Logistics**. Past delivered loads ran under the Totni lease; the company is no longer leased onto Totni. Our rig: 2026 Ram 3500 dually and a 40 ft Big Tex gooseneck. Cargo up to 12,500 lb is OK; 12,501-15,300 lb is MAYBE (scale check, load centered just ahead of trailer axles); over 15,300 lb is a PASS. The Ram GVWR of 14,000 lb binds (CAT empty 10,940 lb on the truck). Tarps, straps.

**Live:** https://cd866.github.io/hotshotrate/

**Trailer rentals:** https://cd866.github.io/hotshotrate/rentals/ (also Rig → Rentals in the app)

Static HTML, CSS, and JavaScript. No build step. GitHub Pages serves the repository root.

## Tabs

The app opens on six hubs: **Today**, **Action Items**, **Loads**, **Money**, **Rig**, and **Team**. Old links such as `#gallery`, `#fin`, `#dot`, and `#actions` still open the same view.

1. **Rate Check.** Enter a rate, loaded miles, empty miles, weight, optional length, optional cities, tarp, and optional hours. Net EST is the rate times 0.87, minus fuel and DEF on loaded and empty miles using the same model as Load Boards (EIA regional diesel for the pickup state, else the US average, plus our pump premium, at 8.0 mpg, plus $0.034/mi DEF). The flat $1.14/loaded mi + $0.30/empty mi is a fallback when no diesel price is on file. No weight entered is a MAYBE. Driver pay is not in the per-load estimate; Meshach is paid out of profits. The verdict is TAKE, MAYBE, or PASS against a $500 net EST bar ($300 for a same-day run under 250 total miles). Tarp-required, F+T, and FT loads are a fit; the rig has tarps and straps.
2. **Load Boards.** The latest Truckstop and Direct Freight scan from Jacksonville, sorted TAKE, then MAYBE, then PASS, and by net EST descending within each group. Pass is collapsed until you expand it. The chart follows the same order (TAKE and MAYBE first). Combos of 2 or 3 partial or small loads sit at the top, ranked by total net EST and net per day. Each load shows board, lane, miles, windows, equipment, weight, length, posted rate, Rate/mi (posted board rate), net EST, $/hr EST, Net $/mi EST, the math, fit flags, verdict, broker (company, MC, DOT), load number, and a link to the board. $/hr EST is net EST divided by hours, and hours are (loaded mi + empty miles) / 50 mph + 2 h load/unload per load. Gross $/mi is the posted rate divided by (loaded mi + empty miles), shown next to Net $/mi (net EST / the same miles), with the posted rate on loaded miles as a subline. Net $/mi EST is net EST divided by (loaded mi + empty miles). Each load card leads with net EST and the verdict, a one-line reason, and a compact stat row (loaded miles, empty miles, weight, length, posted rate, Rate/mi). $/hr EST and Net $/mi EST use a color pill (green, yellow, or red) with a small legend. Empty miles are measured from the truck home base in the Jacksonville area. The public map pin is a rounded 'Home base (Jacksonville)' marker, not a street address. Each load card has a lazy-loaded route map: grey dashed empty miles from the truck to pickup, solid purple from pickup to drop, plus an Open in Google Maps directions link (truck location as origin, pickup as a waypoint, drop as the destination). Combos and chains draw each leg in stop order with numbered pins, and each combo leg has its own map and Maps link. Coordinates are geocoded ahead of time; road paths use OSRM when available, otherwise a straight line. Each load and each combo leg has an Open load link and a contact action: Email broker (mailto draft, never auto-sends) if a company email is listed; otherwise Call broker with a company phone; otherwise a looked-up company line marked Looked up; Direct Freight rows with no broker identity say Broker on Direct Freight detail. Broker company emails and company phones may appear. Personal names and personal cells are not published. The public file has no contact person names, private phone numbers, card numbers, or other confidential details. Data is `data/load_searches.json`, refreshed with the box script `/workspace/bigtex/dashboard/update_load_searches.py`. On the phone, swipe down to pull to refresh. That reloads the newest saved scan (cache-busted fetch of the data file). It does not start a new board search. Opening Boards, focusing the tab, or a timer never starts a load pull. Refresh and Pull fresh loads open a 2-step confirm dialog first. Only Confirm Pull starts a board search. Dispatch handles load pulls now.
3. **Stops.** Love's and TA, TA Express, and Petro on an Esri base map with colored states. Filter by brand. Near me sorts the closest stops by miles using the phone's location. Along a route takes a pickup and delivery (typed, copied from Load check, or a saved load on the feed), routes it, and lists stops within 5, 10, or 25 miles of the road in order. Tap a stop for the address, a call button, tire care / truck service when the locator lists it, and Apple Maps and Google Maps. The list is `data/stops.json`, so it still opens when the map tiles are slow. Mudflap layer (v175): `data/mudflap_stops.json` holds 19 Road Ranger Texas sites (from Road Ranger's public store finder) and est discounts by chain (Road Ranger 30 cents/gal, TA/Petro 20, Love's none). Mudflap publishes no public station list, so every Mudflap price is an estimate; pump price is EIA PADD plus the pump premium.
4. **Reports.** Month numbers from `data/feed.json`: gross, Totni fees, fuel, other expenses, net, $/loaded mile, loads, cancelled loads, and day notes. Each load shows paid, unpaid, or in transit, and an EST mark when the miles or the amount still owed is an estimate. Tap a load to expand a route map (loaded path plus inferred empty miles from the previous drop or the Jacksonville home base), Gross $/mi vs Net $/mi, and an Open in Google Maps link. A chip row lists every month in the feed plus All time. All time adds the months together and lists every load, newest first, with what has been collected and what is still owed. The choice is remembered on the phone. Fresh fetch on open, pull to refresh, last-updated time, and an offline copy.
5. **KPIs.** The same chips, then revenue per loaded mile and per all-miles, empty-miles %, loads per week, truck utilization, net margin, fuel per mile, Totni fees, break-even against the trailer payment, insurance, and truck note, plus week-over-week and month-over-month charts. All time compares net with one month of fixed costs for every month in the feed. Short history says “Not enough data.”

## Booking scoreboard and broker vetting flags (v151)

- **Booking scoreboard (Today, under Truck now).** Bar chart of loads booked per week for the last 8 weeks (ledger loads that are booked, in transit or delivered, by ledger date, weeks Mon-Sun), a dashed break-even line at 2.3 loads a week, this-week count and a 4-week average of the last full weeks. No dollar figures, so it is public like the rest of Today. The app has no broker contact log (call and email buttons are plain links), so the hit rate comes from a local tally: tap Booked, Called or No once per broker contact. It is saved on the phone only (`blackram_bk_tally_v1`) and shows booked / contacts over the last 4 weeks, with Undo.
- **Broker vetting flags.** A small badge, MC Likely OK / Strict / Unknown, says whether a broker is likely to accept Totni's MC (liability filed $750K, vehicle out-of-service 80%, driver 33%). Tap it for a one-line reason. It shows on every Load Boards card and combo leg, the compare sheet, Reports load cards, the Rate Check Broker or MC field, and the Call sheet (that load's broker, plus the full list). Data is `data/broker_vetting.json` (broker business names and MC/DOT only): Likely OK = already booked us (ledger), Strict = publishes a $1M or higher liability minimum or vets through Highway (readyforloads.com, Oct-Nov 2026, and the 11/27 MC rating plan), everything else is Unknown. Matching is by MC, then DOT, then business name. Code is `vetting.js`.

## Load money waterfall (v275)

`loadwf.js` draws the same vertical waterfall as a Boards card on every delivered load: Rate (purple), Totni, Fuel, and DEF as their own red columns, then each other dated cost on its own column, then green Net EST, with the bill waterfall under it (PIN session). Numbers are the delivered load's own receipts and recorded costs, not the board estimate. A Paid / Unpaid line and net per loaded mile, per day and per hour sit under the chart. It shows in Delivered loads (a thumbnail on each card and the full chart on the load page), the Finance load detail sheet (Money coming in) and the Today load money sheet. Numbers come from `loadcosts.js` (same net as the Cost breakdown). Gross is public; every other dollar comes from the PIN-gated relay `/financials` payload (`load_costs`), so without the PIN only gross and a PIN box show. No new public data. From v276, with the PIN saved, Reports (Profit by load, load cards, the Net kept load list), the load-sheet lists and the Load Boards history averages use that same per-load net (`BlackRamLoadCosts.score()`), so net, net per day and $/hr match everywhere; without the PIN they keep the older all-estimate model. Period totals (Net kept, Scoreboard bottom line, cash on cash) stay ledger accounting.

## Defaults

Saved on the phone (localStorage):

| Setting | Default |
|---|---|
| Carrier / dispatch fee | 13% |
| Fuel + DEF | EIA diesel + pump premium / 8.0 mpg + $0.034/mi DEF, on loaded and empty miles (fallback $1.14 / loaded mi + $0.30 / empty mi); driver pay is not in the per-load estimate |
| Empty miles cost | $0.30 / mi |
| Min net EST | $500 ($300 for a same-day run under 250 total miles) |
| Chain min | $1,000 total, no losing leg |
| Trailer payment | $434.84 / month |
| Insurance | $659.95 / month |
| Truck note (other fixed) | $1,573.04 / month |
| Deck warning | over 15,300 lb, or over 40 ft; 12,501-15,300 lb is a scale-check MAYBE |
| MPG | 9, estimate, badged **EST** (shown as a fuel check only) |
| Diesel | $6.04 / gal, estimate, badged **EST** |

Net EST = rate x 0.87 - (EIA diesel + pump premium) / 8.0 mpg + $0.034/mi DEF, times loaded + empty miles (fallback $1.14 per loaded mile and $0.30 per empty mile when no price is on file). TAKE if it clears the bar and fits the deck. MAYBE if it clears the bar but weight is not listed or is 12,501-15,300 lb (scale check, load centered just ahead of trailer axles). PASS if it is under the bar, or if length is over 40 ft or weight is over 15,300 lb. No overhang.

## How the feed gets updated

The internal dashboard file (`data.json`) includes who paid each expense. This site is public, so that file is not published. `scripts/make_feed.py` (Python 3 standard library only) converts one month and merges it into `data/feed.json`.

Kept: loads, fuel, other operating expenses, cancelled loads, and notes that are not personal. Dropped: `paid_by`, reimbursement flags, per-person balances, photos, capex payables, and notes that name people or private admin (bank, notary, ownership).

Other months already in the feed stay, which is what makes month-over-month work after the next export.

```bash
python3 scripts/make_feed.py /path/to/data.json
git add data/feed.json
git commit -m "Update hotshot feed"
git push origin main
```

`scripts/build_feed.py` is the ops-box copy that rebuilds the whole feed, including pay status, from the private ledger. It is not run in this repo.

GitHub Pages publishes `main` with the existing pages deployment. `.nojekyll` keeps `data/feed.json` as a real file. The service worker asks the network for the feed, the load-search list, and the stop list first and falls back to the cached copy offline. After the push, open Reports or Load Boards and pull to refresh.

## How load searches get updated

Scan CSVs live on the ops box in `/workspace/hotshot-routes/`. This site is public, so the converter drops contact names, phone numbers, and emails.

```bash
python3 /workspace/bigtex/dashboard/update_load_searches.py
# writes /workspace/hotshot-rate-feed/load_searches.json

python3 /workspace/bigtex/dashboard/update_load_searches.py --deploy
# commits data/load_searches.json to this repo's main branch (GitHub Pages)
```

Optional: `--truckstop PATH` and `--df PATH` override the newest `scan_*_truckstop.csv` and `scan_*_df.csv`.

## Truck stop list

`data/stops.json` is a copy of the public Love's store locator and the TA/Petro location download. Refresh it with the standard library only:

```bash
python3 scripts/refresh_stops.py
```

The file records the source URLs and the date it was fetched. The Stops tab shows that date. Place search from the phone uses OpenStreetMap Nominatim (one request at a time, results saved on the phone) and the public OSRM demo server for the route. Both are for light use. Map tiles are OpenStreetMap and need a connection; the stop list does not, after one visit. Leaflet 1.9.4 is vendored under `vendor/leaflet/` (BSD 2-Clause).

## Add to an iPhone

1. Open https://cd866.github.io/hotshotrate/ in Safari.
2. Tap the Share button.
3. Tap **Add to Home Screen**, then **Add**.
4. Open **Black Ram** from the home screen.

The icon is the ram mark. The app runs full screen (no Safari toolbar). After that first online visit, the shell and the last feed work offline. Rate Check settings never leave the phone.

## Local preview

```bash
python3 -m http.server 4173
```

Open http://127.0.0.1:4173

## Brand

Background `#0E0E10`, cards `#2A2A2E`, gold `#D4A62A`, highlight `#F2C94C`, cream text `#F5F1E6`, alert `#8C1C13`. Archivo Black (Google Fonts, display=swap) for page titles, card titles and big figures. Archivo for body text, labels, nav and pills. Nunito Sans stays on disk as a last fallback. Logos in `brand/`. Home-screen icons in `icons/`.

v390: Our Rig and Fleet studio frames spin each truck slowly on a glossy dark turntable, with the photoreal render as the poster until the 3D model is ready.

v389: The fuel balance chart stays inside its card on a phone, a pinned dot tooltip closes when you tap empty space, and the menu has Website and Share website for the public company site.

v388: EIN stays masked on Team and Tax even when the app PIN is saved. Reveal asks for the PIN again, then hides the EIN after 15 seconds or when leaving the page. Copy works only while it is revealed. Save, Share, CSV, and print do not include the EIN.

v387: Fuel tab maps truck-stop fuel locations near the truck and the current load route, with brand pins, EIA diesel price, and directions. Truck Stops map uses the same dark full-width treatment.

v386: Bluevine drawer dates stay in their own column, the fuel balance chart is taller, tapping the dark backdrop closes sheets and the receipt viewer, About Us stays on the Team page and footer, and the Fuel tab maps fueling stops.

v385: Fuel owed to Ben is fuel expenses minus fuel paydowns to Ben. The Fuel tab waterfall, balance chart, and Paydowns totals start from fuel expenses, and card payments are not counted as extra fuel.

v384: The Bulk Environmental damage claim check is accounts receivable, not Loads due. Loads due counts unpaid loads only. The claim stays off income and off the operating chart, and the Ram mirror repair stays booked against it.

v383: Fuel purchase rows open the receipt viewer. Receipts load with the X-App-Pin header, the viewer shows the receipt note and a likely-match tag, and a pinned fuel chart tooltip can open the same receipt.

v382: Fuel is its own bottom tab. The Fuel screen shows the owed balances, the balance chart, monthly diesel and DEF, cost per gallon and per mile when the data exists, a truck split, a searchable ledger, paydowns to Ben, a fuel-gap warning, a local fuel draft, and PIN-fetched receipt thumbnails.

v381: Owed to Ben is every expense owed to him, including fuel, the truck down payment, and the truck-note deposit. Fuel screens still show the fuel-only balance beside that total.

v380: Bluevine balance cards show Current only when the bank-verified time is within 3 hours. Older stamps show Outdated in the warning color. Opening the app, or returning after more than 10 minutes, asks Plaid for a fresh Bluevine pull when the stamp is older than 3 hours.

v379: Fuel balance chart marks each fuel purchase and paydown with a dot. Drag or tap to pin the date, type, amount, label, and balance.

v378: Bluevine balance cards show Current only when the bank-verified time is within 3 hours. Older stamps show Outdated in the warning color. Opening the app, or returning after more than 10 minutes, asks Plaid for a fresh Bluevine pull when the stamp is older than 3 hours.

v377: Fuel flow is one balance line over time. It rises with fuel purchases and drops on each repayment or company card paydown. Owed to Ben stays the tie-out balance.

v376: Today lists actions from maintenance, insurance dates, DOT items, unpaid loads, and PIN bills. RAM 3500 and International LT each have a status card with mileage, next service, and last load. Quick add saves an expense, receipt, or odometer draft on the phone after the PIN. RAM 3500 public mileage is 9,757 as of Dec 29. Totni wording on DOT Ready and Tax is historical.

v375: Today shows a Money now panel after the PIN unlock: Bluevine with the verified time, the after-ACH balance, card owed, fuel owed to Ben, the LT deposit when the books have it, loads due, upcoming bills, and cash runway. A Next 30 days forecast starts from bank cash, adds expected load pay, and subtracts scheduled bills, with a low-point warning. Finance lists payables, receivables by broker with age, deposit-match prompts, and expense categories by month. DEF stays its own line. Other costs stay on separate rows.

v374: The LLC EIN stays hidden until the app PIN. Tax and Team show a mask while locked, then the relay company EIN with Copy. Public tax files no longer include any EIN digits.

v373: Fuel flow and Finance cash flow charts keep payment bars separate from charges, label each payment, and draw a stepped running line that drops on payment dates. Day view is the default.

v372: Bluevine last-verified time is the bank-verified stamp in Central, shown as Verified Dec 30, 11:41 PM CT with Current or Outdated. Sync time is never used as the verified time.

v371: Fuel flow counts every repayment and company card paydown, including repayments that predate the Ben tie-out. The chart remainder is fuel the company has not yet paid back. Owed to Ben stays the recorded tie-out balance.

v370: International LT opens on Our Rig after Fleet, Maintenance, or the Our Rig switcher. A Fleet filter no longer hides both trucks.

v369: Fuel shows an all-time fuel flow chart after the PIN unlock. Charges, diesel and DEF together, go below zero. Confirmed company card paydowns and repayments to Ben go above zero. The running line is charges minus those paydowns. Pass-through transfers to Ben stay out unless the ledger labels them as repayments. Finance links to the Fuel chart. Figures come from the PIN-gated fuel_paydown payload.

v368: Finance shows an all-time cash flow chart after the PIN unlock. Money in is gold bars above zero, money out is bars below zero, with Day / Week / Month grouping and a running net line. Totals are all-time in, all-time out, and net. Load pay actually received counts as income. The Bulk Environmental mirror claim settlement is not income, and the Ram mirror repair stays with that settlement instead of operating expense. DEF stays inside Fuel. Figures come from the PIN-gated financials payload.

v367: RAM 3500 odometer is 9,757 miles as of the Dec 29 dealer visit. Share leak-check amounts that are not in the public feed now come from a local file or env var, not hardcoded public figures.

v366: Desktop fleet pills stay fully visible, delivered loads use a multi-column grid, and Today adds Fuel and Team shortcuts.

v365: Totni wording is historical. Targets, Today, Scoreboard, load waterfalls, Team carrier cards, and Finance owed-to-us copy no longer say the company is currently leased onto Totni. Past Totni fees stay labeled as history.
v364: Opening the app, or bringing it back to the foreground, quietly refreshes the Bluevine balance when the PIN is already on this phone. The cached figure stays on screen, a small Refreshing cue shows on the balance, and a successful check is reused for 5 minutes. The Refresh button still works and still cancels on a second tap. Load pulls stay off.

v363: Team lists Taylor Berkey and TJ at Penske for the International LT purchase. Their cards use initials. Phone and email open with the app PIN.

v362: Fuel is its own Money tab. Overview shows what is still owed to Ben, a repayment waterfall, fuel-used and funding flows, and the running owed balance. Expenses and Paydowns sit in the same menu.

v361: Our Rig and Fleet show a masked VIN for the RAM 3500, Big Tex trailer, and International LT. Show VIN uses the app PIN. Unlocked, the full VIN can be copied. VINs stay out of shared images and exports.

v360: International LT shows the Penske build-sheet specs on Our Rig, Fleet, and Maintenance. Headline tiles keep horsepower, GCW, odometer, and purchase, and add torque and empty weight. The engine is listed as A26 12.4L.

v359: About Us is a company page for brokers and shippers. It introduces the owners, both trucks, what the company hauls, how the work is run, and insurance. Team still opens it, and the footer has an About Us link.

v358: Finance shows a fuel paydown KPI next to the Bluevine balance: still owed to Ben, fuel used, and paid back. Tap it for the full tracker, with diesel and DEF, the owed math, card balance, running owed chart, and dated history. The tracker stays hidden when `fuel_paydown` is missing from the PIN-protected financials payload.

v357: Bluevine balance cards show the last bank-verified date and time in Central, mark the figure Outdated when Plaid needs a reconnect, the relay flags the balance stale, or the verified time is over 26 hours old. A Reconnect button opens the relay Plaid page. Failed refreshes show a plain message.

v356: The International LT card on Fleet opens the 60-month Penske maintenance list by default, with all 12 dated entries visible. The section still collapses when tapped.

v355: Insurance shows only active coverage. Progressive commercial auto via TAP lists the Dec 18 declarations: $8,411 twelve-month premium and fees, $1,000,000 NTL, $100,000 cargo, RAM 3500 and Big Tex stated amounts, rated drivers, and current billing with $659.95 next due Jan 30, 2027. Trailer tire, wheel, and theft contracts and Towlos Protect+ sit beside the policy. Totni cards and stale December due badges are gone.

v354: Bluevine balance cards keep the live available figure and, when a scheduled outbound ACH is not yet deducted, show a second number for the balance after that ACH. Pending holds already in available, such as Progressive, are not subtracted twice.

v353: Accounting How the nets connect stays compact on desktop and ultrawide. The bridge chart keeps a capped width and height so labels, bars, and figures stay readable.

v352: Bluevine balance sits at the top of Finance, above loads due, bills, and the cash projection, on iPhone and desktop.

v351: Action Items can be assigned to Claudio, Ben, Meshach, or Unassigned. Each item shows an assignee pill, and the Action Items tab has a filter bar with open counts.

v350: Posted Bluevine transactions no longer show a Pending badge. A row is pending only when pending is true, posting is true, or posting/status is the word pending or posting.

v349: Rentals quote tiles keep daily, weekly, and monthly values inside their boxes on iPhone. How many days, weeks, or months sits on one left-aligned line above the quantity stepper.

v348: Fleet and Our Rig spec tiles keep long values inside their boxes on iPhone. Engine, Transmission, Drive / Axles, and Purchase take a full-width row on small screens.

v347: Accounting uses a two-column luxury books layout on desktop and 49-inch ultrawide. Paid delivered loads stay Paid. ELD and carrier settlement deductions show as ELD fee lines. Action Items is its own top-level tab on the left rail and phone bar, with an open-item count badge. International LT tractor and full-trailer studio renders match the Penske listing truck.

v346: Cash Projection stays compact on desktop and 49-inch ultrawide. Accounting, Reports, and Today charts keep a capped height with sharp labels.

v345: Today uses a full-width dashboard grid. Top tabs and hub sub-tabs use Archivo 600/700. Driver 360 keeps labels, badges, and chart dates from colliding. Our Rig switches between RAM 3500 and International LT. RAM 3500 on Fleet flips between Truck and Full Trailer. Claudio's Team and Driver 360 portrait is the updated RS Q8 shot.

v344: Studio renders are re-encoded from the full-resolution masters so truck, trailer, and load shots stay sharp on desktop and Retina phones. International LT Full Trailer faces the same direction as the Tractor shot. Desktop and 49-inch ultrawide layouts use a wider shell and multi-column cards. Phones stay on the same layout.

v343: Our Rig and Fleet spec cards use Archivo Black titles and key numbers, tracked Archivo labels, recessed spec tiles, and dark-studio lighting on the truck photos. The International LT card flips between Tractor and Full Trailer studio shots and lists Penske specs plus the 60-month maintenance history.

v342: Bluevine balance cards show the last-verified date and accuracy. Pending stays on the individual transaction rows in the Bluevine list. Driver 360 switches between Claudio Dias (0 hrs, no loads yet) and Meshach Riley. Sand Lily Pad is no longer leased onto Totni; past load fees stay labeled as historical Totni amounts. Rig Insurance shows the Dec 18 Progressive update: $8,401 term premium, $659.95 a month, Claudio Dias and Benjamin Smokovich scheduled.

v341: Today Money Waterfall shows All-Time delivered-load totals by default, with All-Time / Monthly toggles and month buttons. Tap a pulling or refresh button again to cancel the in-flight request. Tapping Bluevine opens the available and posted balance, last-verified status, and latest transactions.

v340: Rig Rentals tab with real Big Tex photos, live listing channels, share actions, and a quick operator quote calculator. Today Quick Actions jumps straight to Rig Rentals.

v339: Bluevine cash shows the last verified date and whether the figure is accurate, due for a check, or outdated. Today, Finance, Scoreboard, Accounting cash flow, and the bill runway use that cue. Tap the Bluevine mark to refresh.

v338: Public hotshot trailer rental page at `/rentals/`. Real 2027 Big Tex 40 ft gooseneck photos, published daily/weekly/monthly rates, loaded-mile calculator, and Towlos booking. City, ZIP, and area only.

v337: Fleet labels say RAM 3500 and International LT. December truck, trailer, insurance, and camera items that are paid no longer show overdue. Next truck payment is Jan 24, 2027. Next trailer payment is Jan 19, 2027. Next Progressive payment is $659.95 on Dec 30, 2026. Bill lists, Next Bill, Bills Soon, Finance, and the Bill Waterfall sort by soonest upcoming due date, so Progressive is first.

v336: Loads, Delivered, and Load Boards load once when the app opens and stay put. Coming back to the phone, switching tabs, or sitting idle does not refetch or redraw them. Delivered 3D starts only after View 3D, and only one WebGL view stays open.

v335: Load expense waterfalls open an itemized breakdown on tap and stay open. Quick Actions sit under the Today status strip. Boards cards show the cost waterfall without opening Miles, fit, and costs.

v334: Tap the Bluevine logo on Finance, Today, Scoreboard, or Accounting cash flow to check the bank balance. The rest of the bank card still opens transactions. If Finance is locked, the PIN box opens first.

v333: Each key report has a Save and Share bar: Share, Save PNG, Export CSV, and Print. Share uses the phone share sheet and copies a summary on desktop. PNG cards are drawn on the phone with no CDN. Locked Finance and Accounting exports keep public figures only.

v332: Horizontal sub-tabs, fleet pills, loan Activity/Details/Schedule, and Value vs Loan selectors are tactile buttons with a jewel-purple fill, gold border, and 44px tap height. Phone rows scroll sideways with a fade hint and keep the active button in view. Desktop bars wrap inside a subtle track.

v331: Rig, Maintenance is per truck. All fleet shows a card for each unit with status and next due items. Unit 1 keeps the Ram 3500 and Big Tex plan. Unit 2 has its own Class 8 PM schedule from the 431,734 mi purchase baseline.

v330: Hub sub-tabs stay under the top bar on Our Rig and Team. Drawers restore the page scroll on close. Leaving Team clears the Team link. The 3D viewer lets a vertical swipe or wheel scroll the page. Fleet cards share equal height and a 16:9 studio frame.

v329: Accounting opens as a financial cockpit: KPI cards for gross, operating expenses, net profit, and cash invested vs returned. DEF stays its own line inside Fuel. Other costs stay listed with date, description, and amount. The Bulk Environmental mirror claim settlement stays separate from operating income and expense. Surfaces, pills, and figures match across Today, Loads, Money, Rig, and Team.

v328: Rig, Our Rig shows Unit 2, the 2019 International LT625 day cab, beside Unit 1. All fleet lists both rigs. Choosing Unit 2 puts the International front and center. Public specs only.

v327: Money, Value vs Loan overlays EST vehicle depreciation curves on the 84-month Ram 3500 and Big Tex 25GN amortization schedules. Combined, Ram, and trailer views show current value, amount owed, equity, and breakeven. PIN unlock uses live loan principal.

v325: Fleet lists Unit 2, a 2019 International LT625 day cab tractor, as Acquiring. Public specs only. Loads and notes with no unit stay on Unit 1.

v324: Delivered loads lead with a photorealistic dark-studio render of that load on the Ram and Big Tex. A future load with no studio_render yet shows the empty Studio Rig. The interactive 3D viewer stays under the studio hero.

v322: Money, Finance has an Accounts Receivable section for refunds, claims, and other non-load money. It opens only after the app PIN, and only when the private financials payload has items. Cash incoming and loan principal credits stay separate from load profit. Nothing from that list is stored in this repo.

v321: Loans cards follow a compact lender layout: Total Due, loan balance, due date, maturity, autopay, and Activity / Details / Schedule. Truck and trailer account numbers copy with a tap after the PIN. The numbers stay in the PIN-gated financials payload.

v320: Money, Bills and Loans has a Value vs Loan tab. It charts remaining loan balance against estimated market value and tax book value for the Ram and the Big Tex, with an extra-principal what-if.

v319: Navigation is five hubs: Today, Loads, Money, Rig, and Team. Each hub keeps its old views on a sub-tab strip. The phone bar uses the same five hubs. Pause pulls stays on the top bar.

v318: The top bar has a Pause pulling loads toggle. First visit starts paused. While paused, Refresh, Pull fresh loads, Retry, and Direct Freight Reconnect refuse to start a search. Unpause, then Confirm Pull, to pull from this app.

v317: Load pulls never start on their own. Refresh, Pull fresh loads, Retry, and Direct Freight Reconnect open a confirm dialog. Only Confirm Pull starts a board search. Dispatch handles load pulls now.

v316: Today and delivered loads are easier to scan. Load titles wrap to two lines. A paid load still says Paid.

v315: Delivered loads are one column, and a paid load says Paid. Mega Ramps stay flat on the dovetail. Today opens with its sections expanded.

v314: The Our Rig studio photo leads the tab. It stays 16:9, uncropped, on the dark studio background.

v312: Delivered cards show the deposited amount. An ELD fee stays a note under Paid, not the main figure.

v311: The Ram mark stays up for about a second, then fades. A service-worker refresh does not flash the logo a second time.

v310: Each truck and trailer note leads with the purchase date, first payment, payments made, and days until the next due date.

v309: Fleet lists Unit 1, the 2026 Ram 3500, and a switch for All fleet. A load or note with no unit stays on Unit 1.

v307: The desktop sidebar lists each section under a label. Day-to-day tabs are one click, with no dropdowns. The phone bar is unchanged.

v306: Surfaces are a deeper obsidian, text is warm white, and paid, due, and urgent states use emerald, amber, and coral.

v305: An installed desktop window opens centered. The move uses the target size, not the size Chrome still reports after a resize, and a second launch does not move it again.

v304: An installed desktop window stays where Chrome or macOS opens it.

v303: Today opens with the latest paid loads, loads still due, and bills due in the next week. Bill amounts stay behind the app PIN.

v302: Finance opens on loads still due beside the latest paid loads, with the load number, route, broker, date, and the deposit note. The loan statement line follows the statement date.

v301: A broker or shipper call logs itself. Coming back to the app asks how the call went. Dialing rates sit on the Scoreboard and the CRM. The log syncs with the app PIN and can be exported.

v300: Team has a company card for Sand Lily Pad LLC. The EIN stays masked until the app PIN, then it is read from the PIN-gated relay. The number is not in this repo.

v299: Money is set in Archivo again. The size-adjust fallback is gone, so digits are not clipped or left on a stand-in font for the whole visit. The Reports deposit line counts only the loads on screen.

v298: The opening splash does not block taps, and a service-worker update waits until the next open instead of reloading under a finger. Fallback fonts use size-adjust so the real font does not shove buttons.

v297: The Reports update time is small text on the left of Refresh. The summary is a 2 by 2 of matching cards, and the unpaid count sits on the deposit row.

v296: Reports open on four numbers and a one-line list of loads or periods. Charts, formulas, and expense lines sit behind a tap. Each Other cost stays its own line, with the date, the description, and the amount.

v295: List pages keep one headline line or number on each card. Routes, costs, timestamps, and helper notes sit behind a tap or on the detail view. Card padding is wider and secondary text is one muted color.

v294: An installed desktop window resizes toward 1440 by 900 and centers before the page paints. The document background is the same dark color as the app, so the frame before the move is not white.

v293: On a wide screen the load photo sits above its 3D view, both the full card width, and Delivered cards use two columns up to 1400px and three after that. The phone layout is unchanged.

v292: An installed desktop window centers itself on the screen when it opens, and again when a second launch focuses that same window. A browser tab and a phone stay put.

v291: A render check compares every 3D load with its photo and a written spec. The Ram is a black crew-cab long bed, the Big Tex deck stays 40 ft, and each cargo model is rebuilt to those measurements.

v290: Page titles, card titles and big figures use Archivo Black. Body, labels, nav and pills use Archivo. The Today strip figures use Archivo 700 so they fit a phone.

v289: Every label, row, button, field, chart and message uses Bebas Neue. Body type is a little larger, with 0.03em tracking and 1.3 line-height. Money stays right-aligned.

v288: Headings, the Today strip, totals, scoreboard figures, nav labels and pills use Bebas Neue. Body text and cents in money rows stay in Nunito Sans. Each launch shows the ram mark for about a second and a half, then opens Today. A link to a load, a person, or About still opens that screen.

v287: Load 12 is a 310L backhoe (loader, folded backhoe, chains). MEGA ramps stand on the dovetail tip with a rear crossmember and tail lights. An installed desktop launch focuses the window that is already open.

v286: Today shows the next load, message alerts, and a three-number strip (bank estimate, not paid, next bill). Incoming payment lines live on Finance. Month charts stay on Scoreboard. Desktop cards follow that same order in a grid.

v285: Our Rig leads with the 15,300 lb cargo limit and a labeled truck. The Big Tex dovetail top drops about 4 in over the last 5 ft, and the side rail deepens toward the rear. Pay amounts use one style: tabular figures, and the same pill for Paid, Not paid, Pending, and Paid - ELD fees.

v277: Boards cards (single loads and combos) show the waterfall inline: a cost waterfall (rate, Totni 13%, fuel, DEF, net EST; public, from waterfallModel in app.js) and, with the PIN session, a bill waterfall (the load net poured through the next 30 days of dated bills in due-date order; billwf.js pourHtml). Without the PIN only a lock line shows, no dollars.

v279: Delivered loads. One tap opens the photo and the 3D rig together (side by side on a wide screen, stacked on a phone). Card photos share one height so titles and money line up. The 3D view fits the whole truck, trailer and cargo. Load 3's bucket mouth faces along the deck, the way the photo does. The expected-net amount sits on a solid chip so the EST hatch does not run through it.

v278: Simpler layout, same tools. The phone bar is Today, Rate Check, Boards, Delivered, and More. Reports moved into More so it does not sit beside the daily screens. More is grouped: Loads, Money, Rig and compliance, People. The desktop sidebar uses the same groups, closed until you open one. Today leads with the morning tiles and the truck; charts, quick actions, and the long notes sit under More on today. Boards cards lead with the verdict, the key numbers, and the v277 cost waterfall. Notes, the why list, and trip detail sit under a tap. The bill waterfall stays PIN-gated. Opening Boards still only reloads the saved scan. It does not start a load pull. From v317 a board search also waits for Confirm Pull. From v318 the top-bar Pause pulling loads toggle starts paused and blocks every pull until it is turned back on.
