let currentSiteDir = null;
let currentSection = null;
let allSections = {};
let allImages = [];
let mde = null;

const DOM = {
  openFolderBtn: document.getElementById('openFolderBtn'),
  siteInfo: document.getElementById('siteInfo'),
  sitePath: document.getElementById('sitePath'),
  editorEmpty: document.getElementById('editorEmpty'),
  editorForm: document.getElementById('editorForm'),
  sectionList: document.getElementById('sectionList'),
  addSectionBtn: document.getElementById('addSectionBtn'),
  sectionName: document.getElementById('sectionName'),
  saveBtn: document.getElementById('saveBtn'),
  deleteBtn: document.getElementById('deleteBtn'),
  previewContent: document.getElementById('previewContent'),
};

const FORM_FIELDS = [
  'title', 'eyebrow', 'sectionType', 'bgImage', 'bgPosition', 'bgOverlay',
  'sectionImage', 'imageAlign', 'imageAlt', 'imageOverlay', 'contentAlign',
  'videoType', 'videoUrl', 'videoCta', 'videoCtaUrl', 'body'
];

// ─── INITIALIZATION ───────────────────────────────────
DOM.openFolderBtn.addEventListener('click', openFolder);
DOM.saveBtn.addEventListener('click', saveSection);
DOM.deleteBtn.addEventListener('click', deleteSection);
DOM.addSectionBtn.addEventListener('click', createNewSection);

document.getElementById('newPageBtn').addEventListener('click', showNewPageModal);
document.getElementById('createPageBtn').addEventListener('click', createNewPage);
document.getElementById('cancelPageBtn').addEventListener('click', hideNewPageModal);

document.getElementById('editContentBtn').addEventListener('click', toggleMarkdownEditor);
document.getElementById('mdBackBtn').addEventListener('click', toggleMarkdownEditor);
document.getElementById('sectionType').addEventListener('change', toggleVideoFields);

// Overlay sliders update display values
document.getElementById('bgOverlay').addEventListener('input', (e) => {
  document.getElementById('bgOverlayValue').textContent = e.target.value;
});
document.getElementById('imageOverlay').addEventListener('input', (e) => {
  document.getElementById('imageOverlayValue').textContent = e.target.value;
});

// ─── FOLDER SELECTION ─────────────────────────────────
async function openFolder() {
  const siteDir = await window.api.selectFolder();
  if (!siteDir) return;

  currentSiteDir = siteDir;
  const result = await window.api.loadSite(siteDir);

  if (result.success) {
    allSections = result.sections;
    allImages = result.images;

    // Update UI
    DOM.sitePath.textContent = siteDir;
    DOM.siteInfo.style.display = 'block';
    DOM.editorEmpty.style.display = 'none';
    DOM.editorForm.style.display = 'flex';
    DOM.addSectionBtn.style.display = 'block';

    // Populate image dropdowns
    populateImageSelects();

    // Build section list
    renderSectionList();

    // Load first section if exists
    const firstSection = Object.keys(allSections).find(k =>
      k === 'masthead' || k.startsWith('section')
    );
    if (firstSection) {
      selectSection(firstSection);
    }
  } else {
    alert('Error loading site: ' + result.error);
  }
}

// ─── IMAGE MANAGEMENT ─────────────────────────────────
function populateImageSelects() {
  const bgSelect = document.getElementById('bgImage');
  const imgSelect = document.getElementById('sectionImage');

  // Clear existing options
  while (bgSelect.options.length > 1) bgSelect.remove(1);
  while (imgSelect.options.length > 1) imgSelect.remove(1);

  // Add image options
  allImages.forEach(img => {
    const opt1 = document.createElement('option');
    opt1.value = img;
    opt1.textContent = img;
    bgSelect.appendChild(opt1);

    const opt2 = document.createElement('option');
    opt2.value = img;
    opt2.textContent = img;
    imgSelect.appendChild(opt2);
  });
}

// ─── SECTION LIST ─────────────────────────────────────
function renderSectionList() {
  DOM.sectionList.innerHTML = '';

  const ordered = ['masthead', 'site'];
  const numbers = Object.keys(allSections)
    .filter(k => k.startsWith('section'))
    .sort((a, b) => {
      const numA = parseInt(a.replace('section', ''));
      const numB = parseInt(b.replace('section', ''));
      return numA - numB;
    });

  const sectionOrder = ordered.concat(numbers).filter(k => allSections.hasOwnProperty(k));

  sectionOrder.forEach(name => {
    const li = document.createElement('li');
    li.className = 'section-list__item';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'section-list__btn';
    btn.textContent = name;
    btn.addEventListener('click', () => selectSection(name));

    if (currentSection === name) {
      btn.classList.add('section-list__btn--active');
    }

    li.appendChild(btn);
    DOM.sectionList.appendChild(li);
  });
}

