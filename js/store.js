/* Tinsel Trivia — quiz storage (localStorage) + built-in question bank */
const Store = (() => {
  const QKEY = 'tt_quizzes_v1', CKEY = 'tt_categories_v1';
  const DEFAULT_CATS = ['Funny', 'General Knowledge', 'Movies', 'Music', 'Sports', 'Games & TV', 'Food', 'Christmas', 'Family'];
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  // q(text, answers, correctIndex, category, difficulty, time?, points?)
  const q = (text, answers, correct, category, difficulty, time = 15, points = 1000) =>
    ({ id: uid(), text, answers, correct: [correct], category, difficulty, time, points, image: '' });

  const BUILTIN = [{
    id: 'builtin-party-mix', builtin: true,
    title: 'Party Trivia Mix',
    description: 'General trivia for everyone: funny facts, general knowledge, sports, games & internet, food, animals and a sprinkle of Christmas.',
    defaults: { time: 15, points: 1000 },
    questions: [
      // Funny (real, weird facts)
      q('What is a group of flamingos called?', ['A flamboyance', 'A fabulous', 'A pinkening', 'A strut'], 0, 'Funny', 'easy'),
      q('What shape is wombat poop?', ['Round', 'Cubes', 'Stars', 'Spirals'], 1, 'Funny', 'easy'),
      q('What was the very first item ever sold on eBay?', ['A used sock', 'A Pokémon card', 'A broken laser pointer', 'A cup of air'], 2, 'Funny', 'medium'),
      q('What is the national animal of Scotland?', ['The Loch Ness Monster', 'A Highland cow', 'A golden eagle', 'A unicorn'], 3, 'Funny', 'medium'),
      q('What is the dot over a lowercase "i" called?', ['A tittle', 'A dottle', 'A jot', 'A speck'], 0, 'Funny', 'medium'),
      q('Bubble wrap was originally invented to be what?', ['Packing material', 'Wallpaper', 'A stress toy', 'A swimming float'], 1, 'Funny', 'medium'),
      q('In the 1830s, ketchup was sold in America as what?', ['Hair dye', 'Paint', 'Medicine', 'Perfume'], 2, 'Funny', 'hard', 20),
      q('Where is a shrimp\'s heart located?', ['In its tail', 'In its legs', 'It has no heart', 'In its head'], 3, 'Funny', 'medium'),
      q('Why do sea otters hold hands while they sleep?', ['So they don\'t drift apart', 'To stay warm', 'To scare sharks', 'They\'re just in love'], 0, 'Funny', 'easy'),
      q('Which animal is famously unable to jump?', ['Hippo', 'Elephant', 'Sloth', 'Giraffe'], 1, 'Funny', 'medium'),
      q('What is the cardboard sleeve on a hot coffee cup officially called?', ['A cuplet', 'A sleevie', 'A zarf', 'A huggie'], 2, 'Funny', 'hard', 20),
      q('Which food is said to be the most stolen in the world?', ['Chocolate', 'Avocados', 'Bread', 'Cheese'], 3, 'Funny', 'hard', 20),
      // General knowledge
      q('Which is the largest planet in our solar system?', ['Jupiter', 'Saturn', 'Neptune', 'Earth'], 0, 'General Knowledge', 'easy'),
      q('What is the capital city of Australia?', ['Sydney', 'Canberra', 'Melbourne', 'Perth'], 1, 'General Knowledge', 'medium'),
      q('What is the smallest country in the world?', ['Monaco', 'Malta', 'Vatican City', 'San Marino'], 2, 'General Knowledge', 'easy'),
      q('What is the chemical symbol for gold?', ['Go', 'Gd', 'Ag', 'Au'], 3, 'General Knowledge', 'medium'),
      q('How many bones are in the adult human body?', ['206', '186', '256', '300'], 0, 'General Knowledge', 'medium'),
      q('Who painted the Mona Lisa?', ['Michelangelo', 'Leonardo da Vinci', 'Picasso', 'Van Gogh'], 1, 'General Knowledge', 'easy'),
      q('In which year did humans first land on the Moon?', ['1965', '1972', '1969', '1959'], 2, 'General Knowledge', 'medium'),
      q('Which is the largest ocean on Earth?', ['Atlantic', 'Indian', 'Arctic', 'Pacific'], 3, 'General Knowledge', 'easy'),
      q('Which planet is known as the Red Planet?', ['Mars', 'Venus', 'Mercury', 'Jupiter'], 0, 'General Knowledge', 'easy'),
      q('How many hearts does an octopus have?', ['1', '3', '2', '8'], 1, 'General Knowledge', 'medium'),
      q('What is the hardest natural substance on Earth?', ['Gold', 'Iron', 'Diamond', 'Quartz'], 2, 'General Knowledge', 'easy'),
      q('What did Twitter rename itself to in 2023?', ['Bird', 'Threads', 'Chirp', 'X'], 3, 'General Knowledge', 'easy'),
      // Sports
      q('How many rings are on the Olympic flag?', ['5', '6', '4', '7'], 0, 'Sports', 'easy'),
      q('Which country won the 2022 FIFA World Cup?', ['France', 'Argentina', 'Brazil', 'Croatia'], 1, 'Sports', 'easy'),
      q('Which number did Michael Jordan famously wear for the Chicago Bulls?', ['32', '8', '23', '33'], 2, 'Sports', 'easy'),
      q('How many points is a touchdown worth in American football?', ['3', '7', '5', '6'], 3, 'Sports', 'easy'),
      q('Which country is Cristiano Ronaldo from?', ['Portugal', 'Spain', 'Brazil', 'Italy'], 0, 'Sports', 'easy'),
      q('Which team won Super Bowl LIX in February 2025?', ['Kansas City Chiefs', 'Philadelphia Eagles', 'San Francisco 49ers', 'Buffalo Bills'], 1, 'Sports', 'medium'),
      q('Which three countries are hosting the 2026 FIFA World Cup?', ['USA, Brazil & Mexico', 'Canada, England & USA', 'USA, Canada & Mexico', 'Mexico, Spain & USA'], 2, 'Sports', 'medium'),
      q('How many players does each team have on the field in soccer?', ['9', '10', '12', '11'], 3, 'Sports', 'easy'),
      // Games, TV & internet
      q('Which green Minecraft mob sneaks up and explodes?', ['Creeper', 'Zombie', 'Enderman', 'Slime'], 0, 'Games & TV', 'easy'),
      q('What do players jump out of at the start of a Fortnite match?', ['A helicopter', 'The Battle Bus', 'A rocket', 'A blimp'], 1, 'Games & TV', 'easy'),
      q('Which YouTuber has the most subscribers in the world?', ['PewDiePie', 'Markiplier', 'MrBeast', 'Dude Perfect'], 2, 'Games & TV', 'medium'),
      q('Where does SpongeBob SquarePants live?', ['A rock', 'A boat', 'A coral reef', 'A pineapple'], 3, 'Games & TV', 'easy'),
      q('What is the first game played in "Squid Game"?', ['Red Light, Green Light', 'Tug of war', 'Marbles', 'Glass bridge'], 0, 'Games & TV', 'easy'),
      q('What is the name of the paper company in "The Office"?', ['Paper Planet', 'Dunder Mifflin', 'Staples & Co.', 'Sabre Papers'], 1, 'Games & TV', 'easy'),
      q('What is the name of the town in "Stranger Things"?', ['Riverdale', 'Derry', 'Hawkins', 'Mystic Falls'], 2, 'Games & TV', 'medium'),
      q('What is the name of Mario\'s taller brother?', ['Wario', 'Toad', 'Yoshi', 'Luigi'], 3, 'Games & TV', 'easy'),
      // Food
      q('Which fruit wears its seeds on the outside?', ['Strawberry', 'Kiwi', 'Blueberry', 'Raspberry'], 0, 'Food', 'easy'),
      q('What is the main ingredient in hummus?', ['Lentils', 'Chickpeas', 'Peanuts', 'Avocado'], 1, 'Food', 'medium'),
      q('Guacamole is made mainly from which fruit?', ['Lime', 'Green pepper', 'Avocado', 'Cucumber'], 2, 'Food', 'easy'),
      q('Which country is sushi originally from?', ['China', 'Korea', 'Thailand', 'Japan'], 3, 'Food', 'easy'),
      q('What gives Flamin\' Hot Cheetos their burn?', ['Chili pepper', 'Wasabi', 'Black pepper', 'Mustard'], 0, 'Food', 'easy'),
      // Christmas
      q('What is the name of the boy left home alone in "Home Alone"?', ['Buzz', 'Kevin', 'Harry', 'Marv'], 1, 'Christmas', 'easy'),
      q('In "Elf", what are the four main food groups?', ['Cookies, milk, cake and fudge', 'Pie, pudding, popcorn and peppermint', 'Candy, candy canes, candy corns and syrup', 'Sugar, spice, sprinkles and syrup'], 2, 'Christmas', 'medium'),
      q('Including Rudolph, how many reindeer pull Santa\'s sleigh?', ['7', '8', '12', '9'], 3, 'Christmas', 'medium'),
      q('In which country is eating KFC a popular Christmas tradition?', ['Japan', 'Brazil', 'Iceland', 'Philippines'], 0, 'Christmas', 'hard', 20),
      q('In what year was "All I Want for Christmas Is You" released?', ['1990', '1994', '1997', '2001'], 1, 'Christmas', 'hard', 20),
      q('Which plant are people supposed to kiss under?', ['Holly', 'Ivy', 'Mistletoe', 'Poinsettia'], 2, 'Christmas', 'easy'),
      q('In Icelandic folklore, how many Yule Lads visit before Christmas?', ['9', '12', '24', '13'], 3, 'Christmas', 'hard', 20),
    ],
  }];

  BUILTIN.push({
    id: 'builtin-movies-music', builtin: true,
    title: 'Movies & Music Mania',
    description: 'Blockbuster movies from 2000–2026 (Marvel, Pixar, Disney and more) plus Drake, Taylor Swift, Justin Bieber and the biggest pop hits.',
    defaults: { time: 15, points: 1000 },
    questions: [
      // Marvel
      q('Which movie kicked off the Marvel Cinematic Universe in 2008?', ['The Incredible Hulk', 'Iron Man', 'Thor', 'Captain America'], 1, 'Marvel', 'easy'),
      q('How many Infinity Stones are there in the Avengers movies?', ['4', '5', '6', '7'], 2, 'Marvel', 'easy'),
      q('Who says "I am Iron Man" at the end of "Avengers: Endgame"?', ['Thor', 'Captain America', 'Thanos', 'Tony Stark'], 3, 'Marvel', 'easy'),
      q('In "Avengers: Endgame", which hero proves worthy and lifts Thor\'s hammer?', ['Captain America', 'Hulk', 'Black Widow', 'Hawkeye'], 0, 'Marvel', 'medium'),
      q('How many years after the Snap does "Avengers: Endgame" jump ahead?', ['1 year', '5 years', '10 years', '2 years'], 1, 'Marvel', 'hard', 20),
      q('What is the name of the hidden African nation in "Black Panther"?', ['Zamunda', 'Genovia', 'Wakanda', 'Sokovia'], 2, 'Marvel', 'easy'),
      q('Which two former Spider-Man actors return in "Spider-Man: No Way Home"?', ['Tom Hardy & Tom Hiddleston', 'Chris Evans & Chris Pratt', 'Jake Gyllenhaal & Zendaya', 'Tobey Maguire & Andrew Garfield'], 3, 'Marvel', 'medium'),
      q('Who plays Wolverine in "Deadpool & Wolverine" (2024)?', ['Hugh Jackman', 'Ryan Reynolds', 'Chris Hemsworth', 'Henry Cavill'], 0, 'Marvel', 'easy'),
      q('Who is the main hero of "Spider-Man: Into the Spider-Verse"?', ['Peter Parker', 'Miles Morales', 'Gwen Stacy', 'Ben Reilly'], 1, 'Marvel', 'easy'),
      // Movies
      q('Who played the Joker in "The Dark Knight" (2008)?', ['Jared Leto', 'Joaquin Phoenix', 'Heath Ledger', 'Jack Nicholson'], 2, 'Movies', 'easy'),
      q('What is the name of Captain Jack Sparrow\'s ship?', ['The Flying Dutchman', 'Queen Anne\'s Revenge', 'The Jolly Roger', 'The Black Pearl'], 3, 'Movies', 'easy'),
      q('What position does Harry play on his Quidditch team?', ['Seeker', 'Keeper', 'Chaser', 'Beater'], 0, 'Movies', 'easy'),
      q('Which movie is the highest-grossing film of all time worldwide?', ['Avengers: Endgame', 'Avatar (2009)', 'Titanic', 'Star Wars: The Force Awakens'], 1, 'Movies', 'medium'),
      q('Who plays Ken in "Barbie" (2023)?', ['Chris Hemsworth', 'Simu Liu', 'Ryan Gosling', 'Zac Efron'], 2, 'Movies', 'easy'),
      q('Who directed "Oppenheimer" (2023)?', ['Steven Spielberg', 'Denis Villeneuve', 'Greta Gerwig', 'Christopher Nolan'], 3, 'Movies', 'easy'),
      q('What does Dom Toretto care about more than anything in the "Fast & Furious" movies?', ['Family', 'Money', 'Speed', 'Revenge'], 0, 'Movies', 'easy'),
      q('Which district is Katniss Everdeen from in "The Hunger Games"?', ['District 1', 'District 12', 'District 7', 'District 13'], 1, 'Movies', 'medium'),
      q('In "Top Gun: Maverick", how is Rooster related to Goose?', ['Nephew', 'Brother', 'Son', 'Cousin'], 2, 'Movies', 'medium'),
      q('Who plays Steve in "A Minecraft Movie" (2025)?', ['Jason Momoa', 'Kevin Hart', 'Dwayne Johnson', 'Jack Black'], 3, 'Movies', 'medium'),
      q('Who plays Elphaba in "Wicked" (2024)?', ['Cynthia Erivo', 'Ariana Grande', 'Zendaya', 'Lady Gaga'], 0, 'Movies', 'medium'),
      q('What is the name of the moon where "Avatar" takes place?', ['Endor', 'Pandora', 'Arrakis', 'Titan'], 1, 'Movies', 'medium'),
      q('How many Oscars did "The Lord of the Rings: The Return of the King" win?', ['7', '9', '11', '13'], 2, 'Movies', 'hard', 20),
      // Animated
      q('What is the name of the snowman in "Frozen"?', ['Sven', 'Kristoff', 'Hans', 'Olaf'], 3, 'Animated Movies', 'easy'),
      q('Complete the "Encanto" song title: "We Don\'t Talk About ___"', ['Bruno', 'Mirabel', 'Pepa', 'Antonio'], 0, 'Animated Movies', 'easy'),
      q('Who does Donkey end up married to in "Shrek"?', ['Fiona', 'Dragon', 'Puss in Boots', 'Gingy'], 1, 'Animated Movies', 'easy'),
      q('What kind of fish is Dory in "Finding Nemo"?', ['Clownfish', 'Angelfish', 'Blue tang', 'Goldfish'], 2, 'Animated Movies', 'medium'),
      q('Which new emotion takes charge in "Inside Out 2"?', ['Envy', 'Ennui', 'Embarrassment', 'Anxiety'], 3, 'Animated Movies', 'medium'),
      q('What is the name of the demigod in "Moana"?', ['Maui', 'Tamatoa', 'Kakamora', 'Te Fiti'], 0, 'Animated Movies', 'easy'),
      q('What is the name of the girl group in Netflix\'s "KPop Demon Hunters" (2025)?', ['Saja Boys', 'HUNTR/X', 'BLACKSTAR', 'Golden Girls'], 1, 'Animated Movies', 'medium'),
      // Drake
      q('Which city is Drake from?', ['Atlanta', 'Chicago', 'Toronto', 'Houston'], 2, 'Drake', 'easy'),
      q('Complete the Drake lyric: "You used to call me on my ___"', ['Home phone', 'Walkie-talkie', 'Landline', 'Cell phone'], 3, 'Drake', 'easy'),
      q('Which rapper had a huge 2024 feud with Drake that produced "Not Like Us"?', ['Kendrick Lamar', 'J. Cole', 'Kanye West', 'Future'], 0, 'Drake', 'easy'),
      q('Drake first became famous as an actor on which TV show?', ['Hannah Montana', 'Degrassi', 'iCarly', 'Glee'], 1, 'Drake', 'medium'),
      q('In which Drake music video does he give away nearly $1 million?', ['Hotline Bling', 'In My Feelings', 'God\'s Plan', 'Nice For What'], 2, 'Drake', 'medium'),
      q('What is the name of Drake\'s record label and brand?', ['YMCMB', 'XO', 'TDE', 'OVO'], 3, 'Drake', 'medium'),
      q('Which Nigerian star features on Drake\'s 2016 hit "One Dance"?', ['Wizkid', 'Burna Boy', 'Davido', 'Tems'], 0, 'Drake', 'hard', 20),
      // Justin Bieber
      q('Where was Justin Bieber discovered as a kid?', ['The Voice', 'YouTube', 'A talent show', 'TikTok'], 1, 'Justin Bieber', 'easy'),
      q('What are Justin Bieber\'s fans called?', ['Biebs', 'Bieber Army', 'Beliebers', 'Justinians'], 2, 'Justin Bieber', 'easy'),
      q('Which country is Justin Bieber from?', ['USA', 'England', 'Australia', 'Canada'], 3, 'Justin Bieber', 'easy'),
      q('Which 2015 Justin Bieber album includes "Sorry" and "Love Yourself"?', ['Purpose', 'Believe', 'Changes', 'Justice'], 0, 'Justin Bieber', 'medium'),
      q('Who is Justin Bieber married to?', ['Selena Gomez', 'Hailey Bieber', 'Kendall Jenner', 'Sofia Richie'], 1, 'Justin Bieber', 'easy'),
      q('Which 2015 Bieber hit was made with Skrillex and Diplo (Jack Ü)?', ['What Do You Mean?', 'Sorry', 'Where Are Ü Now', 'Company'], 2, 'Justin Bieber', 'hard', 20),
      // Taylor Swift
      q('What was the name of Taylor Swift\'s record-breaking 2023–2024 tour?', ['The Reputation Tour', 'The Lover Tour', 'The 1989 Tour', 'The Eras Tour'], 3, 'Taylor Swift', 'easy'),
      q('What are Taylor Swift\'s fans called?', ['Swifties', 'Tay-Tays', 'Swifters', 'Taylorettes'], 0, 'Taylor Swift', 'easy'),
      q('Which NFL star got engaged to Taylor Swift in 2025?', ['Patrick Mahomes', 'Travis Kelce', 'Tom Brady', 'Jason Kelce'], 1, 'Taylor Swift', 'easy'),
      q('Which Taylor Swift album includes "Shake It Off"?', ['Red', 'Reputation', '1989', 'Fearless'], 2, 'Taylor Swift', 'medium'),
      q('Which number does Taylor Swift famously call her lucky number?', ['7', '22', '3', '13'], 3, 'Taylor Swift', 'medium'),
      q('Why is Taylor Swift re-recording her albums as "Taylor\'s Version"?', ['To own her music after losing her original masters', 'To fix mistakes', 'For a movie', 'Because her voice changed'], 0, 'Taylor Swift', 'medium'),
      q('What is the name of Taylor Swift\'s 2025 album?', ['Midnights', 'The Life of a Showgirl', 'The Tortured Poets Department', 'Evermore'], 1, 'Taylor Swift', 'medium'),
      // Pop hits
      q('Who sang "Blinding Lights"?', ['Bruno Mars', 'Post Malone', 'The Weeknd', 'Harry Styles'], 2, 'Pop Hits', 'easy'),
      q('Who sang "Shape of You"?', ['Shawn Mendes', 'Sam Smith', 'Lewis Capaldi', 'Ed Sheeran'], 3, 'Pop Hits', 'easy'),
      q('"Uptown Funk" is by Mark Ronson featuring who?', ['Bruno Mars', 'Pharrell Williams', 'Usher', 'Justin Timberlake'], 0, 'Pop Hits', 'easy'),
      q('Who sang "Umbrella" (2007)?', ['Beyoncé', 'Rihanna', 'Ciara', 'Nicki Minaj'], 1, 'Pop Hits', 'easy'),
      q('What is the name of Sabrina Carpenter\'s 2024 hit named after a coffee?', ['Latte', 'Mocha', 'Espresso', 'Cappuccino'], 2, 'Pop Hits', 'easy'),
      q('Who sang "drivers license" (2021)?', ['Billie Eilish', 'Dua Lipa', 'Doja Cat', 'Olivia Rodrigo'], 3, 'Pop Hits', 'easy'),
      q('Who headlined the Super Bowl LIX halftime show in 2025?', ['Kendrick Lamar', 'Usher', 'Rihanna', 'The Weeknd'], 0, 'Pop Hits', 'medium'),
      q('Which Billie Eilish song won Song of the Year at the 2020 Grammys?', ['Ocean Eyes', 'Bad Guy', 'Lovely', 'Happier Than Ever'], 1, 'Pop Hits', 'medium'),
    ],
  });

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
