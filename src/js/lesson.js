// Nool — lesson flow (prompt, audio, answer check, retry-later queue, XP).

const ROMAN_AUDIO_NAMES = {
  a: 'a',
  'ā': 'aa',
  i: 'i',
  'ī': 'ii',
  u: 'u',
  'ū': 'uu',
  e: 'e',
  'ē': 'ee',
  ai: 'ai',
  o: 'o',
  'ō': 'oo',
  au: 'au',
};

let activeAudio = null;
let playbackToken = 0;

function stopRecordedAudio() {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
}

export function getRecordedAudioUrls(roman) {
  const asciiName = ROMAN_AUDIO_NAMES[roman];
  if (!asciiName) return [];
  return [
    `./public/audio/vowel-${asciiName}.mp3`,
    `./public/audio/vowel-${asciiName}.wav`,
  ];
}

export function getRecordedAudioUrl(roman) {
  return getRecordedAudioUrls(roman)[0] ?? null;
}

function shuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildQuestionChoices(target, pool, allLetters) {
  const choiceMap = new Map([[target.letter, target]]);
  for (const item of shuffle(pool)) {
    if (choiceMap.size >= 4) break;
    if (!choiceMap.has(item.letter)) {
      choiceMap.set(item.letter, item);
    }
  }
  for (const item of shuffle(allLetters)) {
    if (choiceMap.size >= 4) break;
    if (!choiceMap.has(item.letter)) {
      choiceMap.set(item.letter, item);
    }
  }
  return shuffle([...choiceMap.values()]);
}

function buildQuestions(unitData, lessonId, customLetters) {
  const allLetters = unitData.letters;
  const byGlyph = new Map(allLetters.map((item) => [item.letter, item]));

  if (Array.isArray(customLetters) && customLetters.length > 0) {
    const targets = customLetters.map((g) => byGlyph.get(g)).filter(Boolean);
    return shuffle(targets).map((target) => ({
      target,
      choices: buildQuestionChoices(target, allLetters, allLetters),
      retried: false,
    }));
  }

  const lesson = unitData.lessons.find((l) => l.id === lessonId);

  if (lesson && Array.isArray(lesson.letters)) {
    const lessonLetters = lesson.letters.map((g) => byGlyph.get(g)).filter(Boolean);
    return shuffle(lessonLetters).map((target) => ({
      target,
      choices: buildQuestionChoices(target, lessonLetters, allLetters),
      retried: false,
    }));
  }

  if (lesson?.type === 'short-vs-long') {
    const pairs = [
      ['அ', 'ஆ'],
      ['இ', 'ஈ'],
      ['உ', 'ஊ'],
      ['எ', 'ஏ'],
      ['ஒ', 'ஓ'],
    ];
    return shuffle(pairs).map(([shortGlyph, longGlyph]) => {
      const targetGlyph = Math.random() < 0.5 ? shortGlyph : longGlyph;
      const partnerGlyph = targetGlyph === shortGlyph ? longGlyph : shortGlyph;
      const target = byGlyph.get(targetGlyph);
      const partner = byGlyph.get(partnerGlyph);
      const pool = [partner, ...allLetters.filter((l) => l.letter !== targetGlyph && l.letter !== partnerGlyph)];
      return {
        target,
        choices: buildQuestionChoices(target, pool, allLetters),
        retried: false,
      };
    });
  }

  const reviewTargets = shuffle(allLetters).slice(0, 6);
  return reviewTargets.map((target) => ({
    target,
    choices: buildQuestionChoices(target, allLetters, allLetters),
    retried: false,
  }));
}

function findTamilVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  return voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ta')) || null;
}

function speakWithBrowserVoice(letterObj) {
  if (!('speechSynthesis' in window)) {
    return { played: false, source: 'speech', reason: 'Browser voice unavailable on this device' };
  }

  const voice = findTamilVoice();
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(letterObj.letter);
    utterance.lang = voice?.lang || 'ta-IN';
    if (voice) utterance.voice = voice;
    utterance.rate = 0.85;
    window.speechSynthesis.speak(utterance);
    if (!voice) {
      return { played: false, source: 'speech', reason: 'Tamil voice varies by device' };
    }
    return { played: true, source: 'speech', reason: `Browser voice (${voice.lang})` };
  } catch {
    return { played: false, source: 'speech', reason: 'Browser voice unavailable on this device' };
  }
}