// ─── SECTION SELECTION ─────────────────────────────────
function selectSection(name) {
  currentSection = name;
  loadSectionIntoForm(name);
  renderSectionList();
  updatePreview();
}

function loadSectionIntoForm(name) {
  const raw = allSections[name] || '';
  const { meta, body } = parseFrontMatter(raw);

  DOM.sectionName.value = name;

  // Set form fields from YAML
  Object.keys(meta).forEach(key => {
    const input = document.getElementById(key);
    if (input) {
      input.value = meta[key];
      // Update slider display if it's an overlay field
      if (key === 'bgOverlay') {
        document.getElementById('bgOverlayValue').textContent = meta[key];
      }
      if (key === 'imageOverlay') {
        document.getElementById('imageOverlayValue').textContent = meta[key];
      }
    }
  });

  // Set body
  document.getElementById('body').value = body;

  // Show/hide delete button
  DOM.deleteBtn.style.display = (name === 'site' || name === 'masthead') ? 'none' : 'block';

  // Toggle video fields based on section type
  toggleVideoFields();
}

// ─── SAVE SECTION ─────────────────────────────────────
async function saveSection(e) {
  e.preventDefault();

  const name = currentSection;
  if (!name) return;

  // Collect YAML fields
  const meta = {};
  FORM_FIELDS.slice(0, -1).forEach(fieldId => { // exclude 'body'
    const input = document.getElementById(fieldId);
    if (input && input.value) {
      meta[fieldId] = input.value;
    }
  });

  const body = document.getElementById('body').value;
  const content = generateMarkdownFile(meta, body);

  const result = await window.api.saveSection(currentSiteDir, name, content);
  if (result.success) {
    allSections[name] = content;
    updatePreview();
    alert(`✓ Saved ${name}.md`);
  } else {
    alert('Error saving: ' + result.error);
  }
}

// ─── DELETE SECTION ───────────────────────────────────
async function deleteSection(e) {
  e.preventDefault();

  if (!currentSection || currentSection === 'site' || currentSection === 'masthead') {
    alert('Cannot delete this section');
    return;
  }

  if (!confirm(`Delete ${currentSection}.md?`)) return;

  const result = await window.api.deleteSection(currentSiteDir, currentSection);
  if (result.success) {
    delete allSections[currentSection];
    const nextSection = Object.keys(allSections).find(k => k.startsWith('section'));
    if (nextSection) {
      selectSection(nextSection);
    } else {
      currentSection = null;
      DOM.editorForm.style.display = 'none';
      DOM.editorEmpty.style.display = 'flex';
    }
    renderSectionList();
    alert(`✓ Deleted ${currentSection}.md`);
  } else {
    alert('Error deleting: ' + result.error);
  }
}

// ─── CREATE NEW SECTION ───────────────────────────────
function createNewSection() {
  // Find next available section number
  let num = 1;
  while (allSections.hasOwnProperty(`section${num}`)) {
    num++;
  }

  const name = `section${num}`;
  allSections[name] = '---\n---\n';

  selectSection(name);
  renderSectionList();
}

// ─── MARKDOWN PARSING ─────────────────────────────────
function parseFrontMatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };

  try {
    const meta = {};
    const yamlText = match[1];
    const lines = yamlText.split('\n');

    lines.forEach(line => {
      const [key, ...rest] = line.split(':');
      if (key && rest.length) {
        const value = rest.join(':').trim();
        // Parse numbers and booleans
        if (value === 'true') meta[key.trim()] = true;
        else if (value === 'false') meta[key.trim()] = false;
        else if (!isNaN(value) && value !== '') meta[key.trim()] = parseFloat(value);
        else meta[key.trim()] = value;
      }
    });

    return { meta, body: match[2] || '' };
  } catch (e) {
    return { meta: {}, body: raw };
  }
}

function generateMarkdownFile(meta, body) {
  let yaml = '---\n';
  Object.entries(meta).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') {
      yaml += `${key}: ${value}\n`;
    }
  });
  yaml += '---\n';

  return yaml + body;
}

