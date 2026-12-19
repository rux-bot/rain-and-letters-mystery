import { STORY_NODES } from '../data/story.js';
import { CLUES } from '../data/clues.js';
import { ENDINGS } from '../data/endings.js';
import { hasResumableSave } from '../engine/state.js';
import { renderEndingScreen } from './debriefUi.js';

export function createRenderer({
  store,
  audio,
  clueDrawer,
  puzzlesUi,
  onRequestRestart
}) {
  const rainOverlay = document.getElementById('rain-overlay');
  const titleScreen = document.getElementById('title-screen');
  const btnContinue = document.getElementById('btn-continue');
  const gameShell = document.getElementById('game-shell');

  const hudAct = document.getElementById('hud-act');
  const btnAudioToggle = document.getElementById('btn-audio-toggle');
  const clueCountBadge = document.getElementById('clue-count-badge');

  const stageView = document.getElementById('stage-view');
  const sceneImage = document.getElementById('scene-image');
  const sceneCaption = document.getElementById('scene-caption');
  const speakerTag = document.getElementById('speaker-tag');
  const narrativeBox = document.getElementById('narrative-box');

  const hotspotsSection = document.getElementById('hotspots-section');
  const hotspotsList = document.getElementById('hotspots-list');
  const hotspotReaction = document.getElementById('hotspot-reaction');

  const puzzleMount = document.getElementById('puzzle-mount');
  const actionsBar = document.getElementById('actions-bar');
  const endingScreen = document.getElementById('ending-screen');

  let inSession = false;
  let lastSyncedSceneKey = null;
  let activeReactionHotspotId = null;

  function updateHud(state) {
    clueCountBadge.textContent = String(state.unlockedClues.length);
    btnAudioToggle.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
    btnAudioToggle.textContent = state.muted ? '声音：已静音' : '声音：开启';
  }

  function renderStage(state) {
    const node = STORY_NODES[state.currentNodeId];
    if (!node) return;

    stageView.hidden = false;
    endingScreen.hidden = true;
    endingScreen.replaceChildren();

    hudAct.textContent = node.actTitle || `第 ${node.act} 幕`;
    rainOverlay.style.setProperty('--rain-level', String(node.rainLevel ?? 0.4));

    if (sceneImage.getAttribute('src') !== node.sceneImage) {
      sceneImage.src = node.sceneImage;
    }
    sceneImage.alt = `${node.actTitle || '旧书店'}场景`;
    sceneCaption.textContent = node.actTitle || '';

    const sceneKey = `node:${node.id}`;
    if (lastSyncedSceneKey !== sceneKey) {
      lastSyncedSceneKey = sceneKey;
      activeReactionHotspotId = null;
      puzzlesUi.resetTransient();
      audio.syncScene({
        bgm: node.bgm,
        rainLevel: node.rainLevel,
        sfx: node.sfx || null
      });
    }

    // 叙述文本
    speakerTag.textContent = node.speaker || '旁白';
    narrativeBox.replaceChildren();
    for (const para of node.paragraphs || []) {
      const p = document.createElement('p');
      p.textContent = para;
      narrativeBox.appendChild(p);
    }

    // 场景探索热点
    const hotspots = node.hotspots || [];
    const inspectedCount = hotspots.filter((hs) => state.inspectedHotspots.includes(hs.id)).length;
    const allHotspotsInspected = hotspots.length === 0 || inspectedCount === hotspots.length;

    if (hotspots.length > 0) {
      hotspotsSection.hidden = false;
      hotspotsList.replaceChildren();

      for (const hs of hotspots) {
        const isInspected = state.inspectedHotspots.includes(hs.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = isInspected ? 'hotspot-btn hotspot-btn--inspected' : 'hotspot-btn';
        btn.dataset.testid = `hotspot-${hs.id}`;
        btn.textContent = isInspected ? `✓ ${hs.label}` : hs.label;

        btn.addEventListener('click', () => {
          activeReactionHotspotId = hs.id;
          const clueSfx = hs.clueId && CLUES[hs.clueId]?.sfx ? CLUES[hs.clueId].sfx : 'page_turn';
          audio.playSfx(clueSfx);
          store.dispatch({
            type: 'INSPECT_HOTSPOT',
            hotspotId: hs.id,
            clueId: hs.clueId
          });
        });

        hotspotsList.appendChild(btn);
      }

      const activeHs = hotspots.find((hs) => hs.id === activeReactionHotspotId);
      if (activeHs) {
        hotspotReaction.hidden = false;
        hotspotReaction.textContent = activeHs.reaction;
      } else {
        hotspotReaction.hidden = true;
        hotspotReaction.textContent = '';
      }
    } else {
      hotspotsSection.hidden = true;
      hotspotsList.replaceChildren();
      hotspotReaction.hidden = true;
      hotspotReaction.textContent = '';
    }

    // 解谜区
    const canShowPuzzle = Boolean(node.puzzleId) && (!node.requireAllHotspots || allHotspotsInspected);
    if (canShowPuzzle) {
      puzzlesUi.render(puzzleMount, node.puzzleId, state);
    } else {
      puzzleMount.hidden = true;
      puzzleMount.replaceChildren();
    }

    // 推进与分支选项区（无解谜占用时展示）
    actionsBar.replaceChildren();
    if (!node.puzzleId) {
      const choices = node.choices || [];
      if (choices.length > 0) {
        if (node.requireAllHotspots && !allHotspotsInspected) {
          const hint = document.createElement('p');
          hint.className = 'actions-hint';
          hint.textContent = `请先检视完本场景的全部旧物（${inspectedCount} / ${hotspots.length}）`;
          actionsBar.appendChild(hint);
        }

        for (const choice of choices) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn--primary choice-btn';
          btn.dataset.testid = `choice-${choice.id}`;
          btn.textContent = choice.label;
          btn.disabled = Boolean(node.requireAllHotspots && !allHotspotsInspected);

          btn.addEventListener('click', () => {
            audio.playSfx('page_turn');
            const resolvedEndingId = choice.endingId || (ENDINGS[choice.nextNodeId] ? choice.nextNodeId : null);
            if (resolvedEndingId) {
              store.dispatch({ type: 'REACH_ENDING', endingId: resolvedEndingId });
            } else {
              store.dispatch({
                type: 'GOTO_NODE',
                nodeId: choice.nextNodeId,
                setFlags: choice.setFlags
              });
            }
          });

          actionsBar.appendChild(btn);
        }
      } else if (node.nextNodeId) {
        if (node.requireAllHotspots && !allHotspotsInspected) {
          const hint = document.createElement('p');
          hint.className = 'actions-hint';
          hint.textContent = `请先点按并检视完上方全部旧物（${inspectedCount} / ${hotspots.length}），再继续下一段回忆。`;
          actionsBar.appendChild(hint);
        }

        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'btn btn--primary';
        nextBtn.dataset.testid = 'btn-next';
        nextBtn.textContent = allHotspotsInspected ? '继续' : `继续（需先检视 ${inspectedCount}/${hotspots.length}）`;
        nextBtn.disabled = Boolean(node.requireAllHotspots && !allHotspotsInspected);

        nextBtn.addEventListener('click', () => {
          audio.playSfx('page_turn');
          store.dispatch({ type: 'GOTO_NODE', nodeId: node.nextNodeId });
        });

        actionsBar.appendChild(nextBtn);
      }
    }
  }

  function render() {
    const state = store.getState();
    updateHud(state);
    clueDrawer.refresh();

    if (!inSession) {
      titleScreen.hidden = false;
      gameShell.hidden = true;
      btnContinue.hidden = !hasResumableSave(state);
      rainOverlay.style.setProperty('--rain-level', '0.5');
      lastSyncedSceneKey = null;
      return;
    }

    titleScreen.hidden = true;
    gameShell.hidden = false;

    if (state.endingId && ENDINGS[state.endingId]) {
      stageView.hidden = true;
      if (sceneImage.hasAttribute('src')) {
        sceneImage.removeAttribute('src');
      }
      const ending = ENDINGS[state.endingId];
      hudAct.textContent = `尾声 · ${ending.title}`;
      rainOverlay.style.setProperty('--rain-level', '0.12');
      const endingKey = `ending:${state.endingId}`;
      if (lastSyncedSceneKey !== endingKey) {
        lastSyncedSceneKey = endingKey;
      }
      renderEndingScreen({
        container: endingScreen,
        state,
        store,
        audio,
        onRequestRestart
      });
      return;
    }

    renderStage(state);
  }

  return {
    setInSession(flag) {
      inSession = Boolean(flag);
      render();
    },
    isInSession() {
      return inSession;
    },
    render
  };
}
