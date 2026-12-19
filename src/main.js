import { createStore } from './engine/state.js';
import { createAudioEngine } from './engine/audio.js';
import { createClueDrawer } from './ui/clueDrawer.js';
import { createPuzzlesUi } from './ui/puzzlesUi.js';
import { createRenderer } from './ui/renderer.js';

function renderSourcesContent(bodyEl, manifest) {
  bodyEl.replaceChildren();

  const refsHeading = document.createElement('h3');
  refsHeading.textContent = '一、剧本创作与结构参考';
  bodyEl.appendChild(refsHeading);

  const refsList = document.createElement('ul');
  refsList.className = 'sources-list';
  for (const ref of manifest.scriptReferences || []) {
    const li = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = ref.title || '';
    const purpose = document.createElement('span');
    purpose.textContent = ref.purpose ? ` —— ${ref.purpose}` : '';
    const urlText = document.createElement('div');
    urlText.className = 'doc-badge-meta';
    urlText.textContent = ref.url || '';
    li.append(title, purpose, urlText);
    refsList.appendChild(li);
  }
  bodyEl.appendChild(refsList);

  const assetsHeading = document.createElement('h3');
  assetsHeading.textContent = `二、本地化视听素材清单（共 ${(manifest.assets || []).length} 项）`;
  bodyEl.appendChild(assetsHeading);

  const assetsList = document.createElement('div');
  assetsList.className = 'debrief-list';

  for (const asset of manifest.assets || []) {
    const card = document.createElement('div');
    card.className = 'sources-asset-item';

    const head = document.createElement('div');
    head.className = 'debrief-item-head';
    head.textContent = `[${asset.type === 'audio' ? '音频' : '图像'}] ${asset.id || asset.localPath}`;

    const meta = document.createElement('div');
    meta.textContent = `授权：${asset.license || '未知'} ｜ 署名：${asset.attribution || '未知'} ｜ 本地路径：${asset.localPath || ''}`;

    const source = document.createElement('div');
    source.className = 'doc-badge-meta';
    source.textContent = `来源页面：${asset.sourcePageUrl || asset.directUrl || ''}`;

    card.append(head, meta, source);

    if (asset.modified && asset.modificationNote) {
      const mod = document.createElement('div');
      mod.className = 'doc-badge-meta';
      mod.textContent = `本地处理说明：${asset.modificationNote}`;
      card.appendChild(mod);
    }

    assetsList.appendChild(card);
  }

  bodyEl.appendChild(assetsList);
}

function bootstrap() {
  const store = createStore();
  const audio = createAudioEngine();
  audio.setMuted(store.getState().muted);

  const restartModal = document.getElementById('restart-modal');
  const btnCancelRestart = document.getElementById('btn-cancel-restart');
  const btnConfirmRestart = document.getElementById('btn-confirm-restart');

  const sourcesModal = document.getElementById('sources-modal');
  const sourcesBody = document.getElementById('sources-modal-body');
  const btnSourcesInfo = document.getElementById('btn-sources-info');
  const btnCloseSources = document.getElementById('btn-close-sources');

  const btnStart = document.getElementById('btn-start');
  const btnContinue = document.getElementById('btn-continue');
  const btnAudioToggle = document.getElementById('btn-audio-toggle');
  const btnClueDrawer = document.getElementById('btn-clue-drawer');
  const btnRestart = document.getElementById('btn-restart');

  const clueDrawer = createClueDrawer({ store, audio });
  const puzzlesUi = createPuzzlesUi({ store, audio });

  function openRestartModal() {
    restartModal.hidden = false;
  }

  function closeRestartModal() {
    restartModal.hidden = true;
  }

  const renderer = createRenderer({
    store,
    audio,
    clueDrawer,
    puzzlesUi,
    onRequestRestart: openRestartModal
  });

  store.subscribe((state) => {
    audio.setMuted(state.muted);
    renderer.render();
  });

  // 首次用户交互解锁音频播放
  function handleFirstGesture() {
    audio.unlock();
    document.removeEventListener('pointerdown', handleFirstGesture, true);
    document.removeEventListener('keydown', handleFirstGesture, true);
  }
  document.addEventListener('pointerdown', handleFirstGesture, true);
  document.addEventListener('keydown', handleFirstGesture, true);

  btnStart.addEventListener('click', () => {
    audio.unlock();
    puzzlesUi.resetTransient();
    store.dispatch({ type: 'START_NEW' });
    renderer.setInSession(true);
  });

  btnContinue.addEventListener('click', () => {
    audio.unlock();
    puzzlesUi.resetTransient();
    store.dispatch({ type: 'CONTINUE_GAME' });
    renderer.setInSession(true);
  });

  btnAudioToggle.addEventListener('click', () => {
    audio.unlock();
    store.dispatch({ type: 'TOGGLE_MUTE' });
  });

  btnClueDrawer.addEventListener('click', () => {
    clueDrawer.open();
  });

  btnRestart.addEventListener('click', openRestartModal);
  btnCancelRestart.addEventListener('click', closeRestartModal);
  restartModal.querySelectorAll('[data-restart-cancel]').forEach((el) => {
    el.addEventListener('click', closeRestartModal);
  });

  btnConfirmRestart.addEventListener('click', () => {
    closeRestartModal();
    clueDrawer.close();
    puzzlesUi.resetTransient();
    audio.stopAll();
    store.dispatch({ type: 'RESET_TO_TITLE' });
    renderer.setInSession(false);
  });

  async function openSourcesModal() {
    sourcesModal.hidden = false;
    sourcesBody.replaceChildren();
    const loading = document.createElement('p');
    loading.textContent = '正在读取本地素材清单与授权信息…';
    sourcesBody.appendChild(loading);

    try {
      const res = await fetch('./assets/manifest.json', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const manifest = await res.json();
      renderSourcesContent(sourcesBody, manifest);
    } catch {
      sourcesBody.replaceChildren();
      const errP = document.createElement('p');
      errP.textContent = '暂未检测到 ./assets/manifest.json，请先运行素材获取脚本生成本地清单，或查阅项目根目录 SOURCES.md。';
      sourcesBody.appendChild(errP);
    }
  }

  function closeSourcesModal() {
    sourcesModal.hidden = true;
  }

  btnSourcesInfo.addEventListener('click', openSourcesModal);
  btnCloseSources.addEventListener('click', closeSourcesModal);
  sourcesModal.querySelectorAll('[data-sources-close]').forEach((el) => {
    el.addEventListener('click', closeSourcesModal);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const clueDetail = document.getElementById('clue-detail');
    const clueDrawerEl = document.getElementById('clue-drawer');
    if (!restartModal.hidden) {
      closeRestartModal();
    } else if (!sourcesModal.hidden) {
      closeSourcesModal();
    } else if (clueDetail && !clueDetail.hidden) {
      document.getElementById('btn-close-detail')?.click();
    } else if (clueDrawerEl && !clueDrawerEl.hidden) {
      clueDrawer.close();
    }
  });

  renderer.render();
}

bootstrap();
