export function renderFilters(containerEl, categories, activeCat, starCount, onSelect) {
  containerEl.innerHTML = '';
  categories.forEach(cat => {
    const btn = document.createElement('button');
    const isStar = cat === '⭐ 收藏';
    btn.className = 'chip' + (isStar ? ' star-chip' : '') + (activeCat === cat ? ' active' : '');
    btn.textContent = isStar ? `⭐ 收藏 (${starCount})` : cat;
    btn.addEventListener('click', () => onSelect(cat));
    containerEl.appendChild(btn);
  });
}

export function renderCards(gridEl, list, stars, { onSpeak, onToggleStar }) {
  gridEl.innerHTML = '';
  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-tip';
    empty.textContent = '还没有收藏音标，点击卡片右上角 ☆ 即可加入重点练习。';
    gridEl.appendChild(empty);
    return;
  }

  list.forEach(item => {
    const isStar = stars.has(item.ipa);
    const card = document.createElement('div');
    card.className = 'card' + (isStar ? ' starred' : '');
    card.addEventListener('click', () => onSpeak(item.ipa));

    const exHtml = item.ex
      .map(([en, zh]) => `<button class="ex-btn" data-word="${en}">${en}<span class="ex-zh">${zh}</span></button>`)
      .join('');

    card.innerHTML = `
      <div class="card-top">
        <span class="ipa">${item.ipa}</span>
        <button class="star-btn ${isStar ? 'on' : ''}" title="收藏重点练习">${isStar ? '★' : '☆'}</button>
      </div>
      <div class="cat-tag">${item.cat}</div>
      ${item.letters ? `<div class="letters-tag">常见：<span>${item.letters}</span></div>` : ''}
      <div class="tip">${item.tip}</div>
      <div class="examples">${exHtml}</div>
    `;

    card.querySelector('.star-btn').addEventListener('click', e => {
      e.stopPropagation();
      onToggleStar(item.ipa);
    });

    card.querySelectorAll('.ex-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        onSpeak(btn.dataset.word);
      });
    });

    gridEl.appendChild(card);
  });
}

export function renderQuizStats(els, { streak, total, right }) {
  els.streak.textContent = streak;
  els.total.textContent = total;
  els.acc.textContent = total ? Math.round((right / total) * 100) + '%' : '0%';
}