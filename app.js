const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* хранилище закрыто */ } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Язык и тема запоминаются в браузере.
const title = $('title');
title.dataset.ru = title.textContent;
function setLang(lang) {
  root.lang = lang;
  $('#lang').textContent = lang === 'ru' ? 'EN' : 'RU';
  document.title = title.dataset[lang];
}
setLang(root.lang);
$('#lang').onclick = () => { const l = root.lang === 'ru' ? 'en' : 'ru'; save('lang', l); setLang(l); };
$('#theme').onclick = () => {
  const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = theme;
  save('theme', theme);
};

// Остров раскрыт или свёрнут до крыльев у выреза. Карточки (уведомление, запрос, громкость) не сворачиваются.
const TIMER = 5, REST = { w: 22, h: 2.6 };
const isPanel = (scene) => Number(scene.dataset.h) > 12;
function open(box, yes) {
  const isl = $('.isl', box), i = Number(box.dataset.now ?? 0), scene = $$('.scene', isl)[i];
  const shut = !yes && isPanel(scene);
  isl.classList.toggle('shut', shut);
  isl.classList.remove('off');
  isl.dataset.scene = i;
  const { w, h } = shut ? REST : scene.dataset;
  Object.assign(isl.style, { width: `${w}em`, height: `${h}em` });
}

// Показать сцену i: остров меняет размер, кнопки и подписи подсвечиваются.
function show(box, i) {
  if (box.dataset.now === String(i)) return;
  box.dataset.now = i;
  clearTimeout(box.later);
  for (const sel of ['.scene', '.cap', 'button[data-i]', '.dots i']) $$(sel, box).forEach((el, n) => el.classList.toggle('on', n === i));
  if (!$('.isl', box).classList.contains('off')) open(box, i !== TIMER);
}

// Как в приложении: навёл курсор — раскрылся, увёл — свернулся. На телефоне то же по нажатию.
for (const isl of $$('.isl')) {
  const box = isl.closest('.tour');
  const later = (yes, ms) => { if (isl.classList.contains('off')) return; clearTimeout(box.later); box.later = setTimeout(() => open(box, yes), ms); };
  isl.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { box.held = true; later(true, 60); } });
  isl.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { box.held = false; later(false, 450); } });
  isl.addEventListener('click', (e) => {
    if (matchMedia('(hover: none)').matches && !e.target.closest('button')) open(box, isl.classList.contains('shut'));
  });
}

