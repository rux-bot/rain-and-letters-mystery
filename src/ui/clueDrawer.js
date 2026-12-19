import { CLUES } from '../data/clues.js';

function createDocBadgeEl(docBadge) {
  const badge = document.createElement('div');
  const style = docBadge?.style || 'letter';
  badge.className = `doc-badge doc-badge--${style}`;

  const header = document.createElement('span');
  header.className = 'doc-badge-header';
  header.textContent = docBadge?.header || '旧物档案';

  const stamp = document.createElement('span');
  stamp.className = 'doc-badge-stamp';
  stamp.textContent = docBadge?.stamp || '证物';

  badge.append(header, stamp);

  if (docBadge?.meta) {
    const meta = document.createElement('span');
    meta.className = 'doc-badge-meta';
    meta.textContent = docBadge.meta;
    badge.append(meta);
  }

  return badge;
}

export function createClueDrawer({ store, audio }) {
  const drawerEl = document.getElementById('clue-drawer');
  const cardsListEl = document.getElementById('clue-cards-list');
  const btnCloseDrawer = document.getElementById('btn-close-drawer');

  const detailEl = document.getElementById('clue-detail');
  let detailBadgeSlot = document.getElementById('clue-detail-badge');
  const detailImg = document.getElementById('clue-detail-img');
  const detailTitle = document.getElementById('clue-detail-title');
  const detailSubtitle = document.getElementById('clue-detail-subtitle');
  const detailParagraphs = document.getElementById('clue-detail-paragraphs');
  const btnFlipClue = document.getElementById('btn-flip-clue');
  const hiddenNoteEl = document.getElementById('clue-hidden-note');
  const btnCloseDetail = document.getElementById('btn-close-detail');

  let activeClueId = null;

  function renderCards() {
    const state = store.getState();
    const unlockedIds = state.unlockedClues || [];
    cardsListEl.replaceChildren();

    const orderedClues = Object.values(CLUES).filter((c) => unlockedIds.includes(c.id));
    if (orderedClues.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'clue-empty';
      empty.textContent = '证物袋暂时空着，请推开旧书店的门继续探索。';
      cardsListEl.appendChild(empty);
      return;
    }

    for (const clue of orderedClues) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'clue-card';
      card.dataset.testid = `clue-card-${clue.id}`;

      const thumb = document.createElement('img');
      thumb.className = 'clue-card-thumb';
      thumb.src = clue.image;
      thumb.alt = clue.title;

      const body = document.createElement('div');
      body.className = 'clue-card-body';

      const badge = createDocBadgeEl(clue.docBadge);

      const title = document.createElement('h3');
      title.className = 'clue-card-title';
      title.textContent = clue.title;

      const summary = document.createElement('p');
      summary.className = 'clue-card-summary';
      summary.textContent = clue.summary;

      body.append(badge, title, summary);
      card.append(thumb, body);

      card.addEventListener('click', () => {
        openDetail(clue.id);
      });

      cardsListEl.appendChild(card);
    }
  }

  function openDetail(clueId) {
    const clue = CLUES[clueId];
    if (!clue) return;
    activeClueId = clueId;

    audio.playSfx(clue.sfx || 'page_turn');

    const freshBadge = createDocBadgeEl(clue.docBadge);
    detailBadgeSlot.replaceWith(freshBadge);
    freshBadge.id = 'clue-detail-badge';
    detailBadgeSlot = freshBadge;

    detailImg.src = clue.image;
    detailImg.alt = clue.title;
    detailTitle.textContent = clue.title;
    detailSubtitle.textContent = clue.subtitle || '';

    detailParagraphs.replaceChildren();
    for (const text of clue.detailParagraphs || []) {
      const p = document.createElement('p');
      p.textContent = text;
      detailParagraphs.appendChild(p);
    }

    hiddenNoteEl.textContent = clue.hiddenNote || '';
    hiddenNoteEl.hidden = true;
    btnFlipClue.setAttribute('aria-expanded', 'false');
    btnFlipClue.textContent = '翻面 / 查看细节批注';

    detailEl.hidden = false;
  }

  function closeDetail() {
    activeClueId = null;
    detailEl.hidden = true;
    if (detailImg.hasAttribute('src')) {
      detailImg.removeAttribute('src');
    }
  }

  function openDrawer() {
    renderCards();
    drawerEl.hidden = false;
    audio.playSfx('page_turn');
  }

  function closeDrawer() {
    closeDetail();
    drawerEl.hidden = true;
  }

  btnCloseDrawer.addEventListener('click', closeDrawer);
  drawerEl.querySelectorAll('[data-drawer-close]').forEach((el) => {
    el.addEventListener('click', closeDrawer);
  });

  btnCloseDetail.addEventListener('click', closeDetail);
  detailEl.querySelectorAll('[data-detail-close]').forEach((el) => {
    el.addEventListener('click', closeDetail);
  });

  btnFlipClue.addEventListener('click', () => {
    const willShow = hiddenNoteEl.hidden;
    hiddenNoteEl.hidden = !willShow;
    btnFlipClue.setAttribute('aria-expanded', willShow ? 'true' : 'false');
    btnFlipClue.textContent = willShow ? '收起细节批注' : '翻面 / 查看细节批注';
    if (willShow && activeClueId && CLUES[activeClueId]) {
      audio.playSfx(CLUES[activeClueId].sfx || 'page_turn');
    }
  });

  return {
    open: openDrawer,
    close: closeDrawer,
    openDetail,
    refresh() {
      if (!drawerEl.hidden) {
        renderCards();
      }
    }
  };
}
