# CivicConnect

[Open CivicConnect on Vercel](https://civicconnect-sigma-two.vercel.app/) | [Download the Word project report](./docs/project-report.docx?raw=true)

CivicConnect is a private-in-your-browser notebook for tracking infrastructure issues. It is not a municipal service: entries and status changes are never sent to officials. Report issues using your local authority’s official channel; do not enter names, contact details, or exact home addresses.

## Use

1. Enter a title, issue category, and public landmark. Save locally.
2. Search by keyword or filter by status. Use Edit to correct your notes.
3. Mark an issue Reported after filing independently. Mark it Resolved once you verify the outcome.
4. Download a JSON backup before moving to another browser. Restore merges by ID and does not overwrite existing copies. Browser data and backups are not encrypted.

## Run and verify

Serve the folder with any static server, such as VS Code Live Server or `python3 -m http.server 8000`. The app uses only HTML, CSS and JavaScript. There is no build step or external dependency.

To test at 390 px and 1280 px, install Python Playwright and Chromium, then run `python tests.py`. Set `CHROMIUM_EXECUTABLE` if using an existing browser executable. The tests check record creation/editing/deletion, type-safe imports, duplicate handling, search, status, persistence, safe text rendering and no outside requests.
