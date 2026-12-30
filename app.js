// ==================== EXERCISE CATALOG ====================
const EXERCISES = {
  pushup: {
    id: 'pushup',
    name: 'PUSH-UPS',
    siName: 'Push-ups',
    muscles: 'Chest · Triceps · Shoulders · Core',
    shortMuscles: ['Chest', 'Triceps', 'Shoulders', 'Core'],
    lanePattern: ['down'],
    beatMs: 1200,
    kcalPerRep: 0.45,
  },
  squat: {
    id: 'squat',
    name: 'SQUATS',
    siName: 'Squats',
    muscles: 'Quads · Glutes · Hamstrings',
    shortMuscles: ['Quads', 'Glutes', 'Hamstrings'],
    lanePattern: ['down'],
    beatMs: 1250,
    kcalPerRep: 0.42,
  },
  jack: {
    id: 'jack',
    name: 'JUMPING JACKS',
    siName: 'Jumping Jacks',
    muscles: 'Full Body · Cardio · Calves',
    shortMuscles: ['Full Body', 'Cardio', 'Calves'],
    lanePattern: ['left', 'right'],
    beatMs: 900,
    kcalPerRep: 0.35,
  },
  crunch: {
    id: 'crunch',
    name: 'ABS CRUNCH',
    siName: 'Abs Crunch',
    muscles: 'Abs · Core',
    shortMuscles: ['Abs', 'Core'],
    lanePattern: ['left', 'down', 'right', 'down'],
    beatMs: 1100,
    kcalPerRep: 0.38,
  },
  lunge: {
    id: 'lunge',
    name: 'LUNGES',
    siName: 'Lunges',
    muscles: 'Quads · Glutes · Balance',
    shortMuscles: ['Quads', 'Glutes', 'Calves'],
    lanePattern: ['left', 'right'],
    beatMs: 1300,
    kcalPerRep: 0.48,
  },
};

// ==================== 30-DAY PROGRESSIVE PLAN ====================
// Day 1 starts at 50 Push-ups, Day 2 rises to 75 Push-ups, scaling up cleanly with full-body variety!
function build30DayPlan() {
  const days = [];
  const themes = [
    'Full Body Ignition',
    'Power Push & Legs',
    'Core & Cardio Fire',
    'Strength Surge',
    'Total Body Blast',
  ];

  for (let d = 1; d <= 30; d++) {
    const pushups = d === 1 ? 50 : d === 2 ? 75 : Math.min(200, 75 + (d - 2) * 5);
    const squats = 30 + (d - 1) * 4;
    const jacks = 35 + (d - 1) * 5;
    const crunches = 20 + (d - 1) * 3;
    const lunges = 16 + (d - 1) * 2;

    const exList = [
      { id: 'pushup', reps: pushups },
      { id: 'squat', reps: squats },
      { id: 'jack', reps: jacks },
    ];

    if (d % 2 === 0) {
      exList.push({ id: 'crunch', reps: crunches });
    } else {
      exList.push({ id: 'lunge', reps: lunges });
    }

    const totalReps = exList.reduce((sum, item) => sum + item.reps, 0);
    const muscleSet = new Set();
    exList.forEach((e) => EXERCISES[e.id].shortMuscles.forEach((m) => muscleSet.add(m)));

    days.push({
      day: d,
      title: themes[(d - 1) % themes.length],
      exercises: exList,
      totalReps,
      muscles: Array.from(muscleSet),
    });
  }
  return days;
}

const PLAN = build30DayPlan();

// ==================== STATE & STORAGE ====================
const STORAGE_KEY = 'burn30_progress_v1';
const FB_KEY = 'burn30_firebase_cfg_v1';

let progress = loadProgress();
let selectedDay = Math.min(30, getNextDay());
let db = null;

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore */ }
  return { completedDays: {}, totalReps: 0 };
}

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  if (db) {
    db.collection('burn30_users').doc('default_user').set({
      completedDays: progress.completedDays,
      totalReps: progress.totalReps,
      updatedAt: new Date().toISOString(),
    }).catch(() => {});
  }
}

