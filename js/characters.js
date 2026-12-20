/* Tinsel Trivia — character roster (3D renders built in Blender, see tools/build_characters.py) */
const CHARACTERS = [
  { id: 'santa',       name: 'Santa',      color: '#d22a36', glow: 'rgba(255,80,80,.65)',  bio: 'The jolly boss of the North Pole' },
  { id: 'elf',         name: 'Twinkle',    color: '#1f9a45', glow: 'rgba(90,255,130,.55)', bio: 'Cheeky elf and master toymaker' },
  { id: 'rudolph',     name: 'Rudolph',    color: '#e3a11c', glow: 'rgba(255,200,80,.6)',  bio: 'Lights the way with a glowing nose' },
  { id: 'snowman',     name: 'Flurry',     color: '#2c78db', glow: 'rgba(90,170,255,.6)',  bio: 'Cool, calm and a little bit melty' },
  { id: 'gingerbread', name: 'Snap',       color: '#24a04c', glow: 'rgba(90,255,130,.55)', bio: 'Fresh from the oven and full of sass' },
  { id: 'grumble',     name: 'Grumbles',   color: '#2a63c9', glow: 'rgba(90,150,255,.6)',  bio: 'Grumpy green fuzzball with a soft heart' },
  { id: 'penguin',     name: 'Waddles',    color: '#e09a1a', glow: 'rgba(255,200,80,.6)',  bio: 'Slides into every answer' },
  { id: 'polarbear',   name: 'Bjorn',      color: '#1f9a45', glow: 'rgba(90,255,130,.55)', bio: 'Big, fluffy and loves a hug' },
  { id: 'tree',        name: 'Sprucy',     color: '#c9202e', glow: 'rgba(255,80,80,.65)',  bio: 'Sparkly evergreen show-off' },
  { id: 'nutcracker',  name: 'Major Nutty', color: '#1c8a42', glow: 'rgba(90,255,130,.55)', bio: 'Disciplined, dapper, cracks every clue' },
];
const CHAR_BY_ID = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));
function charImg(id) { return `assets/characters/${CHAR_BY_ID[id] ? id : 'santa'}.webp?v=3`; }
function charOf(id) { return CHAR_BY_ID[id] || CHARACTERS[0]; }
function avatarHTML(id, extra = '') {
  const c = charOf(id);
  return `<span class="av ${extra}" style="--cc:${c.color}"><img src="${charImg(c.id)}" alt="${c.name}" loading="lazy"></span>`;
}
function charCardHTML(c, selected) {
  return `<button type="button" class="char-card${selected ? ' sel' : ''}" data-char="${c.id}" style="--cc:${c.color};--cg:${c.glow}" aria-pressed="${selected}" title="${c.name} — ${c.bio}">
    <img src="${charImg(c.id)}" alt="">
    <span class="nm">${c.name}</span>
  </button>`;
}

/* Answer icons: star, ornament, bell, tree (original to Tinsel Trivia) */
const ANSWER_ICONS = [
  '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 1.8l3.1 6.4 7 .9-5.1 4.9 1.3 7-6.3-3.4-6.3 3.4 1.3-7L1.9 9.1l7-.9z"/></svg>',
  '<svg viewBox="0 0 24 24"><rect x="9.5" y="2" width="5" height="4" rx="1" fill="#fff"/><circle cx="12" cy="14" r="8.2" fill="#fff"/><path d="M4.6 12.5c2.5 1.3 4.9 1.3 7.4 0s4.9-1.3 7.4 0" stroke="rgba(0,0,0,.25)" stroke-width="1.6" fill="none"/></svg>',
  '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 2a1.6 1.6 0 0 1 1.6 1.6v.6A6.5 6.5 0 0 1 18.5 10.6v4.2l2.3 2.9H3.2l2.3-2.9v-4.2a6.5 6.5 0 0 1 4.9-6.4v-.6A1.6 1.6 0 0 1 12 2z"/><circle cx="12" cy="20.2" r="2.2" fill="#fff"/></svg>',
  '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 1.5l5 6.2h-2.6l4.6 5.8h-2.8l5 6.2H2.8l5-6.2H5l4.6-5.8H7z"/><rect x="10.3" y="19.5" width="3.4" height="3" rx=".6" fill="#fff"/></svg>',
];
const HOLLY_SVG = `<svg viewBox="0 0 74 56"><path d="M8 30c6-10 18-14 30-10-4 4-2 9-8 10 3 4-1 8-6 7 1 5-5 7-8 4-2 4-8 3-8-1-3-1-2-6 0-10z" fill="#1d7a35" stroke="#0c4a1d" stroke-width="2"/><path d="M38 20c8-8 22-8 32 0-5 2-4 7-9 7 2 4-2 7-6 5-1 4-7 5-9 1-3 3-8 0-7-4-4-1-4-6-1-9z" fill="#239142" stroke="#0c4a1d" stroke-width="2"/><circle cx="36" cy="26" r="6" fill="#d6283a" stroke="#6d0715" stroke-width="1.5"/><circle cx="44" cy="31" r="5.5" fill="#e3323f" stroke="#6d0715" stroke-width="1.5"/><circle cx="31" cy="33" r="5" fill="#c81f2f" stroke="#6d0715" stroke-width="1.5"/><circle cx="34" cy="24" r="1.8" fill="#fff" opacity=".7"/><circle cx="42" cy="29" r="1.6" fill="#fff" opacity=".7"/></svg>`;
