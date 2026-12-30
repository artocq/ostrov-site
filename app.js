const root = document.documentElement;
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };

// Язык и тема запоминаются в браузере.
function setLang(lang) {
  root.lang = lang;
  document.querySelector('#lang').textContent = lang === 'ru' ? 'EN' : 'RU';
  const title = document.querySelector('title');
  title.dataset.ru ??= title.textContent;
  document.title = title.dataset[lang];
  for (const img of document.querySelectorAll('[data-en-alt]')) {
    img.dataset.ruAlt ??= img.alt;
    img.alt = lang === 'ru' ? img.dataset.ruAlt : img.dataset.enAlt;
  }
}
setLang(store('lang') === 'en' ? 'en' : 'ru');
if (store('theme') === 'dark') root.dataset.theme = 'dark';
document.querySelector('#lang').onclick = () => { const l = root.lang === 'ru' ? 'en' : 'ru'; store('lang', l); setLang(l); };
document.querySelector('#theme').onclick = () => {
  const dark = root.dataset.theme !== 'dark';
  root.dataset.theme = dark ? 'dark' : '';
  store('theme', dark ? 'dark' : 'light');
};

function show(box, i) {
  for (const sel of ['.shot', '.cap']) box.querySelectorAll(sel).forEach((el, n) => el.classList.toggle('on', n === i));
  box.querySelectorAll('button[data-i]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.i) === i));
}

const demo = document.querySelector('.demo');
demo?.querySelectorAll('button[data-i]').forEach((b) => { b.onclick = () => show(demo, Number(b.dataset.i)); });

// Обзор: место прокрутки выбирает функцию, док прокручивает к ней.
const tour = document.querySelector('.tour');
if (tour) {
  const count = tour.querySelectorAll('.shot').length;
  const span = () => tour.offsetHeight - innerHeight;
  const sync = () => {
    const p = -tour.getBoundingClientRect().top / span();
    show(tour, Math.max(0, Math.min(count - 1, Math.floor(p * count))));
  };
  addEventListener('scroll', sync, { passive: true });
  sync();
  tour.querySelectorAll('.dock button').forEach((b) => {
    b.onclick = () => scrollTo({ top: tour.offsetTop + span() * (Number(b.dataset.i) + 0.5) / count });
  });
}