function getNextDay() {
  for (let d = 1; d <= 30; d++) {
    if (!progress.completedDays[d]) return d;
  }
  return 30;
}

function tryInitFirebase() {
  const badge = document.getElementById('sync-status');
  try {
    const cfgRaw = localStorage.getItem(FB_KEY);
    if (!cfgRaw || typeof firebase === 'undefined') {
      badge.textContent = '💾 Local Save';
      return;
    }
    const cfg = JSON.parse(cfgRaw);
    if (!cfg.apiKey || !cfg.projectId) {
      badge.textContent = '💾 Local Save';
      return;
    }
    if (!firebase.apps.length) {
      firebase.initializeApp(cfg);
    }
    db = firebase.firestore();
    badge.textContent = '🔥 Firebase Connected';
    db.collection('burn30_users').doc('default_user').get().then((snap) => {
      if (snap.exists) {
        const remote = snap.data();
        if (remote && remote.totalReps > progress.totalReps) {
          progress = {
            completedDays: remote.completedDays || {},
            totalReps: remote.totalReps || 0,
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
          renderHome();
        }
      }
    }).catch(() => {});
  } catch (e) {
    badge.textContent = '💾 Local Save';
  }
}

// ==================== WEB AUDIO BEAT ENGINE ====================
let audioCtx = null;
let soundEnabled = true;

function playTone(freq = 220, duration = 0.08, type = 'triangle', gainVal = 0.14) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) { /* ignore */ }
}

