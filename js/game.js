/* Tinsel Trivia — game engine. Runs on the host (TV) device and is the single source of truth.
   Phases: lobby -> ready -> question -> reveal -> leaderboard -> ... -> podium */
const READY_MS = 3200;

function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Turn a quiz + host settings into the playable question list.
 *  Questions are always in a fresh random order with shuffled answers, and questions not played
 *  recently on this device come first, so nothing repeats until the whole pool has been used.
 *  Pass commit=true when a game actually starts, to remember what was played. */
function buildRound(quiz, s, commit = false) {
  let list = quiz.questions.filter(x => Store.validateQuestion(x).length === 0);
  if (s.difficulty && s.difficulty !== 'all') list = list.filter(x => x.difficulty === s.difficulty);
  if (s.categories && s.categories.length) list = list.filter(x => s.categories.includes(x.category));
  const key = 'tt_seen_' + quiz.id;
  let seen; try { seen = new Set(JSON.parse(localStorage.getItem(key)) || []); } catch { seen = new Set(); }
  const fresh = shuffle(list.filter(x => !seen.has(x.text))), old = shuffle(list.filter(x => seen.has(x.text)));
  list = [...fresh, ...old];
  const n = s.count && s.count > 0 ? Math.min(s.count, list.length) : list.length;
  list = list.slice(0, n);
  if (commit) {
    const played = list.map(x => x.text);
    const next = fresh.length <= n ? played : [...seen, ...played];
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { }
  }
  return list.map(x => {
    let answers = x.answers.map((text, i) => ({ text, ok: x.correct.includes(i) }));
    answers = shuffle(answers);
    return { ...x, answers: answers.map(a => a.text), correct: answers.map((a, i) => a.ok ? i : -1).filter(i => i >= 0) };
  });
}

/** Points for a correct answer: full points for instant answers, down to half at the buzzer. */
function scoreFor(q, elapsedMs) {
  const frac = Math.min(1, Math.max(0, elapsedMs / (q.time * 1000)));
  return Math.round(q.points * (1 - frac / 2));
}

