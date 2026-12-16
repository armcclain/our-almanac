# Mt. Pleasant Seed Co.

Our seed-packet binder as an app: browse packets, read the packet text, see when and how to plant, and log plantings, notes and harvests. Vite + React + TypeScript + Dexie, deployed to GitHub Pages, with the **seed bank** Google Sheet as the database.

## How it fits together

```
seed bank (Google Sheet)
  catalog_clean   packet text + specs (one row per packet, keyed by packet_id)
  schedule        frost-relative week offsets per packet (drives every calendar)
  plantings       one row per sowing: dates, method, status        ← app writes
  notes           dated notes, optionally tied to a planting        ← app writes
  settings        last_frost / first_frost (MM-DD), avatar_<who>    ← app writes
  journal         Garden Log diary: date, author, activity, text    ← app writes
        │
  Apps Script web app (apps-script/Code.gs)   GET = read all · POST = upsert/delete rows
        │
  React app (GitHub Pages)  →  IndexedDB cache + outbox (works offline, syncs when back online)
```

- **Offline-first.** Edits apply locally at once and go into an outbox; the outbox is flushed in order when online. A refresh replays unsynced edits on top of the server copy, so nothing flickers away.
- **Conflicts.** Last write wins per row. Fine for two people; if you both edit the *same* planting offline, the later sync wins.
- **No `packet_id`, no row.** The app ignores catalog rows without a `packet_id` (e.g. the empty 9C pocket). New packets need an id in column AF and a row in `schedule`.

## Timing model

Packets describe timing relative to frost, so `schedule` stores offsets in weeks:

| column | meaning |
|---|---|
| `indoor_wks_before_lf_min/max` | start indoors this many weeks **before** last frost |
| `transplant_wks_after_lf_min/max` | plant out this many weeks **after** last frost |
| `direct_wks_from_lf_min/max` | direct sow relative to last frost (negative = before) |
| `fall_wks_before_ff_min/max` | fall sowing, weeks **before** first fall frost |

Calendar date = frost date ± 7 × weeks. Change the frost dates in Settings and every window moves together. Month-only packet windows ("Feb–Jun") were converted at Apr 10 / Nov 8, which is noted in the `basis` column.

**Expected harvest** = base date + days to maturity (`days_to_harvest`, first number or range in the cell). The base is the sow date, or the transplant date when `days_to_harvest_counted_from` says "transplant". If a transplant-counted crop has no transplant date yet, the transplant is estimated as sow date + the packet's mean indoor lead time, but never before that season's transplant window opens. Logging the real first-harvest date shows "N days earlier/later than expected". Over a few seasons that's your plot-specific correction to the packet DTMs.

## Deploy checklist (first time)
1. **Sheet → Apps Script:** Extensions → Apps Script → paste `apps-script/Code.gs` → Script properties `API_TOKEN` → Deploy → Web app (Me / Anyone) → copy the `/exec` URL.
2. **Test the API:** open `<exec URL>?token=<your token>` in a browser → JSON with `"ok": true` and 27 packets.
3. **GitHub:** new repo → push this folder → Settings → Pages → Source: GitHub Actions → Settings → Secrets and variables → Actions → *Variables* → `VITE_API_URL` = the exec URL → push to `main` (or re-run the workflow).
4. **Each device:** open the Pages URL → Settings → paste the token → Connect → your name. Header should read "synced".
5. **First write test:** log a planting → it should appear in the `plantings` tab within a few seconds. Upload a cover → Google asks to re-authorize for Drive once.

## Setup

### 1. Apps Script (once)
1. Open the seed bank sheet → **Extensions → Apps Script**. Replace `Code.gs` with `apps-script/Code.gs`.
2. **Project Settings → Script properties** → add `API_TOKEN` with a long random string (e.g. from a password manager).
3. **Deploy → New deployment → Web app**. Execute as **Me**; Who has access **Anyone**. Copy the `/exec` URL.
4. After editing `Code.gs` later: **Deploy → Manage deployments → Edit → New version** (the URL stays the same).
5. Cover uploads use Drive: the first upload after deploying asks you to re-authorize the script. Covers go into a Drive folder **Seed Almanac covers** (created automatically), shared view-only by link; the sheet's `cover_image` column (AG) stores the thumbnail URL. Replacing a cover trashes the old file.