// ==================== ANATOMICAL CHARACTER SVGs ====================
function getCharacterSVG(exId, isDown) {
  const sweat = `
    <g class="sweat-drop" fill="#4ce0ff" stroke="#0b1d33" stroke-width="1.5">
      <path d="M278 62 q-5 9 0 13 q5 -4 0 -13 z" />
    </g>
    <g class="sweat-drop d2" fill="#4ce0ff" stroke="#0b1d33" stroke-width="1.5">
      <path d="M312 80 q-5 9 0 13 q5 -4 0 -13 z" />
    </g>
    <g class="sweat-drop d3" fill="#4ce0ff" stroke="#0b1d33" stroke-width="1.5">
      <path d="M262 88 q-4 8 0 11 q4 -3 0 -11 z" />
    </g>
  `;

  if (exId === 'pushup') {
    const dropY = isDown ? 26 : 0;
    const armBent = isDown ? 'M252 106 L232 132 L262 138' : 'M252 96 L252 136';
    return `
      <svg viewBox="0 0 380 200">
        <!-- Shadow on mat -->
        <ellipse cx="185" cy="148" rx="135" ry="18" fill="rgba(0,0,0,0.45)" />
        <g class="anim-body" style="transform: translateY(${dropY}px)">
          <!-- Legs -->
          <path d="M46 112 Q105 98 168 94 L168 118 Q105 124 48 128 Z" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
          <path d="M72 106 Q102 100 132 100" fill="none" stroke="#cfd6ef" stroke-width="2" />
          <!-- Shoes / Feet -->
          <path d="M36 108 Q44 96 54 108 L52 130 Q36 132 36 108 Z" fill="#e9ecf8" stroke="#181b2e" stroke-width="3" />
          <!-- Torso -->
          <path d="M162 90 Q218 82 268 90 L264 118 Q210 124 162 118 Z" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
          <!-- Active Core / Chest / Shoulder muscles (glowing orange-red!) -->
          <path class="muscle-active" d="M180 108 Q214 104 242 108 Q218 119 182 117 Z" />
          <path class="muscle-active" d="M222 90 Q248 86 266 94 L256 108 Q232 104 222 90 Z" />
          <path class="muscle-active" d="M244 88 Q266 84 274 98 L254 104 Z" />
          <!-- Scarf / Headband ribbon -->
          <path d="M250 74 Q228 60 212 72 Q226 84 248 82 Z" fill="#d82032" stroke="#181b2e" stroke-width="2.5" />
          <!-- Head -->
          <circle cx="282" cy="96" r="24" fill="#f7f8ff" stroke="#181b2e" stroke-width="3" />
          <!-- Red headband -->
          <path d="M259 86 Q282 72 304 88 L302 96 Q282 82 260 94 Z" fill="#e22334" stroke="#181b2e" stroke-width="2.5" />
          <!-- Strained face -->
          <path d="M286 98 L294 102 L286 106" fill="none" stroke="#181b2e" stroke-width="2.8" stroke-linecap="round" />
          <path d="M298 96 L293 102" fill="none" stroke="#181b2e" stroke-width="2.5" stroke-linecap="round" />
          <rect x="282" y="109" width="12" height="6" rx="2" fill="#181b2e" />
          <!-- Arm (bent on DOWN) -->
          <path d="${armBent}" fill="none" stroke="#f3f5ff" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" />
          <path d="${armBent}" fill="none" stroke="#181b2e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          <ellipse cx="268" cy="140" rx="14" ry="7" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
          ${isDown ? sweat : ''}
        </g>
      </svg>
    `;
  }

  if (exId === 'squat') {
    const dropY = isDown ? 28 : 0;
    return `
      <svg viewBox="0 0 380 210">
        <ellipse cx="190" cy="176" rx="70" ry="14" fill="rgba(0,0,0,0.45)" />
        <!-- Lower legs fixed -->
        <rect x="150" y="132" width="22" height="44" rx="10" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
        <rect x="208" y="132" width="22" height="44" rx="10" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
        <g class="anim-body" style="transform: translateY(${dropY}px)">
          <!-- Thighs (active quads!) -->
          <path d="M148 102 L176 102 L170 138 L142 138 Z" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
          <path d="M204 102 L232 102 L238 138 L210 138 Z" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
          <ellipse class="muscle-active" cx="158" cy="120" rx="8" ry="15" />
          <ellipse class="muscle-active" cx="222" cy="120" rx="8" ry="15" />
          <!-- Torso -->
          <rect x="158" y="54" width="64" height="54" rx="18" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
          <ellipse class="muscle-active" cx="190" cy="96" rx="22" ry="9" />
          <!-- Arms forward for balance -->
          <path d="M162 66 L124 84" stroke="#f3f5ff" stroke-width="14" stroke-linecap="round" />
          <path d="M218 66 L256 84" stroke="#f3f5ff" stroke-width="14" stroke-linecap="round" />
          <!-- Head + headband -->
          <circle cx="190" cy="34" r="22" fill="#f7f8ff" stroke="#181b2e" stroke-width="3" />
          <rect x="168" y="21" width="44" height="9" rx="4" fill="#e22334" stroke="#181b2e" stroke-width="2" />
          <circle cx="182" cy="38" r="2.8" fill="#181b2e" />
          <circle cx="198" cy="38" r="2.8" fill="#181b2e" />
          <path d="M182 47 Q190 52 198 47" fill="none" stroke="#181b2e" stroke-width="2.5" stroke-linecap="round" />
          ${isDown ? sweat : ''}
        </g>
      </svg>
    `;
  }

  if (exId === 'jack') {
    const up = isDown; // pulse wide on active beat
    const armY = up ? 16 : 92;
    const legSpread = up ? 48 : 20;
    const jumpY = up ? -18 : 0;
    return `
      <svg viewBox="0 0 380 210">
        <ellipse cx="190" cy="180" rx="${up ? 82 : 54}" ry="12" fill="rgba(0,0,0,0.42)" />
        <g class="anim-body" style="transform: translateY(${jumpY}px)">
          <!-- Legs -->
          <path d="M174 116 L${190 - legSpread} 174" stroke="#f3f5ff" stroke-width="18" stroke-linecap="round" />
          <path d="M206 116 L${190 + legSpread} 174" stroke="#f3f5ff" stroke-width="18" stroke-linecap="round" />
          <ellipse class="muscle-active" cx="${182 - legSpread * 0.4}" cy="150" rx="6" ry="14" />
          <ellipse class="muscle-active" cx="${198 + legSpread * 0.4}" cy="150" rx="6" ry="14" />
          <!-- Arms -->
          <path d="M164 68 L${up ? 120 : 136} ${armY}" stroke="#f3f5ff" stroke-width="14" stroke-linecap="round" />
          <path d="M216 68 L${up ? 260 : 244} ${armY}" stroke="#f3f5ff" stroke-width="14" stroke-linecap="round" />
          <!-- Torso -->
          <rect x="160" y="54" width="60" height="66" rx="18" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
          <ellipse class="muscle-active" cx="190" cy="74" rx="20" ry="10" />
          <ellipse class="muscle-active" cx="190" cy="98" rx="14" ry="10" />
          <!-- Head -->
          <circle cx="190" cy="34" r="21" fill="#f7f8ff" stroke="#181b2e" stroke-width="3" />
          <rect x="169" y="21" width="42" height="9" rx="4" fill="#e22334" stroke="#181b2e" stroke-width="2" />
          <circle cx="182" cy="37" r="2.6" fill="#181b2e" />
          <circle cx="198" cy="37" r="2.6" fill="#181b2e" />
          <path d="M181 46 Q190 52 199 46" fill="none" stroke="#181b2e" stroke-width="2.5" stroke-linecap="round" />
          ${up ? sweat : ''}
        </g>
      </svg>
    `;
  }

  if (exId === 'crunch') {
    const rot = isDown ? -26 : -4;
    return `
      <svg viewBox="0 0 380 200">
        <ellipse cx="190" cy="156" rx="125" ry="16" fill="rgba(0,0,0,0.45)" />
        <!-- Bent knees / legs fixed -->
        <path d="M170 132 L118 82 L68 136" fill="none" stroke="#f3f5ff" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M170 132 L118 82 L68 136" fill="none" stroke="#181b2e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        <!-- Upper body curling -->
        <g class="anim-body" style="transform-origin: 175px 134px; transform: rotate(${rot}deg)">
          <rect x="168" y="106" width="96" height="32" rx="14" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
          <ellipse class="muscle-active" cx="206" cy="116" rx="22" ry="9" />
          <circle cx="282" cy="114" r="22" fill="#f7f8ff" stroke="#181b2e" stroke-width="3" />
          <rect x="261" y="96" width="42" height="8" rx="4" fill="#e22334" stroke="#181b2e" stroke-width="2" />
          <path d="M250 112 L272 98" stroke="#f3f5ff" stroke-width="12" stroke-linecap="round" />
          ${isDown ? sweat : ''}
        </g>
      </svg>
    `;
  }

  // Lunge
  const dropY = isDown ? 24 : 0;
  return `
    <svg viewBox="0 0 380 210">
      <ellipse cx="190" cy="176" rx="92" ry="14" fill="rgba(0,0,0,0.45)" />
      <!-- Back leg -->
      <path d="M174 114 L126 ${isDown ? 164 : 148} L94 174" fill="none" stroke="#f3f5ff" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" />
      <g class="anim-body" style="transform: translateY(${dropY}px)">
        <!-- Front leg -->
        <path d="M196 106 L252 108 L256 154" fill="none" stroke="#f3f5ff" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" />
        <ellipse class="muscle-active" cx="228" cy="108" rx="18" ry="8" />
        <ellipse class="muscle-active" cx="150" cy="126" rx="14" ry="8" />
        <!-- Torso -->
        <rect x="164" y="48" width="48" height="62" rx="16" fill="#f3f5ff" stroke="#181b2e" stroke-width="3" />
        <!-- Head -->
        <circle cx="188" cy="28" r="21" fill="#f7f8ff" stroke="#181b2e" stroke-width="3" />
        <rect x="167" y="16" width="42" height="8" rx="4" fill="#e22334" stroke="#181b2e" stroke-width="2" />
        <circle cx="181" cy="31" r="2.5" fill="#181b2e" />
        <circle cx="195" cy="31" r="2.5" fill="#181b2e" />
        ${isDown ? sweat : ''}
      </g>
    </svg>
  `;
}

