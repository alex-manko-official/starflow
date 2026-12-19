'use strict';

const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const film = dialog.querySelector('video');
if (dialog.showModal) {
  $('watch').addEventListener('click', event => {
    event.preventDefault();
    dialog.showModal();
    film.currentTime = 0;
    film.play().catch(() => { /* Keep native controls available. */ });
  });
  dialog.addEventListener('close', () => film.pause());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}

// Illustrative metadata and README summaries. The demo never reads a GitHub profile.
const samples = {
  terminal: [
    ['dandavison/delta', 'Read Git diffs with side-by-side syntax highlighting.', 'git terminal cli', 'Rust', '25k',
      'Try a side-by-side diff', 'Pass a diff to delta with git diff | delta --side-by-side to compare both versions of a file in your terminal.'],
    ['zellij-org/zellij', 'Organize multiple terminal panes in one keyboard-driven workspace.', 'terminal multiplexer rust', 'Rust', '24k',
      'A workspace for your terminal', 'Split a pane to run your tests alongside your editor. Keep related panes together in tabs and reuse your layout.'],
    ['sharkdp/bat', 'View files in the terminal with syntax highlighting and Git change markers.', 'cli terminal syntax-highlighting', 'Rust', '52k',
      'Preview a file', 'Use bat README.md to inspect a file with line numbers, highlighted syntax and a marker next to changed lines.']
  ],
  web: [
    ['vitejs/vite', 'Start a development server and see changes as you edit your web app.', 'web-development frontend build-tool', 'TypeScript', '74k',
      'Start a project', 'Choose a framework template or start with plain JavaScript. The development server updates your page as you save changes.'],
    ['astro/astro', 'Build a fast content site with Markdown and your favorite UI components.', 'web-development static-site blog', 'TypeScript', '56k',
      'Add interactivity where it matters', 'Astro renders pages as HTML. You can load client-side JavaScript for individual interactive components.'],
    ['sveltejs/svelte', 'Write reactive web components with familiar HTML, CSS and JavaScript.', 'web-development ui compiler', 'JavaScript', '83k',
      'Build a component', 'A .svelte file can hold the markup, styles and behavior of one component. The compiler builds it into JavaScript.']
  ],
  ml: [
    ['pytorch/pytorch', 'Train neural networks with Python tensors and automatic differentiation.', 'machine-learning tensors python', 'Python', '94k',
      'Working with tensors', 'A tensor stores multidimensional data. PyTorch can track operations on tensors to compute gradients during training.'],
    ['huggingface/transformers', 'Experiment with pretrained models for text, images and audio.', 'machine-learning nlp transformers', 'Python', '148k',
      'Run a model', 'A pipeline connects input processing, a model and output formatting. Start with a task such as text classification.'],
    ['scikit-learn/scikit-learn', 'Explore classification, clustering and model evaluation in Python.', 'machine-learning statistics python', 'Python', '63k',
      'Fit an estimator', 'Start with a training set. Fit an estimator on those examples and evaluate the predictions on a separate test set.']
  ]
};
const topicButtons = [...document.querySelectorAll('[data-topic]')];
const saved = new Set();
let topic = 'terminal', bookmarks = false, index = 0;
const list = () => bookmarks ? [...saved] : samples[topic];
function draw(message = '') {
  const items = list();
  const entry = items[index];
  for (const button of topicButtons) {
    button.setAttribute('aria-pressed', String(!bookmarks && topic === button.dataset.topic));
  }
  $('for-you').setAttribute('aria-pressed', String(!bookmarks));
  $('saved').setAttribute('aria-pressed', String(bookmarks));
  $('count').hidden = !saved.size;
  $('count').textContent = saved.size;
  $('card').hidden = !entry;
  document.querySelector('.empty').hidden = !!entry;
  $('next').hidden = items.length < 2;
  $('readme').hidden = true;
  $('reader').setAttribute('aria-expanded', 'false');
  if (!entry) {
    $('announce').textContent = message;
    return;
  }
  const [name, description, tags, language, stars, heading, excerpt] = entry;
  const [owner, project] = name.split('/');
  $('owner').textContent = owner;
  $('project').textContent = project;
  $('repo-link').href = 'https://github.com/' + name;
  $('full').href = $('repo-link').href + '#readme';
  $('description').textContent = description;
  $('tags').replaceChildren(...tags.split(' ').map(value => {
    const tag = document.createElement('span');
    tag.textContent = value;
    return tag;
  }));
  $('language').textContent = language;
  $('dot').style.background = {Rust:'#dea584', TypeScript:'#3178c6', JavaScript:'#f1e05a', Python:'#3572a5'}[language];
  $('stars').textContent = stars;
  $('readme-title').textContent = heading;
  $('excerpt').textContent = excerpt;
  $('reason').textContent = bookmarks ? 'Saved for this demo' : 'Matches your topics · ' + {terminal:'terminal',web:'web-development',ml:'machine-learning'}[topic];
  $('save').setAttribute('aria-pressed', String(saved.has(entry)));
  $('save').querySelector('span').textContent = saved.has(entry) ? 'Saved' : 'Save';
  $('announce').textContent = message || (index + 1) + ' of ' + items.length + ' · ' + project;
}
function switchView(useSaved) {
  bookmarks = useSaved;
  index = 0;
  draw();
}
for (const button of topicButtons) button.addEventListener('click', () => {
  topic = button.dataset.topic;
  switchView(false);
});
$('next').addEventListener('click', () => {
  index = (index + 1) % list().length;
  draw();
});
$('saved').addEventListener('click', () => switchView(true));
$('for-you').addEventListener('click', () => switchView(false));
$('back').addEventListener('click', () => { switchView(false); $('for-you').focus(); });
$('save').addEventListener('click', () => {
  const entry = list()[index];
  const removing = saved.delete(entry);
  if (!removing) saved.add(entry);
  if (bookmarks) index = Math.max(0, Math.min(index, saved.size - 1));
  draw(removing ? 'Removed from Saved' : 'Saved for this demo');
  if (bookmarks && !saved.size) $('back').focus();
});
$('reader').addEventListener('click', () => {
  $('readme').hidden = !$('readme').hidden;
  $('reader').setAttribute('aria-expanded', String(!$('readme').hidden));
});
draw();

