const SKINS = [
  { id: 'pk', name: 'Flag: Green Star', type: 'flag', c1: '#01411C', c2: '#FFFFFF', glyph: '★' },
  { id: 'crimson', name: 'Flag: Crimson', type: 'flag', c1: '#b91c1c', c2: '#fde047', glyph: '◆' },
  { id: 'ajrak', name: 'Flag: Ajrak', type: 'flag', c1: '#1d4ed8', c2: '#ef4444', glyph: '❖' },
  { id: 'lion', name: 'Lion (شينھن)', type: 'royal', c1: '#d97706', c2: '#fef3c7', glyph: '🦁' },
  { id: 'goat', name: 'Goat (ٻڪري)', type: 'royal', c1: '#64748b', c2: '#f8fafc', glyph: '🐐' },
  { id: 'queen', name: 'Queen (راڻي)', type: 'royal', c1: '#db2777', c2: '#fce7f3', glyph: '♛' },
  { id: 'king', name: 'King (بادشاھ)', type: 'royal', c1: '#eab308', c2: '#1e1b4b', glyph: '♚' },
  { id: 'eagle', name: 'Eagle (عقاب)', type: 'royal', c1: '#0f766e', c2: '#ccfbf1', glyph: '🦅' },
  { id: 'horse', name: 'Horse (گھوڙو)', type: 'royal', c1: '#4338ca', c2: '#e0e7ff', glyph: '🐎' }
];

const THEMES = {
  sindh: { bg: '#070b1a', line: '#f5b942', water: '#4dd0e1', op: 0.28 },
  fire: { bg: '#180707', line: '#ff7b29', water: '#ffd166', op: 0.12 },
  gold: { bg: '#131007', line: '#facc15', water: '#fef08a', op: 0.16 },
  neon: { bg: '#050b18', line: '#38bdf8', water: '#e879f9', op: 0.14 },
  indus: { bg: '#041322', line: '#22d3ee', water: '#a5f3fc', op: 0.20 },
  thar: { bg: '#1f0d14', line: '#fb923c', water: '#fde68a', op: 0.22 }
};

const EDGES = [
  [0,1],[0,2],[0,3],
  [1,4],[4,7],
  [3,6],[6,9],
  [2,5],[5,8],
  [1,2],[2,3],
  [4,5],[5,6],
  [7,8],[8,9]
];
const ALL_NODES = [
  { x: 200, y: 42 },
  { x: 158, y: 125 },
  { x: 200, y: 125 },
  { x: 242, y: 125 },
  { x: 116, y: 215 },
  { x: 200, y: 215 },
  { x: 284, y: 215 },
  { x: 74,  y: 325 },
  { x: 200, y: 325 },
  { x: 326, y: 325 }
];
const JUMPS = [
  [0,1,4],[0,3,6],[0,2,5],[2,5,8],
  [1,2,3],[4,5,6],[7,8,9],
  [4,1,0],[6,3,0],[5,2,0],[8,5,2],
  [3,2,1],[6,5,4],[9,8,7]
];

const store = JSON.parse(localStorage.getItem('nineDotStore_v1') || '{}');
const state = {
  user: store.user || null,
  level: store.level || 1,
  wins: store.wins || 0,
  p1Skin: store.p1Skin || 'pk',
  p2Skin: store.p2Skin || 'lion',
  theme: store.theme || 'sindh',
  mode: 'bot',
  sound: true,
  board: Array(10).fill(0),
  turn: 1,
  toPlace: { 1: 4, 2: 4 },
  selected: null,
  winner: 0,
  history: [],
  chat: store.chat || [{ name: 'System', text: 'Welcome to 9Dot! Place 4 pieces each, then slide or jump to capture.' }]
};

function persist() {
  localStorage.setItem('nineDotStore_v1', JSON.stringify({
    user: state.user, level: state.level, wins: state.wins,
    p1Skin: state.p1Skin, p2Skin: state.p2Skin, theme: state.theme, chat: state.chat
  }));
}

let audioCtx;
function ensureAudio() {
  if (!state.sound) return null;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}