// ==================== HOME RENDERING ====================
function renderHome() {
  const dayData = PLAN[selectedDay - 1];
  const completedCount = Object.keys(progress.completedDays).length;

  document.getElementById('stat-day').textContent = `${selectedDay}/30`;
  document.getElementById('stat-completed').textContent = `${completedCount}`;
  document.getElementById('stat-reps').textContent = `${progress.totalReps}`;

  document.getElementById('today-pill').textContent = `DAY ${dayData.day}`;
  document.getElementById('today-title').textContent = dayData.title;
  document.getElementById('today-subtitle').textContent = dayData.exercises
    .map((e) => EXERCISES[e.id].name)
    .join(' · ');
  document.getElementById('today-target-total').textContent = dayData.totalReps;

  const listEl = document.getElementById('today-exercises');
  listEl.innerHTML = dayData.exercises
    .map((item) => {
      const ex = EXERCISES[item.id];
      return `
        <div class="ex-row">
          <div class="ex-row-left">
            <span class="ex-dot"></span>
            <div>
              <div class="ex-row-name">${ex.siName}</div>
              <div class="ex-row-muscle">${ex.muscles}</div>
            </div>
          </div>
          <div class="ex-row-reps">${item.reps}</div>
        </div>
      `;
    })
    .join('');

  document.getElementById('today-muscle-tags').innerHTML = dayData.muscles
    .map((m) => `<span class="muscle-tag">${m}</span>`)
    .join('');

  const gridEl = document.getElementById('days-grid');
  gridEl.innerHTML = PLAN.map((d) => {
    const isDone = Boolean(progress.completedDays[d.day]);
    const isSel = d.day === selectedDay;
    return `
      <button class="day-tile ${isDone ? 'done' : ''} ${isSel ? 'selected' : ''}" data-day="${d.day}" type="button">
        ${isDone ? '<span class="d-check">✅</span>' : ''}
        <span class="d-num">${d.day}</span>
        <span class="d-sub">${d.totalReps}</span>
      </button>
    `;
  }).join('');

  gridEl.querySelectorAll('.day-tile').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedDay = Number(btn.dataset.day);
      renderHome();
    });
  });

  document.getElementById('start-day-btn').innerHTML = progress.completedDays[selectedDay]
    ? `<span>🔁 Repeat Day ${selectedDay}</span>`
    : `<span>🔥 Start Day ${selectedDay}</span>`;
}

