// Nool — app entry / router (screens: welcome, level-goal, path, practice, explore, lesson, lesson-complete, profile).

import { transitionToScreen } from './transitions.js';
import { getState, updateState, recordLessonCompletion } from './state.js';
import { renderPath } from './path.js';
import { mountLesson, speakTamilLetter } from './lesson.js';

const TAB_SCREENS = new Set(['path', 'practice', 'explore', 'profile']);
const VALID_HASH_SCREENS = new Set(['welcome', 'level-goal', 'path', 'practice', 'explore', 'profile']);

const LEVEL_LABELS = {
  starter: { en: 'Starter', setting: 'தொடக்கம்' },
  reader: { en: 'Reader', setting: 'Reader' },
  scholar: { en: 'Scholar', setting: 'Scholar' },
};

let unitData = null;
let lastTabScreen = 'path';
let lastLessonSummary = null;

const darkSchemeMedia = window.matchMedia?.('(prefers-color-scheme: dark)');

function resolveTheme(themePref) {
  if (themePref === 'dark') return 'dark';
  if (themePref === 'light') return 'light';
  return darkSchemeMedia?.matches ? 'dark' : 'light';
}

function syncThemeUi(state, resolved) {
  const cornerBtn = document.getElementById('theme-corner-toggle');
  if (cornerBtn) {
    const isDark = resolved === 'dark';
    cornerBtn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
    const iconUse = cornerBtn.querySelector('[data-theme-icon]');
    if (iconUse) {
      iconUse.setAttribute('href', isDark ? 'public/icons/sprite.svg#icon-sun' : 'public/icons/sprite.svg#icon-moon');
    }
  }

  document.querySelectorAll('[data-theme-choice]').forEach((chip) => {
    const active = chip.dataset.themeChoice === state.theme;
    chip.classList.toggle('is-selected', active);
    chip.setAttribute('aria-pressed', String(active));
  });
}

function applyDocumentPreferences(state) {
  document.documentElement.lang = state.lang;
  document.body.classList.toggle('text-large', state.textSize === 'large');

  const resolved = resolveTheme(state.theme);
  document.documentElement.dataset.theme = resolved;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', resolved === 'dark' ? '#14173A' : '#FFF6E5');
  }
  syncThemeUi(state, resolved);
}

function updateNavChrome(screenName) {
  const shell = document.getElementById('shell');
  const nav = document.getElementById('app-nav');
  const isTabbed = TAB_SCREENS.has(screenName);

  if (nav) {
    nav.hidden = !isTabbed;
    nav.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.nav === screenName;
      btn.classList.toggle('is-active', active);
      if (active) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
  }
  shell?.classList.toggle('has-nav', isTabbed);
}

function bindWelcomeScreen(root) {
  const syncLangChips = (lang) => {
    root.querySelectorAll('[data-lang]').forEach((chip) => {
      const active = chip.dataset.lang === lang;
      chip.classList.toggle('pri', active);
      chip.classList.toggle('sec', !active);
      chip.setAttribute('aria-pressed', String(active));
    });
  };

  syncLangChips(getState().lang);

  root.querySelectorAll('[data-lang]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const next = updateState({ lang: chip.dataset.lang });
      applyDocumentPreferences(next);
      syncLangChips(next.lang);
    });
  });

  root.querySelector('[data-action="start"]')?.addEventListener('click', () => {
    navigate('level-goal');
  });

  root.querySelector('[data-action="known"]')?.addEventListener('click', () => {
    updateState({ level: 'reader' });
    navigate('level-goal');
  });
}

