# JSON Editor Pro v1.0 — Production Design

**Goal:** Ship a production-ready JSON editor for developers, deployed on Vercel, with tree editing, file/URL import, export, and performance optimizations.

**Audience:** Developers and engineers debugging APIs, inspecting payloads, working with config files.

**Deployment:** Static site on Vercel (free tier, deploy from git).

---

## Feature 1: Edit Values in Tree View

**What:** Click any primitive value in the tree view to edit it inline.

**Behavior:**
- Click a value (string, number, boolean, null) to enter edit mode
- An inline input replaces the displayed value
- Enter saves, Escape cancels
- Type-aware parsing on save:
  - `true` / `false` → boolean
  - Valid number string → number
  - `null` → null
  - Everything else → string
- On save, update `parsedJson` in the store, regenerate `rawJson` from it
- Filters re-extract after edit (values may have changed)

**Scope:**
- Only primitive values are editable (not keys, not structure)
- No add/delete nodes in v1.0

---

## Feature 2: Load JSON from File or URL

**What:** Import JSON via file upload (drag-and-drop + picker) or by fetching a URL.

**File Import:**
- Drag-and-drop zone over the editor area
- File picker button in the header (accepts `.json`, `.txt`)
- Read file contents, pass to `setRawJson`
- Show error if file is not valid JSON

**URL Import:**
- Small input field/modal triggered by a button in the header
- User pastes a URL, clicks "Fetch"
- `fetch()` the URL, read response as text, pass to `setRawJson`
- Show error on network failure or invalid JSON
- Note: browser-side fetch, subject to CORS. Show a helpful message if CORS blocks the request.

---

## Feature 3: Export as File

**What:** Download the current JSON (filtered or unfiltered) as a `.json` file.

**Behavior:**
- "Download" button in the text editor toolbar (next to Format/Copy)
- Creates a Blob, triggers download as `data.json`
- Downloads whatever is currently displayed (respects active filters)

---

## Feature 4: Production Deployment Prep

**Meta & SEO:**
- Proper `<title>`: "JSON Editor Pro — Format, View & Filter JSON"
- Meta description, Open Graph tags
- Favicon (simple JSON braces icon, can use an SVG inline)

**Performance:**
- Lazy-load CodeMirror via `React.lazy` + `Suspense` (it's ~600KB of the 613KB bundle)
- This brings initial bundle under 100KB

**Deployment:**
- Deploy to Vercel via git integration (no config file needed, Vite is auto-detected)
- Add `"homepage"` to package.json if needed

---

## Out of Scope (v1.1)

- Search/highlight within JSON
- JSON Path queries
- Light/dark theme toggle
- PWA offline support
- Shareable URLs
- Local storage history
- Add/delete nodes in tree
- Key renaming
