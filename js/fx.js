/* Tinsel Trivia — snowfall, string lights, confetti */
const FX = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function snow() {
    const cv = document.getElementById('snow'), cx = cv.getContext('2d');
    let W, H, flakes = [], dpr = Math.min(devicePixelRatio || 1, 2);
    function resize() {
      W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr;
      const n = Math.round(Math.min(220, (innerWidth * innerHeight) / 7000));
      flakes = Array.from({ length: n }, () => mk(true));
    }
    function mk(any) {
      const z = Math.random();
      return { x: Math.random() * W, y: any ? Math.random() * H : -10, r: (0.8 + z * 2.8) * dpr, s: (0.3 + z * 1.2) * dpr, w: Math.random() * 6.28, o: 0.35 + z * 0.6 };
    }
    function frame() {
      cx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        f.y += f.s; f.w += 0.012; f.x += Math.sin(f.w) * 0.4 * dpr;
        if (f.y > H + 10) Object.assign(f, mk(false));
        cx.globalAlpha = f.o; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.283); cx.fillStyle = '#fff'; cx.fill();
      }
      requestAnimationFrame(frame);
    }
    addEventListener('resize', resize); resize();
    if (!reduce) frame();
  }

  function lights() {
    const el = document.getElementById('lights');
    const n = Math.max(10, Math.round(innerWidth / 70));
    const cols = ['#ff4d5a', '#ffd34d', '#4dd2ff', '#5dff8a', '#ff8af0', '#ffa94d'];
    let wire = 'M0 8', bulbs = '';
    for (let i = 0; i < n; i++) {
      const x0 = (i / n) * 1000, x1 = ((i + 1) / n) * 1000, xm = (x0 + x1) / 2;
      wire += ` Q${xm} 30 ${x1} 8`;
      const c = cols[i % cols.length];
      const bx = xm, by = 19;
      bulbs += `<g class="bulb" style="animation-delay:${(i * 0.37) % 2.4}s"><rect x="${bx - 3}" y="${by - 2}" width="6" height="5" rx="1" fill="#2b2b2b"/><ellipse cx="${bx}" cy="${by + 10}" rx="5" ry="8" fill="${c}" filter="url(#glow)"/><ellipse cx="${bx - 1.5}" cy="${by + 7}" rx="1.5" ry="3" fill="#fff" opacity=".7"/></g>`;
    }
    el.innerHTML = `<svg viewBox="0 0 1000 46" preserveAspectRatio="none"><defs><filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><path d="${wire}" stroke="#123" stroke-width="2" fill="none"/>${bulbs}</svg>`;
  }

  function confetti(count = 140) {
    if (reduce) return;
    const box = document.createElement('div'); box.className = 'confetti';
    const cols = ['#f6c65b', '#e0323c', '#22a34a', '#2b7be0', '#fff', '#ff8af0'];
    for (let i = 0; i < count; i++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = cols[i % cols.length];
      p.style.animationDuration = 2.5 + Math.random() * 3 + 's';
      p.style.animationDelay = Math.random() * 1.5 + 's';
      p.style.transform = `rotate(${Math.random() * 360}deg)`;
      if (i % 3 === 0) { p.style.borderRadius = '50%'; p.style.width = p.style.height = '10px'; }
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 7500);
  }
  return { snow, lights, confetti };
})();