// Прокрутка ведёт один кадр: крышка открывается, экран просыпается, вырез раскрывается, дальше обзор по функциям.
const tour = $('.tour');
if (tour) {
  // На широком экране перед обзором ноутбук отъезжает и под ним печатаются преимущества; иначе они обычным блоком ниже.
  const story = !calm && matchMedia('(min-width: 768px) and (min-height: 600px)').matches;
  const N = LID.corners.length, OPEN = story ? 2.4 : 1.7, TALL = story ? 8.5 : 7.8;  // в высотах экрана: до обзора и вся секция
  const pin = $('.pin', tour), hero = $('.hero', tour), rig = $('.rig', tour), canvas = $('canvas', rig);
  const screen = $('.screen', rig), isl = $('.isl', rig), cap = $('.tourcap', tour), count = $$('.scene', tour).length;
  const last = LID.corners[N - 1], share = last[2] - last[0];           // доля кадра под экраном, когда крышка открыта
  const TOP = .037, BOTTOM = .937, CLOSED = .30;                        // верх и низ ноутбука в последнем кадре, верх закрытого
  const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => v * v * (3 - 2 * v);

  const adv = $('.adv'), facts = $$('.adv dl div');
  let letters = [];
  if (story) {
    tour.classList.add('story');
    pin.append(adv);
    $$('h2 > span', adv).forEach((el) => { el.innerHTML = el.textContent.replace(/\S+/g, (w) => `<b style="font:inherit;white-space:nowrap">${[...w].map((c) => `<i>${c}</i>`).join('')}</b>`); });
    letters = $$('h2 > span', adv).map((el) => $$('i', el));
  }
  // Ход сцены s в высотах экрана: отъезд, печать заголовка, факты по очереди, возврат к полному размеру.
  const write = (s) => {
    const out = 1 - clamp((s - 1.75) / .25);
    adv.style.opacity = out;
    adv.style.visibility = s > .3 && out > 0 ? 'visible' : 'hidden';
    const typed = clamp((s - .4) / .55);
    letters.forEach((row) => row.forEach((c, n) => { c.style.opacity = n < typed * row.length ? 1 : 0; }));
    facts.forEach((el, n) => {
      const v = ease(clamp((s - .85 - n * .14) / .25));
      el.style.opacity = v;
      el.style.transform = `translateY(${(1 - v) * 16}px)`;
    });
  };

  // Файлы кадров качаются от редких к частым. Распакованными держим только соседние с текущим:
  // createImageBitmap распаковывает в фоне, и главному потоку остаётся нарисовать готовую картинку.
  const files = [], ready = new Map(), busy = new Set(), size = innerWidth < 768 ? 's' : 'l', AHEAD = 36;
  const queue = [...new Set([0, N - 1, ...[32, 16, 8, 4, 2, 1].flatMap((k) => Array.from({ length: Math.ceil(N / k) }, (_, i) => i * k))])];
  let center = 0, drift = 1;
  const unpack = () => {
    for (const [i, bmp] of ready) if (i && Math.abs(i - center) > AHEAD + 8) { bmp.close(); ready.delete(i); }
    for (let d = 0; d <= AHEAD && busy.size < 6; d++) for (const i of [center + d * drift, center - d * drift]) {
      if (!files[i] || ready.has(i) || busy.has(i) || busy.size > 5) continue;
      busy.add(i);
      createImageBitmap(files[i]).then((bmp) => { ready.set(i, bmp); wake(); }, () => { files[i] = null; }).finally(() => { busy.delete(i); unpack(); });
    }
  };
  const load = async () => {
    for (let i; (i = queue.shift()) !== undefined;) {
      try { const r = await fetch(`img/lid/${size}/${String(i).padStart(3, '0')}.webp`); if (r.ok) { files[i] = await r.blob(); unpack(); } } catch { /* кадр не пришёл: останется соседний */ }
    }
  };
  const near = (i) => {
    if (i !== center) { drift = Math.sign(i - center); center = i; unpack(); }
    for (let d = 0; d < N; d++) { if (ready.has(i - d)) return i - d; if (ready.has(i + d)) return i + d; }
    return -1;
  };
  if (size === 's') $$('canvas').forEach((c) => { c.width = 800; c.height = 600; });
  const shade = new Image();
  shade.onload = () => { drawn = shut = -1; wake(); };
  shade.src = 'img/lid/shadow.webp';
  const paint = (c, i) => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); 
    const [cols, w, h] = LID.shadow;                                    // тени всех кадров лежат сеткой в одной картинке
    if (shade.naturalWidth) g.drawImage(shade, (i % cols) * w + .5, Math.floor(i / cols) * h + .5, w - 1, h - 1, 0, 0, c.width, c.height);
    g.drawImage(ready.get(i), 0, 0, c.width, c.height);
  };
  for (let k = 0; k < 8; k++) load();

  // Размеры: ноутбук вместе с подписью стоит по центру под шапкой.
  let W, H, sw, sh, x, y0, y1, ys = 0, small = 1, unit;
  const layout = () => {
    const vw = pin.clientWidth, vh = pin.clientHeight, bar = 62, capH = cap.offsetHeight + 22;
    unit = tour.offsetHeight / TALL;
    const body = (BOTTOM - TOP) * LID.h / LID.w / share;                 // высота ноутбука на единицу ширины экрана
    sw = Math.round(Math.min(1056, vw - 28, (vh - bar - capH - 34) / body)); sh = Math.round(sw * 10.4 / 16);
    W = sw / share; H = W * LID.h / LID.w; x = (vw - W) / 2;
    const free = Math.max(0, vh - bar - capH - sw * body - 18);
    y1 = bar + free / 2 - TOP * H + 6;
    y0 = Math.min(hero.offsetHeight + 26, vh - 120) - CLOSED * H;
    rig.style.width = `${W}px`;
    rig.style.transformOrigin = `${W / 2}px ${TOP * H}px`;
    if (story) {
      const tall = adv.offsetHeight;
      small = Math.max(.25, Math.min(.62, (vh - bar - tall - 48) / (sw * body)));
      const gap = Math.max(0, vh - bar - tall - sw * body * small - 24) / 2;
      ys = bar + gap - TOP * H;
      adv.style.top = `${bar + gap + sw * body * small + 24}px`;
    }
    screen.style.width = `${sw}px`;
    cap.style.top = `${y1 + BOTTOM * H + 16}px`;
    drawn = -1;
  };

  // Матрица, которая кладёт прямоугольник экрана на четыре угла крышки.
  const fit = (q) => {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = q.map((v, i) => v * (i % 2 ? H : W));
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const det = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / det, h = (dx1 * dy3 - dx3 * dy1) / det;
    return `matrix3d(${(x1 - x0 + g * x1) / sw},${(y1 - y0 + g * y1) / sw},0,${g / sw},${(x3 - x0 + h * x3) / sh},${(y3 - y0 + h * y3) / sh},0,${h / sh},0,0,1,0,${x0},${y0},0,1)`;
  };

  // Вырез на выключенном экране маленький, как настоящий; на открытом сначала растут крылья, потом панель.
  let live = null;
  const setLive = (on) => {
    if (on === live) return;
    live = on;
    clearTimeout(tour.later);
    if (on) {
      open(tour, false);
      if (Number(tour.dataset.now) !== TIMER) tour.later = setTimeout(() => open(tour, true), calm ? 0 : 700);
    } else {
      isl.classList.add('off', 'shut');
      Object.assign(isl.style, { width: '9.600em', height: '2.600em' });
    }
  };

  // FILM: быстрее этого крышка не открывается, даже если перепрыгнуть сразу к обзору.
  const FILM = 1500;
  let p = -1, drawn = -1, shut = -1, lid = 0, raf = 0, then = 0;
  const outro = $('.final canvas');
  const step = (now) => {
    raf = 0;
    const dt = now - then > 100 ? 8 : now - then, goal = clamp(-tour.getBoundingClientRect().top / unit / OPEN);
    then = now;
    if (calm) p = Math.round(goal);
    else if (p < 0) p = goal;
    else {
      const move = (goal - p) * (1 - Math.exp(-dt / 85));                  // одинаково на 60 и 120 Гц
      p += Math.sign(move) * Math.min(Math.abs(move), dt / FILM);
      if (Math.abs(goal - p) < .0008) p = goal;
    }
    const r = outro.getBoundingClientRect(), closing = r.top < innerHeight && r.bottom > 0;
    const s = p * OPEN, f = Math.round(clamp((s - .085) / (story ? 1 : 1.615)) * (N - 1)), i = closing ? drawn : near(f);
    const away = clamp(s / .34);
    hero.style.opacity = 1 - away;
    hero.style.visibility = away === 1 ? 'hidden' : '';
    hero.style.transform = `translateY(${-70 * away}px)`;
    const far = story ? ease(clamp(s / .75)) * (1 - ease(clamp((s - 1.8) / .5))) : 0;
    const y = y0 + (y1 - y0) * ease(clamp(s / .935));
    rig.style.transform = `translate(${x}px, ${y + (ys - y) * far}px) scale(${1 - (1 - small) * far})`;
    if (story) write(s);
    if (i >= 0 && i !== drawn) {
      paint(canvas, drawn = i);
      screen.style.transform = i === N - 1 ? `translate(${last[0] * W}px, ${last[1] * H}px)` : fit(LID.corners[i]);
      screen.style.opacity = clamp((i / (N - 1) - .56) / .16);
    }
    const opened = f === N - 1 && i === f && (!story || s > 2.25);
    screen.style.pointerEvents = opened ? '' : 'none';
    cap.style.opacity = clamp((s - OPEN + .12) / .12);
    setLive(opened);
    // В самом низу страницы крышка закрывается.
    const aim = calm ? 0 : (1 - clamp((innerHeight * .95 - r.top) / (innerHeight * .62))) * N * .65;
    lid = closing && !calm ? lid + (aim - lid) * (1 - Math.exp(-dt / 140)) : aim;
    if (Math.abs(aim - lid) < .5) lid = aim;
    if (closing) {
      const k = near(Math.round(lid));
      if (k >= 0 && k !== shut) paint(outro, shut = k);
    }
    if ((p !== goal || lid !== aim) && !calm) wake();
  };
  const wake = () => { raf ||= requestAnimationFrame(step); };

  const top = () => tour.offsetTop + OPEN * unit, span = () => tour.offsetHeight - pin.clientHeight - OPEN * unit;
  const sync = () => { show(tour, Math.max(0, Math.min(count - 1, Math.floor((scrollY - top()) / span() * count)))); wake(); };
  addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(() => { layout(); sync(); }).observe(pin);
  layout();
  setLive(false);
  sync();
  const dock = $('.dock', tour), items = $$('.app', dock);
  $$('.pick button', tour).forEach((b) => { b.onclick = () => scrollTo({ top: top() + span() * (Number(b.dataset.i) + .5) / count }); });
  // Увеличение под курсором, как в macOS.
  if (!calm) {
    dock.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      for (const b of items) {
        const r = b.getBoundingClientRect();
        const d = Math.min(1, Math.abs(e.clientX - r.left - r.width / 2) / (dock.clientHeight * 1.9));
        b.style.setProperty('--s', 1 + .5 * Math.cos(d * Math.PI / 2) ** 2);
      }
    });
    dock.addEventListener('pointerleave', () => items.forEach((b) => b.style.removeProperty('--s')));
  }
}