// ==================== WORKOUT & RHYTHM ENGINE ====================
let activeDay = null;
let exIndex = 0;
let currentRep = 0;
let dayDoneReps = 0;
let isPaused = false;
let rafId = null;
let notes = [];
let lastSpawnTime = 0;
let charPoseDown = false;
let lastEqUpdate = 0;

function buildEqualizer() {
  const eq = document.getElementById('equalizer');
  eq.innerHTML = '';
  for (let i = 0; i < 32; i++) {
    const bar = document.createElement('div');
    bar.className = 'eq-bar';
    eq.appendChild(bar);
  }
}

function getCurrentExercise() {
  const entry = activeDay.exercises[exIndex];
  return { ...EXERCISES[entry.id], targetReps: entry.reps };
}

function startWorkout(dayNum) {
  activeDay = PLAN[dayNum - 1];
  exIndex = 0;
  currentRep = 0;
  dayDoneReps = 0;
  isPaused = false;
  notes = [];
  lastSpawnTime = 0;
  charPoseDown = false;

  document.getElementById('home-view').classList.remove('active');
  document.getElementById('workout-view').classList.add('active');
  document.getElementById('pause-btn').textContent = '⏸ Pause';

  renderWorkoutHUD();
  if (rafId) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(gameLoop);
}