function playTone(freq, dur = 0.12, type = 'triangle', delay = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
  gain.gain.setValueAtTime(0.08, ctx.currentTime + delay);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(ctx.currentTime + delay); osc.stop(ctx.currentTime + delay + dur);
}
function playCaptureLaugh() {
  [520, 440, 560, 410].forEach((f, i) => playTone(f, 0.09, 'sawtooth', i * 0.08));
}
function playWinFanfare() {
  [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.22, 'triangle', i * 0.12));
}

const fireCanvas = document.getElementById('fireCanvas');
const fctx = fireCanvas.getContext('2d');
const sparks = Array.from({ length: 48 }, () => ({
  x: Math.random(), y: 0.85 + Math.random() * 0.15,
  r: 2 + Math.random() * 4, vy: 0.002 + Math.random() * 0.004, a: Math.random()
}));
function tickFire() {
  const w = fireCanvas.width = fireCanvas.clientWidth;
  const h = fireCanvas.height = fireCanvas.clientHeight;
  fctx.clearRect(0, 0, w, h);
  for (const s of sparks) {
    s.y -= s.vy; s.a -= 0.006;
    if (s.y < 0.55 || s.a <= 0) { s.x = Math.random(); s.y = 0.99; s.a = 0.9; }
    const grad = fctx.createRadialGradient(s.x*w, s.y*h, 0, s.x*w, s.y*h, s.r*3);
    grad.addColorStop(0, `rgba(255,210,90,${s.a})`);
    grad.addColorStop(1, 'rgba(255,70,20,0)');
    fctx.fillStyle = grad;
    fctx.beginPath(); fctx.arc(s.x*w, s.y*h, s.r*3, 0, Math.PI*2); fctx.fill();
  }
  requestAnimationFrame(tickFire);
}
tickFire();

