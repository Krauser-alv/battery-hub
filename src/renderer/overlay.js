window.addEventListener('overlay-data', ({ detail }) => {
  const { moving, opacity, style, scale, columns, cell, line } = detail;
  const body = document.body;
  body.className = style + (moving ? ' moving' : '');
  body.style.opacity = moving ? 1 : opacity;
  body.style.fontSize = 13 * scale + 'px';
  body.style.gridTemplateColumns = 'repeat(' + columns + ', ' + cell + 'px)';
  body.style.gridAutoRows = line + 'px';
  const rows = detail.rows.length ? detail.rows : [{ icon: 'controller', name: '↔ Battery Hub' }];
  body.replaceChildren(...rows.map(row => {
    const item = document.createElement('div');
    item.className = row.charging ? 'charging' : row.low ? 'low' : row.level <= 40 ? 'medium' : '';
    item.innerHTML = iconSvg(row.icon, Math.round(17 * scale));
    if (style === 'detailed') {
      const name = document.createElement('span');
      name.textContent = row.name;
      item.append(name);
    }
    const value = document.createElement('b');
    const prefix = row.charging ? '⚡' : row.low ? '!' : '';
    if (style === 'minimal') value.textContent = row.charging ? '⚡' : '';
    else value.textContent = row.level == null ? '↕' : prefix + (row.approximate ? '≈' : '') + row.level + '%';
    item.append(value);
    return item;
  }));
});