const tabs = [...document.querySelectorAll('[data-tab]')];
function showSetup(id) {
  for (const button of tabs) {
    const active = id === button.dataset.tab;
    button.setAttribute('aria-pressed', String(active));
    $(button.dataset.tab).hidden = !active;
  }
}
for (const button of tabs) button.addEventListener('click', () => showSetup(button.dataset.tab));
showSetup(/Firefox|FxiOS|Android/i.test(navigator.userAgent) ? 'firefox' : 'chrome');

// Keep the verified desktop links if GitHub is offline. Only switch to 1.6.3
// after the signed update channel in main advertises that exact release.
async function checkDownloads() {
  const base = 'https://github.com/alex-manko-official/starflow/releases/download/v1.6.3/Starflow-1.6.3';
  const channel = 'https://raw.githubusercontent.com/alex-manko-official/starflow/main/updates.json';
  try {
    const response = await fetch(channel, {credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', signal:AbortSignal.timeout(4000)});
    if (!response.ok) return;
    const manifest = await response.json();
    const update = manifest.addons['{939343f5-73d2-48c8-8830-fe62142cf60e}'].updates.at(-1);
    if (update.version !== '1.6.3' || update.update_link !== base + '.xpi' || !/^sha256:[a-f0-9]{64}$/.test(update.update_hash)) return;
    for (const id of ['zip','xpi']) {
      $(id).href = base + '.' + id;
      $(id).querySelector('span').textContent = update.version;
    }
    const amo = document.createElement('a');
    amo.href = 'https://addons.mozilla.org/firefox/addon/starflow-github-discovery/';
    amo.textContent = 'Install from Firefox Add-ons';
    $('mobile').replaceChildren(amo, ' on Firefox for Android 142+ or desktop 140+.');
  } catch { /* The HTML still links to signed desktop downloads and Releases. */ }
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    checkDownloads();
  }, {rootMargin:'300px'});
  observer.observe($('install'));
} else {
  checkDownloads();
}
