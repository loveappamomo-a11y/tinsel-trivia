/* Tinsel Trivia — quiz storage (localStorage) + built-in question bank */
const Store = (() => {
  const QKEY = 'tt_quizzes_v1', CKEY = 'tt_categories_v1';
  const DEFAULT_CATS = ['Funny', 'Movies', 'Music', 'Traditions', 'Food & Treats', 'Family'];
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  // q(text, answers, correctIndex, category, difficulty, time?, points?)
  const q = (text, answers, correct, category, difficulty, time = 15, points = 1000) =>
    ({ id: uid(), text, answers, correct: [correct], category, difficulty, time, points, image: '' });

  const BUILTIN = [{
    id: 'builtin-classics', builtin: true,
    title: 'Christmas Classics',
    description: 'Movies, music, traditions, treats and a sleigh-load of silly jokes. 36 questions across three difficulty levels.',
    defaults: { time: 15, points: 1000 },
    questions: [
      q('What do people traditionally hang by the fireplace for Santa to fill?', ['Mittens', 'Stockings', 'Wreaths', 'Candy canes'], 1, 'Traditions', 'easy'),
      q("What's a snowman's favourite breakfast?", ['Frosted Flakes', 'Carrot cake', 'Cold brew', 'Ice-cream pancakes'], 0, 'Funny', 'easy'),
      q("Complete the song title: \"All I Want for Christmas Is ___\"", ['Snow', 'Cookies', 'You', 'Peace'], 2, 'Music', 'easy'),
      q("In \"Home Alone\" (1990), what's the name of the boy left behind?", ['Buzz', 'Marv', 'Harry', 'Kevin'], 3, 'Movies', 'easy'),
      q('What flavour is a classic candy cane?', ['Peppermint', 'Cinnamon', 'Strawberry', 'Licorice'], 0, 'Food & Treats', 'easy'),
      q('What do elves learn in school?', ['Toy-gonometry', 'The elf-abet', 'Sleigh-ography', 'Snow-ciology'], 1, 'Funny', 'easy'),
      q('Which plant are you supposed to kiss under?', ['Holly', 'Ivy', 'Mistletoe', 'Poinsettia'], 2, 'Traditions', 'easy'),
      q('Who is the grumpy main character in "A Christmas Carol"?', ['Bob Cratchit', 'Jacob Marley', 'Tiny Tim', 'Ebenezer Scrooge'], 3, 'Movies', 'easy'),
      q('What brought Frosty the Snowman to life in the song?', ['A magic hat', 'A shooting star', 'A kiss', 'A snow globe'], 0, 'Music', 'easy'),
      q('What do you get if you cross a snowman with a vampire?', ['Ice fangs', 'Frostbite', 'A cold sore', 'Snow-bite'], 1, 'Funny', 'easy'),
      q('In the US, what do children traditionally leave out for Santa?', ['Pizza and soda', 'Tea and toast', 'Milk and cookies', 'Hot chocolate'], 2, 'Traditions', 'easy'),
      q('What colour are holly berries?', ['White', 'Blue', 'Purple', 'Red'], 3, 'Family', 'easy'),
      q('Where is the train headed in "The Polar Express"?', ['The North Pole', 'Toyland', 'Iceland', 'Santa\'s workshop in Lapland'], 0, 'Movies', 'easy'),
      q('What spice gives gingerbread its name?', ['Nutmeg', 'Ginger', 'Cinnamon', 'Cloves'], 1, 'Food & Treats', 'easy'),
      q('What festive party item "pops" when two people pull it apart?', ['A piñata', 'A party popper', 'A Christmas cracker', 'A snow globe'], 2, 'Family', 'easy'),

      q('Including Rudolph, how many reindeer pull Santa\'s sleigh?', ['7', '8', '12', '9'], 3, 'Traditions', 'medium'),
      q('In "Elf" (2003), what are the four main elf food groups?', ['Candy, candy canes, candy corns and syrup', 'Cookies, milk, cake and fudge', 'Sugar, spice, sprinkles and syrup', 'Pie, pudding, popcorn and peppermint'], 0, 'Movies', 'medium'),
      q('Which band released "Last Christmas" in 1984?', ['Queen', 'Wham!', 'Duran Duran', 'ABBA'], 1, 'Music', 'medium'),
      q('Which country is credited with starting the Christmas tree tradition?', ['Norway', 'England', 'Germany', 'USA'], 2, 'Traditions', 'medium'),
      q('Who first sang "Rockin\' Around the Christmas Tree" in 1958?', ['Elvis Presley', 'Patsy Cline', 'Connie Francis', 'Brenda Lee'], 3, 'Music', 'medium'),
      q('Which Christmas song was written by Irving Berlin?', ['White Christmas', 'Jingle Bell Rock', 'Let It Snow!', 'Silver Bells'], 0, 'Music', 'medium'),
      q('In "Elf", what is the first name of Buddy\'s dad?', ['Michael', 'Walter', 'Leon', 'Frank'], 1, 'Movies', 'medium'),
      q('In "Home Alone 2", which city does Kevin end up in?', ['Miami', 'Chicago', 'New York', 'Paris'], 2, 'Movies', 'medium'),
      q('Why is Santa so good at karate?', ['He trains with elves', 'He kicks off every year', 'He chops wood', 'He has a black belt'], 3, 'Funny', 'medium'),
      q('What does Santa suffer from if he gets stuck in a chimney?', ['Claus-trophobia', 'Soot-itis', 'Sleigh-sickness', 'Ho-ho-hiccups'], 0, 'Funny', 'medium'),
      q('Which saint is Santa Claus based on?', ['Saint Patrick', 'Saint Nicholas', 'Saint Christopher', 'Saint Valentine'], 1, 'Traditions', 'medium'),
      q('The poinsettia plant originally comes from which country?', ['Spain', 'Brazil', 'Mexico', 'Italy'], 2, 'Traditions', 'medium'),
      q('What is the day after Christmas called in the UK, Canada and Australia?', ['Gift Day', 'Yule Day', 'Wrap-Up Day', 'Boxing Day'], 3, 'Family', 'medium'),

      q('What happens every time a bell rings in "It\'s a Wonderful Life"?', ['An angel gets his wings', 'A child gets a toy', 'Snow begins to fall', 'A wish comes true'], 0, 'Movies', 'hard', 20),
      q('In "The Twelve Days of Christmas", what is given on the 8th day?', ['Ladies dancing', 'Maids a-milking', 'Lords a-leaping', 'Swans a-swimming'], 1, 'Music', 'hard', 20),
      q('In which country is eating KFC a popular Christmas tradition?', ['Brazil', 'Iceland', 'Japan', 'Philippines'], 2, 'Traditions', 'hard', 20),
      q('In Icelandic folklore, how many Yule Lads visit children before Christmas?', ['9', '12', '24', '13'], 3, 'Traditions', 'hard', 20),
      q('The French Christmas dessert "Bûche de Noël" is shaped like what?', ['A log', 'A star', 'A wreath', 'A bell'], 0, 'Food & Treats', 'hard', 20),
      q('In what year was Mariah Carey\'s "All I Want for Christmas Is You" released?', ['1990', '1994', '1997', '2001'], 1, 'Music', 'hard', 20),
      q('Which of Santa\'s reindeer has a name meaning "thunder"?', ['Blitzen', 'Comet', 'Donner', 'Cupid'], 2, 'Traditions', 'hard', 20, 2000),
      q('In what year was the original "Home Alone" released?', ['1988', '1992', '1994', '1990'], 3, 'Movies', 'hard', 20),
    ],
  }];

  function load() {
    try { return JSON.parse(localStorage.getItem(QKEY)) || []; } catch { return []; }
  }
  function persist(list) {
    try { localStorage.setItem(QKEY, JSON.stringify(list)); return true; }
    catch (e) { console.error(e); return false; }
  }

  function categories() {
    try { const c = JSON.parse(localStorage.getItem(CKEY)); if (Array.isArray(c) && c.length) return c; } catch { }
    return [...DEFAULT_CATS];
  }
  function setCategories(list) { localStorage.setItem(CKEY, JSON.stringify(list)); }
  function allCategoriesInUse() {
    const s = new Set(categories());
    for (const qz of all()) for (const qq of qz.questions) if (qq.category) s.add(qq.category);
    return [...s];
  }

  function all() { return [...load(), ...BUILTIN]; }
  function get(id) { return all().find(x => x.id === id) || null; }
  function save(quiz) {
    if (quiz.builtin) return false;
    const list = load();
    quiz.updatedAt = Date.now();
    const i = list.findIndex(x => x.id === quiz.id);
    if (i >= 0) list[i] = quiz; else list.unshift(quiz);
    return persist(list);
  }
  function remove(id) { persist(load().filter(x => x.id !== id)); }
  function newQuestion(defaults = {}) {
    return { id: uid(), text: '', answers: ['', '', '', ''], correct: [0], category: categories()[0] || 'General',
      difficulty: 'easy', time: defaults.time || 15, points: defaults.points ?? 1000, image: '' };
  }
  function create(title = 'My Christmas Quiz') {
    const quiz = { id: 'q-' + uid(), title, description: '', defaults: { time: 15, points: 1000 }, questions: [newQuestion()], createdAt: Date.now(), updatedAt: Date.now() };
    save(quiz);
    return quiz;
  }
  function duplicate(id) {
    const src = get(id); if (!src) return null;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = 'q-' + uid(); copy.builtin = false; delete copy.builtin;
    copy.title = src.title + ' (copy)';
    copy.questions.forEach(x => x.id = uid());
    copy.createdAt = Date.now();
    save(copy);
    return copy;
  }
  function validateQuestion(x) {
    const errs = [];
    if (!x.text || !x.text.trim()) errs.push('Question text is empty');
    if (!Array.isArray(x.answers) || x.answers.length < 2) errs.push('Needs at least 2 answers');
    else if (x.answers.some(a => !String(a).trim())) errs.push('Fill in every answer');
    if (!x.correct || !x.correct.length || x.correct.some(i => i >= (x.answers || []).length)) errs.push('Pick the correct answer');
    if (!(x.time >= 5 && x.time <= 240)) errs.push('Timer must be 5–240 seconds');
    if (!(x.points >= 0 && x.points <= 10000)) errs.push('Points must be 0–10,000');
    return errs;
  }
  function normalize(obj) {
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.questions)) throw new Error('This file is not a Tinsel Trivia quiz.');
    const quiz = { id: 'q-' + uid(), title: String(obj.title || 'Imported quiz').slice(0, 80), description: String(obj.description || ''),
      defaults: { time: +obj.defaults?.time || 15, points: +(obj.defaults?.points ?? 1000) }, createdAt: Date.now(), updatedAt: Date.now(), questions: [] };
    for (const r of obj.questions) {
      const answers = (Array.isArray(r.answers) ? r.answers : []).slice(0, 4).map(a => String(a ?? ''));
      while (answers.length < 2) answers.push('');
      let correct = Array.isArray(r.correct) ? r.correct : [r.correct ?? 0];
      correct = correct.map(Number).filter(i => i >= 0 && i < answers.length);
      quiz.questions.push({ id: uid(), text: String(r.text || ''), answers, correct: correct.length ? correct : [0],
        category: String(r.category || 'General'), difficulty: ['easy', 'medium', 'hard'].includes(r.difficulty) ? r.difficulty : 'easy',
        time: Math.min(240, Math.max(5, +r.time || 15)), points: Math.min(10000, Math.max(0, +(r.points ?? 1000))), image: typeof r.image === 'string' ? r.image : '' });
    }
    return quiz;
  }
  function importJSON(text) {
    const quiz = normalize(JSON.parse(text));
    const cats = categories();
    quiz.questions.forEach(x => { if (!cats.includes(x.category)) cats.push(x.category); });
    setCategories(cats);
    if (!save(quiz)) throw new Error('Not enough browser storage to save this quiz (images may be too large).');
    return quiz;
  }
  function exportJSON(id) {
    const qz = get(id); if (!qz) return null;
    const { builtin, ...rest } = JSON.parse(JSON.stringify(qz));
    rest.app = 'tinsel-trivia'; rest.version = 1;
    return JSON.stringify(rest, null, 2);
  }
  function renameCategory(from, to) {
    const list = load();
    list.forEach(qz => qz.questions.forEach(x => { if (x.category === from) x.category = to; }));
    persist(list);
    setCategories(categories().map(c => c === from ? to : c));
  }
  function deleteCategory(name, fallback) {
    const list = load();
    list.forEach(qz => qz.questions.forEach(x => { if (x.category === name) x.category = fallback; }));
    persist(list);
    setCategories(categories().filter(c => c !== name));
  }
  return { all, get, save, remove, create, duplicate, newQuestion, validateQuestion, categories, setCategories,
    allCategoriesInUse, importJSON, exportJSON, renameCategory, deleteCategory, uid, persist };
})();
