// Nool — learn path rendering (units, nodes: done/current/locked).

import { getNextLessonId } from './state.js';

const NODE_LAYOUT_TALL = [
  { centerPct: 50, top: 0 },
  { centerPct: 33.33, top: 90 },
  { centerPct: 50, top: 180 },
  { centerPct: 66.67, top: 270 },
  { centerPct: 50, top: 360 },
];

const NODE_LAYOUT_COMPACT = [
  { centerPct: 50, top: 0 },
  { centerPct: 33.33, top: 68 },
  { centerPct: 50, top: 136 },
  { centerPct: 66.67, top: 204 },
  { centerPct: 50, top: 272 },
];

const PATH_D_TALL = 'M195 36 Q130 70 130 126 Q130 180 195 216 Q260 250 260 306 Q260 360 195 396';
const PATH_D_COMPACT = 'M195 33 Q130 58 130 101 Q130 144 195 169 Q260 194 260 237 Q260 280 195 305';

const RIBBON_STOPS = [0, 0.25, 0.5, 0.75, 1];

let hasAnimatedNodes = false;

function getNodeBadge(lesson) {
  if (Array.isArray(lesson.letters) && lesson.letters.length > 0) {
    return lesson.letters[0];
  }
  if (lesson.type === 'short-vs-long') return 'ஆ';
  return 'ஔ';
}

function createSpriteIcon(iconId) {
  return `<svg class="icon" width="26" height="26" aria-hidden="true"><use href="public/icons/sprite.svg#${iconId}"></use></svg>`;
}

function positionBubble(bubble, riverEl, nodeLayout, activeLayout, activeIndex, isAllDone) {
  if (!bubble || !riverEl || isAllDone) return;
  const riverWidth = riverEl.clientWidth || 390;
  const bubbleWidth = bubble.offsetWidth || 100;
  const bubbleHeight = bubble.offsetHeight || 34;
  const nodeCenterX = (activeLayout.centerPct / 100) * riverWidth;
  const nodeHalfWithRing = 46;
  const gap = 8;
  const edgeMargin = 12;

  const leftBeside = nodeCenterX - nodeHalfWithRing - gap - bubbleWidth;
  const rightBeside = nodeCenterX + nodeHalfWithRing + gap;

  if (leftBeside >= edgeMargin) {
    bubble.style.left = `${leftBeside}px`;
    bubble.style.top = `${activeLayout.top + 16}px`;
    bubble.dataset.tail = 'right';
    return;
  }

  if (rightBeside + bubbleWidth <= riverWidth - edgeMargin && activeIndex === 1) {
    bubble.style.left = `${rightBeside}px`;
    bubble.style.top = `${activeLayout.top + 16}px`;
    bubble.dataset.tail = 'left';
    return;
  }

  const prevPos = nodeLayout[activeIndex - 1];
  const prevIsLeft = prevPos && prevPos.centerPct < activeLayout.centerPct;
  const aboveLeft = prevIsLeft
    ? Math.min(riverWidth - bubbleWidth - edgeMargin, nodeCenterX + 12)
    : Math.max(edgeMargin, nodeCenterX - bubbleWidth - 12);
  const aboveTop = Math.max(0, activeLayout.top - bubbleHeight - 16);
  const tailOffset = Math.max(14, Math.min(bubbleWidth - 14, nodeCenterX - aboveLeft));
  bubble.style.left = `${aboveLeft}px`;
  bubble.style.top = `${aboveTop}px`;
  bubble.dataset.tail = 'bottom';
  bubble.style.setProperty('--tail-x', `${tailOffset}px`);
}

