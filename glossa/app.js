const page = document.getElementById('page');
const MARKS = { church: 'Church teaching', theology: 'Theological interpretation', synthesis: 'My synthesis', outside: 'Outside voice, not Church teaching' };

// ⟦…⟧ marks Scripture: it is set in glowing blood red.
function write(node, text) {
  text.split(/⟦(.*?)⟧/).forEach((part, i) => {
    if (part) node.append(i % 2 ? el('span', 'scripture', part) : part);
  });
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) write(node, text);
  return node;
}

// Mark and source numbers under a claim. Numbers follow the order of the source list.
function meta(entry, block) {
  const line = el('p', 'meta', MARKS[block.mark]);
  const ids = Object.keys(entry.sources);
  for (const id of block.cite) {
    const a = el('a', '', `[${ids.indexOf(id) + 1}]`);
    if (entry.sources[id][1]) a.href = entry.sources[id][1];
    a.title = entry.sources[id][0].replace(/[⟦⟧]/g, '');
    if (a.title !== entry.sources[id][0]) a.className = 'scripture';
    a.target = '_blank';
    a.rel = 'noopener';
    line.append(' ', a);
  }
  return line;
}

function renderBlock(entry, block) {
  if (block.type === 'quote') {
    const fig = el('figure', block.scripture ? 'quote scripture' : 'quote');
    fig.append(el('blockquote', '', block.text), el('figcaption', '', block.by), meta(entry, block));
    return fig;
  }
  if (block.type === 'diagram') {
    const fig = el('figure', 'diagram');
    const art = window.DIAGRAMS[`${entry.slug}/${block.id}`];
    for (const size of ['phone', 'desktop']) {
      const box = el('div', size);
      if (art) box.innerHTML = art[size];
      fig.append(box);
    }
    fig.append(el('figcaption', '', block.caption), meta(entry, block));
    return fig;
  }
  const wrap = el('div');
  wrap.append(el('p', '', block.text), meta(entry, block));
  return wrap;
}

function renderEntry(entry) {
  const head = el('header');
  const title = el('div');
  const original = el('p', 'original', entry.original);
  original.lang = 'el';
  title.append(el('h1', '', entry.word), original, el('p', 'label', `${entry.lang} · ${entry.say}`), el('p', 'gist', entry.gist));
  const img = el('img');
  img.src = entry.image.src;
  img.alt = entry.image.alt;
  head.append(title, img);
  page.append(head);

  // Long entries get a list of their sections. Buttons, because the hash picks the entry.
  const contents = el('section', 'contents');
  if (entry.sections.length > 8) page.append(contents);

  for (const section of entry.sections) {
    const s = el('section');
    s.append(el('h2', '', section.title), ...section.blocks.map((b) => renderBlock(entry, b)));
    const jump = el('button', '', section.title);
    jump.onclick = () => s.scrollIntoView();
    contents.append(jump);
    page.append(s);
  }

  const sources = el('section', 'sources');
  const list = el('ol');
  for (const [label, url] of Object.values(entry.sources)) {
    const a = el('a', '', label);
    if (url) a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    const li = el('li');
    li.append(a);
    list.append(li);
  }
  sources.append(el('h2', '', 'Sources'), list);
  page.append(sources);
}

// The front page: the cathedral, every planned word in small type, then the entries that exist.
function renderHome() {
  const hero = el('div', 'hero');
  const picture = el('picture');
  const wide = el('source');
  wide.media = '(min-width: 720px)';
  wide.srcset = 'assets/images/front-wide.jpg';
  const img = el('img');
  img.src = 'assets/images/front-tall.jpg';
  img.alt = 'A ruined Sagrada Família breaking into streaks of light, a stone path leading into its dark doorway.';
  picture.append(wide, img);
  hero.append(picture, el('h1', '', 'Glossa'));

  const list = el('ul', 'words');
  for (const e of window.GLOSSA) {
    const a = el('a');
    a.href = `#${e.slug}`;
    a.append(el('span', 'word', e.word), el('span', 'label', e.gist));
    const li = el('li');
    li.append(a);
    list.append(li);
  }

  const index = el('div', 'index');
  for (const [title, words] of window.INDEX) {
    const group = el('div');
    group.append(el('h2', '', title));
    for (const word of words) {
      const slug = word.toLowerCase().replaceAll(' ', '-');
      const built = window.GLOSSA.some((e) => e.slug === slug);
      const node = el(built ? 'a' : 'span', '', word);
      if (built) node.href = `#${slug}`;
      group.append(node);
    }
    index.append(group);
  }
  page.append(hero, index, list);
}

function render() {
  page.replaceChildren();
  const entry = window.GLOSSA.find((e) => e.slug === location.hash.slice(1));
  document.title = entry ? `${entry.word} · Glossa` : 'Glossa';
  document.body.classList.toggle('home', !entry);
  if (entry) renderEntry(entry);
  else renderHome();
  scrollTo(0, 0);
}

addEventListener('hashchange', render);
render();
