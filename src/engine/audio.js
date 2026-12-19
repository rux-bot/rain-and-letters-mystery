const BGM_MAP = {
  gymnopedie: './assets/audio/bgm_gymnopedie.mp3',
  nocturne: './assets/audio/bgm_chopin_nocturne.mp3'
};

const RAIN_SRC = './assets/audio/amb_rain.mp3';

function safePlay(el) {
  if (!el || !el.hasAttribute('src')) {
    return;
  }
  try {
    const promise = el.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {});
    }
  } catch {
    // 忽略浏览器自动播放限制等异常
  }
}

function clearChannel(el) {
  if (!el) return;
  try {
    el.pause();
  } catch {
    // ignore
  }
  if (el.hasAttribute('src')) {
    el.removeAttribute('src');
    try {
      el.load();
    } catch {
      // ignore
    }
  }
}

export function createAudioEngine(container = document.body) {
  function ensureChannel(id, loop) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('audio');
      el.id = id;
      el.preload = 'metadata';
      if (loop) {
        el.loop = true;
      }
      container.appendChild(el);
    } else {
      el.preload = 'metadata';
      el.loop = Boolean(loop);
    }
    if (el.getAttribute('src') === '') {
      el.removeAttribute('src');
    }
    return el;
  }

  const channelsWrap = document.getElementById('audio-channels') || container;
  const bgmEl = ensureChannel('audio-bgm', true);
  const rainEl = ensureChannel('audio-rain', true);
  const sfxEl = ensureChannel('audio-sfx', false);
  if (!bgmEl.parentElement) channelsWrap.appendChild(bgmEl);
  if (!rainEl.parentElement) channelsWrap.appendChild(rainEl);
  if (!sfxEl.parentElement) channelsWrap.appendChild(sfxEl);

  let muted = false;
  let unlocked = false;
  let activeBgmPath = null;
  let activeRainPath = null;
  let activeSfxPath = null;
  let lastRainLevel = 0;

  function applyMuteToElements() {
    bgmEl.muted = muted;
    rainEl.muted = muted;
    sfxEl.muted = muted;
  }

  function setChannelSource(el, currentPath, nextPath, targetVolume) {
    if (!nextPath) {
      clearChannel(el);
      return null;
    }
    if (currentPath !== nextPath) {
      el.setAttribute('src', nextPath);
      try {
        el.load();
      } catch {
        // ignore
      }
    }
    if (typeof targetVolume === 'number') {
      el.volume = Math.max(0, Math.min(1, targetVolume));
    }
    return nextPath;
  }

  function syncPlaybackState() {
    applyMuteToElements();
    if (muted || !unlocked) {
      if (muted) {
        try {
          bgmEl.pause();
          rainEl.pause();
          sfxEl.pause();
        } catch {
          // ignore
        }
      }
      return;
    }
    if (activeBgmPath && bgmEl.paused) {
      safePlay(bgmEl);
    }
    if (activeRainPath && rainEl.paused) {
      safePlay(rainEl);
    }
  }

  return {
    unlock() {
      if (!unlocked) {
        unlocked = true;
      }
      syncPlaybackState();
    },

    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      syncPlaybackState();
    },

    isMuted() {
      return muted;
    },

    syncScene({ bgm = 'rain_only', rainLevel = 0, sfx = null } = {}) {
      const nextBgmPath = BGM_MAP[bgm] || null;
      activeBgmPath = setChannelSource(bgmEl, activeBgmPath, nextBgmPath, 0.52);

      const clampedRain = Math.max(0, Math.min(1, Number(rainLevel) || 0));
      lastRainLevel = clampedRain;
      const nextRainPath = clampedRain > 0 ? RAIN_SRC : null;
      const rainVolume = 0.16 + clampedRain * 0.42;
      activeRainPath = setChannelSource(rainEl, activeRainPath, nextRainPath, rainVolume);

      syncPlaybackState();

      if (sfx) {
        this.playSfx(sfx);
      }
    },

    playSfx(sfxName) {
      if (!sfxName || muted || !unlocked) {
        return;
      }
      const nextPath = `./assets/audio/sfx_${sfxName}.mp3`;
      if (activeSfxPath !== nextPath) {
        activeSfxPath = setChannelSource(sfxEl, activeSfxPath, nextPath, 0.72);
      } else {
        try {
          if (sfxEl.readyState >= 1) {
            sfxEl.currentTime = 0;
          }
        } catch {
          // ignore
        }
      }
      sfxEl.muted = muted;
      safePlay(sfxEl);
    },

    stopAll() {
      clearChannel(bgmEl);
      clearChannel(rainEl);
      clearChannel(sfxEl);
      activeBgmPath = null;
      activeRainPath = null;
      activeSfxPath = null;
      lastRainLevel = 0;
    },

    getDebugState() {
      return {
        muted,
        unlocked,
        activeBgmPath,
        activeRainPath,
        lastRainLevel
      };
    }
  };
}
