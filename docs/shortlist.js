const key = 'bookwise:reading-list:v1';
const panel = document.querySelector('#shortlist');
const list = document.querySelector('#saved-titles');
const empty = document.querySelector('#shortlist-empty');
const status = document.querySelector('#shortlist-status');
const links = new Map([...document.querySelectorAll('[data-title]')].map(link => [link.dataset.title, link]));
const controls = [...document.querySelectorAll('.shortlist-toggle')];

function readSaved() {
  try {
    const values = JSON.parse(localStorage.getItem(key) ?? '[]');
    return new Set(Array.isArray(values) ? values.filter(id => links.has(id)) : []);
  } catch {
    return new Set();
  }
}

function render(saved) {
  for (const button of controls) {
    const selected = saved.has(button.dataset.book);
    button.setAttribute('aria-pressed', String(selected));
    button.textContent = selected ? 'Saved' : 'Save';
    button.hidden = false;
  }
  list.replaceChildren();
  for (const id of saved) {
    const row = document.createElement('li');
    const link = links.get(id);
    const destination = document.createElement('a');
    destination.href = link.href;
    destination.textContent = link.textContent;
    row.append(destination);
    list.append(row);
  }
  empty.hidden = saved.size > 0;
  panel.hidden = false;
}

for (const button of controls) {
  button.addEventListener('click', () => {
    const saved = readSaved();
    const id = button.dataset.book;
    const wasSaved = saved.delete(id);
    if (!wasSaved) saved.add(id);
    try {
      localStorage.setItem(key, JSON.stringify([...saved]));
    } catch {
      status.textContent = 'This browser did not allow the reading list to be saved.';
      return;
    }
    render(saved);
    status.textContent = wasSaved ? 'Removed from reading list.' : 'Saved to reading list.';
  });
}

window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) render(readSaved());
});
render(readSaved());
