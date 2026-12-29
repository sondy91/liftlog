# Foodlog

A separate, personal nutrition PWA for Pixel/Chrome and desktop. It lives in its own folder and uses its own `foodlog` Dexie database. It does not share Liftlog's code or workout records. No backend, cloud account, ads, or Android wrapper.

## Run

```sh
cd foodlog
npm install
npm run dev
```

Open http://127.0.0.1:5174. For a production/offline preview:

```sh
npm run build
npm run preview
```

Open http://127.0.0.1:4174. Allow the first load to finish before testing offline. Each browser/origin has its own local diary. Development (5174) and production preview (4174) therefore have separate data; move data with the full backup if needed.

Android Studio is unnecessary. For a Pixel test without cloud hosting, Chrome supports USB port forwarding: connect the phone, enable USB debugging, inspect it from desktop Chrome's `chrome://inspect/#devices`, and forward device port `4174` to `localhost:4174`. Open `http://localhost:4174` in Chrome on the phone, then use Chrome's Install/Add to Home screen action when offered. Keep the local preview running for the first load. Camera and installation need a secure context; ordinary HTTP over a LAN IP does not provide that. [Chrome's official port-forwarding guide](https://developer.chrome.com/docs/devtools/remote-debugging/local-server), [camera secure-context requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

## Implemented

- Date-based breakfast/lunch/dinner/snack diary with edit, move meal, delete/undo, and previous-day copying.
- Calories, macros, 26 nutrient fields, daily reports, seven-day averages, complete-day filtering, and food contributors.
- User-entered targets. No automatically prescribed calorie/macro values.
- 473 offline USDA foods: 468 Foundation Foods records from the April 2026 release plus five SR Legacy staples. Includes duplicate descriptions from distinct published USDA records; each record has its own source link. Raw/cooked variants remain separate.
- Barcode lookup and explicitly submitted packaged-food search using Open Food Facts. Cached matches are available offline. Unreliable service responses fall back to manual entry.
- Camera barcode decoding through the browser's BarcodeDetector API, with format/permission/secure-context checks, stream cleanup, and manual number entry. Actual Pixel-camera performance still needs device testing.
- Custom label entry, including saved CookUnity meals and fractional trays. Values not on the label stay unknown.
- Favorites, remembered portions, and repeated food entry without closing the picker.
- Recipes divided by servings or final cooked weight. Ingredients are snapshots; a recipe nutrient stays unknown if any ingredient lacks it.
- Water logging, full JSON backup with merge or replace restore, CSV export, persistent-storage request, and installable offline app assets.
- Recipes can be edited in place. Custom foods and recipes can be deleted after confirmation. The selected diary date survives reload.

## Verified and current limitations

`npm test` covers conversion, missing/zero distinction, recipe yield, dates, database seeding, food-data parsing, barcode normalization, historical snapshots, concurrent water writes, copy/undo, and atomic backup validation/restore. `npm run build` and `npm run lint` are the other checks.

Browser checks use example/test entries, not the user's real intake. A live Open Food Facts barcode lookup returned Nutella for `3017620422003`. The service's text-search endpoint returned a temporary 503 during testing; the app's offline ingredient search and manual fallback remain available. This does not measure Publix/Costco coverage. No automatic CookUnity ordering integration or nutrition-label OCR is included.

The production app was reloaded with its localhost server stopped; the diary shell and offline spinach search remained available. Mobile browser checks at 412 × 915 covered USDA portion entry, a fractional prepared meal, meal editing/removal/undo, weekly complete-day reporting, and searchable recipe creation. Automated backups were round-tripped against an isolated IndexedDB.

Preview screenshots in `docs/screenshots/` contain test entries and do not represent your real intake or a daily food recommendation. The production preview starts with an empty diary.

All nutrient data are descriptive records, not an assessment of adequacy. Source completeness, matching the exact product/preparation, and correct portions still matter. No values are inferred for missing vitamins/minerals. Imported food updates do not rewrite logged days. Per-label energy is retained independently of macro calculations.

## Food data and licensing

- [USDA download](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_csv_2026-04-30.zip) and [documentation](https://fdc.nal.usda.gov/data-documentation/): public-domain/CC0. `scripts/build-usda-catalog.py` generates the Foundation subset using standard Python; selected supported nutrients only, per 100 g edible portion. Energy prefers published specific Atwater factors, then general factors; nothing is calculated from invented food composition.
- SR Legacy IDs: 173944, 171477, 168878, 173424, 169705, retrieved from USDA's public API on October 15, 2026. No API key is shipped.
- [Open Food Facts](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/): ODbL database. Source URLs and attribution accompany cached data and backups. Private foods/diaries are not submitted. The adapter uses the still-supported v2 compatibility response while nutrition/search APIs evolve; recheck its schema before public release. Browsers control the User-Agent; query parameters identify the personal web client, without a proxy. Confirm production app-identification requirements with OFF before wider use.
- Open Food Facts vitamin A and folate fields are omitted because their equivalence to RAE/DFE is not established by this adapter. Other supported normalized mass values are converted to mg/µg as appropriate. Carbohydrate definitions follow the source label; confirm US total-carb values on the package.

Only assets are cached by the service worker; Dexie is the sole persistent app-data store. Export backups regularly. Clearing browser data removes the local diary.

## Source map

- `src/types.ts`, `src/db.ts`, `src/seed.ts`: data, initialization, and durable mutations.
- `src/nutrition.ts`: portion conversions, snapshots, recipe yield, and missing-data-aware totals.
- `src/foodService.ts`, `src/BarcodeScanner.tsx`: online provider and on-device barcode decoding.
- `src/backup.ts`: portable formats and validate-before-replace transaction.
- Page/form components: diary, reports, library, recipes, settings, and food entry.

The initial catalog is bundled for reliable offline first use (approximately 700 kB of precached app assets before transfer compression). No hosted service or credentials are required.
