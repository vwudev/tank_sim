# Tank Lab

A static, source-linked MBT comparison page and JSON dataset. The database is designed to be consumed directly by a static HTML/JavaScript application without a build step.

## Run locally

Serve the repository root over HTTP so the browser can fetch the JSON file:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. Opening `index.html` directly from disk will not load the database because browsers restrict `fetch()` for local files.

## Data format

`data/tanks.json` contains ten vehicle records in `vehicles`. All numeric measurements use metric units. Unknown or classified data is represented by the string `"Unknown"` rather than a guessed value. Each record includes identity, introduction-year context, operational status, specifications, engine, mobility, armament, protection, crew, limitations, sources, image assets and a confidence assessment.

Operational status is deliberately not a simple in-service flag:

- `operational`: fielded service configuration.
- `production`: a production configuration/programme; not proof of operational service.
- `development / prototype trials`: prototypes and qualification activity, not an operational tank.
- `ordered / production programme` and `initial production / delivery programme`: ordered or initial handover activity; not proof of broad fleet service.

Values may refer to a family baseline when variant-specific figures are not published. Individual notes identify estimates, configuration differences and measurement conventions. Sources are linked on each profile. The research note in the JSON records the live-verification limitation for the dated snapshot; check current government and manufacturer notices before using it as a 2026 force inventory.

## Illustrations

Each tank has a separate standalone SVG URL in `imageAssets.referenceIllustration`. The source artwork is `assets/illustrations/tank-illustrations.svg`; regenerate the individual assets with `python3 scripts/build_illustrations.py`. The views use consistent canvas size, lighting and neutral studio treatment. These are schematic educational silhouettes, not photorealistic renders or engineering drawings; exact dimensions, classified armor details and uncertain equipment are not depicted. Do not use the drawings for identification at component level or engineering measurements.

## Validation

The page has no external runtime dependencies. Validate the dataset with:

```sh
node -e "const d=require('./data/tanks.json'); if(d.vehicles.length!==10 || new Set(d.vehicles.map(v=>v.country)).size!==10) process.exit(1); console.log('10 vehicles / 10 countries')"
```

## Simulator website

The GitHub Pages entry point is the repository-root `index.html`. The application is plain HTML, CSS and JavaScript modules; it has no backend, package manager or external runtime dependency. The research source remains `data/tanks.json` and is preserved as the primary analysis. `assets/data/vehicles.json` is the generated runtime copy, with image paths mapped to local files under `assets/images/tanks/`.

Run `python3 scripts/build_website_data.py` after updating the reviewed source JSON to refresh the site's local data and illustration copies. The site reads only `assets/data/vehicles.json` at runtime. Serve the repository root over HTTP for local testing:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. Navigation includes the dashboard, searchable vehicle database, side/front/top-view technical viewer, four-vehicle comparison, educational environmental evidence assessment and print-friendly reports. The simulator reports source-data coverage only; it does not calculate real-world survivability or protection probabilities. Heat, cold and vibration test data remain Unknown where the research source does not supply them. Technical schematics do not expose or infer classified internal layouts.

## Phase 3 simulation engine

The interactive, deterministic model lives in `assets/js/simulation-engine.js` and is split into environment, protection-condition, crew, and result/history modules. It supports heat, cold, vibration, internal fire, smoke, NBC and mechanical-failure scenarios. Inputs are explicit classroom assumptions; the default 0–100 condition values are normalized indicators, not measured vehicle condition. Scenario equations and category change factors are shown with each run. The heat temperature is an uncalibrated toy estimate. No casualty probabilities, medical injury predictions, weapon calculations or classified layouts are produced.

Crew roles are emitted only when the profile's public crew-layout text supports them; otherwise the interface uses anonymous crew-member labels or `Unknown` for positions. Broad hull/turret highlighting is illustrative, and powerpack location is omitted where the source profile does not establish it.

Completed runs are stored in browser `localStorage` under `tankLab.simulationHistory.v1` (up to 50 most recent records). They remain local to the current browser and are not uploaded.

Validate modules with `for file in app.js assets/js/*.js; do node --check "$file"; done`; validate the local database and copied illustrations with `python3 scripts/build_website_data.py` and the existing JSON smoke check above. Use a local HTTP server for browser testing; `file://` does not support the required local JSON fetch.