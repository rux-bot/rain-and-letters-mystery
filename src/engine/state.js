import { STORY_NODES, INITIAL_NODE_ID } from '../data/story.js';

export const STORAGE_KEY = 'rain_and_letters_save_v1';

function uniqueList(list) {
  return Array.from(new Set(Array.isArray(list) ? list.filter(Boolean) : []));
}

export function createDefaultState(muted = false) {
  return {
    version: 1,
    started: false,
    currentNodeId: INITIAL_NODE_ID,
    visitedNodes: [],
    inspectedHotspots: [],
    unlockedClues: [],
    solvedPuzzles: [],
    puzzleProgress: {},
    replyLetter: null,
    endingId: null,
    unlockedEndings: [],
    muted: Boolean(muted),
    flags: {}
  };
}

function normalizeState(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const normalizedProgress = {};
  if (raw.puzzleProgress && typeof raw.puzzleProgress === 'object' && !Array.isArray(raw.puzzleProgress)) {
    for (const [k, v] of Object.entries(raw.puzzleProgress)) {
      if (Array.isArray(v)) {
        normalizedProgress[k] = uniqueList(v);
      }
    }
  }

  const nodeId = typeof raw.currentNodeId === 'string' && STORY_NODES[raw.currentNodeId]
    ? raw.currentNodeId
    : INITIAL_NODE_ID;

  let replyLetter = null;
  if (raw.replyLetter && typeof raw.replyLetter === 'object') {
    replyLetter = {
      presetId: typeof raw.replyLetter.presetId === 'string' ? raw.replyLetter.presetId : null,
      presetText: typeof raw.replyLetter.presetText === 'string' ? raw.replyLetter.presetText : '',
      customNote: typeof raw.replyLetter.customNote === 'string' ? raw.replyLetter.customNote.slice(0, 120) : ''
    };
  }

  return {
    version: 1,
    started: Boolean(raw.started),
    currentNodeId: nodeId,
    visitedNodes: uniqueList(raw.visitedNodes),
    inspectedHotspots: uniqueList(raw.inspectedHotspots),
    unlockedClues: uniqueList(raw.unlockedClues),
    solvedPuzzles: uniqueList(raw.solvedPuzzles),
    puzzleProgress: normalizedProgress,
    replyLetter,
    endingId: typeof raw.endingId === 'string' ? raw.endingId : null,
    unlockedEndings: uniqueList(raw.unlockedEndings),
    muted: Boolean(raw.muted),
    flags: raw.flags && typeof raw.flags === 'object' && !Array.isArray(raw.flags) ? { ...raw.flags } : {}
  };
}

export function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultState();
    }
    return normalizeState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 隐私模式或存储受限时静默降级，不阻塞游玩
  }
}

export function hasResumableSave(state) {
  return Boolean(
    state &&
    (state.started || state.visitedNodes.length > 0 || state.endingId)
  );
}

export function reduceState(state, action) {
  switch (action.type) {
    case 'START_NEW': {
      const firstNode = STORY_NODES[INITIAL_NODE_ID];
      const initialClues = uniqueList(firstNode?.unlockClues || []);
      return {
        ...createDefaultState(state.muted),
        started: true,
        currentNodeId: INITIAL_NODE_ID,
        visitedNodes: [INITIAL_NODE_ID],
        unlockedClues: initialClues
      };
    }

    case 'RESET_TO_TITLE': {
      return createDefaultState(state.muted);
    }

    case 'CONTINUE_GAME': {
      const targetNode = STORY_NODES[state.currentNodeId];
      const nodeClues = targetNode?.unlockClues || [];
      return {
        ...state,
        started: true,
        visitedNodes: uniqueList([...state.visitedNodes, state.currentNodeId]),
        unlockedClues: uniqueList([...state.unlockedClues, ...nodeClues])
      };
    }

    case 'GOTO_NODE': {
      const nextId = action.nodeId;
      if (!nextId || !STORY_NODES[nextId]) {
        return state;
      }
      const nextNode = STORY_NODES[nextId];
      const autoClues = nextNode.unlockClues || [];
      const extraFlags = action.setFlags && typeof action.setFlags === 'object' ? action.setFlags : {};
      return {
        ...state,
        started: true,
        currentNodeId: nextId,
        endingId: null,
        visitedNodes: uniqueList([...state.visitedNodes, nextId]),
        unlockedClues: uniqueList([...state.unlockedClues, ...autoClues]),
        flags: { ...state.flags, ...extraFlags }
      };
    }

    case 'INSPECT_HOTSPOT': {
      const { hotspotId, clueId } = action;
      return {
        ...state,
        inspectedHotspots: uniqueList([...state.inspectedHotspots, hotspotId]),
        unlockedClues: clueId ? uniqueList([...state.unlockedClues, clueId]) : state.unlockedClues
      };
    }

    case 'UNLOCK_CLUES': {
      return {
        ...state,
        unlockedClues: uniqueList([...state.unlockedClues, ...(action.clueIds || [])])
      };
    }

    case 'RECORD_PUZZLE_STEP': {
      const { puzzleId, stepId } = action;
      if (!puzzleId || !stepId) return state;
      const prevSteps = state.puzzleProgress[puzzleId] || [];
      return {
        ...state,
        puzzleProgress: {
          ...state.puzzleProgress,
          [puzzleId]: uniqueList([...prevSteps, stepId])
        }
      };
    }

    case 'SOLVE_PUZZLE': {
      const { puzzleId, unlockClueId } = action;
      if (!puzzleId) return state;
      return {
        ...state,
        solvedPuzzles: uniqueList([...state.solvedPuzzles, puzzleId]),
        unlockedClues: unlockClueId
          ? uniqueList([...state.unlockedClues, unlockClueId])
          : state.unlockedClues
      };
    }

    case 'SAVE_REPLY': {
      const reply = action.replyLetter || {};
      return {
        ...state,
        replyLetter: {
          presetId: typeof reply.presetId === 'string' ? reply.presetId : null,
          presetText: typeof reply.presetText === 'string' ? reply.presetText : '',
          customNote: typeof reply.customNote === 'string' ? reply.customNote.trim().slice(0, 120) : ''
        }
      };
    }

    case 'REACH_ENDING': {
      const { endingId } = action;
      if (!endingId) return state;
      return {
        ...state,
        started: true,
        endingId,
        unlockedEndings: uniqueList([...state.unlockedEndings, endingId])
      };
    }

    case 'REVISIT_CHOICE': {
      return {
        ...state,
        currentNodeId: 'act4_final_choice',
        endingId: null,
        visitedNodes: uniqueList([...state.visitedNodes, 'act4_final_choice'])
      };
    }

    case 'TOGGLE_MUTE': {
      const nextMuted = typeof action.muted === 'boolean' ? action.muted : !state.muted;
      return {
        ...state,
        muted: nextMuted
      };
    }

    default:
      return state;
  }
}

export function createStore(initialState = loadState()) {
  let currentState = initialState;
  const listeners = new Set();

  return {
    getState() {
      return currentState;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispatch(action) {
      const nextState = reduceState(currentState, action);
      currentState = nextState;
      saveState(currentState);
      for (const listener of listeners) {
        listener(currentState, action);
      }
      return currentState;
    }
  };
}