export function renderPath(root, { unitData, state, onStartLesson }) {
  const streakEl = root.querySelector('[data-stat="streak"]');
  const leavesEl = root.querySelector('[data-stat="leaves"]');
  const goalEl = root.querySelector('[data-stat="goal"]');
  const unitTitleTa = root.querySelector('[data-unit-title-ta]');
  const unitTitleEn = root.querySelector('[data-unit-title-en]');
  const continueBtn = root.querySelector('[data-action="continue-unit"]');
  const riverContainer = root.querySelector('.river');
  const riverSvg = root.querySelector('.river-svg');
  const riverTrackPath = root.querySelector('[data-river-track]');
  const riverProgressPath = root.querySelector('[data-river-progress]');
  const riverEl = root.querySelector('[data-river-nodes]');

  const isCompact = window.innerHeight < 760;
  const nodeLayout = isCompact ? NODE_LAYOUT_COMPACT : NODE_LAYOUT_TALL;
  const pathD = isCompact ? PATH_D_COMPACT : PATH_D_TALL;
  if (riverSvg) {
    riverSvg.setAttribute('viewBox', isCompact ? '0 0 390 344' : '0 0 390 440');
  }
  if (riverTrackPath) riverTrackPath.setAttribute('d', pathD);
  if (riverProgressPath) riverProgressPath.setAttribute('d', pathD);

  const lessons = unitData?.lessons ?? [];
  const completedSet = new Set(state.completedLessons);
  const currentLessonId = getNextLessonId(lessons);
  const shouldAnimateEntrance = !hasAnimatedNodes;

  if (streakEl) {
    streakEl.textContent = String(state.streak);
    streakEl.parentElement?.setAttribute('aria-label', `Streak ${state.streak} days`);
  }
  if (leavesEl) {
    leavesEl.textContent = String(state.leaves);
    leavesEl.parentElement?.setAttribute('aria-label', `${state.leaves} leaves`);
  }
  if (goalEl) {
    const shownProgress = Math.min(state.dailyMinutesToday, state.dailyGoal);
    goalEl.textContent = `இலக்கு ${shownProgress}/${state.dailyGoal}`;
  }
  if (unitTitleTa && unitData?.title?.ta) {
    unitTitleTa.textContent = unitData.title.ta;
  }
  if (unitTitleEn && unitData?.title?.en) {
    unitTitleEn.textContent = `Unit ${unitData.unit} · ${unitData.title.en}`;
  }
  if (continueBtn) {
    continueBtn.addEventListener('click', () => onStartLesson(currentLessonId));
  }

  if (!riverEl) return;
  riverEl.replaceChildren();

  let activeLayout = nodeLayout[0];
  let activeIndex = 0;

  lessons.forEach((lesson, index) => {
    const pos = nodeLayout[index] ?? nodeLayout[nodeLayout.length - 1];
    const isDone = completedSet.has(lesson.id);
    const isCurrent = !isDone && lesson.id === currentLessonId;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'path-node';
    btn.style.left = `${pos.centerPct}%`;
    btn.style.top = `${pos.top}px`;

    if (shouldAnimateEntrance) {
      btn.classList.add('is-entering');
      btn.style.setProperty('--node-index', String(index));
    }

    if (isDone) {
      btn.classList.add('is-done');
      btn.setAttribute('aria-label', `Completed lesson ${lesson.id}`);
      btn.innerHTML = createSpriteIcon('icon-check');
      btn.addEventListener('click', () => onStartLesson(lesson.id));
    } else if (isCurrent) {
      activeLayout = pos;
      activeIndex = index;
      btn.classList.add('is-current');
      btn.setAttribute('aria-label', `Start lesson ${lesson.id}`);
      const badge = document.createElement('span');
      badge.className = 'tt path-node-letter';
      badge.textContent = getNodeBadge(lesson);
      btn.appendChild(badge);
      btn.addEventListener('click', () => onStartLesson(lesson.id));
    } else if (completedSet.size === lessons.length && lesson.id === lessons[lessons.length - 1].id) {
      activeLayout = pos;
      activeIndex = index;
      btn.classList.add('is-done');
      btn.setAttribute('aria-label', `Completed lesson ${lesson.id}`);
      btn.innerHTML = createSpriteIcon('icon-check');
      btn.addEventListener('click', () => onStartLesson(lesson.id));
    } else {
      btn.classList.add('is-locked');
      btn.disabled = true;
      btn.setAttribute('aria-disabled', 'true');
      btn.setAttribute('aria-label', `Locked lesson ${lesson.id}`);
      btn.innerHTML = createSpriteIcon('icon-lamp-off');
    }

    riverEl.appendChild(btn);
  });

  if (riverProgressPath && typeof riverProgressPath.getTotalLength === 'function') {
    const totalLen = riverProgressPath.getTotalLength();
    const frac = completedSet.size >= lessons.length
      ? 1
      : (RIBBON_STOPS[activeIndex] ?? 0);
    riverProgressPath.style.strokeDasharray = `${totalLen}`;
    riverProgressPath.style.strokeDashoffset = `${totalLen * (1 - frac)}`;
  }

  const allDone = completedSet.size >= lessons.length;
  if (!allDone) {
    const bubble = document.createElement('div');
    bubble.className = 'path-bubble';
    bubble.textContent = 'தொடங்கு';
    riverEl.appendChild(bubble);
    positionBubble(bubble, riverContainer, nodeLayout, activeLayout, activeIndex, allDone);
  }

  hasAnimatedNodes = true;
}