function neighborsOf(i) {
  const res = [];
  for (const [a, b] of EDGES) {
    if (a === i) res.push(b);
    if (b === i) res.push(a);
  }
  return res;
}
function validTargets(from) {
  if (state.board[from] !== state.turn) return [];
  const targets = new Set();
  for (const [a, m, b] of JUMPS) {
    if (a === from && state.board[m] === (state.turn === 1 ? 2 : 1) && state.board[b] === 0) targets.add(b);
  }
  if (targets.size === 0) {
    for (const n of neighborsOf(from)) if (state.board[n] === 0) targets.add(n);
  }
  return [...targets];
}
function saveUndo() {
  state.history.push({
    board: [...state.board], turn: state.turn,
    toPlace: { ...state.toPlace }, selected: state.selected, winner: state.winner
  });
}
function checkWinner() {
  const p1 = state.board.filter(x => x === 1).length + state.toPlace[1];
  const p2 = state.board.filter(x => x === 2).length + state.toPlace[2];
  if (state.toPlace[1] === 0 && state.toPlace[2] === 0) {
    if (p1 === 0) return 2;
    if (p2 === 0) return 1;
  }
  return 0;
}
window.handleNodeClick = function(i) {
  if (state.winner) return;
  const placing = state.toPlace[state.turn] > 0;
  if (placing) {
    if (state.board[i] !== 0) return;
    saveUndo();
    state.board[i] = state.turn;
    state.toPlace[state.turn]--;
    playTone(440, 0.08);
    state.turn = state.turn === 1 ? 2 : 1;
  } else {
    if (state.selected === null) {
      if (state.board[i] === state.turn) { state.selected = i; playTone(560, 0.06); }
    } else if (state.selected === i) {
      state.selected = null;
    } else {
      const targets = validTargets(state.selected);
      if (targets.includes(i)) {
        saveUndo();
        const from = state.selected;
        state.board[i] = state.turn;
        state.board[from] = 0;
        for (const [a, m, b] of JUMPS) {
          if (a === from && b === i && state.board[m] === (state.turn === 1 ? 2 : 1)) {
            state.board[m] = 0;
            playCaptureLaugh();
          }
        }
        playTone(620, 0.09);
        state.selected = null;
        state.turn = state.turn === 1 ? 2 : 1;
      } else if (state.board[i] === state.turn) {
        state.selected = i;
      }
    }
  }
  const w = checkWinner();
  if (w) {
    state.winner = w;
    if (w === 1) { state.wins++; state.level++; playWinFanfare(); }
    persist();
    openModal(`<h2>Congratulations!</h2><p>Player ${w} wins! Unlocked new gift aura &amp; level progress saved.</p><button class="primary" onclick="closeModal(); restartGame();">Play Again</button>`);
  }
  render();
  if (!state.winner && state.mode === 'bot' && state.turn === 2) setTimeout(botMove, 450);
};
function botMove() {
  if (state.toPlace[2] > 0) {
    const empty = state.board.map((v, i) => v === 0 ? i : -1).filter(i => i >= 0);
    if (empty.length) window.handleNodeClick(empty[Math.floor(Math.random() * empty.length)]);
    return;
  }
  const pieces = state.board.map((v, i) => v === 2 ? i : -1).filter(i => i >= 0);
  for (const p of pieces) {
    const t = validTargets(p);
    if (t.length) { state.selected = p; window.handleNodeClick(t[0]); return; }
  }
}
function render() {
  const t = THEMES[state.theme] || THEMES.sindh;
  document.documentElement.style.setProperty('--bg', t.bg);
  document.documentElement.style.setProperty('--line', t.line);
  document.documentElement.style.setProperty('--water', t.water);
  document.querySelector('.sindh-bg').style.opacity = t.op;

  const linesG = document.getElementById('linesGroup');
  const waterG = document.getElementById('waterGroup');
  const nodesG = document.getElementById('nodesGroup');
  const piecesG = document.getElementById('piecesGroup');
  linesG.innerHTML = waterG.innerHTML = nodesG.innerHTML = piecesG.innerHTML = '';

  for (const [a, b] of EDGES) {
    const p1 = ALL_NODES[a], p2 = ALL_NODES[b];
    linesG.innerHTML += `<line class="board-line" x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}"/>`;
    waterG.innerHTML += `<line class="water-line" x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}"/>`;
  }
  const targets = state.selected !== null ? validTargets(state.selected) : [];
  ALL_NODES.forEach((pt, i) => {
    const cls = state.selected === i ? 'node-selected' : targets.includes(i) ? 'node-valid' : 'node-ring';
    nodesG.innerHTML += `<circle class="node-hit ${cls}" cx="${pt.x}" cy="${pt.y}" r="18" onclick="handleNodeClick(${i})"/>`;
  });
  state.board.forEach((owner, i) => {
    if (!owner) return;
    const pt = ALL_NODES[i];
    const skin = SKINS.find(s => s.id === (owner === 1 ? state.p1Skin : state.p2Skin)) || SKINS[0];
    piecesG.innerHTML += `
      <g style="cursor:pointer" onclick="handleNodeClick(${i})">
        <circle cx="${pt.x}" cy="${pt.y}" r="22" fill="${skin.c1}" stroke="${skin.c2}" stroke-width="3"/>
        <text x="${pt.x}" y="${pt.y + 6}" text-anchor="middle" font-size="18" fill="${skin.c2}">${skin.glyph}</text>
      </g>`;
  });

  const placing = state.toPlace[state.turn] > 0;
  document.getElementById('statusPill').textContent = placing ? 'Phase: Place (4 each)' : 'Phase: Move & Jump';
  document.getElementById('turnPill').textContent = `Turn: ${state.turn === 1 ? (state.user || 'Player 1') : (state.mode === 'bot' ? 'Bot' : 'Player 2')}`;
  document.getElementById('levelPill').textContent = `Level ${state.level} • Wins: ${state.wins}`;
  document.getElementById('countsPill').textContent = `P1 left: ${state.toPlace[1]} | P2 left: ${state.toPlace[2]}`;
  document.getElementById('authBtn').textContent = state.user ? `Hi, ${state.user}` : 'Login / Register';
  document.getElementById('chatBox').innerHTML = state.chat.slice(-18).map(m => `<div class="chat-msg"><b>${m.name}:</b> ${m.text}</div>`).join('');
}
window.restartGame = function() {
  state.board = Array(10).fill(0); state.turn = 1; state.toPlace = { 1: 4, 2: 4 };
  state.selected = null; state.winner = 0; state.history = []; render();
};
function openModal(html) {
  document.getElementById('modalContent').innerHTML = html;
  document.getElementById('modalBackdrop').classList.add('open');
}
window.closeModal = function() { document.getElementById('modalBackdrop').classList.remove('open'); };
document.getElementById('modalBackdrop').addEventListener('click', e => { if (e.target.id === 'modalBackdrop') window.closeModal(); });