// ─── PREVIEW ──────────────────────────────────────────
function updatePreview() {
  if (!currentSection) {
    DOM.previewContent.innerHTML = '<p>No section selected</p>';
    return;
  }

  const raw = allSections[currentSection] || '';
  const { meta, body } = parseFrontMatter(raw);

  let html = '';

  // Meta fields
  if (Object.keys(meta).length > 0) {
    html += '<div class="preview__section">';
    html += '<div class="preview__label">YAML Front Matter:</div>';
    Object.entries(meta).forEach(([key, value]) => {
      html += `<div class="preview__value"><strong>${key}:</strong> ${value}</div>`;
    });
    html += '</div>';
  }

  // Body preview
  if (body.trim()) {
    html += '<div class="preview__section">';
    html += '<div class="preview__label">Body Content:</div>';
    html += `<div class="preview__value">${escapeHtml(body.substring(0, 200))}${body.length > 200 ? '...' : ''}</div>`;
    html += '</div>';
  }

  DOM.previewContent.innerHTML = html || '<p>Empty section</p>';
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ─── MARKDOWN EDITOR TOGGLE ───────────────────────────
function toggleMarkdownEditor() {
  const form = DOM.editorForm;
  const editor = document.getElementById('markdownEditor');
  const app = document.querySelector('.app');

  if (editor.style.display === 'none') {
    // Show markdown editor
    form.style.display = 'none';
    editor.style.display = 'flex';
    app.classList.add('editing-markdown');

    // Initialize EasyMDE if not already done
    if (!mde) {
      mde = new EasyMDE({
        element: document.getElementById('body'),
        spellChecker: false,
        toolbar: [
          'bold', 'italic', 'heading', '|',
          'quote', 'unordered-list', 'ordered-list', '|',
          'link', '|',
          'preview', 'side-by-side', 'fullscreen', '|',
          'guide'
        ]
      });
    }

    // Focus the editor
    setTimeout(() => mde.codemirror.focus(), 100);
  } else {
    // Show form
    if (mde) {
      mde.codemirror.toTextArea();
      mde = null;
    }
    editor.style.display = 'none';
    form.style.display = 'flex';
    app.classList.remove('editing-markdown');
  }
}

// ─── VIDEO FIELDS TOGGLE ──────────────────────────────
function toggleVideoFields() {
  const sectionType = document.getElementById('sectionType').value;
  const videoFieldsDiv = document.getElementById('videoFields');

  if (sectionType === 'video') {
    videoFieldsDiv.style.display = 'block';
  } else {
    videoFieldsDiv.style.display = 'none';
  }
}

// ─── NEW PAGE MODAL ────────────────────────────────────
function showNewPageModal() {
  document.getElementById('newPageModal').style.display = 'flex';
  document.getElementById('pageName').focus();
}

function hideNewPageModal() {
  document.getElementById('newPageModal').style.display = 'none';
  document.getElementById('pageName').value = '';
}

async function createNewPage() {
  const pageName = document.getElementById('pageName').value.trim();

  if (!pageName) {
    alert('Please enter a page name');
    return;
  }

  // Validate page name (alphanumeric, hyphens, underscores)
  if (!/^[a-z0-9_-]+$/i.test(pageName)) {
    alert('Page name can only contain letters, numbers, hyphens, and underscores');
    return;
  }

  // Pick parent directory
  const parentDir = await window.api.selectFolder();
  if (!parentDir) {
    hideNewPageModal();
    return;
  }

  // Create the page
  const result = await window.api.createNewPage(parentDir, pageName);

  if (result.success) {
    currentSiteDir = result.siteDir;
    const loadResult = await window.api.loadSite(result.siteDir);

    if (loadResult.success) {
      allSections = loadResult.sections;
      allImages = loadResult.images;

      // Update UI
      DOM.sitePath.textContent = result.siteDir;
      DOM.siteInfo.style.display = 'block';
      DOM.editorEmpty.style.display = 'none';
      DOM.editorForm.style.display = 'flex';
      DOM.addSectionBtn.style.display = 'block';

      populateImageSelects();
      renderSectionList();

      // Load first section
      const firstSection = Object.keys(allSections).find(k =>
        k === 'masthead' || k.startsWith('section')
      );
      if (firstSection) {
        selectSection(firstSection);
      }

      hideNewPageModal();
      alert(`✓ Created new page at ${result.siteDir}`);
    }
  } else {
    alert('Error creating page: ' + result.error);
  }
}