class HostGame {
  constructor(questions, settings, hooks) {
    this.questions = questions;
    this.settings = settings;
    this.hooks = hooks; // { render(reason), sendTo(key,msg), broadcast(msg), sound(name) }
    this.players = new Map();
    this.phase = 'lobby';
    this.index = -1;
    this.timers = [];
    this.answers = new Map();
    this.joinOrder = 0;
  }
  get q() { return this.questions[this.index]; }
  get total() { return this.questions.length; }
  get isLast() { return this.index >= this.total - 1; }
  list() { return [...this.players.values()]; }
  active() { return this.list().filter(p => p.connected); }
  ranked() { return this.list().sort((a, b) => b.score - a.score || a.order - b.order); }
  rankOf(key) { return this.ranked().findIndex(p => p.key === key) + 1; }
  clear() { this.timers.forEach(clearTimeout); this.timers = []; clearInterval(this.tickTimer); }
  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }

  /* ---------- players ---------- */
  join(key, name, char, opts = {}) {
    name = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 16);
    if (!name) return { ok: false, error: 'Please enter a nickname.' };
    const existing = this.players.get(key);
    if (existing) { // reconnect
      existing.connected = true; existing.char = CHAR_BY_ID[char] ? char : existing.char;
      this.hooks.render('players');
      return { ok: true, player: existing, rejoin: true };
    }
    if (this.list().some(p => p.name.toLowerCase() === name.toLowerCase())) return { ok: false, error: `"${name}" is already taken — try another nickname.` };
    if (this.phase === 'podium') return { ok: false, error: 'This game has finished. Ask the host to start a new one.' };
    const p = { key, name, char: CHAR_BY_ID[char] ? char : 'santa', score: 0, streak: 0, last: null, connected: true, order: this.joinOrder++, bot: !!opts.bot, local: !!opts.local };
    this.players.set(key, p);
    this.hooks.sound('join');
    this.hooks.render('players');
    return { ok: true, player: p };
  }
  leave(key) {
    const p = this.players.get(key); if (!p) return;
    if (this.phase === 'lobby') this.players.delete(key); else p.connected = false;
    this.hooks.render('players');
    if (this.phase === 'question') this.checkAllAnswered();
  }
  kick(key) { this.players.delete(key); this.hooks.render('players'); }

  /* ---------- flow ---------- */
  start() {
    if (!this.total) return;
    this.clear();
    for (const p of this.players.values()) { p.score = 0; p.streak = 0; p.last = null; }
    this.index = -1;
    this.nextQuestion();
  }
  nextQuestion() {
    this.clear();
    this.index++;
    if (this.index >= this.total) return this.toPodium();
    this.phase = 'ready';
    const q = this.q;
    this.hooks.broadcast({ t: 'ready', index: this.index, total: this.total, category: q.category, difficulty: q.difficulty });
    this.hooks.sound('whoosh');
    this.hooks.render('phase');
    this.later(() => this.toQuestion(), READY_MS);
  }
  questionPayload() {
    const q = this.q;
    return { t: 'question', index: this.index, total: this.total, text: q.text, answers: q.answers, time: q.time, points: q.points,
      category: q.category, difficulty: q.difficulty, remaining: Math.max(0, q.time * 1000 - (performance.now() - this.startedAt)) };
  }
  toQuestion() {
    this.clear();
    this.phase = 'question';
    this.answers = new Map();
    this.startedAt = performance.now();
    this.hooks.broadcast(this.questionPayload());
    this.hooks.render('phase');
    const q = this.q;
    let lastSec = q.time;
    this.tickTimer = setInterval(() => {
      const left = Math.ceil((q.time * 1000 - (performance.now() - this.startedAt)) / 1000);
      if (left !== lastSec && left > 0) { lastSec = left; this.hooks.sound(left <= 5 ? 'tickUrgent' : 'tick'); }
      this.hooks.render('tick');
    }, 100);
    this.later(() => { this.hooks.sound('timeup'); this.toReveal(); }, q.time * 1000);
    // CPU elves in solo mode
    for (const p of this.players.values()) if (p.bot) {
      const skill = { easy: .8, medium: .6, hard: .42 }[q.difficulty] || .6;
      const delay = 1200 + Math.random() * q.time * 1000 * 0.7;
      this.later(() => {
        const right = Math.random() < skill;
        const wrongs = q.answers.map((_, i) => i).filter(i => !q.correct.includes(i));
        const choice = right || !wrongs.length ? q.correct[0] : wrongs[Math.floor(Math.random() * wrongs.length)];
        this.answer(p.key, choice, this.index);
      }, delay);
    }
  }
  timeLeft() { return this.phase === 'question' ? Math.max(0, this.q.time * 1000 - (performance.now() - this.startedAt)) : 0; }
  answer(key, choice, index) {
    if (this.phase !== 'question' || index !== this.index || this.answers.has(key)) return;
    const p = this.players.get(key); if (!p) return;
    choice = Number(choice);
    if (!(choice >= 0 && choice < this.q.answers.length)) return;
    this.answers.set(key, { choice, elapsed: performance.now() - this.startedAt });
    this.hooks.sendTo(key, { t: 'locked', choice });
    this.hooks.render('answers');
    this.checkAllAnswered();
  }
  checkAllAnswered() {
    const act = this.active();
    if (act.length && act.every(p => this.answers.has(p.key))) {
      this.clear();
      this.later(() => this.toReveal(), 600);
    }
  }
  skip() { if (this.phase === 'question') this.toReveal(); }
  counts() {
    const c = this.q.answers.map(() => 0);
    for (const a of this.answers.values()) c[a.choice]++;
    return c;
  }
  toReveal() {
    this.clear();
    this.phase = 'reveal';
    const q = this.q;
    for (const p of this.players.values()) {
      const a = this.answers.get(p.key);
      const correct = !!a && q.correct.includes(a.choice);
      let pts = 0;
      if (correct) {
        p.streak++;
        pts = scoreFor(q, a.elapsed) + (q.points > 0 ? Math.min(500, Math.max(0, p.streak - 1) * 100) : 0);
      } else p.streak = 0;
      p.score += pts;
      p.last = { answered: !!a, choice: a ? a.choice : null, correct, points: pts };
    }
    const ranked = this.ranked();
    for (const p of ranked) {
      this.hooks.sendTo(p.key, { t: 'result', ...p.last, score: p.score, streak: p.streak, rank: ranked.indexOf(p) + 1, players: ranked.length,
        correctAnswers: q.correct.map(i => q.answers[i]), isLast: this.isLast });
    }
    this.hooks.sound('reveal');
    this.hooks.render('phase');
    if (this.settings.autoAdvance) this.later(() => this.advance(), 6000);
  }
  toLeaderboard() {
    this.clear();
    this.phase = 'leaderboard';
    const ranked = this.ranked();
    ranked.forEach((p, i) => this.hooks.sendTo(p.key, { t: 'board', rank: i + 1, score: p.score, players: ranked.length }));
    this.hooks.sound('drum');
    this.hooks.render('phase');
    if (this.settings.autoAdvance) this.later(() => this.advance(), 6000);
  }
  advance() {
    if (this.phase === 'reveal') return this.isLast ? this.toPodium() : this.toLeaderboard();
    if (this.phase === 'leaderboard') return this.nextQuestion();
  }
  toPodium() {
    this.clear();
    this.phase = 'podium';
    const ranked = this.ranked();
    const top = ranked.slice(0, 3).map(p => ({ name: p.name, char: p.char, score: p.score }));
    ranked.forEach((p, i) => this.hooks.sendTo(p.key, { t: 'end', rank: i + 1, score: p.score, players: ranked.length, top }));
    this.hooks.sound('fanfare');
    this.hooks.render('phase');
  }
  /** Message to bring a (re)connecting phone up to date. */
  snapshotFor(key) {
    const p = this.players.get(key);
    const base = { t: 'welcome', key, name: p.name, char: p.char, score: p.score, phase: this.phase, quizTitle: this.settings.title };
    if (this.phase === 'question') { base.question = this.questionPayload(); const a = this.answers.get(key); if (a) base.locked = a.choice; }
    if (this.phase === 'podium') base.end = { rank: this.rankOf(key), score: p.score, players: this.players.size };
    return base;
  }
  playAgain() {
    this.clear();
    this.index = -1;
    this.phase = 'lobby';
    for (const [k, p] of this.players) { if (!p.connected) this.players.delete(k); else { p.score = 0; p.streak = 0; p.last = null; } }
    this.hooks.broadcast({ t: 'lobby' });
    this.hooks.render('phase');
  }
  destroy() { this.clear(); }
}
