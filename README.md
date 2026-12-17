# Team prospecting portal (demo)

A single-file demo of a shared prospecting workspace. A manager loads a daily batch of contacts, and reps claim contacts and log calls and emails. All data is fictitious and is stored only in the browser's localStorage.

## Open it

Open `Prospecting_Portal.html` in any browser. No build step and no server are needed.

- **Today**: four metrics (contacts worked, calls logged, emails sent, contacts reached) and the contact list with filters.
- **Activity**: a timeline filtered by date, rep, territory and channel.
- **Daily upload**: CSV import or one-at-a-time entry, with a preview, duplicate flags and fixable rows.
- **Shared version**: what a real shared version needs, including a backend, authentication and audit.
- **EN / ES** switch in the header.
- **Reset demo** restores the 10 sample contacts.

## Run the tests

The tests need Node 18 or later and Playwright with Chromium.

```bash
npm i -D playwright && npx playwright install chromium
```

Each command below prints PASS or FAIL lines, then a summary.

Full scenario, desktop and iPhone 13 (load batch → claim → front desk asks for email → next contact → confirm send):

```bash
node tests/scenario.js
```

Spanish UI and a scan for leftover English text:

```bash
node tests/spanish.js
```

Behavior when storage and `confirm()` are blocked:

```bash
node tests/no-storage.js
```

Screenshots are written to `tests/out/`, which git ignores.

## Rules for changes

- Keep the portal as one self-contained HTML file with no external requests.
- Never commit real customer data, internal pricing or credentials. Demo contacts use `*.example.com`.
- Any new UI string needs both English and Spanish text: use `L(en, es)`, or add an entry to `ES_DICT`.
