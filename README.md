# InfluxDB Time-Series Monitoring Dashboard

Technical assessment project demonstrating native InfluxDB setup, reproducible time-series ingestion, backend querying, and interactive monitoring views.

> Project status: Sprint 5 implementation complete. Printable report, final local quality gates, and submission documentation are available; final screenshots and browser print-preview capture remain manual submission tasks.

## Live Demo

<https://bucket.senit.pro>

The live demo runs the production build through PM2. This URL is for viewing the deployed application and is not part of the local setup instructions.

## Project Goals

- Explain core time-series and InfluxDB concepts.
- Run InfluxDB through a repeatable native setup.
- Define and justify an original time-series data model.
- Generate and ingest realistic sample monitoring data.
- Query real InfluxDB records through backend endpoints.
- Display summaries, charts, tables, filters, ingestion status, and printable reports.

## Architecture

```text
Data generator / manual input
             |
             v
      Ingestion service
             |
             v
InfluxDB 2.9.1 (system-metrics bucket)
             |
             v
   Next.js Route Handlers
             |
             v
    React monitoring pages
```

All monitoring values, chart points, timestamps, and status calculations will use records queried from InfluxDB. Secrets remain server-side and are never entered through the browser.

## Technology Stack

- InfluxDB `2.9.1`, installed natively
- Next.js `15.5.21` App Router
- React `19.1.0` and TypeScript `5.8.3`
- Official InfluxDB JavaScript client `1.35.0`
- Recharts `3.1.0`
- PowerShell environment verification for Windows

Authentication is intentionally excluded because it is optional in the assessment and not required for the monitoring workflow.

## Current Setup Status

Verified locally:

- InfluxDB URL: `http://localhost:8086`
- InfluxDB version: `2.9.1`
- Organization: `ms-monitoring`
- Bucket: `system-metrics`
- Health endpoint: passing
- Scoped token authentication: passing
- Retention: 30 days
- Environment verification: passing
- Status API: `GET /api/status`
- Project Status page: `/`
- Manual ingestion API: `POST /api/ingestion`
- Manual ingestion page: `/ingestion`
- Monitoring API: `GET /api/monitoring`
- Monitoring Overview: `/monitoring`
- Explorer API: `GET /api/explorer`
- Time-Series Explorer: `/explorer`
- Historical Data: `/historical`
- Metric Detail: `/detail/{source}/{metric}`
- Operations API: `GET|POST /api/operations`
- Data Sources, Thresholds, and Ingestion Monitor: `/operations`
- Simple Time-Series Report: `/report`
- Verified sample data: 1,008 accepted points across three sources

Monitoring Overview queries actual InfluxDB records by source, metric, preset time range, and aggregation.

## Prerequisites

- Windows with PowerShell
- Node.js `22.17.0`
- npm `10.9.2`
- InfluxDB `2.9.1`
- Git

Docker is not required. Native installation was selected to reduce local resource overhead. Reproducibility will be provided through pinned versions, environment templates, verification scripts, ingestion commands, and documented startup steps.

## Native InfluxDB Setup

1. Install and start InfluxDB `2.9.1` locally on port `8086`.
2. Open `http://localhost:8086`.
3. Complete initial setup with:
   - Organization: `ms-monitoring`
   - Bucket: `system-metrics`
4. Create a custom application token with Read and Write access limited to `system-metrics`.
5. Do not commit or share the token.
6. Set bucket retention to 30 days.

Verified local startup command:

```powershell
& "H:\influxdb2-2.9.1-windows_amd64\influxd.exe"
```

Keep that terminal open while using application. Installation path may differ on another machine.

## Environment Configuration

Copy `.env.example` to `.env`:

```powershell
Copy-Item .env.example .env
```

Set values in `.env`:

```env
INFLUXDB_URL=http://localhost:8086
INFLUXDB_TOKEN=replace-with-scoped-read-write-token
INFLUXDB_ORG=ms-monitoring
INFLUXDB_BUCKET=system-metrics
```

`.env` is ignored by Git. `.env.example` contains no real secret.

## Local Commands

```powershell
npm install
npm run setup:check
npm run dev
npm run lint
npm run build
npm start
```

Open `http://localhost:3002` after `npm run dev`. Run `npm run setup:check` first to verify Node.js, npm, environment values, InfluxDB health, token access, bucket, and retention.

## InfluxDB Data Model

### Organization and Bucket

| Item | Value | Reason |
| --- | --- | --- |
| Organization | `ms-monitoring` | Groups monitoring resources and access configuration. |
| Bucket | `system-metrics` | Stores server telemetry in one bounded-cardinality dataset. |
| Retention | 30 days | Preserves assessment history while preventing indefinite local growth. |
| Measurement | `system_metrics` | Groups numeric infrastructure telemetry with a shared tag set. |