function tryPlayAudioCandidates(urls, index, token, letterObj, onUpdate) {
  if (token !== playbackToken) return;
  if (index >= urls.length) {
    stopRecordedAudio();
    const fallback = speakWithBrowserVoice(letterObj);
    onUpdate?.(fallback);
    return;
  }

  const audio = new Audio();
  audio.preload = 'auto';
  activeAudio = audio;
  let settled = false;

  const handleFail = () => {
    if (settled || token !== playbackToken) return;
    settled = true;
    stopRecordedAudio();
    tryPlayAudioCandidates(urls, index + 1, token, letterObj, onUpdate);
  };

  const url = urls[index];
  audio.addEventListener('error', handleFail, { once: true });
  audio.src = url;

  try {
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (settled || token !== playbackToken) return;
          settled = true;
          const format = url.endsWith('.wav') ? 'wav' : 'mp3';
          onUpdate?.({ played: true, source: 'recording', format, url, reason: '' });
        })
        .catch(handleFail);
    } else {
      settled = true;
      const format = url.endsWith('.wav') ? 'wav' : 'mp3';
      onUpdate?.({ played: true, source: 'recording', format, url, reason: '' });
    }
  } catch {
    handleFail();
  }
}

export function speakTamilLetter(letterObj, soundEnabled, onUpdate) {
  playbackToken += 1;
  const token = playbackToken;
  stopRecordedAudio();

  if (!soundEnabled) {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    const result = { played: false, source: 'off', reason: 'Sound is off in Settings' };
    onUpdate?.(result);
    return result;
  }

  const audioUrls = getRecordedAudioUrls(letterObj.roman);
  if (audioUrls.length === 0) {
    const fallback = speakWithBrowserVoice(letterObj);
    onUpdate?.(fallback);
    return fallback;
  }

  tryPlayAudioCandidates(audioUrls, 0, token, letterObj, onUpdate);
  return { played: false, source: 'pending', reason: '' };
}

