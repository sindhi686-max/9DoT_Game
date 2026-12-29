(() => {
  const LIVE_URL = 'https://sindhi686-max.github.io/9DoT_Game/';
  const STORAGE_KEY = 'ndot_save_v1';

  // 9 nodes of the traditional triangular board (viewBox 0 0 400 380)
  const NODES = [
    { id: 0, x: 200, y: 48 },
    { id: 1, x: 145, y: 128 },
    { id: 2, x: 200, y: 128 },
    { id: 3, x: 255, y: 128 },
    { id: 4, x: 112, y: 215 },
    { id: 5, x: 200, y: 215 },
    { id: 6, x: 288, y: 215 },
    { id: 7, x: 75,  y: 315 },
    { id: 8, x: 200, y: 315 },
    { id: 9, x: 325, y: 315 }
  ];

  const EDGES = [
    [0, 1], [0, 2], [0, 3],
    [1, 2], [2, 3],
    [1, 4], [2, 5], [3, 6],
    [4, 5], [5, 6],
    [4, 7], [5, 8], [6, 9],
    [7, 8], [8, 9]
  ];

  const WATER_EDGES = [
    [1, 5], [5, 9], [3, 5], [5, 7]
  ];

  const THEMES = {
    sindh:  { bg: '#091126', line: '#f5b942', water: '#4dd8e1', accent: '#f5b942' },
    fire:   { bg: '#1b0b0c', line: '#ff5a36', water: '#ffb347', accent: '#ff5a36' },
    gold:   { bg: '#171206', line: '#ffd166', water: '#f4a261', accent: '#ffd166' },
    neon:   { bg: '#070b1a', line: '#00f5d4', water: '#ff2a85', accent: '#00f5d4' },
    indus:  { bg: '#061522', line: '#38bdf8', water: '#2dd4bf', accent: '#38bdf8' },
    thar:   { bg: '#1e100a', line: '#fb923c', water: '#fde047', accent: '#fb923c' }
  };

  const SKINS = [
    { id: 'flag', label: 'Flag: Green Star', p1: '#16a34a', p2: '#eab308' },
    { id: 'lion', label: '(شينهن) Lion',      p1: '#f59e0b', p2: '#ef4444' },
    { id: 'ajrak',label: 'Ajrak Crimson',    p1: '#dc2626', p2: '#f8fafc' }
  ];

  const state = {
    board: Array(NODES.length).fill(0), // 0 empty, 1 P1, 2 P2
    turn: 1,
    placed: { 1: 0, 2: 0 },
    maxPieces: 4,
    selected: null,
    mode: 'bot',
    theme: 'sindh',
    p1Skin: 'flag',
    p2Skin: 'lion',
    sound: true,
    level: 1,
    wins: 0,
    history: []
  };

  const $ = (id) => document.getElementById(id);

  function cloneState() {
    return {
      board: [...state.board],
      turn: state.turn,
      placed: { ...state.placed },
      selected: state.selected
    };
  }

  function pushHistory() {
    state.history.push(cloneState());
    if (state.history.length > 30) state.history.shift();
  }

  function beep(freq = 520, duration = 0.08) {
    if (!state.sound) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.value = 0.06;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
      setTimeout(() => ctx.close(), 160);
    } catch (_) {}
  }

  function getNeighbors(id) {
    const list = [];
    for (const [a, b] of EDGES) {
      if (a === id) list.push(b);
      else if (b === id) list.push(a);
    }
    return list;
  }

  function checkWinner() {
    const lines = [
      [0, 1, 2], [0, 2, 3], [1, 2, 3],
      [4, 5, 6], [7, 8, 9],
      [0, 2, 5], [2, 5, 8],
      [1, 4, 7], [3, 6, 9]
    ];
    for (const [a, b, c] of lines) {
      const v = state.board[a];
      if (v && v === state.board[b] && v === state.board[c]) return v;
    }
    return 0;
  }

  function applyTheme() {
    const t = THEMES[state.theme] || THEMES.sindh;
    const root = document.documentElement;
    root.style.setProperty('--bg', t.bg);
    root.style.setProperty('--line', t.line);
    root.style.setProperty('--water', t.water);
    root.style.setProperty('--accent', t.accent);
    const arena = $('arena');
    if (arena) arena.style.background = t.bg;
  }

  function skinColor(player) {
    const skinId = player === 1 ? state.p1Skin : state.p2Skin;
    const found = SKINS.find((s) => s.id === skinId) || SKINS[0];
    return player === 1 ? found.p1 : found.p2;
  }

  function renderHud() {
    const totalPlaced = state.placed[1] + state.placed[2];
    const totalMax = state.maxPieces * 2;
    const phaseText = totalPlaced < totalMax ? 'Phase: Place (4 each)' : 'Phase: Move';
    if ($('statusFill')) $('statusFill').textContent = phaseText;
    if ($('turnPill')) $('turnPill').textContent = `Turn: ${state.mode === 'bot' && state.turn === 2 ? 'Bot' : 'Player ' + state.turn}`;
    if ($('levelPill')) $('levelPill').textContent = `Level ${state.level} • Wins: ${state.wins}`;
    if ($('countsPill')) {
      $('countsPill').textContent = `P1 left: ${Math.max(0, state.maxPieces - state.placed[1])} | P2 left: ${Math.max(0, state.maxPieces - state.placed[2])}`;
    }
    if ($('soundBtn')) $('soundBtn').textContent = `Sound: ${state.sound ? 'ON' : 'OFF'}`;
  }

  function renderBoard() {
    const linesGroup = $('linesGroup');
    const waterGroup = $('waterGroup');
    const nodesGroup = $('nodesGroup');
    const piecesGroup = $('piecesGroup');
    if (!linesGroup || !waterGroup || !nodesGroup || !piecesGroup) return;

    linesGroup.innerHTML = '';
    waterGroup.innerHTML = '';
    nodesGroup.innerHTML = '';
    piecesGroup.innerHTML = '';

    for (const [a, b] of EDGES) {
      const na = NODES[a], nb = NODES[b];
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', na.x); line.setAttribute('y1', na.y);
      line.setAttribute('x2', nb.x); line.setAttribute('y2', nb.y);
      line.setAttribute('class', 'board-line');
      linesGroup.appendChild(line);
    }

    for (const [a, b] of WATER_EDGES) {
      const na = NODES[a], nb = NODES[b];
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', na.x); line.setAttribute('y1', na.y);
      line.setAttribute('x2', nb.x); line.setAttribute('y2', nb.y);
      line.setAttribute('class', 'water-line');
      waterGroup.appendChild(line);
    }

    const validTargets = state.selected !== null
      ? getNeighbors(state.selected).filter((n) => state.board[n] === 0)
      : [];

    for (const n of NODES) {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', n.x);
      circle.setAttribute('cy', n.y);
      circle.setAttribute('r', 18);
      let cls = 'node-ring node-hit';
      if (state.selected === n.id) cls += ' node-selected';
      else if (validTargets.includes(n.id)) cls += ' node-valid';
      circle.setAttribute('class', cls);
      circle.addEventListener('click', () => handleNodeClick(n.id));
      nodesGroup.appendChild(circle);

      const owner = state.board[n.id];
      if (owner) {
        const piece = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        piece.setAttribute('cx', n.x);
        piece.setAttribute('cy', n.y);
        piece.setAttribute('r', 13);
        piece.setAttribute('fill', skinColor(owner));
        piece.setAttribute('stroke', '#070b14');
        piece.setAttribute('stroke-width', '2.5');
        piece.style.pointerEvents = 'none';
        piecesGroup.appendChild(piece);
      }
    }

    renderHud();
  }

  function finishTurn() {
    const winner = checkWinner();
    if (winner) {
      beep(780, 0.2);
      if (winner === 1) {
        state.wins += 1;
        state.level += 1;
      }
      alert(winner === 1 ? 'Player 1 Wins!' : (state.mode === 'bot' ? 'Bot Wins!' : 'Player 2 Wins!'));
      resetBoard(false);
      return;
    }

    state.turn = state.turn === 1 ? 2 : 1;
    state.selected = null;
    renderBoard();

    if (state.mode === 'bot' && state.turn === 2) {
      setTimeout(botMove, 380);
    }
  }

  function handleNodeClick(id) {
    if (state.mode === 'bot' && state.turn === 2) return;

    const totalPlaced = state.placed[1] + state.placed[2];
    const totalMax = state.maxPieces * 2;

    if (totalPlaced < totalMax) {
      if (state.board[id] !== 0) return;
      if (state.placed[state.turn] >= state.maxPieces) return;
      pushHistory();
      state.board[id] = state.turn;
      state.placed[state.turn] += 1;
      beep(540, 0.08);
      finishTurn();
      return;
    }

    if (state.selected === null) {
      if (state.board[id] === state.turn) {
        state.selected = id;
        beep(440, 0.06);
        renderBoard();
      }
      return;
    }

    if (state.selected === id) {
      state.selected = null;
      renderBoard();
      return;
    }

    if (state.board[id] === state.turn) {
      state.selected = id;
      renderBoard();
      return;
    }

    const canMove = getNeighbors(state.selected).includes(id) && state.board[id] === 0;
    if (!canMove) return;

    pushHistory();
    state.board[state.selected] = 0;
    state.board[id] = state.turn;
    beep(620, 0.08);
    finishTurn();
  }

  function botMove() {
    if (state.mode !== 'bot' || state.turn !== 2) return;
    const totalPlaced = state.placed[1] + state.placed[2];
    const totalMax = state.maxPieces * 2;

    if (totalPlaced < totalMax && state.placed[2] < state.maxPieces) {
      const empty = NODES.map((n) => n.id).filter((i) => state.board[i] === 0);
      if (!empty.length) return;
      const pick = empty[Math.floor(Math.random() * empty.length)];
      pushHistory();
      state.board[pick] = 2;
      state.placed[2] += 1;
      finishTurn();
      return;
    }

    const moves = [];
    for (let i = 0; i < NODES.length; i++) {
      if (state.board[i] === 2) {
        for (const nb of getNeighbors(i)) {
          if (state.board[nb] === 0) moves.push([i, nb]);
        }
      }
    }
    if (!moves.length) return;
    const [from, to] = moves[Math.floor(Math.random() * moves.length)];
    pushHistory();
    state.board[from] = 0;
    state.board[to] = 2;
    finishTurn();
  }

  function resetBoard(clearHistory = true) {
    state.board = Array(NODES.length).fill(0);
    state.turn = 1;
    state.placed = { 1: 0, 2: 0 };
    state.selected = null;
    if (clearHistory) state.history = [];
    renderBoard();
  }

  function populateSelects() {
    const p1 = $('p1SkinSelect');
    const p2 = $('p2SkinSelect');
    if (p1 && !p1.options.length) {
      SKINS.forEach((s) => p1.add(new Option(s.label, s.id)));
      p1.value = state.p1Skin;
    }
    if (p2 && !p2.options.length) {
      SKINS.forEach((s) => p2.add(new Option(s.label, s.id)));
      p2.value = state.p2Skin;
    }
    if ($('modeSelect')) $('modeSelect').value = state.mode;
    if ($('themeSelect')) $('themeSelect').value = state.theme;
  }

  function bindEvents() {
    const modal = $('settingsModal');
    $('settingsBtn')?.addEventListener('click', () => {
      modal?.classList.add('open');
      modal?.setAttribute('aria-hidden', 'false');
    });
    $('closeSettingsBtn')?.addEventListener('click', () => {
      modal?.classList.remove('open');
      modal?.setAttribute('aria-hidden', 'true');
    });

    $('undoBtn')?.addEventListener('click', () => {
      const prev = state.history.pop();
      if (!prev) return;
      state.board = prev.board;
      state.turn = prev.turn;
      state.placed = prev.placed;
      state.selected = prev.selected;
      renderBoard();
    });

    $('saveNowBtn')?.addEventListener('click', () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          board: state.board,
          turn: state.turn,
          placed: state.placed,
          level: state.level,
          wins: state.wins,
          theme: state.theme,
          mode: state.mode
        }));
        alert('Progress saved!');
      } catch (_) {}
    });

    $('restartBtn')?.addEventListener('click', () => resetBoard(true));
    $('soundBtn')?.addEventListener('click', () => {
      state.sound = !state.sound;
      renderHud();
    });

    $('modeSelect')?.addEventListener('change', (e) => {
      state.mode = e.target.value === '2p' || e.target.value === 'pvp' ? 'pvp' : 'bot';
      resetBoard(true);
    });

    $('themeSelect')?.addEventListener('change', (e) => {
      state.theme = e.target.value;
      applyTheme();
    });

    $('p1SkinSelect')?.addEventListener('change', (e) => {
      state.p1Skin = e.target.value;
      renderBoard();
    });

    $('p2SkinSelect')?.addEventListener('change', (e) => {
      state.p2Skin = e.target.value;
      renderBoard();
    });

    $('shareBtn')?.addEventListener('click', async () => {
      const data = { title: '9Dot', text: 'Play 9Dot with me!', url: LIVE_URL };
      if (navigator.share) {
        try { await navigator.share(data); return; } catch (_) {}
      }
      if (navigator.clipboard) {
        try { await navigator.clipboard.writeText(LIVE_URL); alert('Link copied!'); } catch (_) {}
      }
    });

    $('inviteFriendBtn')?.addEventListener('click', async () => {
      const roomId = Math.random().toString(36).slice(2, 7).toUpperCase();
      const inviteUrl = `${LIVE_URL}?mode=2p&room=${roomId}`;
      state.mode = 'pvp';
      if ($('modeSelect')) $('modeSelect').value = 'pvp';
      if ($('inviteStatus')) $('inviteStatus').textContent = `2P Ready • Room ${roomId}`;
      resetBoard(true);

      if (navigator.share) {
        try {
          await navigator.share({ title: '9Dot 2P Invite', text: `Room ${roomId}:`, url: inviteUrl });
          return;
        } catch (_) {}
      }
      if (navigator.clipboard) {
        try { await navigator.clipboard.writeText(inviteUrl); alert('2P Invite link copied!'); } catch (_) {}
      }
    });

    $('chatSend')?.addEventListener('click', () => {
      const input = $('chatInput');
      const box = $('chatBox');
      if (!input || !box) return;
      const text = input.value.trim();
      if (!text) return;
      const row = document.createElement('div');
      row.textContent = `You: ${text}`;
      box.appendChild(row);
      input.value = '';
      box.scrollTop = box.scrollHeight;
    });
  }

  function loadSaved() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (Array.isArray(d.board) && d.board.length === NODES.length) {
        state.board = d.board;
        state.turn = d.turn || 1;
        state.placed = d.placed || { 1: 0, 2: 0 };
        state.level = d.level || 1;
        state.wins = d.wins || 0;
        state.theme = d.theme || 'sindh';
        state.mode = d.mode || 'bot';
      }
    } catch (_) {}
  }

  window.addEventListener('DOMContentLoaded', () => {
    loadSaved();
    populateSelects();
    applyTheme();
    bindEvents();
    renderBoard();

    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === '2p') {
      state.mode = 'pvp';
      if ($('modeSelect')) $('modeSelect').value = 'pvp';
      const room = params.get('room');
      if (room && $('inviteStatus')) $('inviteStatus').textContent = `Joined Room ${room}`;
      renderHud();
    }
  });
})();