### Tags

| Tag | Example | Reason |
| --- | --- | --- |
| `source_id` | `server-01` | Main low-cardinality source filter. |
| `hostname` | `app-01` | Human-readable grouping and search value. |
| `environment` | `production` | Groups sources by deployment environment. |
| `region` | `jakarta` | Supports regional comparison. |

Tags are indexed and restricted to controlled values. Request IDs, random values, free text, and timestamps will not be tags because they would cause high series cardinality.

### Fields

| Field | Type | Unit |
| --- | --- | --- |
| `cpu_usage` | float | `%` |
| `memory_usage` | float | `%` |
| `disk_usage` | float | `%` |
| `temperature` | float | `Â°C` |

Numeric readings are fields because values change frequently and are used in calculations rather than indexed metadata lookup.

### Timestamp

Every point uses explicit UTC timestamp. Verified seed spans from `2026-07-22T13:15:00.000Z` to `2026-07-23T17:10:00.000Z` at five-minute intervals.

### Line Protocol Example

```text
system_metrics,source_id=server-01,hostname=app-01,environment=production,region=jakarta cpu_usage=62.4,memory_usage=71.2,disk_usage=54.8,temperature=67.1 1784822400000000000
```

The example timestamp is illustrative. Generated records will use validated timestamps from the seed interval.

## Verified Sample Dataset

- Sources: `server-01`, `server-02`, `server-03`
- Metrics: CPU, memory, disk, and temperature
- 1,008 accepted time-series points: 336 per source
- 27 hours 55 minutes of history
- Normal, warning, and critical values for status demonstrations
- Deterministic generation where practical for repeatable testing

`npm run seed` generates and verifies sample data in one command. Verified run `23f3773c-8542-4c7c-bcef-fdc126e35907` processed 1,011 records: 1,008 accepted and 3 rejected validation examples. Ingestion runs are stored in `ingestion_runs` with method, status, run ID, processed, accepted, rejected, and error fields.

## Application Modules

1. Project Status
2. Monitoring Overview (complete)
3. Time-Series Explorer (complete)
4. Ingestion Monitor (complete)
5. Data Source Management (complete)
6. Threshold Configuration (complete)
7. Historical Data (complete)
8. Manual or Batch Ingestion
9. Sensor or Metric Detail (complete)
10. Simple Time-Series Report (complete)

## Sprint Plan

### Sprint 0 â€” Native Foundation and InfluxDB Setup (Complete)

- Initialize Next.js and TypeScript.
- Install InfluxDB client and chart dependency.
- Set retention to 30 days.
- Add environment verification.
- Add shared server-side connection module.
- Add status API and Project Status page.
- Add base layout and navigation.
- Pass lint and production build.

### Sprint 1 â€” Data Model and Ingestion (Complete)

- Implement validated sample generator and batch writes.
- Generate three sources, four metrics, 1,000+ points, and 24+ hours.
- Record ingestion runs and rejected records.
- Add manual ingestion path.

### Sprint 2 â€” Query API and Monitoring Overview (Complete)

- Implement source, metric, range, and aggregation queries.
- Calculate current, average, minimum, maximum, count, and status.
- Add trend chart and latest ten records.

## Monitoring Query API

`GET /api/monitoring` accepts allowlisted query parameters:

| Parameter | Supported values |
| --- | --- |
| `source` | Any active source from Operations; defaults include `server-01`, `server-02`, `server-03` |
| `metric` | Any active threshold metric from Operations; defaults include `cpu_usage`, `memory_usage`, `disk_usage`, `temperature` |
| `range` | `1h`, `6h`, `24h`, `48h` |
| `aggregation` | `mean`, `min`, `max` |

Example:

```text
GET /api/monitoring?source=server-01&metric=cpu_usage&range=24h&aggregation=mean
```

Response contains selected filters, metric metadata, current/average/minimum/maximum/count/status summary, aggregated trend points, and latest ten raw records. Status uses current value against metric thresholds. Dashboard includes loading, empty, and controlled error states. No InfluxDB token enters browser code.

### Sprint 3 â€” Explorer, Historical Data, and Metric Detail (Complete)

- Add multi-metric explorer and custom range filters.
- Add historical comparison and aggregation controls.
- Add source/metric detail analysis.

### Sprint 4 — Operations Management (Complete)

- Add searchable data source list with add, edit, activate, and deactivate actions.
- Add metric threshold list with add, edit, activate, and deactivate actions.
- Store source and threshold changes as append-only InfluxDB state records.
- Add latest ingestion run monitor with status, counts, source, method, run ID, and errors.
- Add operations API and navigation page.

