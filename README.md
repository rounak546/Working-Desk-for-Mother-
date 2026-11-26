# Maa's Digital Desk

A mobile-first, bilingual (Bengali and English) personal workspace for a teacher. It is a static website built with HTML, CSS and vanilla JavaScript. There is no backend, paid API or account system.

## Features

- Bengali/English interface with the language choice saved locally.
- Voice-writing area with honest setup guidance for the separate Wispr Flow app.
- NotebookLM beginner's guide and copyable teacher prompts. NotebookLM itself opens on Google's website; this project does not access its API or internal data.
- Document editor with school-friendly templates, local drafts, copy and `.txt` download.
- Monthly shopping lists with quantities, categories, purchased status, edit/delete, previous-month reuse, WhatsApp copy and print.
- Teaching resource library with subject, class, descriptions, links and search.
- JSON backup export/import.
- Local-only storage and confirmation before destructive actions.

## Run locally

You can open `index.html` directly in a modern browser. For a local web server (recommended), open a terminal in this folder and run:

```bash
python -m http.server 8000
```

Then visit <http://localhost:8000>. The app uses JavaScript ES modules, so using a local server avoids browser restrictions that can apply to `file://` pages.

## Deploy to GitHub Pages

1. Create a GitHub repository, for example `maa-digital-desk`.
2. Upload the contents of this folder (keep `index.html`, `css/`, and `js/` at the repository root).
3. Open the repository's **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select the `main` branch and `/ (root)`, then save.
6. Wait for GitHub Pages to publish the site. Open the URL shown on the Pages settings screen.

No build step is required. Relative asset paths mean the project also works when hosted from a GitHub Pages project subpath.

## Data and privacy

All app data is stored in `localStorage` in the current browser on the current device. This project does not send saved data to a server. Data does not automatically sync between devices. Clearing browser storage can remove it, so export JSON backups regularly. Links to external services (Google NotebookLM and Wispr Flow) leave this website and are governed by those providers' own policies.

## Known limitations

- LocalStorage is not encrypted and is limited to the current browser profile/device. Do not use it as the only copy of important records.
- The website cannot install, control or integrate Wispr Flow. Dictation depends on that app, the operating system and browser focus/permissions.
- NotebookLM is an external service. Users must upload their own source documents there and verify generated content against the current syllabus.
- AI drafting prompts are copyable text only; there is no model API or automatic AI generation in this site.
- Resource links are saved as links only; the app does not upload or host PDF files.
- Printing uses the browser's print dialog. Availability and layout depend on the device/browser.
- Google Fonts are optional remote typography. If unavailable, system fallback fonts are used.

## Project structure

```text
maa-digital-desk/
├── index.html
├── README.md
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   ├── documents.js
│   ├── shopping.js
│   ├── storage.js
│   └── translations.js
└── assets/
```

## Developer checks

The core storage, shopping-list and document data functions have a small Node test suite. Run it with:

```bash
node --test tests/core.test.mjs
```