function renderWorkoutHUD() {
  const ex = getCurrentExercise();
  document.getElementById('workout-day-label').textContent = `DAY ${activeDay.day}`;
  document.getElementById('workout-ex-name').textContent = ex.name;
  document.getElementById('reps-counter').textContent = `${currentRep}/${ex.targetReps}`;
  document.getElementById('active-muscle-label').textContent = ex.muscles;

  const pct = Math.min(100, Math.round((dayDoneReps / activeDay.totalReps) * 100));
  document.getElementById('burn-fill').style.width = `${pct}%`;
  document.getElementById('burn-pct').textContent = `${pct}%`;

  const pillsEl = document.getElementById('ex-progress-pills');
  pillsEl.innerHTML = activeDay.exercises
    .map((_, idx) => {
      const cls = idx < exIndex ? 'done' : idx === exIndex ? 'active' : '';
      return `<div class="ex-prog-dot ${cls}"></div>`;
    })
    .join('');
}

function pulseLaneButton(lane) {
  const btn = document.getElementById(`btn-${lane}`);
  if (!btn) return;
  btn.classList.add('hit');
  setTimeout(() => btn.classList.remove('hit'), 160);
}

function triggerRep(lane = 'down') {
  if (!activeDay || isPaused) return;
  const ex = getCurrentExercise();
  pulseLaneButton(lane);
  playTone(lane === 'left' ? 280 : lane === 'right' ? 360 : 220, 0.09, 'triangle', 0.16);

  currentRep += 1;
  dayDoneReps += 1;
  renderWorkoutHUD();

  if (currentRep >= ex.targetReps) {
    advanceExercise();
  }
}

function advanceExercise() {
  playTone(520, 0.16, 'sine', 0.18);
  notes = [];
  document.getElementById('notes-layer').innerHTML = '';

  if (exIndex + 1 < activeDay.exercises.length) {
    exIndex += 1;
    currentRep = 0;
    lastSpawnTime = 0;
    renderWorkoutHUD();
  } else {
    finishDay();
  }
}

function finishDay() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  const dayNum = activeDay.day;
  const kcal = Math.round(activeDay.totalReps * 0.42);
  progress.completedDays[dayNum] = {
    reps: activeDay.totalReps,
    kcal,
    completedAt: new Date().toISOString(),
  };
  progress.totalReps += activeDay.totalReps;
  saveProgress();

  document.getElementById('complete-title').textContent = `Day ${dayNum} Complete!`;
  document.getElementById('complete-desc').textContent = `Awesome work! You crushed all ${activeDay.totalReps} reps today!`;
  document.getElementById('cmp-reps').textContent = activeDay.totalReps;
  document.getElementById('cmp-kcal').textContent = kcal;
  document.getElementById('cmp-next').textContent = dayNum < 30 ? `Day ${dayNum + 1}` : 'DONE!';
  document.getElementById('complete-modal').classList.remove('hidden');

  playTone(440, 0.12, 'sine', 0.16);
  setTimeout(() => playTone(554, 0.12, 'sine', 0.16), 120);
  setTimeout(() => playTone(660, 0.25, 'sine', 0.18), 240);
}

function stopWorkoutToHome() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  activeDay = null;
  document.getElementById('workout-view').classList.remove('active');
  document.getElementById('home-view').classList.add('active');
  selectedDay = getNextDay();
  renderHome();
}

function laneX(lane, p) {
  // Perspective horizontal mapping matching track SVG
  const topMap = { left: 45, down: 50, right: 55 };
  const botMap = { left: 20, down: 50, right: 80 };
  return topMap[lane] + (botMap[lane] - topMap[lane]) * p;
}

