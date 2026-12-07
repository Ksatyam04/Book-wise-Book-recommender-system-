(() => {
  const form = document.querySelector('#book-form');
  const search = document.querySelector('#catalog-search');
  const query = search?.querySelector('input');

  form.addEventListener('submit', event => {
    const page = form.elements.book.selectedOptions[0]?.dataset.page;
    if (!page || !/^book-[a-z-]+\.html$/.test(page)) return;
    event.preventDefault();
    const url = new URL(page, location.href);
    if (query?.value) url.searchParams.set('q', query.value);
    location.assign(url);
  });

  if (!search) return;

  const rows = [...document.querySelectorAll('[data-search-title]')];
  const links = [...document.querySelectorAll('[data-discovery-link]')];
  const count = document.querySelector('#catalog-count');
  const empty = document.querySelector('#catalog-empty');
  const clear = search.querySelector('#clear-search');
  const formQuery = document.createElement('input');
  formQuery.type = 'hidden';
  formQuery.name = 'q';
  form.append(formQuery);

  function renderSearch() {
    const value = query.value;
    const term = value.trim().toLowerCase();
    let matches = 0;
    for (const row of rows) {
      const { searchTitle, searchAuthor } = row.dataset;
      const show = searchTitle.toLowerCase().includes(term) || searchAuthor.toLowerCase().includes(term);
      row.hidden = !show;
      if (show) matches += 1;
    }
    count.textContent = matches === 1 ? '1 book' : `${matches} books`;
    empty.hidden = matches > 0;
    clear.hidden = value === '';
    formQuery.value = value;
    formQuery.disabled = value === '';
    for (const link of links) {
      const url = new URL(link.href);
      if (value) url.searchParams.set('q', value);
      else url.searchParams.delete('q');
      link.href = url.href;
    }
  }

  function restoreSearch() {
    const value = new URLSearchParams(location.search).get('q') ?? '';
    query.value = value.slice(0, query.maxLength);
    renderSearch();
  }

  function updateSearch() {
    const url = new URL(location.href);
    if (query.value) url.searchParams.set('q', query.value);
    else url.searchParams.delete('q');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    renderSearch();
  }

  query.addEventListener('input', updateSearch);
  clear.addEventListener('click', () => {
    query.value = '';
    query.focus();
    updateSearch();
  });
  window.addEventListener('popstate', restoreSearch);
  restoreSearch();
  search.hidden = false;
})();