// Макет отвечает на нажатия.
$$('[data-play]').forEach((b) => { b.onclick = () => b.closest('.isl').classList.toggle('paused'); });
const songs = [['Яблоневый сад', 'Apple Orchard', 0], ['Первая гроза', 'First Thunder', 150], ['Талая вода', 'Meltwater', 290]];
let song = 0;
$$('[data-skip]').forEach((b) => {
  b.onclick = () => {
    song = (song + Number(b.dataset.skip) + songs.length) % songs.length;
    const [ru, en, hue] = songs[song];
    track = 0;
    root.style.setProperty('--hue', `${hue}deg`);
    $$('[data-song]').forEach((el) => { el.innerHTML = `<span class="ru">${ru}</span><span class="en">${en}</span>`; });
    $$('[data-track]').forEach((el) => { el.style.width = '0%'; });
  };
});
let held = false;
$$('[data-hold]').forEach((b) => {
  b.onclick = () => {
    held = !held;
    $$('[data-hold]').forEach((el) => { el.innerHTML = held ? '<span class="ru">Продолжить</span><span class="en">Resume</span>' : '<span class="ru">Пауза</span><span class="en">Pause</span>'; });
  };
});
$$('[data-answer]').forEach((b) => {
  b.onclick = () => {
    const box = b.closest('.ask'), text = $('[data-ask]', box), before = text.innerHTML;
    const yes = b.dataset.answer === 'yes';
    text.innerHTML = yes
      ? '<span class="ru">Claude работает</span><span class="en">Claude is working</span>'
      : '<span class="ru">Отклонено</span><span class="en">Denied</span>';
    box.classList.add('answered');
    box.classList.toggle('busy', yes);
    if (yes) setTimeout(() => {
      box.classList.remove('busy');
      text.innerHTML = '<span class="ru">Claude закончил</span><span class="en">Claude is done</span>';
    }, 2200);
    setTimeout(() => { text.innerHTML = before; box.classList.remove('answered'); }, yes ? 4400 : 2000);
  };
});