function bindLevelGoalScreen(root) {
  const syncSelections = (state) => {
    root.querySelectorAll('[data-level]').forEach((card) => {
      const active = card.dataset.level === state.level;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-pressed', String(active));
    });
    root.querySelectorAll('[data-goal]').forEach((chip) => {
      const active = Number(chip.dataset.goal) === state.dailyGoal;
      chip.classList.toggle('is-selected', active);
      chip.setAttribute('aria-pressed', String(active));
    });
  };

  syncSelections(getState());

  root.querySelector('[data-action="back"]')?.addEventListener('click', () => {
    navigate('welcome');
  });

  root.querySelectorAll('[data-level]').forEach((card) => {
    card.addEventListener('click', () => {
      const next = updateState({ level: card.dataset.level });
      syncSelections(next);
    });
  });

  root.querySelectorAll('[data-goal]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const next = updateState({ dailyGoal: Number(chip.dataset.goal) });
      syncSelections(next);
    });
  });

  root.querySelector('[data-action="continue"]')?.addEventListener('click', () => {
    updateState({ onboarded: true });
    navigate('path');
  });
}

function bindPracticeScreen(root) {
  root.querySelector('[data-action="practice-all"]')?.addEventListener('click', () => {
    startLessonScreen({ lessonId: 'practice' });
  });
  root.querySelector('[data-action="practice-pairs"]')?.addEventListener('click', () => {
    startLessonScreen({ lessonId: 4, isPractice: true });
  });
}

function bindExploreScreen(root) {
  const grid = root.querySelector('[data-explore-grid]');
  const statusEl = root.querySelector('[data-explore-status]');
  if (!grid || !unitData) return;

  grid.replaceChildren();
  unitData.letters.forEach((item) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'vowel-card';
    card.setAttribute('aria-label', `${item.letter} (${item.roman}), ${item.length}`);

    const glyph = document.createElement('span');
    glyph.className = 'tt vowel-card-glyph';
    glyph.textContent = item.letter;
    card.appendChild(glyph);

    const meta = document.createElement('span');
    meta.className = 'en vowel-card-meta';
    meta.textContent = `${item.roman} · ${item.length === 'short' ? 'குறில்' : 'நெடில்'}`;
    card.appendChild(meta);

    card.addEventListener('click', () => {
      grid.querySelectorAll('.vowel-card').forEach((c) => c.classList.remove('is-playing'));
      card.classList.add('is-playing');
      speakTamilLetter(item, getState().sound, (result) => {
        if (!statusEl) return;
        if (result.source === 'recording') {
          statusEl.textContent = `${item.letter} (${item.roman})`;
        } else {
          statusEl.textContent = `${item.letter} (${item.roman}) · ${result.reason}`;
        }
      });
    });

    grid.appendChild(card);
  });
}

function createScrollIconSvg() {
  return '<svg class="icon" width="26" height="26" aria-hidden="true"><use href="public/icons/sprite.svg#icon-scroll-text"></use></svg>';
}

