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

// Показать сцену i: остров меняет размер, кнопки и подписи подсвечиваются.
function show(box, i) {
  if (box.dataset.now === String(i)) return;
  box.dataset.now = i;
  for (const sel of ['.scene', '.cap', 'button[data-i]', '.dots i']) $$(sel, box).forEach((el, n) => el.classList.toggle('on', n === i));
  const { w, h } = $$('.scene', box)[i].dataset;
  Object.assign($('.isl', box).style, { width: `${w}em`, height: `${h}em` });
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
  buttons.forEach((b) => { b.onclick = () => { stop(); show(demo, Number(b.dataset.i)); }; });
  setInterval(() => {
    if (!auto || !visible || document.hidden) return;
    const next = (Number(demo.dataset.now ?? 0) + 1) % buttons.length;
    show(demo, next);
    const strip = $('.switch', demo), b = buttons[next];
    strip.scrollTo({ left: b.offsetLeft - strip.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }, 4000);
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
$$('[data-play]').forEach((b) => { b.onclick = () => b.closest('.player').classList.toggle('paused'); });
$$('[data-answer]').forEach((b) => {
  b.onclick = () => {
    const box = b.closest('.ask'), text = $('[data-ask]', box), before = text.innerHTML;
    text.innerHTML = b.dataset.answer === 'yes'
      ? '<span class="ru">Разрешено, Claude работает</span><span class="en">Allowed, Claude is working</span>'
      : '<span class="ru">Отклонено</span><span class="en">Denied</span>';
    box.classList.add('answered');
    setTimeout(() => { text.innerHTML = before; box.classList.remove('answered'); }, 2500);
  };
});

// Живые значения: таймер, трек, процессор, сеть, часы.
let left = 1499, track = 62, cpu = 12;
const net = Array.from({ length: 16 }, () => Math.random());
function tick() {
  left = left > 0 ? left - 1 : 1500;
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

// Блоки мягко появляются при прокрутке.
const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: .15 });
$$('.reveal').forEach((el) => seen.observe(el));
