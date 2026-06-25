# Skelderheim Builder

A desktop app for quickly building landing pages for the Skelderheim flat-file CMS.

## Setup

### 1. Install Node.js

You need Node.js 16+ with npm. Download from [nodejs.org](https://nodejs.org/).

After installing, verify in your terminal:
```bash
node --version
npm --version
```

### 2. Install Dependencies

From the `sk-builder` folder:
```bash
npm install
```

### 3. Run the App

```bash
npm start
```

## How It Works

1. **Open Site** — Select your `sk-site` folder
2. **Edit Sections** — Click a section in the sidebar (masthead, section1, etc.)
3. **Configure** — Fill in title, images, backgrounds, overlays, etc.
4. **Add Content** — Write your markdown in the body textarea
5. **Save** — Click "Save" to write the markdown file to disk

### Sections

- **masthead.md** — Hero section at the top
- **site.md** — Site config (header, footer, nav links)
- **section1.md, section2.md, ...** — Content sections

Click **+ Add Section** to create new sections automatically numbered.

### Images

All images must be in the same folder as the site files (your sk-site root). The builder shows available images in the dropdowns.

### Preview

The right panel shows a quick preview of the YAML and content. For full visual preview, open your sk-site's `index.html` in a browser.

## Features

- **YAML Front Matter Editor** — All styling options as form fields
- **Markdown Body** — Write markdown for rich content
- **Image Management** — Choose from images in your site folder
- **Background Overlays** — Adjust darkness with slider (0.0–1.0)
- **Layout Options** — Image position, text alignment, etc.
- **Quick Add/Delete** — Manage sections with one click

## Keyboard Shortcuts

- `Ctrl+S` to save (coming soon)

## Troubleshooting

**"Cannot find module 'electron'"** — Run `npm install` first.

**Images not showing in dropdowns** — Make sure they're in the same folder as your markdown files.

**Changes not saving** — Check that the file path is correct and you have write permissions.

---

Built with ❤️ and Electron.
