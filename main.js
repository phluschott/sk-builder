const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      enableRemoteModule: false,
    },
  });

  mainWindow.loadFile('index.html');
  mainWindow.webContents.openDevTools();
}

app.on('ready', createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});

// IPC: Load site from directory
ipcMain.handle('load-site', async (event, siteDir) => {
  try {
    const sections = {};

    // Load site.md
    const sitePath = path.join(siteDir, 'site.md');
    if (fs.existsSync(sitePath)) {
      sections.site = fs.readFileSync(sitePath, 'utf8');
    }

    // Load masthead.md
    const mastheadPath = path.join(siteDir, 'masthead.md');
    if (fs.existsSync(mastheadPath)) {
      sections.masthead = fs.readFileSync(mastheadPath, 'utf8');
    }

    // Load section*.md files
    let i = 1;
    while (i <= 99) {
      const sectionPath = path.join(siteDir, `section${i}.md`);
      if (!fs.existsSync(sectionPath)) break;
      sections[`section${i}`] = fs.readFileSync(sectionPath, 'utf8');
      i++;
    }

    // List available images
    const files = fs.readdirSync(siteDir);
    const images = files.filter(f => /\.(png|jpg|jpeg|gif|webp)$/i.test(f));

    return { success: true, sections, images, siteDir };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Save section
ipcMain.handle('save-section', async (event, siteDir, name, content) => {
  try {
    const filePath = path.join(siteDir, `${name}.md`);
    fs.writeFileSync(filePath, content, 'utf8');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Delete section
ipcMain.handle('delete-section', async (event, siteDir, name) => {
  try {
    const filePath = path.join(siteDir, `${name}.md`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Select folder
ipcMain.handle('select-folder', async (event) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
  });
  return result.filePaths[0] || null;
});

// IPC: List images in directory
ipcMain.handle('get-images', async (event, siteDir) => {
  try {
    const files = fs.readdirSync(siteDir);
    const images = files.filter(f => /\.(png|jpg|jpeg|gif|webp)$/i.test(f));
    return { success: true, images };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Create new page
ipcMain.handle('create-new-page', async (event, parentDir, pageName) => {
  try {
    const pageDir = path.join(parentDir, pageName);

    // Create directory
    if (!fs.existsSync(pageDir)) {
      fs.mkdirSync(pageDir, { recursive: true });
    }

    // Create site.md
    const siteContent = `---
site_name: ${pageName}
logo: ""
logo_alt: ${pageName}
copyright: ${pageName}
footer_links:
  - label: Home
    url: /
  - label: Contact
    url: mailto:hello@example.com
---
`;
    fs.writeFileSync(path.join(pageDir, 'site.md'), siteContent, 'utf8');

    // Create masthead.md
    const mastheadContent = `---
bg_image: ""
bg_position: center
bg_overlay: 0.45
eyebrow: Welcome
title: ${pageName}
---

Replace this with your hero section content.
`;
    fs.writeFileSync(path.join(pageDir, 'masthead.md'), mastheadContent, 'utf8');

    // Create section1.md
    const section1Content = `---
eyebrow: Section One
title: Your First Section
section_image: ""
image_align: right
content_align: left
---

Add your content here. Supports **bold**, *italic*, [links](url), and markdown formatting.
`;
    fs.writeFileSync(path.join(pageDir, 'section1.md'), section1Content, 'utf8');

    // Create index.html (copy from sk-site if available, else embed)
    const indexHtml = `<!DOCTYPE html>
<html lang="en-US">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${pageName}</title>
  <meta name="description" content="${pageName} landing page">
  <link rel="canonical" href="https://example.com/">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://example.com/">
  <meta property="og:title" content="${pageName}">
  <meta property="og:description" content="${pageName} landing page">
  <meta property="og:image" content="https://example.com/social-image.jpg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500&family=Rajdhani:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="skelderheim.css">
  <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/js-yaml@4/dist/js-yaml.min.js"></script>
</head>
<body>
  <header id="sk-header" class="sk-header"></header>
  <main id="sk-content">
    <div class="sk-loading">Loading&hellip;</div>
  </main>
  <footer id="sk-footer" class="sk-footer"></footer>

  <script>
  (async function () {
    const renderer = new marked.Renderer();
    renderer.link = function(token) {
      const href = token.href || '';
      const title = token.title ? \` title="\${token.title}"\` : '';
      const text = token.text || '';
      return \`<a href="\${href}"\${title} target="_blank" rel="noopener">\${text}</a>\`;
    };
    marked.setOptions({ renderer });

    function parseFrontMatter(raw) {
      const match = raw.match(/^---\\r?\\n([\\s\\S]*?)\\r?\\n---\\r?\\n?([\\s\\S]*)$/);
      if (!match) return { meta: {}, body: raw };
      try {
        return { meta: jsyaml.load(match[1]) || {}, body: match[2] || '' };
      } catch (e) {
        return { meta: {}, body: raw };
      }
    }

    async function fetchMd(filename) {
      const res = await fetch(filename);
      if (!res.ok) return null;
      return res.text();
    }

    function overlay(opacity) {
      if (!opacity && opacity !== 0) return '';
      return \`style="background:rgba(0,0,0,\${opacity})"\`;
    }

    function bgPosition(val) {
      const allowed = ['left','right','top','bottom','center','top left','top right','top center','bottom left','bottom right','bottom center','center left','center right','center top','center bottom'];
      const v = (val || 'center').toLowerCase().trim();
      return allowed.includes(v) ? v : 'center';
    }

    function bgStyle(meta) {
      if (!meta.bg_image) return '';
      const pos = bgPosition(meta.bg_position);
      return \`style="background-image:url('\${meta.bg_image}');background-position:\${pos}"\`;
    }

    const DEFAULTS = {
      site_name: '${pageName}',
      logo: '',
      logo_alt: '${pageName}',
      copyright: '${pageName}',
      footer_links: [
        { label: 'Home', url: '/' },
        { label: 'Contact', url: 'mailto:hello@example.com' },
      ],
    };

    function renderHeader(site) {
      const logoHtml = site.logo ? \`<img src="\${site.logo}" alt="\${site.logo_alt || site.site_name}">\` : '';
      const [mainName, tagline] = site.site_name.split(/:\\s*/);
      const wordmark = \`<span class="sk-header__wordmark">\${mainName}\${tagline ? \`<span class="sk-header__tagline">\${tagline}</span>\` : ''}</span>\`;
      return \`
        <div class="sk-header__inner">
          <a href="/" class="sk-header__logo">
            \${logoHtml}
            \${wordmark}
          </a>
        </div>\`;
    }

    function renderFooter(site) {
      const links = Array.isArray(site.footer_links) ? site.footer_links : [];
      const linksHtml = links.map(l => \`<a href="\${l.url}">\${l.label}</a>\`).join('\\n        ');
      const year = new Date().getFullYear();
      return \`
        <div class="sk-footer__inner">
          <nav class="sk-footer__links">
            \${linksHtml}
          </nav>
          <p class="sk-footer__copy">&copy; \${year} \${site.copyright}. All rights reserved.</p>
        </div>\`;
    }

    let site = { ...DEFAULTS };
    const siteRaw = await fetchMd('site.md');
    if (siteRaw) {
      const { meta } = parseFrontMatter(siteRaw);
      site = { ...DEFAULTS, ...meta };
      if (!Array.isArray(site.footer_links)) site.footer_links = DEFAULTS.footer_links;
    }

    document.getElementById('sk-header').innerHTML = renderHeader(site);
    document.getElementById('sk-footer').innerHTML = renderFooter(site);

    function renderMasthead(meta, body) {
      const eyebrow = meta.eyebrow ? \`<p class="sk-masthead__eyebrow">\${meta.eyebrow}</p>\` : '';
      const title = meta.title ? \`<h1 class="sk-masthead__title">\${meta.title}</h1>\` : '';
      const bodyHtml = body.trim() ? \`<div class="sk-masthead__body">\${marked.parse(body)}</div>\` : '';
      return \`
        <section class="sk-section sk-section--masthead">
          <div class="sk-section__bg" \${bgStyle(meta)}></div>
          <div class="sk-section__bg-overlay" \${overlay(meta.bg_overlay ?? 0.45)}></div>
          <div class="sk-section__inner">
            \${eyebrow}
            \${title}
            \${bodyHtml}
          </div>
        </section>\`;
    }

    function renderSection(meta, body) {
      const hasBg = !!meta.bg_image;
      const baseClass = hasBg ? 'sk-section' : 'sk-section sk-section--std';
      const eyebrow = meta.eyebrow ? \`<p class="sk-section__eyebrow">\${meta.eyebrow}</p>\` : '';
      const title = meta.title ? \`<h2 class="sk-section__title">\${meta.title}</h2>\` : '';
      const align = meta.content_align || 'left';
      const bodyHtml = body.trim() ? \`<div class="sk-section__body content-\${align}">\${marked.parse(body)}</div>\` : '';
      const textBlock = \`<div class="sk-section__text-col">\${eyebrow}\${title}\${bodyHtml}</div>\`;
      const imgAlign = (meta.section_image && meta.image_align) ? meta.image_align : 'none';

      if (imgAlign === 'none' || !meta.section_image) {
        return \`
          <section class="\${baseClass} sk-section--text-only align-\${align}">
            \${hasBg ? \`<div class="sk-section__bg" \${bgStyle(meta)}></div><div class="sk-section__bg-overlay" \${overlay(meta.bg_overlay ?? 0)}></div>\` : ''}
            <div class="sk-section__inner">
              <div class="sk-section__body-wrap">\${eyebrow}\${title}\${bodyHtml}</div>
            </div>
          </section>\`;
      }

      const imgTag = \`<div class="sk-section__img-wrap"><img src="\${meta.section_image}" alt="\${meta.image_alt || ''}"><div class="sk-section__img-overlay" \${overlay(meta.image_overlay ?? 0)}></div></div>\`;
      const layoutClass = { left: 'sk-section--img-left', right: 'sk-section--img-right', top: 'sk-section--img-top', bottom: 'sk-section--img-bottom', center: 'sk-section--img-center' }[imgAlign] || 'sk-section--img-right';

      return \`
        <section class="\${baseClass} \${layoutClass}">
          \${hasBg ? \`<div class="sk-section__bg" \${bgStyle(meta)}></div><div class="sk-section__bg-overlay" \${overlay(meta.bg_overlay ?? 0)}></div>\` : ''}
          <div class="sk-section__inner">
            <div class="sk-section__columns">
              \${textBlock}
              <div class="sk-section__img-col">\${imgTag}</div>
            </div>
          </div>
        </section>\`;
    }

    const content = document.getElementById('sk-content');
    let html = '';

    const mastheadRaw = await fetchMd('masthead.md');
    if (mastheadRaw) {
      const { meta, body } = parseFrontMatter(mastheadRaw);
      html += renderMasthead(meta, body);
    }

    let i = 1;
    while (true) {
      const raw = await fetchMd(\`section\${i}.md\`);
      if (!raw) break;
      const { meta, body } = parseFrontMatter(raw);
      if (meta.published === false) { i++; continue; }
      html += renderSection(meta, body, i);
      i++;
      if (i > 99) break;
    }

    content.innerHTML = html || '<div class="sk-loading">No content found.</div>';
  })();
  </script>
</body>
</html>`;
    fs.writeFileSync(path.join(pageDir, 'index.html'), indexHtml, 'utf8');

    // Copy skelderheim.css (read from sk-site if available)
    const skSiteDir = path.join(path.dirname(parentDir), 'sk-site');
    const cssPath = path.join(skSiteDir, 'skelderheim.css');
    if (fs.existsSync(cssPath)) {
      const cssContent = fs.readFileSync(cssPath, 'utf8');
      fs.writeFileSync(path.join(pageDir, 'skelderheim.css'), cssContent, 'utf8');
    } else {
      // Create a minimal default CSS
      const defaultCss = `/* See sk-site/skelderheim.css for full styles */
:root {
  --cm-bg: #0f0f0f;
  --cm-text: rgba(240, 240, 240, 0.82);
  --cm-accent: #D85A30;
  --cm-font-head: 'Rajdhani', sans-serif;
  --cm-font-body: 'Inter', sans-serif;
  --cm-max: 1140px;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: var(--cm-bg); color: var(--cm-text); font-family: var(--cm-font-body); font-size: 16px; line-height: 1.75; }
img { display: block; max-width: 100%; }
a { color: var(--cm-accent); text-decoration: none; }
.sk-header { position: sticky; top: 0; background: rgba(15,15,15,0.92); border-bottom: 2px solid var(--cm-accent); padding: 0 2rem; height: 64px; display: flex; align-items: center; z-index: 100; }
.sk-header__wordmark { font-size: 20px; font-weight: 600; font-family: var(--cm-font-head); }
.sk-section { padding: 4rem 0; position: relative; overflow: hidden; }
.sk-section__inner { max-width: var(--cm-max); margin: 0 auto; padding: 0 2rem; position: relative; z-index: 1; }
.sk-section--masthead { min-height: 100vh; display: flex; align-items: flex-end; padding: 0; }
.sk-masthead__title { font-size: clamp(3rem, 8vw, 5rem); font-weight: 700; margin: 0 0 1rem 0; font-family: var(--cm-font-head); }
.sk-section__title { font-size: clamp(2rem, 4vw, 3rem); font-weight: 600; margin: 0 0 1rem 0; font-family: var(--cm-font-head); }
.sk-loading { padding: 4rem 2rem; text-align: center; color: var(--cm-text); }
.sk-footer { padding: 2rem; text-align: center; border-top: 1px solid rgba(255,255,255,0.08); }
`;
      fs.writeFileSync(path.join(pageDir, 'skelderheim.css'), defaultCss, 'utf8');
    }

    return { success: true, siteDir: pageDir };
  } catch (err) {
    return { success: false, error: err.message };
  }
});