// Живые значения: таймер, трек, процессор, сеть, часы.
let left = 1499, track = 62, cpu = 12;
const net = Array.from({ length: 16 }, () => Math.random());
function tick() {
  if (!held) left = left > 0 ? left - 1 : 1500;
  const clock = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  $$('[data-clock]').forEach((el) => { el.textContent = clock; });
  $$('[data-ring]').forEach((el) => el.style.setProperty('--p', left / 15));
  $$('[data-track]').forEach((el) => { if (!el.closest('.paused')) el.style.width = `${(track = (track + .25) % 200) / 2}%`; });
  cpu = Math.max(4, Math.min(38, cpu + Math.round(Math.random() * 12 - 6)));
  $$('[data-cpu]').forEach((el) => { el.textContent = cpu; });
  $$('[data-cpubar]').forEach((el) => { el.style.width = `${cpu}%`; });
  net.shift();
  net.push(Math.random());
  $$('[data-net]').forEach((el) => { el.textContent = (net.at(-1) * 3).toFixed(1).replace('.', root.lang === 'ru' ? ',' : '.'); });
  const d = net.map((v, i) => `${i ? 'L' : 'M'}${i * 8} ${27 - v * 24}`).join('');
  $$('[data-spark]').forEach((el) => el.setAttribute('d', d));
  const now = new Date().toLocaleTimeString('ru', { hour: 'numeric', minute: '2-digit' });
  $$('[data-time]').forEach((el) => { el.textContent = now; });
}
if ($('.isl')) { tick(); setInterval(() => { if (!document.hidden) tick(); }, 1000); }

