window.addEventListener('overlay-data', ({ detail: { rows, moving, opacity } }) => {
  document.body.classList.toggle('moving', moving);
  document.body.style.opacity = moving ? 1 : opacity;
  if (!rows.length) rows = [{ icon: 'controller', name: '↔ Battery Hub' }];
  document.body.replaceChildren(...rows.map(row => {
    const item = document.createElement('div');
    item.classList.toggle('low', !!row.low);
    item.innerHTML = iconSvg(row.icon, 17);
    const name = document.createElement('span');
    name.textContent = row.name;
    const value = document.createElement('b');
    const prefix = row.charging ? '⚡ ' : row.low ? '! ' : '';
    value.textContent = row.level == null ? '↕' : prefix + (row.approximate ? '≈' : '') + row.level + '%';
    item.append(name, value);
    return item;
  }));
});