export function mountLesson(root, { unitData, lessonId, customLetters, state, onComplete, onClose }) {
  const queue = buildQuestions(unitData, lessonId, customLetters);
  const totalInitial = queue.length;
  const missedLetters = new Set();

  let answeredInitial = 0;
  let earnedXp = 0;
  let currentIndex = 0;
  let selectedLetter = null;
  let isChecked = false;
  let hintRevealed = false;

  const closeBtn = root.querySelector('[data-action="close-lesson"]');
  const screenEl = root.querySelector('.lesson-screen');
  const progressFill = root.querySelector('[data-lesson-progress]');
  const playBtn = root.querySelector('[data-action="play-sound"]');
  const audioStatusEl = root.querySelector('[data-audio-status]');
  const gridEl = root.querySelector('[data-lesson-grid]');
  const checkBtn = root.querySelector('[data-action="check-answer"]');
  const feedbackEl = root.querySelector('[data-lesson-feedback]');
  const feedbackMascotEl = root.querySelector('[data-feedback-mascot]');
  const feedbackTitleEl = root.querySelector('[data-feedback-title]');
  const feedbackDetailEl = root.querySelector('[data-feedback-detail]');
  const continueBtn = root.querySelector('[data-action="continue-lesson"]');

  closeBtn?.addEventListener('click', () => {
    playbackToken += 1;
    stopRecordedAudio();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    onClose();
  });

  function updateAudioHint(question, speechResult) {
    if (!audioStatusEl) return;
    const shouldShowRoman = state.level === 'starter' || !speechResult.played || hintRevealed;
    if (speechResult.source === 'recording') {
      audioStatusEl.textContent = shouldShowRoman ? `"${question.target.roman}"` : '';
      return;
    }
    if (speechResult.source === 'pending') {
      audioStatusEl.textContent = state.level === 'starter' || hintRevealed ? `"${question.target.roman}"` : '';
      return;
    }
    if (shouldShowRoman) {
      audioStatusEl.textContent = `${speechResult.reason} · "${question.target.roman}"`;
    } else {
      audioStatusEl.textContent = `${speechResult.reason} · Tap tile or listen again`;
    }
  }

  function playCurrentQuestion(question) {
    const initial = speakTamilLetter(question.target, state.sound, (resolved) => {
      if (queue[currentIndex] !== question) return;
      updateAudioHint(question, resolved);
    });
    updateAudioHint(question, initial);
  }

  function renderQuestion() {
    const question = queue[currentIndex];
    if (!question) {
      playbackToken += 1;
      stopRecordedAudio();
      const perfectBonus = missedLetters.size === 0 ? 10 : 0;
      onComplete({
        lessonId,
        earnedXp: earnedXp + perfectBonus,
        missedLetters: [...missedLetters],
        isPractice: lessonId === 'practice' || Boolean(customLetters),
      });
      return;
    }

    selectedLetter = null;
    isChecked = false;
    hintRevealed = false;

    const pct = Math.min(100, Math.round((answeredInitial / Math.max(1, totalInitial)) * 100));
    if (progressFill) progressFill.style.width = `${pct}%`;

    if (feedbackEl) {
      feedbackEl.hidden = true;
      feedbackEl.classList.remove('is-correct', 'is-wrong');
    }
    feedbackMascotEl?.replaceChildren();
    screenEl?.classList.remove('has-feedback');
    if (checkBtn) {
      checkBtn.hidden = false;
      checkBtn.disabled = true;
    }

    playCurrentQuestion(question);

    if (!gridEl) return;
    gridEl.replaceChildren();

    question.choices.forEach((choice) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'lesson-tile';
      tile.dataset.letter = choice.letter;
      tile.setAttribute('aria-pressed', 'false');

      const glyph = document.createElement('span');
      glyph.className = 'tt lesson-tile-letter';
      glyph.textContent = choice.letter;
      tile.appendChild(glyph);

      const roman = document.createElement('span');
      roman.className = 'en lesson-tile-roman';
      if (state.level === 'starter') {
        roman.textContent = choice.roman;
      } else if (state.level === 'reader') {
        roman.textContent = '·';
        roman.dataset.roman = choice.roman;
      } else {
        roman.textContent = '';
      }
      tile.appendChild(roman);

      tile.addEventListener('click', () => {
        if (isChecked) return;
        selectedLetter = choice.letter;
        gridEl.querySelectorAll('.lesson-tile').forEach((btn) => {
          const active = btn.dataset.letter === selectedLetter;
          btn.classList.toggle('is-selected', active);
          btn.setAttribute('aria-pressed', String(active));
        });
        if (state.level === 'reader' && roman.dataset.roman) {
          roman.textContent = roman.dataset.roman;
        }
        if (checkBtn) checkBtn.disabled = false;
      });

      gridEl.appendChild(tile);
    });
  }

  playBtn?.addEventListener('click', () => {
    const question = queue[currentIndex];
    if (!question) return;
    hintRevealed = true;
    playCurrentQuestion(question);
  });

  checkBtn?.addEventListener('click', () => {
    const question = queue[currentIndex];
    if (!question || !selectedLetter || isChecked) return;

    isChecked = true;
    const isCorrect = selectedLetter === question.target.letter;

    if (!question.retried) {
      answeredInitial += 1;
    }

    gridEl?.querySelectorAll('.lesson-tile').forEach((btn) => {
      btn.disabled = true;
      if (btn.dataset.letter === question.target.letter) {
        btn.classList.add('is-correct-reveal');
      } else if (btn.dataset.letter === selectedLetter && !isCorrect) {
        btn.classList.add('is-wrong');
      }
    });

    if (feedbackMascotEl) {
      const img = document.createElement('img');
      img.className = isCorrect
        ? 'feedback-mascot-img feedback-mascot-img--cheer'
        : 'feedback-mascot-img feedback-mascot-img--think';
      img.src = isCorrect ? 'public/mascot/monkey-cheer.webp' : 'public/mascot/monkey-think.webp';
      img.width = isCorrect ? 57 : 51;
      img.height = 72;
      img.decoding = 'async';
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      feedbackMascotEl.replaceChildren(img);
    }

    if (isCorrect) {
      if (!question.retried) earnedXp += 10;
      if (feedbackEl && feedbackTitleEl && feedbackDetailEl) {
        feedbackEl.classList.add('is-correct');
        feedbackEl.hidden = false;
        feedbackTitleEl.textContent = 'மிகச் சிறப்பு!';
        feedbackDetailEl.textContent = `${question.target.letter} (${question.target.roman}) · ${question.target.length}`;
      }
    } else {
      missedLetters.add(question.target.letter);
      queue.push({ ...question, retried: true });
      if (feedbackEl && feedbackTitleEl && feedbackDetailEl) {
        feedbackEl.classList.add('is-wrong');
        feedbackEl.hidden = false;
        feedbackTitleEl.textContent = 'சரியான விடை:';
        feedbackDetailEl.textContent = `${question.target.letter} (${question.target.roman}) · ${question.target.length}`;
      }
    }

    if (checkBtn) checkBtn.hidden = true;
    screenEl?.classList.add('has-feedback');
    const pct = Math.min(100, Math.round((answeredInitial / Math.max(1, totalInitial)) * 100));
    if (progressFill) progressFill.style.width = `${pct}%`;
    continueBtn?.focus({ preventScroll: true });
  });

  continueBtn?.addEventListener('click', () => {
    currentIndex += 1;
    renderQuestion();
  });

  renderQuestion();
}
