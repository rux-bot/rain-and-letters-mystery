import { ENDINGS, DEBRIEF_SUMMARY } from '../data/endings.js';

export function renderEndingScreen({ container, state, store, audio, onRequestRestart }) {
  const ending = ENDINGS[state.endingId];
  container.replaceChildren();
  if (!ending) {
    container.hidden = true;
    return;
  }

  container.hidden = false;
  audio.syncScene({ bgm: ending.bgm || 'nocturne', rainLevel: 0.12 });

  // 1. 结局主卡片
  const hero = document.createElement('section');
  hero.className = 'ending-hero parchment-panel';

  const img = document.createElement('img');
  img.className = 'ending-hero-img';
  img.src = ending.sceneImage;
  img.alt = ending.title;

  const textCol = document.createElement('div');

  const title = document.createElement('h1');
  title.className = 'ending-title';
  title.textContent = ending.title;

  const subtitle = document.createElement('p');
  subtitle.className = 'ending-subtitle';
  subtitle.textContent = ending.subtitle;

  const paragraphsWrap = document.createElement('div');
  paragraphsWrap.className = 'ending-paragraphs';
  for (const para of ending.paragraphs || []) {
    const p = document.createElement('p');
    p.textContent = para;
    paragraphsWrap.appendChild(p);
  }

  const quote = document.createElement('blockquote');
  quote.className = 'ending-quote';
  quote.textContent = ending.quote || '';

  textCol.append(title, subtitle, paragraphsWrap, quote);
  hero.append(img, textCol);

  // 2. 专属纪念回信卡（严禁 innerHTML，全部 textContent）
  const keepsake = document.createElement('section');
  keepsake.className = 'keepsake-card parchment-panel';
  keepsake.dataset.testid = 'keepsake-card';

  const tag = document.createElement('span');
  tag.className = 'keepsake-tag';
  tag.textContent = ending.keepsakeTag || '雨夜纪念信笺';

  const keepsakeHeading = document.createElement('h2');
  keepsakeHeading.className = 'puzzle-title';
  keepsakeHeading.textContent = `你的回信纪念卡 · ${ending.title}`;

  const replyBox = document.createElement('div');
  replyBox.className = 'keepsake-reply-box';

  const reply = state.replyLetter;
  if (reply && (reply.presetText || reply.customNote)) {
    if (reply.presetText) {
      const presetP = document.createElement('p');
      presetP.textContent = reply.presetText;
      replyBox.appendChild(presetP);
    }
    if (reply.customNote) {
      const customP = document.createElement('p');
      customP.className = 'keepsake-custom-note';
      customP.textContent = reply.customNote;
      replyBox.appendChild(customP);
    }
  } else {
    const emptyP = document.createElement('p');
    emptyP.textContent = '这一封留给旧书店的回信，正安静地落在晨光里。';
    replyBox.appendChild(emptyP);
  }

  const unlockedCount = document.createElement('p');
  unlockedCount.className = 'title-footnote';
  unlockedCount.textContent = `已解锁结局：${state.unlockedEndings.length} / ${Object.keys(ENDINGS).length} · 已收集证物：${state.unlockedClues.length} 件`;

  keepsake.append(tag, keepsakeHeading, replyBox, unlockedCount);

  // 3. 全视角真相与情感复盘长卷
  const debrief = document.createElement('section');
  debrief.className = 'debrief-panel parchment-panel';
  debrief.dataset.testid = 'debrief-panel';

  const debriefTitle = document.createElement('h2');
  debriefTitle.className = 'puzzle-title';
  debriefTitle.textContent = '全视角真相复盘';

  const grid = document.createElement('div');
  grid.className = 'debrief-grid';

  const timeBlock = document.createElement('div');
  timeBlock.className = 'debrief-block';
  const timeHeading = document.createElement('h3');
  timeHeading.textContent = '那一天的时间线真相';
  const timeList = document.createElement('div');
  timeList.className = 'debrief-list';

  for (const item of DEBRIEF_SUMMARY.timeline || []) {
    const row = document.createElement('div');
    row.className = 'debrief-item';
    const head = document.createElement('div');
    head.className = 'debrief-item-head';
    head.textContent = `${item.time} · ${item.title}`;
    const detail = document.createElement('div');
    detail.textContent = item.detail;
    row.append(head, detail);
    timeList.appendChild(row);
  }
  timeBlock.append(timeHeading, timeList);

  const clueBlock = document.createElement('div');
  clueBlock.className = 'debrief-block';
  const clueHeading = document.createElement('h3');
  clueHeading.textContent = '八件旧物的情感闭环';
  const clueList = document.createElement('div');
  clueList.className = 'debrief-list';

  for (const item of DEBRIEF_SUMMARY.clueConnections || []) {
    const row = document.createElement('div');
    row.className = 'debrief-item';
    const head = document.createElement('div');
    head.className = 'debrief-item-head';
    const owned = state.unlockedClues.includes(item.clueId) ? '已收入' : '线索';
    head.textContent = `${item.title}（${owned}）`;
    const meaning = document.createElement('div');
    meaning.textContent = item.meaning;
    row.append(head, meaning);
    clueList.appendChild(row);
  }
  clueBlock.append(clueHeading, clueList);

  grid.append(timeBlock, clueBlock);
  debrief.append(debriefTitle, grid);

  // 4. 底部操作按钮
  const actions = document.createElement('div');
  actions.className = 'ending-actions';

  const revisitBtn = document.createElement('button');
  revisitBtn.type = 'button';
  revisitBtn.className = 'btn btn--primary';
  revisitBtn.dataset.testid = 'btn-revisit-choice';
  revisitBtn.textContent = '回到黎明前的分歧路口，体验另一段结局';
  revisitBtn.addEventListener('click', () => {
    audio.playSfx('page_turn');
    store.dispatch({ type: 'REVISIT_CHOICE' });
  });

  const restartBtn = document.createElement('button');
  restartBtn.type = 'button';
  restartBtn.className = 'btn btn--secondary';
  restartBtn.textContent = '重温整场雨夜';
  restartBtn.addEventListener('click', () => {
    onRequestRestart();
  });

  actions.append(revisitBtn, restartBtn);

  container.append(hero, keepsake, debrief, actions);
}
