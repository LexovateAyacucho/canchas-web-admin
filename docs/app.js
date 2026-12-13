const search = document.querySelector('#nav-search');
const items = [...document.querySelectorAll('[data-search-item]')];
const status = document.querySelector('#search-status');

if (search && status) {
  search.addEventListener('input', () => {
    const query = search.value.trim().toLocaleLowerCase('es');
    let count = 0;
    for (const item of items) {
      const match = item.dataset.searchItem.toLocaleLowerCase('es').includes(query);
      item.hidden = !match;
      if (match) count += 1;
    }
    status.textContent = query ? `${count} ${count === 1 ? 'sección encontrada' : 'secciones encontradas'}` : '';
  });
}
