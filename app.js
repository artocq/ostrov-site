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
  open(box, i !== TIMER);
}

// Как в приложении: навёл курсор — раскрылся, увёл — свернулся. На телефоне то же по нажатию.
for (const isl of $$('.isl')) {
  const box = isl.closest('.demo, .tour');
  const later = (yes, ms) => { clearTimeout(box.later); box.later = setTimeout(() => open(box, yes), ms); };
  isl.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { box.held = true; later(true, 60); } });
  isl.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { box.held = false; later(false, 450); } });
  isl.addEventListener('click', (e) => {
    if (matchMedia('(hover: none)').matches && !e.target.closest('button')) open(box, isl.classList.contains('shut'));
  });
  // Первое впечатление: свёрнутый вырез сам раскрывается.
  if (!calm) { open(box, false); later(true, 1100); }
}

// Первый экран листает сцены сам, пока его не тронут.
const demo = $('.demo');
if (demo) {
  let auto = !calm, visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: .4 }).observe(demo);
  const stop = () => { auto = false; };
  demo.addEventListener('pointerdown', stop);
  demo.addEventListener('keydown', stop);
  const buttons = $$('button[data-i]', demo);
  buttons.forEach((b) => { b.onclick = () => { stop(); show(demo, Number(b.dataset.i)); open(demo, true); }; });
  setInterval(() => {
    if (!auto || !visible || document.hidden || demo.held) return;
    const next = (Number(demo.dataset.now ?? 0) + 1) % buttons.length;
    show(demo, next);
    const strip = $('.switch', demo), b = buttons[next];
    strip.scrollTo({ left: b.offsetLeft - strip.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }, 4800);
}

// Обзор: место прокрутки выбирает функцию, док прокручивает к ней.
const tour = $('.tour');
if (tour) {
  const count = $$('.scene', tour).length;
  const span = () => tour.offsetHeight - innerHeight;
  const sync = () => show(tour, Math.max(0, Math.min(count - 1, Math.floor(-tour.getBoundingClientRect().top / span() * count))));
  addEventListener('scroll', sync, { passive: true });
  sync();
  const dock = $('.dock', tour), items = $$('button', dock);
  items.forEach((b) => { b.onclick = () => scrollTo({ top: tour.offsetTop + span() * (Number(b.dataset.i) + .5) / count }); });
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
const songs = [['Тихая гавань', 'Quiet Harbour', 0], ['Ночной паром', 'Night Ferry', 150], ['Маяк', 'Lighthouse', 290]];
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