## Operations API

`GET /api/operations` returns latest source state, threshold state, and 20 latest ingestion runs. `POST /api/operations` accepts `entity: "source"` or `entity: "threshold"`. Configuration changes are appended to `data_sources` and `metric_thresholds`; latest record per identifier is current state.

Active Operations records are runtime configuration, not audit-only metadata. Adding an active source makes it available to Manual Ingestion, Monitoring, Explorer, Historical Data, and Metric Detail. Adding an active threshold metric makes it available in the same screens and makes ingestion validate and write that numeric field. A new metric appears immediately after page refresh; charts remain empty until telemetry containing that field is ingested. Deactivated sources or metrics disappear from selectors and are rejected by APIs.

## Explorer Query API

`GET /api/explorer` accepts allowlisted comma-separated `sources` and `metrics`, preset range (`15m`, `1h`, `6h`, `24h`, `48h`) or validated custom ISO `start`/`end`, interval (`5m`, `15m`, `30m`, `1h`), and aggregation (`mean`, `min`, `max`). It returns one series per source/metric pair with current timestamp, minimum, average, maximum, raw count, threshold status, aggregated chart points, and raw records.

The Explorer and Historical pages build chart and table rows from the same aggregated response, so all visible outputs use the same filters. Metric Detail reuses the same query component with a fixed allowlisted source and metric.

### Sprint 5 â€” Report and Submission Readiness (Implementation Complete)

- Added printable report with source, metric, range, interval, and aggregation filters.
- Added report summary, aggregated chart, raw detail table, loading/error/empty states, and browser print action.
- Added responsive and `@media print` layouts.
- Completed local lint, TypeScript, production build, dependency audit, and production smoke tests.
- Recorded final implementation evidence and remaining manual screenshot/print-preview tasks.

## Simple Time-Series Report

`/report` uses active Operations sources and metrics, then queries the existing validated `GET /api/explorer` endpoint. One response supplies report summary, chart points, and raw detail rows, preventing filter drift between report sections.

Report controls:

- source and metric
- preset range: 15 minutes, 1, 6, 24, or 48 hours
- aggregation interval: 5, 15, or 30 minutes, or 1 hour
- aggregation: mean, minimum, or maximum

Use **Generate report** to apply filters and **Print report** to open browser print preview. Print CSS removes navigation and controls, switches to a light document palette, and keeps summary/chart sections together where browser pagination permits. Browser print-preview and saved-PDF appearance must still be checked manually before submission because automated HTTP/build tests cannot verify printer rendering.

## Testing Strategy

Sprint 0 validation completed:

- Environment and InfluxDB health checks: passing
- Scoped-token authorization and bucket lookup: passing
- ESLint: passing
- TypeScript and production build: passing
- npm audit: 0 vulnerabilities
- Seed verification: passing; three sources with 336 points each
- Ingestion validation: 1,008 accepted and 3 rejected examples recorded
- Monitoring API filter and aggregation queries: passing
- Current, average, minimum, maximum, count, and threshold status calculations: passing
- Trend and latest ten raw records: passing
- Explorer API multi-source and multi-metric query: passing
- Custom time range and aggregation interval validation: passing
- Explorer, Historical Data, and Metric Detail production build: passing
- Operations source and threshold persistence: passing
- Ingestion monitor query and operations page production build: passing
- Dynamic `gpu_usage` threshold propagation through Manual Ingestion, Monitoring, Explorer, Historical Data, and Metric Detail: passing
- End-to-end `gpu_usage` write and query through ingestion, monitoring, and explorer APIs: passing
- Live printable report (`https://bucket.senit.pro/report`): HTTP `200`
- Live report data query (`server-01`, `cpu_usage`, `24h`, `15m`, `mean`): HTTP `200`, one series, 275 raw records, and 93 aggregated points at verification time
- Final ESLint: passing with zero warnings
- Final standalone TypeScript check: passing
- Final Next.js production build: passing; `/report` included as static route
- Final npm audit: 0 vulnerabilities

Manual validation remaining before submission:

- Threshold boundary tests
- API error, empty, and loading states
- Responsive UI checks
- Manual end-to-end flow from seed to dashboard and report
- Browser print-preview/PDF pagination check
- Final screenshots with secrets excluded

## Security and Configuration

- Use a bucket-scoped token instead of an operator token.
- Keep `.env` and local secret variants outside Git.
- Access InfluxDB only from server-side code.
- Validate ingestion and query parameters before use.
- Never hardcode dashboard values or credentials.
- Do not expose InfluxDB tokens to browser bundles or API responses.

## Known Current Limitations