// Громкость идёт шагами, будто нажимают клавиши.
if ($('.hud')) {
  const goals = [72, 40, 56, 88];
  let vol = 72, goal = 0, wait = 0;
  const paint = () => {
    $$('[data-vol]').forEach((el) => { el.textContent = vol; });
    $$('[data-volbar]').forEach((el) => { el.style.width = `${vol}%`; });
  };
  paint();
  if (!calm) setInterval(() => {
    if (document.hidden || !$('.scene.on .hud')) return;
    if (vol === goals[goal]) { if (++wait > 6) { wait = 0; goal = (goal + 1) % goals.length; } return; }
    vol += Math.sign(goals[goal] - vol) * 4;
    paint();
  }, 130);
}

// Заголовки режутся на слова: каждое появляется чуть позже соседа.
if (!calm) $$('.words h2 > span').forEach((el) => {
  el.innerHTML = el.textContent.split(' ').map((w, i) => `<i style="--i:${i}">${w}</i>`).join(' ');
});

// Нижние карточки складываются стопкой: чем сильнее следующие накрыли карточку, тем она меньше и темнее.
const stack = $$('.bento article');
if (stack.length && !calm) {
  stack.forEach((el, i) => el.style.setProperty('--n', i));
  let queued = 0;
  const press = () => {
    queued = 0;
    const tops = stack.map((el) => el.getBoundingClientRect().top);
    stack.forEach((el, i) => {
      let depth = 0;
      for (let k = i + 1; k < stack.length; k++) depth += Math.max(0, Math.min(1, (tops[i] + el.offsetHeight - tops[k]) / el.offsetHeight));
      el.style.setProperty('--s', 1 - depth * .035);
      el.style.setProperty('--d', 1 - depth * .07);
    });
  };
  const ask = () => { queued ||= requestAnimationFrame(press); };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  press();
}

// Блоки мягко появляются при прокрутке.
const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: .15 });
$$('.reveal').forEach((el) => seen.observe(el));

// Нижние карточки живут, только пока видны: ссылка чистится, дела отмечаются, файлы меняют формат.
if (!calm) {
  const every = (el, ms, step) => {
    if (!el) return;
    const card = el.closest('article');
    new IntersectionObserver(([e]) => card.classList.toggle('play', e.isIntersecting), { threshold: .4 }).observe(card);
    if (step) setInterval(() => { if (!document.hidden && card.classList.contains('play')) step(); }, ms);
  };
  every($('.links-vis'));
  const todo = $$('.todo li'), start = todo.filter((li) => li.classList.contains('done')).length;
  let rest = 0;
  every($('.todo'), 1300, () => {
    const next = todo.find((li) => !li.classList.contains('done'));
    if (next) next.classList.add('done');
    else if (++rest > 1) { rest = 0; todo.forEach((li, i) => li.classList.toggle('done', i < start)); }
  });
  const docs = $$('[data-turn]');
  let turn = 0;
  every($('.fan'), 1500, () => {
    const doc = docs[turn++ % docs.length], [a, ca, b, cb] = doc.dataset.turn.split(' ');
    const label = $('i', doc), back = label.textContent === b;
    doc.animate({ scale: ['1', '0 1.06', '1'] }, { duration: 520, easing: 'ease-in-out' });
    setTimeout(() => { label.textContent = back ? a : b; doc.classList.replace(back ? cb : ca, back ? ca : cb); }, 260);
  });
}
