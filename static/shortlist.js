const key = 'bookwise:reading-list:v1';
const panel = document.querySelector('#shortlist');
const list = document.querySelector('#saved-titles');
const empty = document.querySelector('#shortlist-empty');
const status = document.querySelector('#shortlist-status');
const jump = document.querySelector('#shortlist-jump');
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
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'shortlist-remove';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${link.textContent} from reading list`);
    remove.addEventListener('click', () => {
      const index = [...list.children].indexOf(row);
      if (changeSaved(id, true)) {
        const buttons = list.querySelectorAll('button');
        (buttons[Math.min(index, buttons.length - 1)] ?? document.querySelector('#reading-list')).focus();
      }
    });
    row.append(destination, remove);
    list.append(row);
  }
  empty.hidden = saved.size > 0;
  panel.hidden = false;
}

function changeSaved(id, removeOnly = false) {
  const saved = readSaved();
  const wasSaved = saved.delete(id);
  if (!wasSaved && !removeOnly) saved.add(id);
  try {
    localStorage.setItem(key, JSON.stringify([...saved]));
  } catch {
    status.textContent = 'This browser did not allow the reading list to be saved.';
    return false;
  }
  render(saved);
  status.textContent = wasSaved || removeOnly ? 'Removed from reading list.' : 'Saved to reading list.';
  return true;
}

for (const button of controls) {
  button.addEventListener('click', () => changeSaved(button.dataset.book));
}

window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) render(readSaved());
});
window.addEventListener('pageshow', event => {
  if (event.persisted) render(readSaved());
});
render(readSaved());
jump.hidden = false;