- Newly added metrics have no historical values until telemetry containing those fields is ingested.
- Pages already open require refresh to load newly added Operations options.
- Browser print pagination varies by browser/printer and needs final visual verification.

This section will be updated as each limitation is resolved.

## AI Usage Log

AI tools are used as implementation assistance. Every used output is reviewed, tested, and adjusted manually.

| Task | AI Tool Used | Prompt Summary | AI Output Used | Manual Changes |
| --- | --- | --- | --- | --- |
| Requirement analysis | OpenAI coding assistant | Read assessment PDF and break requirements into delivery sprints. | Requirement map, priorities, and initial sprint outline. | Chose native InfluxDB instead of Docker based on local resource constraints and PDF allowance. |
| InfluxDB setup validation | OpenAI coding assistant | Validate environment variable presence and test local health/auth/bucket without printing secrets. | PowerShell verification commands. | Created scoped token and local `.env`; reviewed returned version, bucket, and retention. |
| Documentation foundation | OpenAI coding assistant | Create living README matching assessment deliverables without claiming unfinished features. | Initial README structure, data-model proposal, and setup notes. | Candidate must review naming, commands, design reasons, and update evidence after each sprint. |
| Sprint 0 application foundation | OpenAI coding assistant | Scaffold Next.js, add server-only InfluxDB status check, status API, base UI, and verification script. | Initial source and configuration files. | Corrected malformed generated ESLint spread syntax, upgraded vulnerable Next.js version, pinned dependencies, overrode vulnerable transitive PostCSS/Sharp versions, then reran lint, audit, and build. |
| Sprint 1 data model and ingestion | OpenAI coding assistant | Implement controlled-cardinality schema, reproducible generated data, ingestion metadata, validation, API, and manual form. | Shared ingestion module, seed script, route handler, form, and documentation updates. | Kept tags limited to controlled source metadata, verified actual per-source counts through Flux after write, and reran lint, build, audit, and diff checks. |
| Sprint 2 query API and dashboard | OpenAI coding assistant | Implement allowlisted monitoring filters, summaries, aggregation, chart, latest records, and UI states. | Server-side Flux query module, route handler, Monitoring Overview, and documentation updates. | Kept raw summary separate from aggregated trend, validated parameters before Flux construction, and tested deployed endpoint through live domain. |
| Sprint 3 explorer and detail views | OpenAI coding assistant | Implement multi-series exploration, custom range, historical comparison, and source/metric detail. | Shared explorer query module, route handler, reusable explorer view, three pages, and documentation updates. | Reused one aggregated response for chart and table, kept source/metric inputs allowlisted, then verified valid, custom-range, invalid, and page routes through live domain. |
| Sprint 4 operations management | OpenAI coding assistant | Implement source management, threshold configuration, ingestion monitoring, and dynamic runtime integration. | Append-only InfluxDB metadata model, operations API, management forms, status table, navigation, and runtime source/metric selectors. | Initially left runtime query allowlists static, identified that weakness during manual review, then changed ingestion and query validation to use active Operations records and verified a new `gpu_usage` metric end-to-end. |
| Sprint 5 report and readiness | OpenAI coding assistant | Implement a filtered printable report and finish local submission quality gates without inventing evidence. | Report page, responsive/print CSS, navigation entry, test commands, and documentation draft. | Reused validated Explorer API instead of adding duplicate report backend; corrected generated-time hook lint warning; verified production route and real query output; left screenshot and print-preview checks explicitly manual. |

AI-generated weakness and correction are documented in Sprint 4 row: initial runtime allowlists remained static, manual review found mismatch, implementation changed to active Operations records, and `gpu_usage` was verified end-to-end.

## Interview Demonstration Plan

The completed walkthrough will cover:

1. Native InfluxDB setup and scoped connection.
2. Organization, bucket, retention, measurement, tags, fields, and cardinality.
3. Generated data validation and batch ingestion.
4. Flux query flow from backend to dashboard.
5. Summary calculations, filters, charts, tables, and thresholds.
6. AI-assisted work, manual corrections, and testing.
7. A live modification such as adding a metric, a 15-minute range, an average card, or a threshold change.

## Submission Checklist

- [ ] Git repository link
- [x] Repeatable native installation and startup guide
- [x] `.env.example` without real secrets
- [x] Data-model documentation and sample line protocol
- [x] Reproducible sample ingestion script
- [x] Working backend API and frontend dashboard
- [ ] Screenshots of main pages
- [x] Presentation evidence for a 10–15 minute walkthrough
- [x] Complete AI Usage Log
- [x] Lint, build, audit, and API smoke-test evidence

## License and Use

Created for candidate technical assessment and interview demonstration.
