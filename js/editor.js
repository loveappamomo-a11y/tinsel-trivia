/* Tinsel Trivia — admin quiz editor: quizzes, questions, answers, timers, points, images,
   difficulty, categories, import/export and a live TV + phone preview. Saves automatically. */
const Editor = (() => {
  const TIMES = [5, 10, 15, 20, 30, 45, 60, 90, 120];
  const POINTS = [[0, 'No points (just for fun)'], [500, 'Half (500)'], [1000, 'Standard (1,000)'], [2000, 'Double (2,000)']];

  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const slug = s => (s || 'quiz').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'quiz';
  function exportQuiz(id) { const qz = Store.get(id); download(slug(qz.title) + '.tinsel.json', Store.exportJSON(id)); UI.toast('Quiz exported'); }
  function importQuiz(after) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      f.text().then(t => { const qz = Store.importJSON(t); UI.toast(`Imported "${qz.title}"`); after(qz); }).catch(e => UI.toast(e.message || 'Could not read that file', true));
    };
    inp.click();
  }
  function playTest(quizId) {
    const name = localStorage.getItem('tt_name') || 'Host';
    const char = localStorage.getItem('tt_char') || 'santa';
    go(() => startHost({ quizId, difficulty: 'all', categories: null, count: 0, shuffleQ: false, shuffleA: false, autoAdvance: false }, 'solo', { name, char }));
  }
  function hostQuiz(quizId) { go(HostSetup, 'multi', quizId); }

  /* ---------------- quiz list ---------------- */
  function list() {
    const quizzes = Store.all();
    const root = show(`<div class="ed-top"><h2>Quiz Editor</h2><span class="spacer"></span>
        <button class="btn wood sm" id="cats">Manage categories</button>
        <button class="btn blue sm" id="imp">Import quiz</button>
        <button class="btn gold" id="new">+ New quiz</button></div>
      <div class="quiz-grid">${quizzes.map(qz => {
        const ready = qz.questions.filter(x => !Store.validateQuestion(x).length).length;
        const cats = [...new Set(qz.questions.map(x => x.category))];
        const diff = ['easy', 'medium', 'hard'].map(d => [d, qz.questions.filter(x => x.difficulty === d).length]).filter(x => x[1]);
        return `<div class="panel qz" data-id="${qz.id}">
          <div class="row" style="gap:8px"><h3>${esc(qz.title)}</h3>${qz.builtin ? '<span class="badge-builtin">Built-in</span>' : ''}</div>
          <p class="muted tiny" style="margin:0">${esc(qz.description || 'No description yet.')}</p>
          <div class="meta"><span>${qz.questions.length} questions</span><span>${ready} ready</span><span>${cats.length} categories</span>
            ${diff.map(([d, n]) => `<span><i class="dot ${d}"></i>${n} ${d}</span>`).join('')}</div>
          ${!qz.builtin && qz.updatedAt ? `<div class="muted tiny">Saved ${new Date(qz.updatedAt).toLocaleString()}</div>` : ''}
          <div class="acts">
            <button class="btn sm" data-act="edit">${qz.builtin ? 'Copy & edit' : 'Edit'}</button>
            <button class="btn red sm" data-act="host">Host</button>
            <button class="btn blue sm" data-act="preview">Preview</button>
            <button class="btn ghost sm" data-act="dup">Duplicate</button>
            <button class="btn ghost sm" data-act="export">Export</button>
            ${qz.builtin ? '' : '<button class="btn ghost sm" data-act="del">Delete</button>'}
          </div></div>`;
      }).join('')}</div>`);
    $('#new', root).onclick = () => { const qz = Store.create(); open(qz.id); };
    $('#imp', root).onclick = () => importQuiz(() => list());
    $('#cats', root).onclick = () => manageCategories(() => list());
    $$('.qz', root).forEach(card => {
      const id = card.dataset.id;
      $$('[data-act]', card).forEach(b => b.onclick = async () => {
        const act = b.dataset.act;
        if (act === 'edit') open(id);
        if (act === 'host') hostQuiz(id);
        if (act === 'preview') { const qz = Store.get(id); if (qz.questions.length) preview(qz, 0); }
        if (act === 'dup') { Store.duplicate(id); UI.toast('Quiz duplicated'); list(); }
        if (act === 'export') exportQuiz(id);
        if (act === 'del' && await UI.confirm('Delete quiz?', `"${Store.get(id).title}" and all its questions will be permanently deleted. Export it first if you want a backup.`, 'Delete')) { Store.remove(id); UI.toast('Quiz deleted'); list(); }
      });
    });
  }

  /* ---------------- categories ---------------- */
  function manageCategories(after) {
    const m = UI.modal(`<h2>Categories</h2><div id="catList"></div>
      <div class="row" style="margin-top:12px"><input class="input" id="newCat" maxlength="30" placeholder="New category, e.g. Grandma's Kitchen" style="flex:1"><button class="btn sm" id="addCat">Add</button></div>
      <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn gold sm" data-close>Done</button></div>`, { onClose: after });
    function draw() {
      const cats = Store.categories();
      $('#catList', m.el).innerHTML = cats.map((c, i) => `<div class="cat-row"><input class="input" data-i="${i}" value="${esc(c)}" maxlength="30" style="flex:1"><button class="x-btn" data-del="${i}" title="Delete category">✕</button></div>`).join('');
      $$('[data-i]', m.el).forEach(inp => inp.onchange = () => {
        const from = cats[+inp.dataset.i], to = inp.value.trim();
        if (!to || to === from) { inp.value = from; return; }
        if (cats.includes(to)) { UI.toast('That category already exists', true); inp.value = from; return; }
        Store.renameCategory(from, to); UI.toast(`Renamed to "${to}"`); draw();
      });
      $$('[data-del]', m.el).forEach(b => b.onclick = () => {
        const name = cats[+b.dataset.del];
        if (cats.length <= 1) return UI.toast('Keep at least one category', true);
        const fallback = cats.find(c => c !== name);
        Store.deleteCategory(name, fallback); UI.toast(`Deleted. Its questions moved to "${fallback}"`); draw();
      });
    }
    $('#addCat', m.el).onclick = () => {
      const v = $('#newCat', m.el).value.trim(); if (!v) return;
      const cats = Store.categories(); if (cats.includes(v)) return UI.toast('That category already exists', true);
      Store.setCategories([...cats, v]); $('#newCat', m.el).value = ''; draw();
    };
    $('#newCat', m.el).onkeydown = e => { if (e.key === 'Enter') $('#addCat', m.el).click(); };
    draw();
  }

  /* ---------------- image helper ---------------- */
  function readImage(file) {
    return new Promise((res, rej) => {
      if (!file || !file.type.startsWith('image/')) return rej(new Error('Please choose an image file.'));
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 900, k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          let url = c.toDataURL('image/webp', 0.82);
          if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.85);
          res(url);
        };
        img.onerror = () => rej(new Error('That image could not be read.'));
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ---------------- quiz editor ---------------- */
  function open(id, qIndex = 0) {
    let quiz = Store.get(id);
    if (!quiz) return list();
    if (quiz.builtin) { quiz = Store.duplicate(id); UI.toast('Built-in quiz copied so you can customise it'); }
    quiz.defaults = quiz.defaults || { time: 15, points: 1000 };
    let sel = Math.min(qIndex, quiz.questions.length - 1);
    let saveT;
    const root = show(`<div class="ed-top">
        <button class="btn ghost sm" id="back">◀ All quizzes</button>
        <h2 id="topTitle"></h2><span class="save-state" id="saveState">All changes saved</span><span class="spacer"></span>
        <button class="btn blue sm" id="pv">Preview</button>
        <button class="btn gold sm" id="test">Play test</button>
        <button class="btn red sm" id="host">Host this quiz</button>
        <button class="btn ghost sm" id="more">More ▾</button>
      </div>
      <div class="editor">
        <aside class="ed-side">
          <div class="panel opt-list">
            <label class="field">Quiz title<input class="input" id="qTitle" maxlength="80"></label>
            <label class="field">Description<textarea class="input" id="qDesc" maxlength="300" rows="2" placeholder="What's this quiz about?"></textarea></label>
            <div class="ed-grid" style="grid-template-columns:1fr 1fr">
              <label class="field">Default timer<select class="input" id="dTime">${TIMES.map(t => `<option value="${t}">${t}s</option>`).join('')}</select></label>
              <label class="field">Default points<select class="input" id="dPts">${POINTS.map(([v, l]) => `<option value="${v}">${l.split(' (')[0]}</option>`).join('')}</select></label>
            </div>
            <button class="btn ghost sm" id="applyAll">Apply timer & points to all questions</button>
          </div>
          <div class="panel">
            <div class="row" style="margin-bottom:10px"><h3 style="margin:0">Questions <span class="muted" id="qCount"></span></h3><span class="spacer"></span><button class="btn sm" id="addQ">+ Add</button></div>
            <div class="qlist" id="qList"></div>
          </div>
        </aside>
        <section class="ed-main" id="qMain"></section>
      </div>`);

    function save(immediate) {
      $('#saveState', root).textContent = 'Saving…'; $('#saveState', root).classList.add('dirty');
      clearTimeout(saveT);
      const doSave = () => {
        if (Store.save(quiz)) { $('#saveState', root).textContent = 'All changes saved ✓'; $('#saveState', root).classList.remove('dirty'); }
        else { $('#saveState', root).textContent = 'Not saved: storage full'; UI.toast('Browser storage is full. Remove or shrink some images, or export the quiz.', true); }
      };
      immediate ? doSave() : (saveT = setTimeout(doSave, 350));
    }
    function drawMeta() {
      $('#topTitle', root).textContent = quiz.title || 'Untitled quiz';
      $('#qTitle', root).value = quiz.title; $('#qDesc', root).value = quiz.description || '';
      if (!TIMES.includes(+quiz.defaults.time)) quiz.defaults.time = 15;
      $('#dTime', root).value = String(quiz.defaults.time);
      $('#dPts', root).value = String(POINTS.some(p => p[0] === +quiz.defaults.points) ? quiz.defaults.points : 1000);
    }
    function drawList() {
      $('#qCount', root).textContent = `(${quiz.questions.length})`;
      $('#qList', root).innerHTML = quiz.questions.map((x, i) => {
        const errs = Store.validateQuestion(x);
        return `<button class="qitem${i === sel ? ' on' : ''}" data-i="${i}"><span class="n">${i + 1}</span>
          <span class="t">${esc(x.text || 'Untitled question')}<small><i class="dot ${x.difficulty}"></i>${esc(x.category)} · ${x.time}s · ${x.points ? fmt(x.points) : 0} pts${x.image ? ' · 🖼' : ''}</small></span>
          ${errs.length ? `<span class="err" title="${esc(errs.join(', '))}">!</span>` : '<span></span>'}</button>`;
      }).join('');
      $$('.qitem', root).forEach(b => b.onclick = () => { sel = +b.dataset.i; drawList(); drawQ(); });
    }
    function refreshItem() {
      const b = $(`.qitem[data-i="${sel}"]`, root); if (!b) return;
      const x = quiz.questions[sel], errs = Store.validateQuestion(x);
      b.querySelector('.t').innerHTML = `${esc(x.text || 'Untitled question')}<small><i class="dot ${x.difficulty}"></i>${esc(x.category)} · ${x.time}s · ${x.points ? fmt(x.points) : 0} pts${x.image ? ' · 🖼' : ''}</small>`;
      b.lastElementChild.outerHTML = errs.length ? `<span class="err" title="${esc(errs.join(', '))}">!</span>` : '<span></span>';
      const v = $('#valid', root);
      if (v) v.innerHTML = errs.length ? `<span style="color:#ff9aa2">⚠ ${esc(errs.join(' · '))}</span>` : '<span style="color:#9dffb4">✓ Ready to play</span>';
    }
    function drawQ() {
      const main = $('#qMain', root);
      if (!quiz.questions.length) {
        main.innerHTML = `<div class="panel status-card"><div class="big">No questions yet</div><p class="muted">Add your first question to get started.</p><button class="btn gold" id="firstQ">+ Add question</button></div>`;
        $('#firstQ', main).onclick = () => $('#addQ', root).click();
        return;
      }
      const x = quiz.questions[sel];
      const cats = Store.categories(); if (!cats.includes(x.category)) cats.push(x.category);
      const customTime = !TIMES.includes(+x.time), customPts = !POINTS.some(p => p[0] === +x.points);
      main.innerHTML = `
        <div class="panel">
          <div class="row" style="margin-bottom:12px"><h3 style="margin:0">Question ${sel + 1} of ${quiz.questions.length}</h3><span class="spacer"></span>
            <button class="btn ghost sm" id="up" ${sel === 0 ? 'disabled' : ''} title="Move up">▲</button>
            <button class="btn ghost sm" id="down" ${sel === quiz.questions.length - 1 ? 'disabled' : ''} title="Move down">▼</button>
            <button class="btn ghost sm" id="dupQ">Duplicate</button>
            <button class="btn ghost sm" id="delQ">Delete</button>
            <button class="btn blue sm" id="pvQ">Preview question</button></div>
          <label class="field">Question<textarea class="input" id="qText" maxlength="200" rows="2" placeholder="e.g. What colour is Rudolph's nose?" style="font-size:20px">${esc(x.text)}</textarea></label>
          <div class="muted tiny" style="text-align:right"><span id="qLen">${x.text.length}</span>/200</div>
          <div id="valid" style="margin-top:4px"></div>
        </div>
        <div class="panel">
          <div class="row" style="margin-bottom:12px"><h3 style="margin:0">Answers</h3><span class="muted tiny">Tap ✓ to mark correct answers (one or more)</span><span class="spacer"></span>
            ${x.answers.length < 4 ? '<button class="btn sm" id="addA">+ Add answer</button>' : ''}
            <button class="btn ghost sm" id="tf">Make True / False</button></div>
          <div class="ans-edit">${x.answers.map((a, i) => `
            <div class="ae a${i}${x.correct.includes(i) ? ' is-correct' : ''}">
              <span class="ico">${ANSWER_ICONS[i]}</span>
              <input class="input" data-a="${i}" maxlength="80" placeholder="Answer ${i + 1}${i > 1 ? ' (optional)' : ''}" value="${esc(a)}">
              <button class="tick${x.correct.includes(i) ? ' on' : ''}" data-c="${i}" title="Mark as correct">✓</button>
              ${x.answers.length > 2 ? `<button class="x-btn" data-rm="${i}" title="Remove answer">✕</button>` : ''}
            </div>`).join('')}</div>
        </div>
        <div class="panel">
          <h3>Settings</h3>
          <div class="ed-grid">
            <label class="field">Timer
              <select class="input" id="time">${TIMES.map(t => `<option value="${t}">${t} seconds</option>`).join('')}<option value="custom">Custom…</option></select>
              <input class="input ${customTime ? '' : 'hidden'}" id="timeC" type="number" min="5" max="240" value="${x.time}"></label>
            <label class="field">Points
              <select class="input" id="pts">${POINTS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}<option value="custom">Custom…</option></select>
              <input class="input ${customPts ? '' : 'hidden'}" id="ptsC" type="number" min="0" max="10000" step="50" value="${x.points}"></label>
            <label class="field">Category
              <select class="input" id="cat">${cats.map(c => `<option>${esc(c)}</option>`).join('')}<option value="__new">+ New category…</option></select></label>
            <div class="field">Difficulty<div class="seg" id="diff">${['easy', 'medium', 'hard'].map(d => `<button data-d="${d}" class="${d[0]}${x.difficulty === d ? ' on' : ''}">${DIFF_LABEL[d]}</button>`).join('')}</div></div>
          </div>
        </div>
        <div class="panel">
          <h3>Image <span class="muted tiny">(optional, shown on the TV)</span></h3>
          <div class="img-drop" id="drop">
            ${x.image ? `<img src="${esc(x.image)}" alt="Question image">` : '<p class="muted" style="margin:0">Drag & drop a picture here, or upload one</p>'}
            <div class="row center"><button class="btn sm" id="upl">${x.image ? 'Replace image' : 'Upload image'}</button>${x.image ? '<button class="btn ghost sm" id="rmImg">Remove</button>' : ''}</div>
            <div class="row" style="width:100%"><input class="input" id="imgUrl" placeholder="…or paste an image link (https://…)" style="flex:1"><button class="btn ghost sm" id="useUrl">Use link</button></div>
          </div>
        </div>`;
      $('#time', main).value = customTime ? 'custom' : String(x.time);
      $('#pts', main).value = customPts ? 'custom' : String(x.points);
      $('#cat', main).value = x.category;
      refreshItem();

      const changed = (rerenderList) => { save(); rerenderList ? drawList() : refreshItem(); };
      $('#qText', main).oninput = e => { x.text = e.target.value; $('#qLen', main).textContent = x.text.length; changed(); };
      $$('[data-a]', main).forEach(inp => inp.oninput = () => { x.answers[+inp.dataset.a] = inp.value; changed(); });
      $$('[data-c]', main).forEach(b => b.onclick = () => {
        const i = +b.dataset.c;
        x.correct = x.correct.includes(i) ? x.correct.filter(c => c !== i) : [...x.correct, i].sort();
        Sound.play('click'); save(); drawQ(); drawList();
      });
      $$('[data-rm]', main).forEach(b => b.onclick = () => {
        const i = +b.dataset.rm;
        x.answers.splice(i, 1);
        x.correct = x.correct.filter(c => c !== i).map(c => c > i ? c - 1 : c);
        save(); drawQ(); drawList();
      });
      const addA = $('#addA', main); if (addA) addA.onclick = () => { x.answers.push(''); save(); drawQ(); $$('[data-a]', main).pop().focus(); };
      $('#tf', main).onclick = () => { x.answers = ['True', 'False']; x.correct = [0]; save(); drawQ(); drawList(); };
      $('#time', main).onchange = e => {
        if (e.target.value === 'custom') { $('#timeC', main).classList.remove('hidden'); $('#timeC', main).focus(); return; }
        $('#timeC', main).classList.add('hidden'); x.time = +e.target.value; $('#timeC', main).value = x.time; changed();
      };
      $('#timeC', main).oninput = e => { x.time = Math.round(+e.target.value); changed(); };
      $('#pts', main).onchange = e => {
        if (e.target.value === 'custom') { $('#ptsC', main).classList.remove('hidden'); $('#ptsC', main).focus(); return; }
        $('#ptsC', main).classList.add('hidden'); x.points = +e.target.value; $('#ptsC', main).value = x.points; changed();
      };
      $('#ptsC', main).oninput = e => { x.points = Math.round(+e.target.value); changed(); };
      $('#cat', main).onchange = e => {
        if (e.target.value !== '__new') { x.category = e.target.value; return changed(); }
        const m = UI.modal(`<h2>New category</h2><input class="input" id="nc" maxlength="30" placeholder="e.g. Our Family Traditions"><div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost sm" data-close>Cancel</button><button class="btn sm" id="ncOk">Create</button></div>`, { onClose: () => drawQ() });
        $('#nc', m.el).focus();
        const ok = () => {
          const v = $('#nc', m.el).value.trim(); if (!v) return;
          const cs = Store.categories(); if (!cs.includes(v)) Store.setCategories([...cs, v]);
          x.category = v; save(); drawList(); m.close();
        };
        $('#ncOk', m.el).onclick = ok; $('#nc', m.el).onkeydown = e2 => { if (e2.key === 'Enter') ok(); };
      };
      $$('#diff button', main).forEach(b => b.onclick = () => { x.difficulty = b.dataset.d; $$('#diff button', main).forEach(o => o.classList.toggle('on', o === b)); changed(); });
      const setImg = url => { x.image = url; save(true); drawQ(); drawList(); };
      $('#upl', main).onclick = () => {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
        inp.onchange = () => readImage(inp.files[0]).then(setImg).catch(e => UI.toast(e.message, true));
        inp.click();
      };
      const rm = $('#rmImg', main); if (rm) rm.onclick = () => setImg('');
      $('#useUrl', main).onclick = () => {
        const u = $('#imgUrl', main).value.trim();
        if (!/^https?:\/\/\S+$/i.test(u)) return UI.toast('Paste a full image link starting with https://', true);
        const test = new Image();
        test.onload = () => setImg(u);
        test.onerror = () => UI.toast('That link did not load as an image', true);
        test.src = u;
      };
      const drop = $('#drop', main);
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); readImage(e.dataTransfer.files[0]).then(setImg).catch(er => UI.toast(er.message, true)); };
      $('#up', main).onclick = () => { [quiz.questions[sel - 1], quiz.questions[sel]] = [quiz.questions[sel], quiz.questions[sel - 1]]; sel--; save(); drawList(); drawQ(); };
      $('#down', main).onclick = () => { [quiz.questions[sel + 1], quiz.questions[sel]] = [quiz.questions[sel], quiz.questions[sel + 1]]; sel++; save(); drawList(); drawQ(); };
      $('#dupQ', main).onclick = () => { const c = JSON.parse(JSON.stringify(x)); c.id = Store.uid(); quiz.questions.splice(sel + 1, 0, c); sel++; save(); drawList(); drawQ(); UI.toast('Question duplicated'); };
      $('#delQ', main).onclick = async () => {
        if (!(await UI.confirm('Delete question?', `"${x.text || 'Untitled question'}" will be removed from this quiz.`, 'Delete'))) return;
        quiz.questions.splice(sel, 1); sel = Math.max(0, Math.min(sel, quiz.questions.length - 1)); save(true); drawList(); drawQ();
      };
      $('#pvQ', main).onclick = () => preview(quiz, sel);
    }

    $('#qTitle', root).oninput = e => { quiz.title = e.target.value; $('#topTitle', root).textContent = quiz.title || 'Untitled quiz'; save(); };
    $('#qDesc', root).oninput = e => { quiz.description = e.target.value; save(); };
    $('#dTime', root).onchange = e => { quiz.defaults.time = +e.target.value; save(); };
    $('#dPts', root).onchange = e => { quiz.defaults.points = +e.target.value; save(); };
    $('#applyAll', root).onclick = async () => {
      if (!(await UI.confirm('Apply to all?', `Set every question to ${quiz.defaults.time} seconds and ${fmt(quiz.defaults.points)} points?`, 'Apply', false))) return;
      quiz.questions.forEach(x => { x.time = quiz.defaults.time; x.points = quiz.defaults.points; });
      save(true); drawList(); drawQ(); UI.toast('Updated all questions');
    };
    $('#addQ', root).onclick = () => { quiz.questions.splice(sel + 1, 0, Store.newQuestion(quiz.defaults)); sel = quiz.questions.length === 1 ? 0 : sel + 1; save(); drawList(); drawQ(); $('#qText', root).focus(); };
    $('#back', root).onclick = () => { clearTimeout(saveT); Store.save(quiz); list(); };
    $('#pv', root).onclick = () => quiz.questions.length ? preview(quiz, sel) : UI.toast('Add a question first', true);
    $('#test', root).onclick = () => {
      Store.save(quiz);
      if (!quiz.questions.some(x => !Store.validateQuestion(x).length)) return UI.toast('Finish at least one question (text, answers and a correct answer) first', true);
      playTest(quiz.id);
    };
    $('#host', root).onclick = () => { Store.save(quiz); hostQuiz(quiz.id); };
    $('#more', root).onclick = () => {
      const m = UI.modal(`<h2>More options</h2><div class="opt-list">
        <button class="btn blue block" id="mExp">Export quiz file (.json)</button>
        <button class="btn ghost block" id="mDup">Duplicate quiz</button>
        <button class="btn wood block" id="mCats">Manage categories</button>
        <button class="btn red block" id="mDel">Delete quiz</button>
        <button class="btn ghost block" data-close>Close</button></div>`);
      $('#mExp', m.el).onclick = () => { Store.save(quiz); exportQuiz(quiz.id); m.close(); };
      $('#mDup', m.el).onclick = () => { Store.save(quiz); const c = Store.duplicate(quiz.id); m.close(); open(c.id); UI.toast('Now editing the copy'); };
      $('#mCats', m.el).onclick = () => { Store.save(quiz); m.close(); manageCategories(() => open(quiz.id, sel)); };
      $('#mDel', m.el).onclick = async () => {
        m.close();
        if (await UI.confirm('Delete quiz?', `"${quiz.title}" and all its questions will be permanently deleted.`, 'Delete')) { clearTimeout(saveT); Store.remove(quiz.id); UI.toast('Quiz deleted'); list(); }
      };
    };
    drawMeta(); drawList(); drawQ();
  }

  /* ---------------- preview (TV + phone) ---------------- */
  function preview(quiz, start = 0) {
    const qs = quiz.questions;
    let i = start, phase = 'question', t0 = performance.now(), picked = null, timer = null;
    const me = { name: localStorage.getItem('tt_name') || 'You', char: localStorage.getItem('tt_char') || 'santa' };
    const m = UI.modal(`<div class="row" style="margin-bottom:14px"><h2 style="margin:0">Preview</h2><span class="muted tiny">Exactly what players will see. Tap an answer on the phone to try it.</span><span class="spacer"></span>
        <select class="input" id="pvSel" style="width:auto;max-width:260px">${qs.map((x, k) => `<option value="${k}">${k + 1}. ${esc((x.text || 'Untitled').slice(0, 40))}</option>`).join('')}</select>
        <button class="btn ghost sm" id="pvPrev">◀</button><button class="btn ghost sm" id="pvNext">▶</button>
        <button class="btn gold sm" id="pvReveal">Show answer</button><button class="btn sm" id="pvRestart">Restart timer</button><button class="btn red sm" data-close>Close</button></div>
      <div id="pvWarn"></div>
      <div class="pv"><div class="tv"><div class="tv-inner" id="pvTv"></div></div><div class="mock-phone" id="pvPhone"></div></div>`, { wide: true, onClose: () => clearInterval(timer) });
    const tv = $('#pvTv', m.el), phone = $('#pvPhone', m.el);
    function q() { return qs[i]; }
    function msLeft() { return Math.max(0, q().time * 1000 - (performance.now() - t0)); }
    function counts() { return q().answers.map((_, k) => (k === picked ? 1 : 0)); }
    function draw() {
      const x = q();
      const errs = Store.validateQuestion(x);
      $('#pvWarn', m.el).innerHTML = errs.length ? `<p style="color:#ff9aa2;margin:0 0 10px">⚠ This question isn't ready and will be skipped in games: ${esc(errs.join(' · '))}</p>` : '';
      $('#pvSel', m.el).value = String(i);
      $('#pvReveal', m.el).textContent = phase === 'reveal' ? 'Back to question' : 'Show answer';
      const shown = { ...x, answers: x.answers.map((a, k) => a || `Answer ${k + 1}`) };
      tv.innerHTML = Views.stage(shown, { index: i, total: qs.length, phase, msLeft: msLeft(), counts: counts(), answered: picked == null ? 0 : 1, players: 1 })
        .replace('class="stage"', 'class="stage" style="min-height:0;height:100%;gap:1.4cqw"');
      const head = Views.phoneHead(me.name, me.char, 0);
      if (phase === 'question' && picked == null) {
        phone.innerHTML = `${head}<div class="row" style="justify-content:space-between"><span class="pill" style="font-size:12px;padding:5px 10px">Q${i + 1}</span><span class="pill timer-pill" data-timer style="font-size:16px;min-width:0;padding:4px 10px">${CLOCK}<b data-secs>${Math.ceil(msLeft() / 1000)}</b></span></div>
          <div class="panel" style="padding:10px;font-size:14px;text-align:center;font-weight:600">${esc(x.text || 'Untitled question')}</div>${Views.answers(shown, { clickable: true, phone: true })}`;
        $$('button.ans', phone).forEach(b => b.onclick = () => { picked = +b.dataset.ans; Sound.play('lock'); draw(); });
      } else if (phase === 'question') {
        phone.innerHTML = `${head}<div class="panel status-card"><div class="ans a${picked}" style="width:100%;pointer-events:none;flex-direction:row"><span class="ico">${ANSWER_ICONS[picked]}</span><span class="txt">${esc(shown.answers[picked])}</span></div><div class="big">Locked in!</div><p class="muted tiny">Waiting for the timer…</p></div>`;
      } else {
        const ok = picked != null && x.correct.includes(picked);
        const pts = ok ? scoreFor(x, performance.now() - t0 > x.time * 1000 ? x.time * 1000 : (performance.now() - t0)) : 0;
        phone.innerHTML = `${head}<div class="panel status-card ${ok ? 'good' : 'bad'}"><div class="big">${ok ? 'Correct!' : picked == null ? "Time's up!" : 'Not quite!'}</div>
          ${ok ? `<div class="pts-pop">+${fmt(pts)}</div>` : `<p style="font-size:14px">The answer was <b>${esc(x.correct.map(k => shown.answers[k]).join(' / '))}</b></p>`}
          <img class="char-big" src="${charImg(me.char)}" alt="" style="width:110px"></div>`;
      }
    }
    function restart() {
      clearInterval(timer); phase = 'question'; picked = null; t0 = performance.now(); draw();
      timer = setInterval(() => {
        if (phase !== 'question') return;
        const ms = msLeft();
        Views.updateTimer(tv, ms, q().time); Views.updateTimer(phone, ms, q().time);
        if (!ms) { phase = 'reveal'; Sound.play('reveal'); draw(); }
      }, 200);
    }
    $('#pvSel', m.el).onchange = e => { i = +e.target.value; restart(); };
    $('#pvPrev', m.el).onclick = () => { i = (i - 1 + qs.length) % qs.length; restart(); };
    $('#pvNext', m.el).onclick = () => { i = (i + 1) % qs.length; restart(); };
    $('#pvReveal', m.el).onclick = () => { if (phase === 'reveal') restart(); else { phase = 'reveal'; Sound.play('reveal'); draw(); } };
    $('#pvRestart', m.el).onclick = restart;
    restart();
  }

  return { list, open, preview };
})();