"Anyone" means anyone holding the URL can reach the script, but every request must carry the token, and the script only touches these six tabs.

### 2. Repo + Pages
```bash
npm install
cp .env.example .env.local   # paste URL (and token, for local dev)
npm run dev
```
On GitHub: **Settings → Pages → Source: GitHub Actions**, and **Settings → Secrets and variables → Actions → Variables → `VITE_API_URL`**. Every push to `main` deploys.

### 3. Each phone
Open the site → **Settings** → paste the token → Connect → set your name. On iOS, Share → *Add to Home Screen* for the app icon (it's a PWA).

## Where things live
| file | what |
|---|---|
| `src/lib/store.ts` | cache, outbox, sync |
| `src/lib/schedule.ts` | frost windows + expected-harvest logic |
| `src/lib/parse.ts` | parsing the sheet's free-text units (`1/2"-1"`, `5-8' vines`, `~67`) |
| `src/components/SeasonTimeline.tsx` | Jan–Dec planting calendar |
| `src/components/SowingDiagram.tsx` | depth cross-section + to-scale plan view |
| `src/components/PacketCard.tsx` | packet card; `.art` is the slot for the illustrations |
| `src/data/snapshot.json` | bundled copy of the sheet for demo mode / first load |

**Packet art:** upload from a packet page (*Upload cover*) or in the add/edit form. Images are downscaled to 1200 px on the long side in the browser; art stays PNG, photos become JPEG.

**Fonts:** Settings → Typeface. Presets load from Google Fonts (cached for offline by the service worker after first load); a custom font file is stored in IndexedDB on that device only. Defaults live in `src/lib/fonts.ts`.

**Editing packets:** *Edit packet* on a packet page opens the same form as *Add new packet*. The planting calendar can be entered as months (converted to frost-relative weeks using the current frost dates) or directly as weeks.

**Gardeners & gnomes:** the first open on a device shows a picker (Abby / Kyle, with Elliot as host); the choice is stored per device and signs entries. It is an identity picker, not authentication; the API token is the protection. Gnome illustrations (transparent PNG, roughly 1 : 1.35) are uploaded in Settings → Gnomes; they go to the same Drive folder as covers and the URL is stored in `settings` as `avatar_abby`, `avatar_kyle`, `avatar_elliot`. Until then, outline placeholders show.

**Garden Log:** garden-wide diary (watering, weeding, …) in the `journal` tab, separate from per-packet plantings & notes.

## Custom domain (mtpleasantseed.com)
Live at **https://mtpleasantseed.com** (repo still `armcclain/our-almanac`; the old github.io URL redirects).
- GitHub: Settings → Pages → Custom domain = `mtpleasantseed.com`, then Enforce HTTPS once the certificate is issued. With the Actions deploy, this setting is the source of truth (a `CNAME` file is not used).
- DNS at the registrar: four `A` records for `@` → 185.199.108.153 / .109.153 / .110.153 / .111.153; optional `AAAA` `@` → 2606:50c0:8000::153 / 8001 / 8002 / 8003; `CNAME` `www` → `armcclain.github.io`.
- Verify the domain under GitHub → Settings (account) → Pages to prevent takeover.
- A new domain is a new browser origin: each device needs the token re-entered and the gardener picked again; anything still unsynced on the old URL must be synced before switching.
- The Drive folder keeps its original name "Seed Almanac covers"; the script finds it by name, so renaming it in Drive would orphan existing covers.

**Clickable worm and bone:** in the seed bank sheet's `settings` tab, put a web address (starting with `https://`) in the `value` column of `link_worm` or `link_bone`. After the next sync, clicking that item in the garden painting opens the address in a new tab. Leave a value blank to make the item not clickable. On phones the bone is cropped out of the painting, so only the worm can be clicked there.