function gameLoop(ts) {
  if (!activeDay) return;
  const ex = getCurrentExercise();

  if (!isPaused) {
    if (!lastSpawnTime) lastSpawnTime = ts;
    if (ts - lastSpawnTime >= ex.beatMs) {
      const patternIdx = (currentRep + notes.length) % ex.lanePattern.length;
      const lane = ex.lanePattern[patternIdx];
      notes.push({
        id: Math.random(),
        lane,
        startTime: ts,
        travelMs: 2100,
        hit: false,
      });
      lastSpawnTime = ts;
    }

    // Update equalizer bars
    if (ts - lastEqUpdate > 140) {
      document.querySelectorAll('.eq-bar').forEach((bar) => {
        bar.style.height = `${12 + Math.random() * 82}%`;
      });
      lastEqUpdate = ts;
    }

    // Update scrolling notes
    const layer = document.getElementById('notes-layer');
    const alive = [];
    let html = '';

    for (const n of notes) {
      const elapsed = ts - n.startTime;
      const p = elapsed / n.travelMs; // 0 (horizon) -> 1 (target buttons)
      if (p >= 1 && !n.hit) {
        n.hit = true;
        triggerRep(n.lane);
        continue;
      }
      if (p < 1.05 && !n.hit) {
        alive.push(n);
        const topPct = 6 + p * 82;
        const leftPct = laneX(n.lane, p);
        const w = 18 + p * 76;
        const h = 7 + p * 26;
        const fs = 5 + p * 7;
        const label = n.lane.toUpperCase();
        html += `<div class="note-pill ${n.lane}" style="top:${topPct}%;left:${leftPct}%;width:${w}px;height:${h}px;font-size:${fs}px;opacity:${Math.min(1, p * 2.2)}">${p > 0.25 ? label : ''}</div>`;
      }
    }
    notes = alive;
    layer.innerHTML = html;
  }

  rafId = requestAnimationFrame(gameLoop);
}

// ==================== WIRE UP EVENTS ====================
document.addEventListener('DOMContentLoaded', () => {
  buildEqualizer();
  tryInitFirebase();
  renderHome();

  document.getElementById('start-day-btn').addEventListener('click', () => startWorkout(selectedDay));
  document.getElementById('back-home-btn').addEventListener('click', stopWorkoutToHome);
  document.getElementById('complete-home-btn').addEventListener('click', () => {
    document.getElementById('complete-modal').classList.add('hidden');
    stopWorkoutToHome();
  });

  ['left', 'down', 'right'].forEach((lane) => {
    document.getElementById(`btn-${lane}`).addEventListener('click', () => triggerRep(lane));
  });

  document.getElementById('pause-btn').addEventListener('click', () => {
    isPaused = !isPaused;
    document.getElementById('pause-btn').textContent = isPaused ? '▶ Resume' : '⏸ Pause';
  });

  document.getElementById('sound-toggle-btn').addEventListener('click', (e) => {
    soundEnabled = !soundEnabled;
    e.currentTarget.textContent = soundEnabled ? '🔊 Beat' : '🔇 Muted';
  });

  document.getElementById('next-ex-btn').addEventListener('click', () => {
    if (!activeDay) return;
    const ex = getCurrentExercise();
    dayDoneReps += Math.max(0, ex.targetReps - currentRep);
    advanceExercise();
  });

  // Settings / Firebase modal
  const settingsModal = document.getElementById('settings-modal');
  document.getElementById('settings-btn').addEventListener('click', () => {
    document.getElementById('firebase-config-input').value = localStorage.getItem(FB_KEY) || '';
    settingsModal.classList.remove('hidden');
  });
  document.getElementById('close-settings-btn').addEventListener('click', () => {
    settingsModal.classList.add('hidden');
  });
  document.getElementById('save-firebase-btn').addEventListener('click', () => {
    const val = document.getElementById('firebase-config-input').value.trim();
    if (!val) {
      localStorage.removeItem(FB_KEY);
      db = null;
      document.getElementById('sync-status').textContent = '💾 Local Save';
      settingsModal.classList.add('hidden');
      return;
    }
    try {
      JSON.parse(val);
      localStorage.setItem(FB_KEY, val);
      tryInitFirebase();
      settingsModal.classList.add('hidden');
    } catch (e) {
      alert('Please enter a valid Firebase Config JSON.');
    }
  });
  document.getElementById('reset-progress-btn').addEventListener('click', () => {
    if (confirm('Reset all 30-day progress?')) {
      progress = { completedDays: {}, totalReps: 0 };
      localStorage.removeItem(STORAGE_KEY);
      selectedDay = 1;
      renderHome();
      settingsModal.classList.add('hidden');
    }
  });
});
