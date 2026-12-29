(() => {
  const LIVE_URL = 'https://sindhi686-max.github.io/9DoT_Game/';
  const STORAGE_KEY = 'ndot_save_v1';
  const SETTINGS_KEY = 'ndot_settings_v1';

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
    sindh: { bg: '#091126', line: '#f5b942', water: '#4dd8e1', accent: '#f5b942' },
    fire:  { bg: '#1b0b0c', line: '#ff5a36', water: '#ffb347', accent: '#ff5a36' },
    gold:  { bg: '#171206', line: '#ffd166', water: '#f4a261', accent: '#ffd166' },
    neon:  { bg: '#070b1a', line: '#00f5d4', water: '#ff2a85', accent: '#00f5d4' },
    indus: { bg: '#061522', line: '#38bdf8', water: '#2dd4bf', accent: '#38bdf8' },
    thar:  { bg: '#1e100a', line: '#fb923c', water: '#fde047', accent: '#fb923c' }
  };

  const SKINS = [
    { id: 'baaz',  label: 'Baaz (باز)',         symbol: '🦅', p1: '#16a34a', p2: '#eab308' },
    { id: 'sher',  label: 'Sher (شينهن)',       symbol: '🦁', p1: '#f59e0b', p2: '#ef4444' },
    { id: 'bakri', label: 'Noori Bakri (ٻڪري)', symbol: '🐐', p1: '#dc2626', p2: '#f8fafc' },
    { id: 'mor',   label: 'Mor (مور)',           symbol: '🦚', p1: '#0e7490', p2: '#a855f7' }
  ];

  const state = {
    board: Array(NODES.length).fill(0),
    turn: 1,
    placed: { 1: 0, 2: 0 },
    maxPieces: 4,
    selected: null,
    mode: 'bot',
    theme: 'sindh',
    p1Skin: 'baaz',
    p2Skin: 'sher',
    sound: true,
    music: true,
    level: 1,
    wins: 0,
    history: []
  };

  const $ = (id) => document.getElementById(id);
  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCGNl5v_95vN2IO5cjvWgBtbeQFvLL9ng',
    authDomain: 'dot-online-7f13a.firebaseapp.com',
    databaseURL: 'https://dot-online-7f13a-default-rtdb.firebaseio.com',
    projectId: 'dot-online-7f13a',
    storageBucket: 'dot-online-7f13a.firebasestorage.app',
    messagingSenderId: '751699168343',
    appId: '1:751699168343:web:6801f2ee4a5e0b86066712'
  };
  let firebaseModulesPromise = null;
  let firebaseServices = null;
  let onlineRoomId = null;
  let onlinePlayer = null;
  let stopRoomListener = null;
  let stopChatListener = null;
  let lastOnlineWinner = 0;
  let audioContext = null;
  let musicTimer = null;
  let musicStep = 0;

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

  function getAudioContext() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      if (!audioContext) audioContext = new AudioContextClass();
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
      return audioContext;
    } catch (_) {
      return null;
    }
  }

  function playTone(ctx, freq, duration, volume, type = 'sine', endFreq = freq) {
    const start = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.02, duration / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.01);
  }

  function beep(freq = 520, duration = 0.08) {
    if (!state.sound) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      playTone(ctx, freq, duration, 0.24);
    } catch (_) {}
  }

  function playMoveSound() {
    if (!state.sound) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      playTone(ctx, 250, 0.11, 0.34, 'triangle', 105);
    } catch (_) {}
  }

  function playCaptureSound() {
    if (!state.sound) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      playTone(ctx, 180, 0.2, 0.42, 'triangle', 65);
      playTone(ctx, 460, 0.09, 0.2, 'square', 230);
    } catch (_) {}
  }

  function playMusicStep() {
    if (!state.music) {
      musicTimer = null;
      return;
    }
    const ctx = getAudioContext();
    if (!ctx) return;
    const notes = [392, 494, 587, 494, 440, 523, 659, 523];
    const bassNotes = [98, 110];
    const step = musicStep++ % notes.length;
    try {
      playTone(ctx, notes[step], 0.34, 0.035, 'sine');
      if (step % 4 === 0) playTone(ctx, bassNotes[Math.floor(step / 4)], 1.5, 0.018, 'triangle');
    } catch (_) {}
    musicTimer = window.setTimeout(playMusicStep, 420);
  }

  function startMusic() {
    if (!state.music || musicTimer !== null) return;
    playMusicStep();
  }

  function stopMusic() {
    if (musicTimer !== null) window.clearTimeout(musicTimer);
    musicTimer = null;
  }

  function startMusicAfterGesture() {
    if (state.music) startMusic();
    document.removeEventListener('pointerdown', startMusicAfterGesture);
    document.removeEventListener('keydown', startMusicAfterGesture);
  }

  function getNeighbors(id) {
    const list = [];
    for (const [a, b] of EDGES) {
      if (a === id) list.push(b);
      else if (b === id) list.push(a);
    }
    return list;
  }

  function getCaptureMiddle(from, to, player, board = state.board) {
    for (const middle of getNeighbors(from)) {
      if (board[middle] === 0 || board[middle] === player) continue;
      if (getNeighbors(middle).includes(to) && board[to] === 0) return middle;
    }
    return null;
  }

  function getLegalTargets(from, player) {
    const targets = getNeighbors(from).filter((id) => state.board[id] === 0);
    for (const node of NODES) {
      const target = node.id;
      if (target !== from && state.board[target] === 0 && !targets.includes(target) &&
          getCaptureMiddle(from, target, player) !== null) {
        targets.push(target);
      }
    }
    return targets;
  }

  function getAvailableMoves(player) {
    const moves = [];
    for (let from = 0; from < state.board.length; from++) {
      if (state.board[from] !== player) continue;
      for (const to of getLegalTargets(from, player)) {
        moves.push({ from, to, captured: getCaptureMiddle(from, to, player) });
      }
    }
    return moves;
  }

  function checkWinner() {
    if (state.placed[1] + state.placed[2] < state.maxPieces * 2) return 0;
    const remaining = { 1: 0, 2: 0 };
    for (const owner of state.board) {
      if (owner === 1 || owner === 2) remaining[owner] += 1;
    }
    if (remaining[1] + remaining[2] !== 1) return 0;
    if (remaining[1] === 1) return 1;
    if (remaining[2] === 1) return 2;
    return 0;
  }

  function setOnlineStatus(message, isError = false) {
    const text = message ? `${message}` : '';
    if ($('inviteStatus')) {
      $('inviteStatus').textContent = text;
      $('inviteStatus').classList.toggle('error', isError);
    }
    if ($('onlineStatus')) {
      $('onlineStatus').textContent = text;
      $('onlineStatus').classList.toggle('error', isError);
    }
  }

  async function getFirebaseServices() {
    if (!firebaseModulesPromise) {
      const version = '11.10.0';
      firebaseModulesPromise = Promise.all([
        import(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${version}/firebase-auth.js`),
        import(`https://www.gstatic.com/firebasejs/${version}/firebase-database.js`)
      ]).then(([appModule, authModule, databaseModule]) => {
        const app = appModule.initializeApp(FIREBASE_CONFIG);
        const auth = authModule.getAuth(app);
        const database = databaseModule.getDatabase(app);
        firebaseServices = { appModule, authModule, databaseModule, auth, database };
        return firebaseServices;
      }).catch((error) => {
        firebaseModulesPromise = null;
        throw error;
      });
    }

    const services = await firebaseModulesPromise;
    if (typeof services.auth.authStateReady === 'function') {
      await services.auth.authStateReady();
    }
    if (!services.auth.currentUser) {
      await services.authModule.signInAnonymously(services.auth);
    }
    return services;
  }

  function createInitialOnlineGame() {
    return {
      board: Array(NODES.length).fill(0),
      turn: 1,
      placed: { 1: 0, 2: 0 },
      winner: 0
    };
  }

  function stopOnlineListeners() {
    if (stopRoomListener) stopRoomListener();
    if (stopChatListener) stopChatListener();
    stopRoomListener = null;
    stopChatListener = null;
  }

  function leaveOnlineRoom() {
    stopOnlineListeners();
    onlineRoomId = null;
    onlinePlayer = null;
    firebaseServices = null;
    const onlineOption = $('modeSelect')?.querySelector('option[value="online"]');
    onlineOption?.remove();
    if ($('onlineStatus')) $('onlineStatus').textContent = 'Offline game';
    if ($('chatHelp')) $('chatHelp').textContent = 'Online messages sync in a room; offline messages stay on this device.';
  }

  function setOnlineLink(roomId) {
    const inviteLink = $('onlineInviteLink');
    if (!inviteLink) return;
    const url = new URL(LIVE_URL);
    url.searchParams.set('mode', 'online');
    url.searchParams.set('room', roomId);
    inviteLink.value = url.toString();
  }

  function generateRoomCode() {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
  }

  function showSettings() {
    $('settingsModal')?.classList.add('open');
    $('settingsModal')?.setAttribute('aria-hidden', 'false');
  }

  function renderOnlineMessages(messages) {
    const box = $('chatBox');
    if (!box) return;
    box.replaceChildren();
    const entries = Object.values(messages || {})
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
      .slice(-50);
    for (const message of entries) {
      const row = document.createElement('div');
      row.textContent = `${message.name || 'Player'}: ${message.text || ''}`;
      box.appendChild(row);
    }
    box.scrollTop = box.scrollHeight;
  }

  function connectOnlineRoom(roomId, player, roomRef, services) {
    stopOnlineListeners();
    onlineRoomId = roomId;
    onlinePlayer = player;
    state.mode = 'online';
    state.history = [];
    state.selected = null;
    lastOnlineWinner = 0;
    const modeSelect = $('modeSelect');
    if (modeSelect) {
      let onlineOption = modeSelect.querySelector('option[value="online"]');
      if (!onlineOption) {
        onlineOption = new Option('Online room connected', 'online');
        modeSelect.add(onlineOption);
      }
      onlineOption.disabled = false;
      onlineOption.textContent = `Online room ${roomId}`;
      modeSelect.value = 'online';
    }
    setOnlineLink(roomId);
    setOnlineStatus(`Online room ${roomId} • You are Player ${player}`);
    if ($('chatHelp')) $('chatHelp').textContent = 'Messages are syncing with everyone in this online room.';
    const { databaseModule, database } = services;

    stopRoomListener = databaseModule.onValue(roomRef, (snapshot) => {
      const room = snapshot.val();
      if (!room || !room.game) {
        setOnlineStatus('The online room was closed or removed.', true);
        return;
      }
      if (!room.players?.[player] || room.players[player].uid !== services.auth.currentUser?.uid) {
        setOnlineStatus('You are no longer a player in this room.', true);
        stopOnlineListeners();
        return;
      }

      const game = room.game;
      state.board = Array.from({ length: NODES.length }, (_, i) => Number(game.board?.[i] || 0));
      state.turn = game.turn === 2 ? 2 : 1;
      state.placed = {
        1: Number(game.placed?.[1] || 0),
        2: Number(game.placed?.[2] || 0)
      };
      state.selected = null;
      renderBoard();

      if (game.winner && game.winner !== lastOnlineWinner) {
        lastOnlineWinner = game.winner;
        alert(`Player ${game.winner} Wins!`);
      }
      if (game.winner) setOnlineStatus(`Room ${roomId} • Player ${game.winner} wins`);
      else setOnlineStatus(`Online room ${roomId} • Player ${state.turn}'s turn${state.turn === player ? ' (your turn)' : ''}`);
    }, (error) => {
      setOnlineStatus(`Room sync failed: ${error.message}`, true);
    });

    const messagesRef = databaseModule.ref(database, `rooms/${roomId}/messages`);
    const messagesQuery = databaseModule.query(messagesRef, databaseModule.limitToLast(50));
    stopChatListener = databaseModule.onValue(messagesQuery, (snapshot) => {
      renderOnlineMessages(snapshot.val());
    }, (error) => {
      setOnlineStatus(`Chat sync failed: ${error.message}`, true);
    });
    showSettings();
  }

  async function createOnlineRoom() {
    showSettings();
    setOnlineStatus('Connecting to Firebase…');
    try {
      const services = await getFirebaseServices();
      const uid = services.auth.currentUser.uid;
      const roomId = generateRoomCode();
      const roomRef = services.databaseModule.ref(services.database, `rooms/${roomId}`);
      await services.databaseModule.set(roomRef, {
        players: { 1: { uid, name: 'Player 1' } },
        game: createInitialOnlineGame(),
        createdAt: Date.now()
      });
      connectOnlineRoom(roomId, 1, roomRef, services);
      setOnlineStatus(`Room ${roomId} created. Share the invite link with Player 2.`);
    } catch (error) {
      const hint = error.code === 'auth/operation-not-allowed'
        ? 'Enable Anonymous sign-in in Firebase Authentication.'
        : error.code === 'PERMISSION_DENIED' || error.code === 'permission-denied'
          ? 'Firebase rejected access. Check Realtime Database rules.'
          : error.message;
      setOnlineStatus(`Could not create online room: ${hint}`, true);
    }
  }

  async function joinOnlineRoom(roomCode) {
    const roomId = String(roomCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{5,8}$/.test(roomId)) {
      setOnlineStatus('Enter a valid room code (5–8 letters or numbers).', true);
      return;
    }
    showSettings();
    setOnlineStatus(`Joining room ${roomId}…`);
    try {
      const services = await getFirebaseServices();
      const uid = services.auth.currentUser.uid;
      const roomRef = services.databaseModule.ref(services.database, `rooms/${roomId}`);
      const result = await services.databaseModule.runTransaction(roomRef, (room) => {
        if (!room || !room.players) return;
        if (room.players[1]?.uid === uid || room.players[2]?.uid === uid) return room;
        if (room.players[2]) return;
        room.players[2] = { uid, name: 'Player 2' };
        return room;
      }, { applyLocally: false });
      if (!result.committed || !result.snapshot.val()) {
        throw new Error('Room not found or already full.');
      }
      const room = result.snapshot.val();
      const player = room.players[1]?.uid === uid ? 1 : 2;
      connectOnlineRoom(roomId, player, roomRef, services);
    } catch (error) {
      const hint = error.code === 'auth/operation-not-allowed'
        ? 'Enable Anonymous sign-in in Firebase Authentication.'
        : error.code === 'PERMISSION_DENIED' || error.code === 'permission-denied'
          ? 'Firebase rejected access. Check Realtime Database rules.'
          : error.message;
      setOnlineStatus(`Could not join room: ${hint}`, true);
    }
  }

  async function submitOnlineAction(action) {
    if (!onlineRoomId || !onlinePlayer || !firebaseServices) return;
    const dbm = firebaseServices.databaseModule;
    const roomGameRef = dbm.ref(firebaseServices.database, `rooms/${onlineRoomId}/game`);
    try {
      const result = await dbm.runTransaction(roomGameRef, (game) => {
        if (!game || game.winner || game.turn !== onlinePlayer) return;
        const board = Array.from({ length: NODES.length }, (_, i) => Number(game.board?.[i] || 0));
        const placed = { 1: Number(game.placed?.[1] || 0), 2: Number(game.placed?.[2] || 0) };
        const totalPlaced = placed[1] + placed[2];

        if (action.type === 'place') {
          if (totalPlaced >= state.maxPieces * 2 || board[action.to] !== 0 || placed[onlinePlayer] >= state.maxPieces) return;
          board[action.to] = onlinePlayer;
          placed[onlinePlayer] += 1;
        } else {
          if (totalPlaced < state.maxPieces * 2 || board[action.from] !== onlinePlayer || board[action.to] !== 0) return;
          const middle = getCaptureMiddle(action.from, action.to, onlinePlayer, board);
          if (!getNeighbors(action.from).includes(action.to) && middle === null) return;
          board[action.from] = 0;
          board[action.to] = onlinePlayer;
          if (middle !== null) board[middle] = 0;
        }

        const remaining = board.filter((owner) => owner === 1 || owner === 2);
        const winner = totalPlaced >= state.maxPieces * 2 && remaining.length === 1 ? remaining[0] : 0;
        return {
          board,
          placed,
          turn: onlinePlayer === 1 ? 2 : 1,
          winner
        };
      }, { applyLocally: false });
      if (!result.committed) {
        state.selected = null;
        renderBoard();
        setOnlineStatus('Move was not accepted; wait for your turn or choose a legal move.', true);
      }
    } catch (error) {
      setOnlineStatus(`Move sync failed: ${error.message}`, true);
    }
  }

  async function sendOnlineMessage(text) {
    if (!onlineRoomId || !firebaseServices || !onlinePlayer) return;
    const messagesRef = firebaseServices.databaseModule.ref(
      firebaseServices.database,
      `rooms/${onlineRoomId}/messages`
    );
    await firebaseServices.databaseModule.push(messagesRef, {
      uid: firebaseServices.auth.currentUser.uid,
      name: `Player ${onlinePlayer}`,
      text: text.slice(0, 300),
      createdAt: Date.now()
    });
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

  function pieceSkin(player) {
    const skinId = player === 1 ? state.p1Skin : state.p2Skin;
    return SKINS.find((skin) => skin.id === skinId) || SKINS[0];
  }

  function renderHud() {
    const totalPlaced = state.placed[1] + state.placed[2];
    const totalMax = state.maxPieces * 2;
    if ($('statusFill')) $('statusFill').textContent = totalPlaced < totalMax ? 'Phase: Place (4 each)' : 'Phase: Move';
    if ($('turnPill')) {
      const label = state.mode === 'bot' && state.turn === 2
        ? 'Bot'
        : `Player ${state.turn}${state.mode === 'online' && onlinePlayer === state.turn ? ' (You)' : ''}`;
      $('turnPill').textContent = 'Turn: ' + label;
    }
    if ($('levelPill')) $('levelPill').textContent = 'Level ' + state.level + ' • Wins: ' + state.wins;
    if ($('countsPill')) {
      if (totalPlaced < totalMax) {
        $('countsPill').textContent = 'To place: P1 ' + Math.max(0, state.maxPieces - state.placed[1]) + ' | P2 ' + Math.max(0, state.maxPieces - state.placed[2]);
      } else {
        const left1 = state.board.filter((owner) => owner === 1).length;
        const left2 = state.board.filter((owner) => owner === 2).length;
        $('countsPill').textContent = 'Pieces: P1 ' + left1 + ' | P2 ' + left2;
      }
    }
    if ($('soundBtn')) $('soundBtn').textContent = 'Sound: ' + (state.sound ? 'ON' : 'OFF');
    if ($('musicBtn')) $('musicBtn').textContent = 'Music: ' + (state.music ? 'ON' : 'OFF');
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
      ? getLegalTargets(state.selected, state.turn)
      : [];

    for (const n of NODES) {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', n.x);
      circle.setAttribute('cy', n.y);
      circle.setAttribute('r', 21);
      let cls = 'node-ring node-hit';
      if (state.selected === n.id) cls += ' node-selected';
      else if (validTargets.includes(n.id)) cls += ' node-valid';
      circle.setAttribute('class', cls);
      circle.addEventListener('click', () => handleNodeClick(n.id));
      nodesGroup.appendChild(circle);

      const owner = state.board[n.id];
      if (owner) {
        const skin = pieceSkin(owner);
        const background = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        background.setAttribute('cx', n.x);
        background.setAttribute('cy', n.y);
        background.setAttribute('r', 17);
        background.setAttribute('fill', owner === 1 ? skin.p1 : skin.p2);
        background.setAttribute('stroke', '#070b14');
        background.setAttribute('stroke-width', '2.5');
        background.style.pointerEvents = 'none';
        piecesGroup.appendChild(background);

        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        icon.setAttribute('x', n.x);
        icon.setAttribute('y', n.y + 1);
        icon.setAttribute('text-anchor', 'middle');
        icon.setAttribute('dominant-baseline', 'central');
        icon.setAttribute('font-size', '25');
        icon.textContent = skin.symbol;
        icon.style.pointerEvents = 'none';
        piecesGroup.appendChild(icon);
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
    if (state.mode === 'online' && state.turn !== onlinePlayer) return;

    const totalPlaced = state.placed[1] + state.placed[2];
    const totalMax = state.maxPieces * 2;

    if (totalPlaced < totalMax) {
      if (state.board[id] !== 0 || state.placed[state.turn] >= state.maxPieces) return;
      if (state.mode === 'online') {
        submitOnlineAction({ type: 'place', to: id });
        return;
      }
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

    if (!getLegalTargets(state.selected, state.turn).includes(id)) return;

    if (state.mode === 'online') {
      submitOnlineAction({ type: 'move', from: state.selected, to: id });
      return;
    }

    pushHistory();
    const captured = getCaptureMiddle(state.selected, id, state.turn);
    state.board[state.selected] = 0;
    state.board[id] = state.turn;
    if (captured !== null) state.board[captured] = 0;
    if (captured !== null) playCaptureSound();
    else playMoveSound();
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

    const moves = getAvailableMoves(2);
    if (!moves.length) return;
    const { from, to, captured } = moves[Math.floor(Math.random() * moves.length)];
    pushHistory();
    state.board[from] = 0;
    state.board[to] = 2;
    if (captured !== null) state.board[captured] = 0;
    if (captured !== null) playCaptureSound();
    else playMoveSound();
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
    updateSkinOptions();
  }

  function ensureDistinctSkins() {
    if (state.p1Skin === state.p2Skin) {
      state.p2Skin = SKINS.find((skin) => skin.id !== state.p1Skin).id;
    }
  }

  function updateSkinOptions() {
    const p1 = $('p1SkinSelect');
    const p2 = $('p2SkinSelect');
    if (!p1 || !p2) return;
    for (const option of p1.options) option.disabled = option.value === state.p2Skin;
    for (const option of p2.options) option.disabled = option.value === state.p1Skin;
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        theme: state.theme,
        mode: state.mode,
        p1Skin: state.p1Skin,
        p2Skin: state.p2Skin,
        sound: state.sound,
        music: state.music
      }));
    } catch (_) {}
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.theme && THEMES[d.theme]) state.theme = d.theme;
      if (d.mode === 'bot' || d.mode === 'pvp') state.mode = d.mode;
      if (SKINS.some((skin) => skin.id === d.p1Skin)) state.p1Skin = d.p1Skin;
      if (SKINS.some((skin) => skin.id === d.p2Skin)) state.p2Skin = d.p2Skin;
      if (typeof d.sound === 'boolean') state.sound = d.sound;
      if (typeof d.music === 'boolean') state.music = d.music;
    } catch (_) {}
  }

  function bindEvents() {
    const modal = $('settingsModal');
    const openSettings = () => {
      modal?.classList.add('open');
      modal?.setAttribute('aria-hidden', 'false');
    };
    $('settingsBtn')?.addEventListener('click', () => {
      openSettings();
    });
    $('authBtn')?.addEventListener('click', async () => {
      setOnlineStatus('Connecting to Firebase…');
      try {
        await getFirebaseServices();
        setOnlineStatus('Anonymous sign-in is ready. Create or join an online room.');
      } catch (error) {
        const hint = error.code === 'auth/operation-not-allowed'
          ? 'Enable Anonymous sign-in in Firebase Authentication.'
          : error.message;
        setOnlineStatus(`Firebase connection failed: ${hint}`, true);
      }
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
          mode: state.mode,
          p1Skin: state.p1Skin,
          p2Skin: state.p2Skin,
          sound: state.sound,
          music: state.music
        }));
        alert('Progress saved!');
      } catch (_) {}
    });

    $('restartBtn')?.addEventListener('click', async () => {
      if (state.mode !== 'online') {
        resetBoard(true);
        return;
      }
      if (onlinePlayer !== 1 || !firebaseServices || !onlineRoomId) {
        setOnlineStatus('Only Player 1 can restart this online room.', true);
        return;
      }
      try {
        await firebaseServices.databaseModule.set(
          firebaseServices.databaseModule.ref(firebaseServices.database, `rooms/${onlineRoomId}/game`),
          createInitialOnlineGame()
        );
      } catch (error) {
        setOnlineStatus(`Could not restart room: ${error.message}`, true);
      }
    });
    $('twoPlayerBtn')?.addEventListener('click', () => {
      leaveOnlineRoom();
      state.mode = 'pvp';
      if ($('modeSelect')) $('modeSelect').value = 'pvp';
      resetBoard(true);
      saveSettings();
    });
    $('chatOpenBtn')?.addEventListener('click', () => {
      openSettings();
      $('chatInput')?.focus();
    });
    $('inviteOnlineBtn')?.addEventListener('click', createOnlineRoom);
    $('inviteFriendBtn')?.addEventListener('click', createOnlineRoom);
    $('createOnlineBtn')?.addEventListener('click', createOnlineRoom);
    $('joinOnlineBtn')?.addEventListener('click', () => joinOnlineRoom($('onlineRoomInput')?.value));
    $('onlineRoomInput')?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') $('joinOnlineBtn')?.click();
    });
    $('copyOnlineLinkBtn')?.addEventListener('click', async () => {
      const link = $('onlineInviteLink')?.value;
      if (!link) {
        setOnlineStatus('Create an online room first.', true);
        return;
      }
      try {
        await navigator.clipboard.writeText(link);
        setOnlineStatus('Invite link copied. Send it to Player 2.');
      } catch (_) {
        $('onlineInviteLink')?.select();
        setOnlineStatus('Copy the selected invite link and send it to Player 2.');
      }
    });
    $('soundBtn')?.addEventListener('click', () => {
      state.sound = !state.sound;
      renderHud();
      saveSettings();
    });
    $('musicBtn')?.addEventListener('click', () => {
      state.music = !state.music;
      if (state.music) startMusic();
      else stopMusic();
      renderHud();
      saveSettings();
    });

    $('modeSelect')?.addEventListener('change', (e) => {
      if (e.target.value === 'online') return;
      leaveOnlineRoom();
      state.mode = (e.target.value === '2p' || e.target.value === 'pvp') ? 'pvp' : 'bot';
      resetBoard(true);
      saveSettings();
    });

    $('themeSelect')?.addEventListener('change', (e) => {
      state.theme = e.target.value;
      applyTheme();
      saveSettings();
    });

    $('p1SkinSelect')?.addEventListener('change', (e) => {
      state.p1Skin = e.target.value;
      updateSkinOptions();
      renderBoard();
      saveSettings();
    });

    $('p2SkinSelect')?.addEventListener('change', (e) => {
      state.p2Skin = e.target.value;
      updateSkinOptions();
      renderBoard();
      saveSettings();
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

    $('chatSend')?.addEventListener('click', async () => {
      const input = $('chatInput');
      const box = $('chatBox');
      if (!input || !box) return;
      const text = input.value.trim();
      if (!text) return;
      if (state.mode === 'online') {
        try {
          await sendOnlineMessage(text);
          input.value = '';
        } catch (error) {
          setOnlineStatus(`Message could not be sent: ${error.message}`, true);
        }
        return;
      }
      const row = document.createElement('div');
      row.textContent = `${state.mode === 'pvp' ? 'Player ' + state.turn : 'You'}: ${text}`;
      box.appendChild(row);
      input.value = '';
      box.scrollTop = box.scrollHeight;
    });
    $('chatInput')?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') $('chatSend')?.click();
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
      }
    } catch (_) {}
  }

  window.addEventListener('DOMContentLoaded', () => {
    loadSaved();
    loadSettings();
    ensureDistinctSkins();
    populateSelects();
    applyTheme();
    bindEvents();
    renderBoard();
    document.addEventListener('pointerdown', startMusicAfterGesture, { once: true });
    document.addEventListener('keydown', startMusicAfterGesture, { once: true });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === '2p') {
      state.mode = 'pvp';
      if ($('modeSelect')) $('modeSelect').value = 'pvp';
      const room = params.get('room');
      if (room && $('inviteStatus')) $('inviteStatus').textContent = `Room ${room} opens offline pass-and-play only; online sync is not configured.`;
      renderHud();
    } else if (params.get('mode') === 'online' && params.get('room')) {
      if ($('onlineRoomInput')) $('onlineRoomInput').value = params.get('room');
      joinOnlineRoom(params.get('room'));
    }
  });
})();