function bindProfileScreen(root) {
  const renderValues = (state) => {
    const levelInfo = LEVEL_LABELS[state.level] ?? LEVEL_LABELS.starter;
    const levelTitleEl = root.querySelector('[data-profile-level]');
    const streakEl = root.querySelector('[data-profile-streak]');
    const leavesEl = root.querySelector('[data-profile-leaves]');
    const xpEl = root.querySelector('[data-profile-xp]');
    const scrollsEl = root.querySelector('[data-profile-scrolls]');

    if (levelTitleEl) levelTitleEl.textContent = `Learner · ${levelInfo.en}`;
    if (streakEl) streakEl.textContent = String(state.streak);
    if (leavesEl) leavesEl.textContent = String(state.leaves);
    if (xpEl) xpEl.textContent = String(state.xp);

    if (scrollsEl) {
      scrollsEl.replaceChildren();
      const totalSlots = unitData?.lessons?.length ?? 5;
      const sealedCount = Math.min(totalSlots, state.completedLessons.length);
      for (let i = 0; i < totalSlots; i += 1) {
        const slot = document.createElement('div');
        slot.className = `scroll-slot ${i < sealedCount ? 'is-sealed' : 'is-empty'}`;
        if (i < sealedCount) {
          slot.innerHTML = createScrollIconSvg();
          slot.setAttribute('aria-label', `Scroll ${i + 1} sealed`);
        } else {
          slot.setAttribute('aria-label', `Scroll ${i + 1} empty`);
        }
        scrollsEl.appendChild(slot);
      }
    }

    const langVal = root.querySelector('[data-setting-val="lang"]');
    const levelVal = root.querySelector('[data-setting-val="level"]');
    const textVal = root.querySelector('[data-setting-val="textSize"]');
    const soundVal = root.querySelector('[data-setting-val="sound"]');

    if (langVal) langVal.textContent = state.lang === 'ta' ? 'தமிழ்' : 'English';
    if (levelVal) levelVal.textContent = levelInfo.setting;
    if (textVal) textVal.textContent = state.textSize === 'medium' ? 'நடுத்தரம்' : 'Large';
    if (soundVal) soundVal.textContent = state.sound ? 'இயக்கம்' : 'Off';

    root.querySelectorAll('[data-theme-choice]').forEach((chip) => {
      const active = chip.dataset.themeChoice === state.theme;
      chip.classList.toggle('is-selected', active);
      chip.setAttribute('aria-pressed', String(active));
    });
  };

  renderValues(getState());

  root.querySelector('[data-setting="lang"]')?.addEventListener('click', () => {
    const next = updateState({ lang: getState().lang === 'ta' ? 'en' : 'ta' });
    applyDocumentPreferences(next);
    renderValues(next);
  });

  root.querySelector('[data-setting="level"]')?.addEventListener('click', () => {
    const order = ['starter', 'reader', 'scholar'];
    const current = getState().level;
    const nextLevel = order[(order.indexOf(current) + 1) % order.length];
    const next = updateState({ level: nextLevel });
    renderValues(next);
  });

  root.querySelector('[data-setting="textSize"]')?.addEventListener('click', () => {
    const next = updateState({ textSize: getState().textSize === 'medium' ? 'large' : 'medium' });
    applyDocumentPreferences(next);
    renderValues(next);
  });

  root.querySelector('[data-setting="sound"]')?.addEventListener('click', () => {
    const next = updateState({ sound: !getState().sound });
    renderValues(next);
  });

  root.querySelectorAll('[data-theme-choice]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const next = updateState({ theme: chip.dataset.themeChoice });
      applyDocumentPreferences(next);
      renderValues(next);
    });
  });
}

function animateCountUp(el, target, prefix = '') {
  if (!el) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || target <= 0) {
    el.textContent = `${prefix}${target}`;
    return;
  }
  const duration = 260;
  const start = performance.now();
  el.textContent = `${prefix}0`;

  function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    const val = Math.round(eased * target);
    el.textContent = `${prefix}${val}`;
    if (t < 1) {
      window.requestAnimationFrame(tick);
    }
  }

  window.requestAnimationFrame(tick);
}

function bindLessonCompleteScreen(root, summary) {
  const state = getState();
  const streakEl = root.querySelector('[data-complete-streak]');
  const leafEl = root.querySelector('[data-complete-leaf]');
  const xpEl = root.querySelector('[data-complete-xp]');
  const retryBtn = root.querySelector('[data-action="retry-missed"]');
  const finishBtn = root.querySelector('[data-action="finish-complete"]');

  if (streakEl) streakEl.textContent = `நாள் ${state.streak}`;
  animateCountUp(leafEl, summary.awardedLeaf ?? 0);
  animateCountUp(xpEl, summary.earnedXp, '+');

  if (retryBtn) {
    retryBtn.addEventListener('click', () => {
      if (summary.missedLetters.length > 0) {
        startLessonScreen({
          lessonId: summary.lessonId,
          customLetters: summary.missedLetters,
          isPractice: true,
        });
      } else {
        startLessonScreen({ lessonId: summary.lessonId, isPractice: true });
      }
    });
  }

  finishBtn?.addEventListener('click', () => {
    navigate('path');
  });
}

function mountTemplate(screenName, afterMount) {
  const app = document.getElementById('app');
  const template = document.getElementById(`screen-${screenName}`);
  if (!app || !template) return;

  if (TAB_SCREENS.has(screenName)) {
    lastTabScreen = screenName;
  }

  transitionToScreen(() => {
    updateNavChrome(screenName);
    app.replaceChildren(template.content.cloneNode(true));
    afterMount?.(app);
    window.scrollTo({ top: 0, behavior: 'auto' });
  });
}

