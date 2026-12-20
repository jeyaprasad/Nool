// Nool — learn path rendering (units, nodes: done/current/locked).

import { getNextLessonId } from './state.js';
import { loadUnitData } from './lesson.js';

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

function getNodeBadge(lesson, unitData) {
  if (lesson.badge) return lesson.badge;
  if (Array.isArray(lesson.letters) && lesson.letters.length > 0) {
    return lesson.letters[0];
  }
  const letters = unitData?.letters ?? [];
  if (lesson.type === 'short-vs-long' || lesson.type === 'pairs') {
    if (Array.isArray(lesson.pairs) && lesson.pairs[0]?.[1]) {
      return lesson.pairs[0][1];
    }
    const firstLong = letters.find((item) => item.length === 'long');
    if (firstLong) return firstLong.letter;
  }
  return letters[letters.length - 1]?.letter ?? String(lesson.id ?? '');
}

function buildPathGeometry(count, isCompact) {
  if (count === 5) {
    return {
      layout: isCompact ? NODE_LAYOUT_COMPACT : NODE_LAYOUT_TALL,
      pathD: isCompact ? PATH_D_COMPACT : PATH_D_TALL,
      riverHeight: isCompact ? 344 : 440,
      stops: RIBBON_STOPS,
    };
  }

  const safeCount = Math.max(1, count);
  const stepY = isCompact ? 68 : 90;
  const offOut = isCompact ? 25 : 34;
  const offIn = isCompact ? 43 : 54;
  const xCycle = [50, 33.33, 50, 66.67];
  const layout = [];

  for (let i = 0; i < safeCount; i += 1) {
    layout.push({ centerPct: xCycle[i % xCycle.length], top: i * stepY });
  }

  const pts = layout.map((p) => ({
    x: Math.round((p.centerPct / 100) * 390),
    y: p.top + 33,
  }));

  let pathD = `M${pts[0].x} ${pts[0].y}`;
  if (pts.length === 1) {
    pathD = `M${pts[0].x} ${pts[0].y} L${pts[0].x} ${pts[0].y}`;
  } else {
    for (let i = 1; i < pts.length; i += 1) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const ctrlX = prev.x === 195 ? curr.x : prev.x;
      const ctrlY = prev.x === 195 ? prev.y + offOut : prev.y + offIn;
      pathD += ` Q${ctrlX} ${ctrlY} ${curr.x} ${curr.y}`;
    }
  }

  const last = layout[layout.length - 1];
  const lastCenterY = last.top + 33;
  const basePad = isCompact ? 39 : 47;
  const bottomPad = last.centerPct > 55 ? basePad + 44 : basePad;
  const riverHeight = lastCenterY + bottomPad;
  const stops = safeCount > 1 ? layout.map((_, idx) => idx / (safeCount - 1)) : [1];

  return {
    layout,
    pathD,
    riverHeight,
    stops,
  };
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

export async function renderPath(root, { unitData, unitFile = null, state, onStartLesson }) {
  const resolvedUnit = unitData ?? (unitFile ? await loadUnitData(unitFile) : null);
  const streakEl = root.querySelector('[data-stat="streak"]');
  const leavesEl = root.querySelector('[data-stat="leaves"]');
  const goalEl = root.querySelector('[data-stat="goal"]');
  const unitKickerEl = root.querySelector('.unit-banner-kicker');
  const unitTitleTa = root.querySelector('[data-unit-title-ta]');
  const unitTitleEn = root.querySelector('[data-unit-title-en]');
  const continueBtn = root.querySelector('[data-action="continue-unit"]');
  const riverContainer = root.querySelector('.river');
  const riverSvg = root.querySelector('.river-svg');
  const riverTrackPath = root.querySelector('[data-river-track]');
  const riverProgressPath = root.querySelector('[data-river-progress]');
  const riverEl = root.querySelector('[data-river-nodes]');

  const lessons = resolvedUnit?.lessons ?? [];
  const isCompact = window.innerHeight < 760;
  const geom = buildPathGeometry(lessons.length, isCompact);
  const nodeLayout = geom.layout;
  const pathD = geom.pathD;
  const riverHeight = geom.riverHeight;
  const ribbonStops = geom.stops;

  if (riverContainer) {
    riverContainer.style.height = `${riverHeight}px`;
  }
  if (riverSvg) {
    riverSvg.setAttribute('viewBox', `0 0 390 ${riverHeight}`);
  }
  if (riverTrackPath) riverTrackPath.setAttribute('d', pathD);
  if (riverProgressPath) riverProgressPath.setAttribute('d', pathD);

  const completedSet = new Set(state.completedLessons);
  const currentLessonId = getNextLessonId(lessons, state.completedLessons);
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
  if (unitKickerEl && resolvedUnit?.unit) {
    unitKickerEl.textContent = `அலகு ${resolvedUnit.unit}`;
  }
  if (unitTitleTa && resolvedUnit?.title?.ta) {
    unitTitleTa.textContent = resolvedUnit.title.ta;
  }
  if (unitTitleEn && resolvedUnit?.title?.en && resolvedUnit?.unit) {
    unitTitleEn.textContent = `Unit ${resolvedUnit.unit} · ${resolvedUnit.title.en}`;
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
    btn.lang = 'en';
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
      badge.lang = 'ta';
      badge.textContent = getNodeBadge(lesson, resolvedUnit);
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
      : (ribbonStops[activeIndex] ?? 0);
    riverProgressPath.style.strokeDasharray = `${totalLen}`;
    riverProgressPath.style.strokeDashoffset = `${totalLen * (1 - frac)}`;
  }

  const allDone = completedSet.size >= lessons.length;
  if (!allDone) {
    const bubble = document.createElement('div');
    bubble.className = 'path-bubble';
    bubble.lang = 'ta';
    bubble.textContent = 'தொடங்கு';
    riverEl.appendChild(bubble);
    positionBubble(bubble, riverContainer, nodeLayout, activeLayout, activeIndex, allDone);
  }

  hasAnimatedNodes = true;
}
