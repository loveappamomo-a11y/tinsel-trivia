/* Tinsel Trivia — screens, host session, player session */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
const DIFF_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const fmt = n => Number(n || 0).toLocaleString();
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');

let HOST = null;   // active host session
let PLAYER = null; // active player session

/* ================= UI helpers ================= */
const UI = {
  toast(msg, err = false) {
    const t = $('#toast');
    t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
    clearTimeout(UI._tt); UI._tt = setTimeout(() => t.className = err ? 'err' : '', 3200);
  },
  modal(html, { wide = false, onClose } = {}) {
    const root = $('#modal-root');
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal panel${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
    root.appendChild(back);
    const close = () => { back.remove(); document.removeEventListener('keydown', key); onClose && onClose(); };
    const key = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    back.addEventListener('mousedown', e => { if (e.target === back) close(); });
    $$('[data-close]', back).forEach(b => b.onclick = close);
    return { el: back.firstElementChild, close };
  },
  confirm(title, text, okLabel = 'Yes', danger = true) {
    return new Promise(res => {
      const m = UI.modal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn ghost sm" data-close>Cancel</button><button class="btn ${danger ? 'red' : ''} sm" id="cfOk">${esc(okLabel)}</button></div>`, { onClose: () => res(false) });
      $('#cfOk', m.el).onclick = () => { res(true); m.el.parentElement.remove(); };
    });
  },
  sign(title, sub = '', small = false) {
    return `<div class="sign${small ? ' small' : ''}"><span class="holly l">${HOLLY_SVG}</span><span class="holly r">${HOLLY_SVG}</span><h1 class="sign-title">${esc(title)}</h1>${sub ? `<p class="sign-sub">${esc(sub)}</p>` : ''}</div>`;
  },
  charGrid(selected) { return `<div class="char-grid" role="listbox" aria-label="Characters">${CHARACTERS.map(c => charCardHTML(c, c.id === selected)).join('')}</div>`; },
  bindCharGrid(root, onPick) {
    $$('.char-card', root).forEach(b => b.onclick = () => {
      $$('.char-card', root).forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-pressed', 'false'); });
      b.classList.add('sel'); b.setAttribute('aria-pressed', 'true');
      Sound.play('select');
      onPick(b.dataset.char);
    });
  },
};

/* ================= shared views (also used by the editor preview) ================= */
const CLOCK = '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 9v4l2.5 2M9 2h6" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';
const CROWN = c => `<svg class="crown" viewBox="0 0 40 30"><path d="M3 9l8 7 9-13 9 13 8-7-3 18H6z" fill="${c}" stroke="rgba(0,0,0,.4)" stroke-width="1.5"/><circle cx="20" cy="18" r="3" fill="#e0323c"/></svg>`;

const Views = {
  pills(q, index, total, secs) {
    return `<div class="stage-top">
      <span class="pill">Question ${index + 1} of ${total}</span>
      ${q.category ? `<span class="pill">${esc(q.category)}</span>` : ''}
      <span class="pill ${q.difficulty}">${DIFF_LABEL[q.difficulty] || ''}</span>
      <span class="pill">${q.points ? fmt(q.points) + ' pts' : 'No points'}</span>
      <span class="spacer"></span>
      ${secs != null ? `<span class="pill timer-pill" data-timer>${CLOCK}<b data-secs>${secs}</b></span>` : ''}
    </div>`;
  },
  ring(secs, total) {
    const C = 2 * Math.PI * 54, off = C * (1 - secs / total);
    return `<div class="ring${secs <= 5 ? ' urgent' : ''}" data-ring data-total="${total}"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="${C}" stroke-dashoffset="${off}"/></svg><div class="num" data-secs>${Math.ceil(secs)}</div></div>`;
  },
  updateTimer(root, msLeft, totalSec) {
    const secs = Math.ceil(msLeft / 1000);
    $$('[data-secs]', root).forEach(e => e.textContent = secs);
    const ring = $('[data-ring]', root);
    if (ring) {
      const C = 2 * Math.PI * 54;
      $('.fg', ring).setAttribute('stroke-dashoffset', C * (1 - msLeft / 1000 / totalSec));
      ring.classList.toggle('urgent', secs <= 5);
    }
    const pill = $('[data-timer]', root); if (pill) pill.classList.toggle('urgent', secs <= 5);
  },
  media(q, index) {
    if (q.image) return `<img class="photo" src="${esc(q.image)}" alt="">`;
    return `<img class="mascot" src="${charImg(CHARACTERS[index % CHARACTERS.length].id)}" alt="">`;
  },
  answers(q, { phase = 'question', counts = null, clickable = false, picked = null, phone = false } = {}) {
    const total = counts ? Math.max(1, counts.reduce((a, b) => a + b, 0)) : 1;
    return `<div class="answers">${q.answers.map((a, i) => {
      const ok = q.correct && q.correct.includes(i);
      const cls = ['ans', 'a' + i];
      if (phase === 'reveal') cls.push(ok ? 'correct' : 'dim');
      if (picked === i) cls.push('picked');
      const tag = clickable ? 'button' : 'div';
      return `<${tag} class="${cls.join(' ')}" data-ans="${i}" ${clickable ? 'type="button"' : ''}>
        <span class="ico">${ANSWER_ICONS[i]}</span>
        ${phone && !a ? '' : `<span class="txt">${esc(a)}</span>`}
        ${phase === 'reveal' && counts ? `<span class="cnt">${counts[i]}</span><span class="bar" style="width:${(counts[i] / total) * 100}%"></span>` : ''}
        ${phase === 'reveal' && !phone ? '<span class="ok">✓</span>' : ''}
      </${tag}>`;
    }).join('')}</div>`;
  },
  /** The big TV stage for a question. */
  stage(q, { index, total, phase = 'question', msLeft, counts, answered = 0, players = 0, clickable = false, picked = null, extra = '', controls = '' }) {
    const secs = phase === 'question' ? Math.ceil(msLeft / 1000) : null;
    const left = phase === 'question' ? Views.ring(msLeft / 1000, q.time)
      : `<div class="side-stat"><b>${counts ? counts.reduce((a, b) => a + b, 0) : 0}</b><span>answers</span></div>`;
    const right = phase === 'question' ? `<div class="side-stat"><b data-answered>${answered}</b><span>of ${players} answered</span></div>`
      : `<div class="side-stat"><b>${counts ? counts.filter((c, i) => q.correct.includes(i)).reduce((a, b) => a + b, 0) : 0}</b><span>got it right</span></div>`;
    return `<div class="stage">
      ${Views.pills(q, index, total, secs)}
      <div class="panel q-card"><h2 class="q-text">${esc(q.text)}</h2></div>
      <div class="q-mid">${left}<div class="q-img">${extra || Views.media(q, index)}</div>${right}</div>
      ${Views.answers(q, { phase, counts, clickable, picked })}
      ${controls ? `<div class="host-controls">${controls}</div>` : ''}
    </div>`;
  },
  phoneHead(name, char, score) {
    return `<div class="phone-head">${avatarHTML(char)}<span>${esc(name)}</span><span class="sc">${fmt(score)} pts</span></div>`;
  },
  board(rows, highlightKey) {
    const crowns = ['#ffd34d', '#dfe7f2', '#e08a4a'];
    return `<div class="board">${rows.map((p, i) => `
      <div class="brow r${p.rank}${p.key === highlightKey ? ' me' : ''}" style="animation-delay:${i * 0.08}s">
        <span class="rk">${p.rank <= 3 ? CROWN(crowns[p.rank - 1]) : p.rank}</span>
        ${avatarHTML(p.char)}
        <span>${esc(p.name)}${p.delta ? `<span class="delta">+${fmt(p.delta)}</span>` : ''}</span>
        <span class="sc" data-count="${p.score}">${fmt(p.score)}</span>
      </div>`).join('')}</div>`;
  },
  podium(top) {
    const slot = (p, n) => p ? `<div class="pod p${n}"><img class="pav" src="${charImg(p.char)}" alt=""><div class="block"><div class="place">${n}</div><div class="pname">${esc(p.name)}</div><div class="pscore">${fmt(p.score)}</div></div></div>`
      : `<div class="pod p${n} empty"><div class="block"></div></div>`;
    return `<div class="podium">${slot(top[1], 2)}${slot(top[0], 1)}${slot(top[2], 3)}</div>`;
  },
};

/* ================= navigation ================= */
async function leaveSessions(ask = true) {
  if (HOST && HOST.game && HOST.game.phase !== 'podium' && (HOST.game.phase !== 'lobby' || HOST.game.players.size)) {
    if (ask && !(await UI.confirm('End this game?', 'Everyone playing will be disconnected.', 'End game'))) return false;
  }
  if (HOST) { HOST.destroy(); HOST = null; }
  if (PLAYER) { PLAYER.destroy(); PLAYER = null; }
  return true;
}
async function go(fn, ...args) {
  if (!(await leaveSessions())) return;
  window.scrollTo(0, 0);
  fn(...args);
}
function show(html) { app.innerHTML = `<div class="screen">${html}</div>`; return app.firstElementChild; }

/* ================= home ================= */
function Home() {
  const root = show(`<div class="home">
    <div class="hero-chars left"><img src="${charImg('santa')}" alt=""><img src="${charImg('snowman')}" alt=""></div>
    <div class="home-center">
      ${UI.sign('Tinsel Trivia', 'The ultimate Christmas party quiz')}
      <div class="home-menu">
        <button class="btn big" id="hHost"><svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>Host a Game</button>
        <button class="btn red big" id="hJoin"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="4" fill="currentColor"/><path d="M1 21c0-4 4-7 8-7s8 3 8 7z" fill="currentColor"/><circle cx="18" cy="9" r="3" fill="currentColor" opacity=".8"/></svg>Join a Game</button>
        <div class="row" style="flex-wrap:nowrap">
          <button class="btn gold" style="flex:1" id="hSolo">Solo Demo</button>
          <button class="btn wood" style="flex:1" id="hEdit">Quiz Editor</button>
        </div>
      </div>
      <div class="how">
        <div><b>1</b>Open <em>Host a Game</em> on the TV or laptop</div>
        <div><b>2</b>Everyone scans the code and picks a character</div>
        <div><b>3</b>Answer fast on your phone. Quicker = more points!</div>
      </div>
    </div>
    <div class="hero-chars right"><img src="${charImg('rudolph')}" alt=""><img src="${charImg('gingerbread')}" alt=""></div>
  </div>`);
  $('#hHost', root).onclick = () => go(HostSetup, 'multi');
  $('#hJoin', root).onclick = () => go(JoinScreen, '');
  $('#hSolo', root).onclick = () => go(HostSetup, 'solo');
  $('#hEdit', root).onclick = () => go(() => Editor.list());
}

/* ================= host setup ================= */
function HostSetup(mode = 'multi', quizId) {
  const quizzes = Store.all();
  const prev = JSON.parse(localStorage.getItem('tt_hostprefs') || '{}');
  const st = {
    quizId: quizId || (Store.get(prev.quizId) ? prev.quizId : quizzes[0].id),
    difficulty: prev.difficulty || 'all', count: prev.count ?? 10, shuffleQ: prev.shuffleQ ?? true, shuffleA: prev.shuffleA ?? false,
    autoAdvance: prev.autoAdvance ?? (mode === 'solo'), categories: null,
    name: localStorage.getItem('tt_name') || '', char: localStorage.getItem('tt_char') || 'santa',
  };
  const solo = mode === 'solo';
  const root = show(`<div class="center" style="gap:22px">
    ${UI.sign(solo ? 'Solo Demo' : 'Host a Game', solo ? 'Play against three CPU elves' : 'Set up your party quiz', true)}
    <div class="setup" style="width:100%">
      <div class="panel">
        <h3>Choose a quiz</h3>
        <div class="quiz-pick" id="qPick"></div>
        <div class="row" style="margin-top:12px"><button class="btn wood sm" id="toEditor">Create or edit quizzes</button></div>
      </div>
      <div class="panel opt-list">
        <h3 style="margin:0">Game options</h3>
        <div><div class="field" style="margin-bottom:6px;color:#ffe7b8">Difficulty</div>
          <div class="seg" id="diffSeg">${['all', 'easy', 'medium', 'hard'].map(d => `<button data-d="${d}" class="${d[0]}">${d === 'all' ? 'All' : DIFF_LABEL[d]}</button>`).join('')}</div></div>
        <div><div class="field" style="margin-bottom:6px;color:#ffe7b8">Categories</div><div class="row" id="catChips" style="gap:8px"></div></div>
        <label class="field">Number of questions
          <select class="input" id="count">${[5, 10, 15, 20, 30, 0].map(n => `<option value="${n}">${n ? n + ' questions' : 'All matching questions'}</option>`).join('')}</select></label>
        <label class="check"><input type="checkbox" id="shQ"> Shuffle question order</label>
        <label class="check"><input type="checkbox" id="shA"> Shuffle answer order</label>
        <label class="check"><input type="checkbox" id="auto"> Auto-advance (no clicking between rounds)</label>
        <div class="muted" id="matchInfo"></div>
      </div>
    </div>
    ${solo ? `<div class="panel" style="width:100%"><h3>Your player</h3>
      <div class="join-form" style="margin-bottom:14px"><label class="field">Nickname<input class="input" id="soloName" maxlength="16" placeholder="e.g. JollyHolly" value="${esc(st.name)}"></label>
      <div class="chosen" id="soloChosen"></div></div>
      ${UI.charGrid(st.char)}</div>` : ''}
    <div class="row center">
      <button class="btn ghost" id="back">Back</button>
      <button class="btn big ${solo ? 'gold' : ''}" id="go">${solo ? 'Start Solo Game' : 'Open Game Lobby'}</button>
    </div>
  </div>`);

  function quizCats() { return [...new Set(Store.get(st.quizId).questions.map(x => x.category).filter(Boolean))]; }
  function drawQuizzes() {
    $('#qPick', root).innerHTML = quizzes.map(q => {
      const valid = q.questions.filter(x => !Store.validateQuestion(x).length).length;
      return `<button class="quiz-card${q.id === st.quizId ? ' on' : ''}" data-id="${q.id}"><b>${esc(q.title)}</b><span class="muted tiny">${valid} ready question${valid === 1 ? '' : 's'}${q.builtin ? ' · built-in' : ''}</span></button>`;
    }).join('');
    $$('.quiz-card', root).forEach(b => b.onclick = () => { st.quizId = b.dataset.id; st.categories = null; Sound.play('click'); drawQuizzes(); drawCats(); info(); });
  }
  function drawCats() {
    const cats = quizCats();
    if (!st.categories) st.categories = [...cats];
    $('#catChips', root).innerHTML = cats.map(c => `<button class="chip${st.categories.includes(c) ? ' on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('') || '<span class="muted tiny">No categories</span>';
    $$('#catChips .chip', root).forEach(b => b.onclick = () => {
      const c = b.dataset.c;
      st.categories = st.categories.includes(c) ? st.categories.filter(x => x !== c) : [...st.categories, c];
      drawCats(); info();
    });
  }
  function settings() { return { quizId: st.quizId, difficulty: st.difficulty, categories: st.categories, count: +st.count, shuffleQ: st.shuffleQ, shuffleA: st.shuffleA, autoAdvance: st.autoAdvance }; }
  function info() {
    $$('#diffSeg button', root).forEach(b => b.classList.toggle('on', b.dataset.d === st.difficulty));
    const n = buildRound(Store.get(st.quizId), settings()).length;
    $('#matchInfo', root).innerHTML = n ? `🎄 <b>${n}</b> question${n === 1 ? '' : 's'} will be played.` : '<span style="color:#ff9aa2">No ready questions match these options. Choose more categories or another difficulty.</span>';
    $('#go', root).disabled = !n;
  }
  drawQuizzes(); drawCats();
  $('#count', root).value = String(st.count);
  $('#shQ', root).checked = st.shuffleQ; $('#shA', root).checked = st.shuffleA; $('#auto', root).checked = st.autoAdvance;
  $$('#diffSeg button', root).forEach(b => b.onclick = () => { st.difficulty = b.dataset.d; info(); });
  $('#count', root).onchange = e => { st.count = +e.target.value; info(); };
  $('#shQ', root).onchange = e => st.shuffleQ = e.target.checked;
  $('#shA', root).onchange = e => st.shuffleA = e.target.checked;
  $('#auto', root).onchange = e => st.autoAdvance = e.target.checked;
  $('#toEditor', root).onclick = () => go(() => Editor.list());
  $('#back', root).onclick = () => go(Home);
  if (solo) {
    const chosen = () => $('#soloChosen', root).innerHTML = `${avatarHTML(st.char)}<div><b>${esc(charOf(st.char).name)}</b><div class="muted tiny">${esc(charOf(st.char).bio)}</div></div>`;
    chosen();
    UI.bindCharGrid(root, id => { st.char = id; chosen(); });
  }
  info();
  $('#go', root).onclick = () => {
    const s = settings();
    localStorage.setItem('tt_hostprefs', JSON.stringify(s));
    if (solo) {
      const name = $('#soloName', root).value.trim();
      if (!name) { UI.toast('Enter a nickname first', true); $('#soloName', root).focus(); return; }
      localStorage.setItem('tt_name', name); localStorage.setItem('tt_char', st.char);
      startHost(s, 'solo', { name, char: st.char });
    } else startHost(s, 'multi');
  };
}

/* ================= host session ================= */
function startHost(settings, mode, me) {
  const quiz = Store.get(settings.quizId);
  const H = { mode, settings, quiz, pin: null, net: null, stage: null, lastPhase: null };
  const solo = mode === 'solo';
  H.game = new HostGame(buildRound(quiz, settings), { ...settings, title: quiz.title }, {
    render: reason => renderHost(H, reason),
    sendTo: (key, msg) => { if (!solo) H.net && H.net.sendTo(key, msg); },
    broadcast: msg => { if (!solo) H.net && H.net.broadcast(msg); },
    sound: n => Sound.play(n),
  });
  H.destroy = () => { H.game.destroy(); H.net && H.net.destroy(); document.removeEventListener('keydown', H.keys); };
  H.keys = e => {
    if (e.target.matches('input,textarea,select')) return;
    if ((e.key === ' ' || e.key === 'Enter') && ['reveal', 'leaderboard'].includes(H.game.phase)) { e.preventDefault(); H.game.advance(); }
  };
  document.addEventListener('keydown', H.keys);
  HOST = H;
  if (solo) {
    H.game.join('you', me.name, me.char, { local: true });
    const bots = shuffle(CHARACTERS.filter(c => c.id !== me.char)).slice(0, 3);
    ['Jingles', 'Pip', 'Tinsel'].forEach((n, i) => H.game.join('bot' + i, n, bots[i].id, { bot: true }));
    H.game.start();
    return;
  }
  if (!Net.available()) {
    show(`<div class="center" style="gap:20px">${UI.sign('Offline', '', true)}<div class="panel" style="max-width:560px">The multiplayer service could not load. Check the internet connection and reload, or try the Solo Demo.</div><button class="btn" onclick="location.reload()">Reload</button></div>`);
    return;
  }
  renderHost(H, 'phase');
  H.net = Net.host({
    onReady(pin) { H.pin = pin; renderHost(H, 'phase'); },
    onJoin(msg, reply, reject) {
      const r = H.game.join(msg.key, msg.name, msg.char);
      if (!r.ok) { reply({ t: 'error', error: r.error }); reject(); return; }
      reply(H.game.snapshotFor(msg.key));
    },
    onMessage(key, msg) { if (msg.t === 'answer') H.game.answer(key, msg.choice, msg.index); },
    onLeave(key) { H.game.leave(key); },
    onError(err) { UI.toast('Network: ' + (err.message || err.type), true); },
  });
}

function joinUrl(pin) { return `${location.origin}${location.pathname}#join=${pin}`; }

function renderHost(H, reason) {
  if (HOST !== H) return;
  const g = H.game, solo = H.mode === 'solo';
  if (reason === 'tick') { if (H.stage) Views.updateTimer(H.stage, g.timeLeft(), g.q.time); return; }
  if (reason === 'answers') {
    if (g.phase === 'question' && H.stage) {
      const el = $('[data-answered]', H.stage); if (el) el.textContent = g.answers.size;
      if (solo && g.answers.has('you')) lockSoloButtons(H);
    }
    return;
  }
  if (reason === 'players' && g.phase !== 'lobby') return;
  H.stage = null;
  if (g.phase === 'lobby') return renderLobby(H);
  if (g.phase === 'ready') {
    const q = g.q;
    Sound.duck(false);
    show(`<div class="ready"><div>
      ${UI.sign(`Question ${g.index + 1}`, `of ${g.total}`)}
      <div class="row center" style="margin-top:26px"><span class="pill">${esc(q.category)}</span><span class="pill ${q.difficulty}">${DIFF_LABEL[q.difficulty]}</span><span class="pill">${q.time} seconds</span><span class="pill">${q.points ? fmt(q.points) + ' pts' : 'Just for fun'}</span></div>
      <div class="bar-wrap"><div class="bar-fill" style="--dur:${READY_MS}ms"></div></div>
      <p class="muted" style="margin-top:14px">${solo ? 'Get ready to tap your answer!' : 'Get your phones ready!'}</p></div></div>`);
    return;
  }
  if (g.phase === 'question') {
    Sound.duck(true);
    const root = show(Views.stage(g.q, { index: g.index, total: g.total, msLeft: g.timeLeft(), answered: g.answers.size, players: g.active().length,
      clickable: solo, controls: `<button class="btn ghost sm" id="skip">Skip timer</button>` }));
    H.stage = root;
    $('#skip', root).onclick = () => g.skip();
    if (solo) {
      $$('button.ans', root).forEach(b => b.onclick = () => { Sound.play('lock'); g.answer('you', +b.dataset.ans, g.index); });
      if (g.answers.has('you')) lockSoloButtons(H);
    }
    return;
  }
  if (g.phase === 'reveal') {
    Sound.duck(false);
    const me = solo ? g.players.get('you') : null;
    let extra = '';
    if (me) {
      const l = me.last;
      extra = `<div class="panel status-card ${l.correct ? 'good' : 'bad'}" style="padding:16px 26px">
        <img class="char-big" style="width:min(150px,16vh)" src="${charImg(me.char)}" alt=""><span class="big" style="font-size:30px">${l.correct ? 'Correct!' : l.answered ? 'Not quite!' : "Time's up!"}</span>
        ${l.correct ? `<span class="pts-pop" style="font-size:26px">+${fmt(l.points)}</span>` : ''}${me.streak > 1 ? `<span class="streak">🔥 ${me.streak} in a row</span>` : ''}</div>`;
      Sound.play(l.correct ? 'correct' : 'wrong');
    }
    const root = show(Views.stage(g.q, { index: g.index, total: g.total, phase: 'reveal', counts: g.counts(), extra,
      picked: me && me.last.answered ? me.last.choice : null,
      controls: `<button class="btn gold big" id="next">${g.isLast ? 'Final Results' : 'Leaderboard'} ▶</button>` }));
    $('#next', root).onclick = () => g.advance();
    return;
  }
  if (g.phase === 'leaderboard') {
    const ranked = g.ranked();
    let rows = ranked.slice(0, 5).map((p, i) => ({ ...p, rank: i + 1, delta: p.last && p.last.points }));
    if (solo) { const i = ranked.findIndex(p => p.key === 'you'); if (i >= 5) rows.push({ ...ranked[i], rank: i + 1, delta: ranked[i].last.points }); }
    const root = show(`<div class="center" style="gap:24px">${UI.sign('Leaderboard', `After question ${g.index + 1} of ${g.total}`, true)}
      ${rows.length ? Views.board(rows, solo ? 'you' : null) : '<div class="panel">No players yet.</div>'}
      <button class="btn big" id="next">Next Question ▶</button></div>`);
    $('#next', root).onclick = () => g.advance();
    countUp(root);
    return;
  }
  if (g.phase === 'podium') {
    const ranked = g.ranked();
    const rest = ranked.slice(3, 10).map((p, i) => ({ ...p, rank: i + 4 }));
    const root = show(`<div class="center" style="gap:18px">${UI.sign('Congratulations!', 'Top 3 players')}
      ${Views.podium(ranked.slice(0, 3))}
      ${rest.length ? `<div style="width:100%;max-width:700px">${Views.board(rest, solo ? 'you' : null)}</div>` : ''}
      <div class="row center"><button class="btn big" id="again">Play Again</button><button class="btn wood" id="newg">New Game</button><button class="btn ghost" id="home">Home</button></div></div>`);
    FX.confetti();
    $('#again', root).onclick = () => {
      g.questions = buildRound(H.quiz, H.settings);
      if (solo) { g.start(); } else g.playAgain();
    };
    $('#newg', root).onclick = () => { leaveSessions(false); HostSetup(H.mode, H.settings.quizId); };
    $('#home', root).onclick = () => { leaveSessions(false); Home(); };
  }
}
function lockSoloButtons(H) {
  const pick = H.game.answers.get('you').choice;
  $$('button.ans', H.stage).forEach(b => { b.disabled = true; if (+b.dataset.ans === pick) b.classList.add('picked'); else b.style.opacity = .55; });
}
function countUp(root) {
  $$('[data-count]', root).forEach(el => {
    const to = +el.dataset.count, from = Math.max(0, to - (+(el.parentElement.querySelector('.delta')?.textContent.replace(/\D/g, '')) || 0));
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 1200); el.textContent = fmt(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}

function renderLobby(H) {
  const g = H.game;
  if (!H.pin) {
    show(`<div class="center" style="gap:24px;padding-top:8vh">${UI.sign('Creating game', 'Wrapping the presents', true)}<p class="muted waiting-dots">Connecting to the North Pole</p></div>`);
    return;
  }
  const url = joinUrl(H.pin);
  const players = g.list();
  let root = $('#lobbyRoot');
  if (!root) {
    root = show(`<div id="lobbyRoot" class="center" style="gap:20px">
      ${UI.sign('Join the Game!', H.quiz.title, true)}
      <div class="lobby" style="width:100%">
        <div class="panel pin-box">
          <div class="lbl">Game PIN</div>
          <div class="pin">${H.pin.slice(0, 3)} ${H.pin.slice(3)}</div>
          <div class="qr" id="qr"></div>
          <p class="url">Scan the code, or open<br><b>${esc(location.host + location.pathname)}</b><br>and tap <b>Join a Game</b></p>
          <div class="row center"><button class="btn ghost sm" id="copy">Copy join link</button></div>
        </div>
        <div class="panel">
          <div class="players-head"><h3 style="margin:0">Players</h3><span class="count-badge" id="pCount">0</span><span class="spacer"></span>
            <button class="btn big" id="start">Start Game ▶</button></div>
          <div class="player-cloud" id="cloud"></div>
          <p class="muted tiny" style="margin-top:14px">${g.total} questions · ${H.settings.difficulty === 'all' ? 'All difficulties' : DIFF_LABEL[H.settings.difficulty]} · ${H.settings.autoAdvance ? 'Auto-advance on' : 'Host controls pacing (Space = next)'} · Click a player to remove them.</p>
        </div>
      </div></div>`);
    if (typeof qrcode !== 'undefined') {
      try { const qr = qrcode(0, 'M'); qr.addData(url); qr.make(); $('#qr', root).innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch { $('#qr', root).remove(); }
    } else $('#qr', root).remove();
    $('#copy', root).onclick = () => navigator.clipboard.writeText(url).then(() => UI.toast('Join link copied!'), () => UI.toast(url));
    $('#start', root).onclick = () => { Sound.play('click'); g.start(); };
  }
  $('#pCount', root).textContent = players.length;
  $('#start', root).disabled = !players.length;
  $('#cloud', root).innerHTML = players.length ? players.map(p => `<span class="pchip kickable${p.connected ? '' : ' off'}" data-key="${esc(p.key)}" title="Remove ${esc(p.name)}">${avatarHTML(p.char)}${esc(p.name)}</span>`).join('')
    : `<p class="muted waiting-dots" style="font-size:20px">Waiting for players</p>`;
  $$('.pchip', root).forEach(c => c.onclick = async () => {
    const p = g.players.get(c.dataset.key); if (!p) return;
    if (await UI.confirm('Remove player?', `Remove ${p.name} from the game?`, 'Remove')) { H.net.drop(p.key); g.kick(p.key); }
  });
}

/* ================= join + player session ================= */
function JoinScreen(pin = '', error = '') {
  const saved = JSON.parse(sessionStorage.getItem('tt_session') || 'null');
  const st = { pin: pin || '', name: localStorage.getItem('tt_name') || '', char: localStorage.getItem('tt_char') || 'santa' };
  const root = show(`<div class="join-wrap">
    ${UI.sign('Choose Your Character', 'Pick a character to join the game', true)}
    ${saved && (!pin || saved.pin === pin) ? `<div class="panel row" style="width:100%;justify-content:space-between">${avatarHTML(saved.char)}<span style="flex:1">Rejoin game <b>${esc(saved.pin)}</b> as <b>${esc(saved.name)}</b>?</span><button class="btn sm" id="rejoin">Rejoin</button></div>` : ''}
    ${UI.charGrid(st.char)}
    <div class="panel" style="width:100%">
      <div class="join-form">
        <label class="field">Game PIN<input class="input pin" id="pin" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="000000" value="${esc(st.pin)}"></label>
        <label class="field">Nickname<input class="input" id="name" maxlength="16" autocomplete="nickname" placeholder="e.g. SleighQueen" value="${esc(st.name)}" style="font-size:24px;padding:16px"></label>
      </div>
      <p id="err" style="color:#ff9aa2;min-height:1.2em;margin:10px 0 0">${esc(error)}</p>
      <div class="row" style="margin-top:6px"><div class="chosen" id="chosen"></div><span class="spacer"></span>
        <button class="btn ghost" id="back">Back</button><button class="btn red big" id="join">Join Game ▶</button></div>
    </div></div>`);
  const chosen = () => $('#chosen', root).innerHTML = `${avatarHTML(st.char)}<div><b>${esc(charOf(st.char).name)}</b><div class="muted tiny">${esc(charOf(st.char).bio)}</div></div>`;
  chosen();
  UI.bindCharGrid(root, id => { st.char = id; chosen(); });
  $('#pin', root).oninput = e => e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
  $('#back', root).onclick = () => { history.replaceState(null, '', location.pathname); go(Home); };
  const err = m => { $('#err', root).textContent = m; if (m) Sound.play('wrong'); };
  const doJoin = (session) => {
    if (!Net.available()) return err('The multiplayer service could not load. Check your internet and reload.');
    $('#join', root).disabled = true; $('#join', root).textContent = 'Joining…';
    startPlayer(session, m => { err(m); $('#join', root).disabled = false; $('#join', root).textContent = 'Join Game ▶'; });
  };
  $('#join', root).onclick = () => {
    Sound.init();
    const p = $('#pin', root).value.trim(), name = $('#name', root).value.trim().replace(/\s+/g, ' ');
    if (!/^\d{6}$/.test(p)) return err('Enter the 6-digit PIN shown on the TV.');
    if (!name) return err('Enter a nickname.');
    localStorage.setItem('tt_name', name); localStorage.setItem('tt_char', st.char);
    const key = saved && saved.pin === p && saved.name === name ? saved.key : Store.uid();
    doJoin({ pin: p, key, name, char: st.char });
  };
  const rj = $('#rejoin', root); if (rj) rj.onclick = () => doJoin(saved);
  $('#name', root).onkeydown = e => { if (e.key === 'Enter') $('#join', root).click(); };
  if (!st.pin) $('#pin', root).focus();
}

function startPlayer(session, onFail) {
  const P = { ...session, score: 0, phase: 'connecting', conn: null, joined: false, retries: 0, timer: null, q: null };
  PLAYER = P;
  P.destroy = () => { clearInterval(P.timer); P.dead = true; P.conn && P.conn.close(); };
  function connect() {
    P.conn = Net.join(P.pin, { t: 'join', key: P.key, name: P.name, char: P.char }, {
      onMessage: m => handle(m),
      onClose: () => { if (P.dead) return; reconnect(); },
      onError: e => {
        if (P.dead) return;
        if (P.joined) return reconnect();
        PLAYER = null; P.dead = true; onFail(e.message);
      },
    });
  }
  function reconnect() {
    if (P.dead) return;
    if (P.retries++ > 6) { P.dead = true; PLAYER = null; sessionStorage.removeItem('tt_session'); JoinScreen(P.pin, 'Lost connection to the game. The host may have closed it.'); return; }
    view(`<div class="panel status-card"><div class="big">Reconnecting…</div><p class="muted">Hang on to your antlers!</p></div>`);
    setTimeout(() => !P.dead && connect(), 1500);
  }
  function view(inner) {
    if (PLAYER !== P) return;
    clearInterval(P.timer);
    const root = show(`<div class="phone">${Views.phoneHead(P.name, P.char, P.score)}${inner}</div>`);
    return root;
  }
  function waiting(title, sub) {
    view(`<div class="panel status-card"><img class="char-big" src="${charImg(P.char)}" alt=""><div class="big">${title}</div><p class="muted">${sub}</p></div>`);
  }
  function showQuestion(q, locked) {
    P.q = q;
    const end = performance.now() + (q.remaining ?? q.time * 1000);
    const root = view(`<div class="row" style="justify-content:space-between"><span class="pill">Q${q.index + 1} of ${q.total}</span><span class="pill timer-pill" data-timer>${CLOCK}<b data-secs>${q.time}</b></span></div>
      <div class="panel" style="padding:14px;text-align:center;font-weight:600;font-size:clamp(17px,4.6vw,22px)">${esc(q.text)}</div>
      ${Views.answers(q, { clickable: true, phone: true })}`);
    const tick = () => { const ms = Math.max(0, end - performance.now()); Views.updateTimer(root, ms, q.time); if (!ms) clearInterval(P.timer); };
    tick(); P.timer = setInterval(tick, 200);
    $$('button.ans', root).forEach(b => b.onclick = () => {
      if (P.locked != null) return;
      P.locked = +b.dataset.ans;
      Sound.play('lock');
      if (navigator.vibrate) navigator.vibrate(40);
      P.conn.send({ t: 'answer', choice: P.locked, index: q.index });
      $$('button.ans', root).forEach(x => { x.disabled = true; if (x !== b) x.classList.add('dim'); else x.classList.add('picked'); });
    });
    if (locked != null) lockedView(locked);
  }
  function lockedView(choice) {
    const q = P.q;
    view(`<div class="panel status-card"><div class="ans a${choice}" style="width:100%;justify-content:center;pointer-events:none"><span class="ico">${ANSWER_ICONS[choice]}</span><span class="txt">${esc(q ? q.answers[choice] : '')}</span></div>
      <div class="big">Locked in!</div><p class="muted waiting-dots">Waiting for everyone</p></div>`);
  }
  function handle(m) {
    if (P.dead) return;
    switch (m.t) {
      case 'error': P.dead = true; PLAYER = null; P.conn.close(); onFail(m.error); return;
      case 'welcome':
        P.joined = true; P.retries = 0; P.score = m.score; P.char = m.char; P.name = m.name;
        sessionStorage.setItem('tt_session', JSON.stringify({ pin: P.pin, key: P.key, name: P.name, char: P.char }));
        Sound.play('join');
        if (m.phase === 'question') { P.locked = m.locked ?? null; showQuestion(m.question, m.locked); }
        else if (m.phase === 'podium') endView(m.end);
        else waiting("You're in!", `See your name on the big screen? Get ready for <b>${esc(m.quizTitle || 'the quiz')}</b>.`);
        return;
      case 'lobby': P.score = 0; waiting('New round!', 'The host is starting another game. Stay tuned!'); return;
      case 'ready':
        P.locked = null;
        view(`<div class="panel status-card"><div class="big">Question ${m.index + 1}</div><div class="row center"><span class="pill">${esc(m.category)}</span><span class="pill ${m.difficulty}">${DIFF_LABEL[m.difficulty]}</span></div><img class="char-big" src="${charImg(P.char)}" alt=""><p class="muted">Eyes on the TV!</p></div>`);
        return;
      case 'question': P.locked = null; Sound.play('whoosh'); showQuestion(m); return;
      case 'locked': if (P.locked == null) P.locked = m.choice; lockedView(m.choice); return;
      case 'result': {
        P.score = m.score;
        Sound.play(m.correct ? 'correct' : 'wrong');
        if (navigator.vibrate) navigator.vibrate(m.correct ? [30, 40, 30] : 200);
        view(`<div class="panel status-card ${m.correct ? 'good' : 'bad'}">
          <div class="big">${m.correct ? 'Correct!' : m.answered ? 'Not quite!' : "Time's up!"}</div>
          ${m.correct ? `<div class="pts-pop">+${fmt(m.points)}</div>` : `<p>The answer was <b>${esc(m.correctAnswers.join(' / '))}</b></p>`}
          ${m.streak > 1 ? `<div class="streak">🔥 Answer streak: ${m.streak}</div>` : ''}
          <img class="char-big" src="${charImg(P.char)}" alt="">
          <p>You're in <b>${ordinal(m.rank)}</b> place of ${m.players}</p></div>`);
        return;
      }
      case 'board': P.score = m.score; waiting(`${ordinal(m.rank)} place`, `${fmt(m.score)} points so far. Next question coming up!`); return;
      case 'end': endView(m); return;
      case 'kicked': P.dead = true; PLAYER = null; sessionStorage.removeItem('tt_session'); JoinScreen(P.pin, 'The host removed you from the game.'); return;
      case 'closed': P.dead = true; PLAYER = null; sessionStorage.removeItem('tt_session'); JoinScreen('', 'The host ended the game. Thanks for playing!'); return;
    }
  }
  function endView(m) {
    P.score = m.score;
    if (m.rank <= 3) { FX.confetti(); Sound.play('fanfare'); }
    view(`<div class="panel status-card${m.rank <= 3 ? ' good' : ''}"><div class="big">${m.rank === 1 ? 'You won!' : m.rank <= 3 ? 'On the podium!' : 'Game over!'}</div>
      <img class="char-big" src="${charImg(P.char)}" alt="">
      <p style="font-size:22px">You finished <b>${ordinal(m.rank)}</b> of ${m.players} with <b>${fmt(m.score)}</b> points</p>
      ${m.top ? `<div style="width:100%">${Views.board(m.top.map((p, i) => ({ ...p, rank: i + 1 })))}</div>` : ''}
      <p class="muted tiny">Stay here: if the host plays again you'll join automatically.</p></div>`);
  }
  view(`<div class="panel status-card"><div class="big">Joining…</div><p class="muted waiting-dots">Finding game ${esc(P.pin)}</p></div>`);
  connect();
}

/* ================= boot ================= */
function boot() {
  FX.snow(); FX.lights();
  let lt; addEventListener('resize', () => { clearTimeout(lt); lt = setTimeout(FX.lights, 300); });
  const mb = $('#musicBtn'), sb = $('#sfxBtn');
  const sync = () => { mb.classList.toggle('on', Sound.musicOn); mb.setAttribute('aria-pressed', Sound.musicOn); sb.classList.toggle('on', Sound.sfxOn); sb.setAttribute('aria-pressed', Sound.sfxOn); };
  mb.onclick = () => { Sound.toggleMusic(); sync(); UI.toast(Sound.musicOn ? '🎵 Christmas music on' : 'Music off'); };
  sb.onclick = () => { Sound.setSfx(!Sound.sfxOn); Sound.init(); sync(); Sound.play('click'); };
  $('#fsBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => { }); };
  $('#brandBtn').onclick = () => { history.replaceState(null, '', location.pathname); go(Home); };
  document.addEventListener('pointerdown', () => Sound.init(), { once: true });
  sync();
  addEventListener('beforeunload', e => { if (HOST && HOST.game.phase !== 'podium' && HOST.game.players.size && HOST.mode === 'multi') { e.preventDefault(); e.returnValue = ''; } });
  const m = location.hash.match(/join=(\d{6})/);
  if (m) JoinScreen(m[1]); else Home();
}
document.addEventListener('DOMContentLoaded', boot);
