import { PUZZLES } from '../data/puzzles.js';
import { CLUES } from '../data/clues.js';

function createFeedbackEl(message = '', tone = 'hint') {
  const el = document.createElement('div');
  el.className = `puzzle-feedback puzzle-feedback--${tone}`;
  el.dataset.testid = 'puzzle-feedback';
  el.textContent = message;
  el.hidden = !message;
  return el;
}

function createNextButton(label, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn--primary';
  btn.dataset.testid = 'btn-next';
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

export function createPuzzlesUi({ store, audio }) {
  // 跨重绘保留当前未提交谜题的临时交互状态（按 puzzleId 索引）
  const localState = {
    timelineOrder: null,
    pairingSelected: [],
    pendingRevelationFor: null,
    passcodeDraft: '',
    replyPresetId: null,
    replyCustomDraft: null
  };

  function resetTransientForNewPuzzle() {
    localState.timelineOrder = null;
    localState.pairingSelected = [];
    localState.pendingRevelationFor = null;
    localState.passcodeDraft = '';
    localState.replyPresetId = null;
    localState.replyCustomDraft = null;
  }

  function renderTimeline(mountEl, puzzle, state) {
    const isSolved = state.solvedPuzzles.includes(puzzle.id);
    const itemsById = Object.fromEntries(puzzle.items.map((item) => [item.id, item]));

    if (isSolved) {
      localState.timelineOrder = [...puzzle.items]
        .sort((a, b) => a.correctOrder - b.correctOrder)
        .map((item) => item.id);
    } else if (!localState.timelineOrder || localState.timelineOrder.length !== puzzle.items.length) {
      localState.timelineOrder = [...puzzle.initialOrder];
    }

    const wrap = document.createElement('div');
    wrap.dataset.testid = 'timeline-puzzle';

    const title = document.createElement('h3');
    title.className = 'puzzle-title';
    title.textContent = puzzle.title;

    const prompt = document.createElement('p');
    prompt.className = 'puzzle-prompt';
    prompt.textContent = puzzle.prompt;

    const listEl = document.createElement('div');
    listEl.className = 'timeline-list';

    const feedbackEl = createFeedbackEl(
      isSolved ? puzzle.successMessage : '',
      isSolved ? 'success' : 'hint'
    );

    const actionWrap = document.createElement('div');
    actionWrap.className = 'actions-bar';

    function drawRows() {
      listEl.replaceChildren();
      const order = localState.timelineOrder;
      order.forEach((id, idx) => {
        const item = itemsById[id];
        if (!item) return;

        const row = document.createElement('div');
        row.className = 'timeline-row';
        row.dataset.timelineId = item.id;

        const info = document.createElement('div');
        info.className = 'timeline-info';

        const timeSpan = document.createElement('span');
        timeSpan.className = 'timeline-time';
        timeSpan.textContent = item.timeLabel;

        const textSpan = document.createElement('span');
        textSpan.className = 'timeline-text';
        textSpan.textContent = item.text;

        info.append(timeSpan, textSpan);

        const controls = document.createElement('div');
        controls.className = 'timeline-controls';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'btn btn--ghost btn--sm';
        upBtn.textContent = '↑ 上移';
        upBtn.setAttribute('aria-label', `上移 ${item.timeLabel}`);
        upBtn.disabled = isSolved || idx === 0;
        upBtn.addEventListener('click', () => {
          if (idx <= 0) return;
          const next = [...localState.timelineOrder];
          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
          localState.timelineOrder = next;
          audio.playSfx('page_turn');
          drawRows();
        });

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'btn btn--ghost btn--sm';
        downBtn.textContent = '↓ 下移';
        downBtn.setAttribute('aria-label', `下移 ${item.timeLabel}`);
        downBtn.disabled = isSolved || idx === order.length - 1;
        downBtn.addEventListener('click', () => {
          if (idx >= order.length - 1) return;
          const next = [...localState.timelineOrder];
          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
          localState.timelineOrder = next;
          audio.playSfx('page_turn');
          drawRows();
        });

        controls.append(upBtn, downBtn);
        row.append(info, controls);
        listEl.appendChild(row);
      });
    }

    drawRows();

    if (isSolved) {
      actionWrap.appendChild(
        createNextButton('继续：抱起雪松木盒', () => {
          audio.playSfx('page_turn');
          resetTransientForNewPuzzle();
          store.dispatch({ type: 'GOTO_NODE', nodeId: puzzle.nextNodeId });
        })
      );
    } else {
      const submitBtn = document.createElement('button');
      submitBtn.type = 'button';
      submitBtn.className = 'btn btn--primary';
      submitBtn.dataset.testid = 'btn-submit-timeline';
      submitBtn.textContent = '核对时间顺序';
      submitBtn.addEventListener('click', () => {
        const isCorrect = localState.timelineOrder.every(
          (id, idx) => itemsById[id]?.correctOrder === idx
        );
        if (!isCorrect) {
          audio.playSfx('clock');
          feedbackEl.className = 'puzzle-feedback puzzle-feedback--hint';
          feedbackEl.textContent = puzzle.wrongHint;
          feedbackEl.hidden = false;
          return;
        }
        audio.playSfx('chime');
        store.dispatch({ type: 'SOLVE_PUZZLE', puzzleId: puzzle.id });
      });
      actionWrap.appendChild(submitBtn);
    }

    wrap.append(title, prompt, listEl, actionWrap, feedbackEl);
    mountEl.appendChild(wrap);
  }

  function renderPairing(mountEl, puzzle, state) {
    const completedSteps = state.puzzleProgress?.[puzzle.id] || [];
    const isAllSolved = state.solvedPuzzles.includes(puzzle.id) ||
      puzzle.questions.every((q) => completedSteps.includes(q.id));

    const wrap = document.createElement('div');
    wrap.dataset.testid = 'pairing-puzzle';

    const title = document.createElement('h3');
    title.className = 'puzzle-title';
    title.textContent = puzzle.title;
    wrap.appendChild(title);

    // 若刚回答完某一问，优先展示它的 revelation + btn-next-question
    if (localState.pendingRevelationFor) {
      const q = puzzle.questions.find((item) => item.id === localState.pendingRevelationFor);
      if (q) {
        const prompt = document.createElement('p');
        prompt.className = 'puzzle-prompt';
        prompt.textContent = q.prompt;

        const feedbackEl = createFeedbackEl(q.revelation, 'success');
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'btn btn--primary';
        nextBtn.dataset.testid = 'btn-next-question';
        nextBtn.textContent = '继续下一问';
        nextBtn.addEventListener('click', () => {
          localState.pendingRevelationFor = null;
          localState.pairingSelected = [];
          audio.playSfx('page_turn');
          mountEl.replaceChildren();
          renderPairing(mountEl, puzzle, store.getState());
        });

        const actionWrap = document.createElement('div');
        actionWrap.className = 'actions-bar';
        actionWrap.appendChild(nextBtn);

        wrap.append(prompt, feedbackEl, actionWrap);
        mountEl.appendChild(wrap);
        return;
      }
    }

    if (isAllSolved) {
      const lastQ = puzzle.questions[puzzle.questions.length - 1];
      const donePrompt = document.createElement('p');
      donePrompt.className = 'puzzle-prompt';
      donePrompt.textContent = '两重误解都已解开，只差打开雪松木盒上的铜锁。';

      const feedbackEl = createFeedbackEl(lastQ?.revelation || '真相已拼合完整。', 'success');
      const actionWrap = document.createElement('div');
      actionWrap.className = 'actions-bar';
      actionWrap.appendChild(
        createNextButton('继续：解开雪松木盒铜锁', () => {
          audio.playSfx('page_turn');
          resetTransientForNewPuzzle();
          store.dispatch({ type: 'GOTO_NODE', nodeId: puzzle.nextNodeId });
        })
      );
      wrap.append(donePrompt, feedbackEl, actionWrap);
      mountEl.appendChild(wrap);
      return;
    }

    const activeIdx = puzzle.questions.findIndex((q) => !completedSteps.includes(q.id));
    const question = puzzle.questions[Math.max(0, activeIdx)];

    const progress = document.createElement('div');
    progress.className = 'pairing-progress';
    progress.textContent = `推演进度：第 ${Math.max(0, activeIdx) + 1} / ${puzzle.questions.length} 问`;

    const prompt = document.createElement('p');
    prompt.className = 'puzzle-prompt';
    prompt.textContent = question.prompt;

    const grid = document.createElement('div');
    grid.className = 'pairing-grid';

    const unlockedClues = Object.values(CLUES).filter((c) => state.unlockedClues.includes(c.id));
    const feedbackEl = createFeedbackEl('', 'hint');

    function drawCards() {
      grid.replaceChildren();
      for (const clue of unlockedClues) {
        const isSelected = localState.pairingSelected.includes(clue.id);
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'pair-clue-card';
        card.dataset.testid = `pair-clue-${clue.id}`;
        card.setAttribute('aria-pressed', isSelected ? 'true' : 'false');

        const titleEl = document.createElement('span');
        titleEl.className = 'pair-clue-title';
        titleEl.textContent = clue.title;

        const subEl = document.createElement('span');
        subEl.className = 'pair-clue-sub';
        subEl.textContent = clue.docBadge?.stamp ? `${clue.docBadge.stamp} · ${clue.subtitle}` : clue.subtitle;

        card.append(titleEl, subEl);
        card.addEventListener('click', () => {
          if (localState.pairingSelected.includes(clue.id)) {
            localState.pairingSelected = localState.pairingSelected.filter((id) => id !== clue.id);
          } else {
            localState.pairingSelected = [...localState.pairingSelected, clue.id];
          }
          audio.playSfx('page_turn');
          drawCards();
        });

        grid.appendChild(card);
      }
    }

    drawCards();

    const submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'btn btn--primary';
    submitBtn.dataset.testid = 'btn-submit-pairing';
    submitBtn.textContent = '提交证物推演';
    submitBtn.addEventListener('click', () => {
      const required = question.requiredClueIds || [];
      const selected = localState.pairingSelected;
      const isMatch =
        selected.length === required.length &&
        required.every((id) => selected.includes(id));

      if (!isMatch) {
        audio.playSfx('clock');
        feedbackEl.className = 'puzzle-feedback puzzle-feedback--hint';
        feedbackEl.textContent = question.hint;
        feedbackEl.hidden = false;
        return;
      }

      audio.playSfx('chime');
      localState.pairingSelected = [];
      const nextCompleted = [...completedSteps, question.id];
      const allDoneNow = puzzle.questions.every((q) => nextCompleted.includes(q.id));

      if (!allDoneNow) {
        localState.pendingRevelationFor = question.id;
      }
      store.dispatch({
        type: 'RECORD_PUZZLE_STEP',
        puzzleId: puzzle.id,
        stepId: question.id
      });
      if (allDoneNow) {
        store.dispatch({ type: 'SOLVE_PUZZLE', puzzleId: puzzle.id });
      }
    });

    const actionWrap = document.createElement('div');
    actionWrap.className = 'actions-bar';
    actionWrap.appendChild(submitBtn);

    wrap.append(progress, prompt, grid, actionWrap, feedbackEl);
    mountEl.appendChild(wrap);
  }

  function renderPasscode(mountEl, puzzle, state) {
    const isSolved = state.solvedPuzzles.includes(puzzle.id);
    const wrap = document.createElement('div');
    wrap.dataset.testid = 'passcode-puzzle';

    const title = document.createElement('h3');
    title.className = 'puzzle-title';
    title.textContent = puzzle.title;

    const prompt = document.createElement('p');
    prompt.className = 'puzzle-prompt';
    prompt.textContent = puzzle.prompt;

    const feedbackEl = createFeedbackEl(
      isSolved ? puzzle.successMessage : '',
      isSolved ? 'success' : 'hint'
    );

    if (isSolved) {
      const actionWrap = document.createElement('div');
      actionWrap.className = 'actions-bar';
      actionWrap.appendChild(
        createNextButton('翻开第十七封信', () => {
          audio.playSfx('page_turn');
          resetTransientForNewPuzzle();
          store.dispatch({ type: 'GOTO_NODE', nodeId: puzzle.nextNodeId });
        })
      );
      wrap.append(title, prompt, feedbackEl, actionWrap);
      mountEl.appendChild(wrap);
      return;
    }

    const row = document.createElement('div');
    row.className = 'passcode-row';

    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.maxLength = puzzle.digits || 4;
    input.className = 'passcode-input';
    input.dataset.testid = 'input-passcode';
    input.placeholder = '0000';
    input.value = localState.passcodeDraft;
    input.setAttribute('aria-label', '四位铜锁密码');
    input.addEventListener('input', () => {
      localState.passcodeDraft = input.value;
    });

    const submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'btn btn--primary';
    submitBtn.dataset.testid = 'btn-submit-passcode';
    submitBtn.textContent = '开启铜锁';

    const hintBtn = document.createElement('button');
    hintBtn.type = 'button';
    hintBtn.className = 'btn btn--ghost';
    hintBtn.dataset.testid = 'btn-passcode-hint';
    hintBtn.textContent = '查看挂钟线索提示';

    hintBtn.addEventListener('click', () => {
      audio.playSfx('clock');
      feedbackEl.className = 'puzzle-feedback puzzle-feedback--hint';
      feedbackEl.textContent = puzzle.hint;
      feedbackEl.hidden = false;
    });

    function trySubmit() {
      const val = input.value.trim();
      if (val !== puzzle.answer) {
        audio.playSfx('clock');
        feedbackEl.className = 'puzzle-feedback puzzle-feedback--hint';
        feedbackEl.textContent = '铜锁轻轻卡住了——试着回想挂钟定格的时刻，或点击提示按钮看看。';
        feedbackEl.hidden = false;
        return;
      }
      audio.playSfx('chime');
      localState.passcodeDraft = '';
      store.dispatch({
        type: 'SOLVE_PUZZLE',
        puzzleId: puzzle.id,
        unlockClueId: puzzle.unlockClueId
      });
    }

    submitBtn.addEventListener('click', trySubmit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        trySubmit();
      }
    });

    row.append(input, submitBtn, hintBtn);
    wrap.append(title, prompt, row, feedbackEl);
    mountEl.appendChild(wrap);
  }

  function renderReplyRitual(mountEl, puzzle, state) {
    const maxLen = puzzle.maxCustomLength || 120;
    if (localState.replyPresetId === null && state.replyLetter?.presetId) {
      localState.replyPresetId = state.replyLetter.presetId;
    }
    if (localState.replyCustomDraft === null) {
      localState.replyCustomDraft = state.replyLetter?.customNote || '';
    }

    const wrap = document.createElement('div');
    wrap.dataset.testid = 'reply-ritual';

    const title = document.createElement('h3');
    title.className = 'puzzle-title';
    title.textContent = puzzle.title;

    const prompt = document.createElement('p');
    prompt.className = 'puzzle-prompt';
    prompt.textContent = puzzle.prompt;

    const presetsList = document.createElement('div');
    presetsList.className = 'presets-list';

    function drawPresets() {
      presetsList.replaceChildren();
      for (const preset of puzzle.presets || []) {
        const isSelected = localState.replyPresetId === preset.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-btn';
        btn.dataset.testid = `preset-${preset.id}`;
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        btn.textContent = preset.label;
        btn.addEventListener('click', () => {
          localState.replyPresetId = isSelected ? null : preset.id;
          audio.playSfx('page_turn');
          drawPresets();
        });
        presetsList.appendChild(btn);
      }
    }

    drawPresets();

    const customWrap = document.createElement('div');
    customWrap.className = 'custom-reply-wrap';

    const labelRow = document.createElement('div');
    labelRow.className = 'custom-reply-label';
    const labelText = document.createElement('label');
    labelText.setAttribute('for', 'input-custom-reply-field');
    labelText.textContent = '写下一句自己的话（可选，与上方预设可单独或同时使用）';

    const countEl = document.createElement('span');
    countEl.textContent = `${localState.replyCustomDraft.length} / ${maxLen}`;
    labelRow.append(labelText, countEl);

    const textarea = document.createElement('textarea');
    textarea.id = 'input-custom-reply-field';
    textarea.className = 'custom-reply-input';
    textarea.dataset.testid = 'input-custom-reply';
    textarea.maxLength = maxLen;
    textarea.placeholder = '例如：天亮以后，我去看你。';
    textarea.value = localState.replyCustomDraft;
    textarea.addEventListener('input', () => {
      const clipped = textarea.value.slice(0, maxLen);
      if (textarea.value !== clipped) {
        textarea.value = clipped;
      }
      localState.replyCustomDraft = clipped;
      countEl.textContent = `${clipped.length} / ${maxLen}`;
    });

    customWrap.append(labelRow, textarea);

    const feedbackEl = createFeedbackEl('', 'hint');

    const submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'btn btn--primary';
    submitBtn.dataset.testid = 'btn-submit-reply';
    submitBtn.textContent = '封缄这封回信';

    submitBtn.addEventListener('click', () => {
      const customNote = textarea.value.trim().slice(0, maxLen);
      const selectedPreset = (puzzle.presets || []).find(
        (p) => p.id === localState.replyPresetId
      );

      if (!selectedPreset && !customNote) {
        audio.playSfx('clock');
        feedbackEl.className = 'puzzle-feedback puzzle-feedback--hint';
        feedbackEl.textContent = '信纸还是空的——请先选一句想落笔的话，或写下一句属于你的寄语。';
        feedbackEl.hidden = false;
        return;
      }

      audio.playSfx('page_turn');
      store.dispatch({
        type: 'SAVE_REPLY',
        replyLetter: {
          presetId: selectedPreset ? selectedPreset.id : null,
          presetText: selectedPreset ? selectedPreset.label : '',
          customNote
        }
      });
      store.dispatch({ type: 'SOLVE_PUZZLE', puzzleId: puzzle.id });
      resetTransientForNewPuzzle();
      store.dispatch({ type: 'GOTO_NODE', nodeId: puzzle.nextNodeId });
    });

    const actionWrap = document.createElement('div');
    actionWrap.className = 'actions-bar';
    actionWrap.appendChild(submitBtn);

    wrap.append(title, prompt, presetsList, customWrap, actionWrap, feedbackEl);
    mountEl.appendChild(wrap);
  }

  return {
    resetTransient: resetTransientForNewPuzzle,
    render(mountEl, puzzleId, state) {
      mountEl.replaceChildren();
      const puzzle = PUZZLES[puzzleId];
      if (!puzzle) {
        mountEl.hidden = true;
        return;
      }
      mountEl.hidden = false;

      if (puzzle.type === 'timeline') {
        renderTimeline(mountEl, puzzle, state);
      } else if (puzzle.type === 'clue_pairing') {
        renderPairing(mountEl, puzzle, state);
      } else if (puzzle.type === 'passcode') {
        renderPasscode(mountEl, puzzle, state);
      } else if (puzzle.type === 'reply_letter') {
        renderReplyRitual(mountEl, puzzle, state);
      }
    }
  };
}