function startLessonScreen({ lessonId, customLetters = null, isPractice = false }) {
  if (!unitData) return;
  mountTemplate('lesson', (app) => {
    mountLesson(app, {
      unitData,
      lessonId,
      customLetters,
      state: getState(),
      onClose: () => navigate(lastTabScreen),
      onComplete: ({ earnedXp, missedLetters }) => {
        const result = !isPractice && typeof lessonId === 'number'
          ? recordLessonCompletion({ lessonId, earnedXp })
          : recordLessonCompletion({ lessonId: null, earnedXp });
        lastLessonSummary = {
          lessonId,
          earnedXp: result.awardedXp,
          awardedLeaf: result.awardedLeaf,
          missedLetters,
        };
        renderScreen('lesson-complete');
      },
    });
  });
}

function renderScreen(screenName) {
  switch (screenName) {
    case 'welcome':
      mountTemplate('welcome', bindWelcomeScreen);
      break;
    case 'level-goal':
      mountTemplate('level-goal', bindLevelGoalScreen);
      break;
    case 'path':
      mountTemplate('path', (app) => {
        renderPath(app, {
          unitData,
          state: getState(),
          onStartLesson: (lessonId) => startLessonScreen({ lessonId }),
        });
      });
      break;
    case 'practice':
      mountTemplate('practice', bindPracticeScreen);
      break;
    case 'explore':
      mountTemplate('explore', bindExploreScreen);
      break;
    case 'profile':
      mountTemplate('profile', bindProfileScreen);
      break;
    case 'lesson-complete':
      mountTemplate('lesson-complete', (app) => {
        bindLessonCompleteScreen(app, lastLessonSummary ?? { lessonId: 1, earnedXp: 40, awardedLeaf: 1, missedLetters: [] });
      });
      break;
    default:
      mountTemplate('welcome', bindWelcomeScreen);
  }
}

function navigate(screenName, { replaceHash = false } = {}) {
  if (VALID_HASH_SCREENS.has(screenName)) {
    const targetHash = `#${screenName}`;
    if (window.location.hash !== targetHash) {
      if (replaceHash) {
        window.history.replaceState(null, '', targetHash);
      } else {
        window.location.hash = targetHash;
        return;
      }
    }
  }
  renderScreen(screenName);
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const isSecureHost =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost';
  if (!isSecureHost) return;

  const register = () => {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {
      // Ignore registration failure in unsupported environments
    });
  };

  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register);
  }
}

function syncTabVisibility() {
  document.documentElement.classList.toggle('is-tab-hidden', document.hidden);
}

async function init() {
  registerServiceWorker();
  syncTabVisibility();
  document.addEventListener('visibilitychange', syncTabVisibility);
  applyDocumentPreferences(getState());

  try {
    const res = await fetch('./src/data/unit1-vowels.json');
    unitData = await res.json();
  } catch {
    unitData = { unit: 1, title: { ta: 'உயிர் எழுத்துகள்', en: 'Vowels' }, letters: [], lessons: [] };
  }

  document.getElementById('theme-corner-toggle')?.addEventListener('click', () => {
    const currentResolved = resolveTheme(getState().theme);
    const nextTheme = currentResolved === 'dark' ? 'light' : 'dark';
    const next = updateState({ theme: nextTheme });
    applyDocumentPreferences(next);
  });

  darkSchemeMedia?.addEventListener?.('change', () => {
    const current = getState();
    if (current.theme === 'system') {
      applyDocumentPreferences(current);
    }
  });

  document.querySelectorAll('#app-nav [data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigate(btn.dataset.nav);
    });
  });

  window.addEventListener('hashchange', () => {
    const hashScreen = window.location.hash.replace('#', '');
    if (VALID_HASH_SCREENS.has(hashScreen)) {
      renderScreen(hashScreen);
    }
  });

  const initialHash = window.location.hash.replace('#', '');
  if (VALID_HASH_SCREENS.has(initialHash)) {
    renderScreen(initialHash);
  } else {
    const initialScreen = getState().onboarded ? 'path' : 'welcome';
    navigate(initialScreen, { replaceHash: true });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
