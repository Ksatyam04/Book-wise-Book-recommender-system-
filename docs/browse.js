const form = document.querySelector('#book-form');
form.addEventListener('submit', event => {
  event.preventDefault();
  const selected = form.elements.book.selectedOptions[0];
  const next = selected?.dataset.page;
  if (next && /^book-[a-z-]+\.html$/.test(next)) window.location.assign(next);
});