const s1 = document.getElementById('p1SkinSelect');
const s2 = document.getElementById('p2SkinSelect');
SKINS.forEach(sk => {
  s1.innerHTML += `<option value="${sk.id}">${sk.name}</option>`;
  s2.innerHTML += `<option value="${sk.id}">${sk.name}</option>`;
});
s1.value = state.p1Skin; s2.value = state.p2Skin;
document.getElementById('themeSelect').value = state.theme;

s1.onchange = e => { state.p1Skin = e.target.value; persist(); render(); };
s2.onchange = e => { state.p2Skin = e.target.value; persist(); render(); };
document.getElementById('themeSelect').onchange = e => { state.theme = e.target.value; persist(); render(); };
document.getElementById('modeSelect').onchange = e => { state.mode = e.target.value; window.restartGame(); };
document.getElementById('restartBtn').onclick = window.restartGame;
document.getElementById('undoBtn').onclick = () => {
  const prev = state.history.pop();
  if (!prev) return;
  Object.assign(state, prev);
  render();
};
document.getElementById('soundBtn').onclick = e => {
  state.sound = !state.sound;
  e.target.textContent = `Sound: ${state.sound ? 'ON' : 'OFF'}`;
};
document.getElementById('saveNowBtn').onclick = () => { persist(); openModal('<h2>Saved</h2><p>Your level, skins, and chat are saved locally.</p><button class="primary" onclick="closeModal()">OK</button>'); };
document.getElementById('chatSend').onclick = () => {
  const inp = document.getElementById('chatInput');
  if (!inp.value.trim()) return;
  state.chat.push({ name: state.user || 'Guest', text: inp.value.trim() });
  inp.value = '';
  persist(); render();
};
document.getElementById('authBtn').onclick = () => openModal(`
  <h2>Login / Register</h2>
  <input id="authName" placeholder="Enter player name" value="${state.user || ''}" style="margin-bottom:10px"/>
  <div class="row">
    <button class="primary" onclick="state.user=document.getElementById('authName').value.trim()||'Player';persist();closeModal();render();">Save Profile</button>
    <button onclick="state.user=null;persist();closeModal();render();">Logout</button>
  </div>
`);
document.getElementById('shareBtn').onclick = () => {
  const url ='https://sindhi686-max.github.io/9DoT_Game/';
  ';
  openModal(`<h2>Social &amp; Share</h2><p>Share 9Dot with friends:</p><p><b>${url}</b></p><div class="row"><button class="primary" onclick="navigator.clipboard?.writeText('${url}');closeModal()">Copy Link</button></div>`);
};
document.getElementById('backupLink').onclick = () => {
  const code = btoa(JSON.stringify({ level: state.level, wins: state.wins, p1Skin: state.p1Skin, p2Skin: state.p2Skin }));
  openModal(`<h2>Save Codes</h2><textarea id="codeArea" rows="3">${code}</textarea><div class="row" style="margin-top:8px"><button class="primary" onclick="try{const d=JSON.parse(atob(document.getElementById('codeArea').value));state.level=d.level||1;state.wins=d.wins||0;persist();closeModal();render();}catch(e){}">Import</button></div>`);
};
document.getElementById('privacyLink').onclick = () => openModal('<h2>Privacy Policy</h2><p>9Dot stores your profile, level progress, selected skins, and local chat inside your browser storage. No passwords are uploaded to external servers.</p><button class="primary" onclick="closeModal()">Close</button>');
document.getElementById('termsLink').onclick = () => openModal('<h2>Terms of Use</h2><p>Play fairly and keep community chat respectful. Game link: 9dotsindhi.netlify.app.</p><button class="primary" onclick="closeModal()">Close</button>');

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

render();
const settingsBtn = document.getElementById('settingsBtn');
const settingsPanel = document.querySelector('.settings-panel, .modes-themes-box');

if (settingsBtn && settingsPanel) {
  settingsBtn.addEventListener('click', () => {
    settingsPanel.classList.toggle('is-open');
  });
}
