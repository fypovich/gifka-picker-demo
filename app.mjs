import { latest, search } from './search.mjs';

const find = latest(search);
const byId = id => document.getElementById(id);
const query = byId('query');
const grid = byId('grid');
const status = byId('status');
const note = byId('note');
const motion = byId('motion');
const image = byId('image');
let selected;
let playing = false;
let retryAt = 0;

function mark() {
  for (const cell of grid.children) cell.setAttribute('aria-pressed', String(cell.dataset.id === selected?.id));
}

function choose(item) {
  selected = item;
  playing = false;
  byId('placeholder').hidden = !!item;
  byId('chosen').hidden = !item;
  mark();
  image.removeAttribute('src');
  note.textContent = item ? 'В черновике «' + item.name + '»' : 'Стикер убран.';
  if (!item) return;
  motion.hidden = !item.animation;
  motion.textContent = 'Оживить';
  image.alt = item.alt;
  image.src = item.poster;
  byId('name').textContent = item.name;
  byId('open').href = item.href;
}

motion.onclick = () => {
  if (!selected?.animation) return;
  playing = !playing;
  image.src = playing ? selected.animation : selected.poster;
  motion.textContent = playing ? 'Остановить' : 'Оживить';
};
byId('clear').onclick = () => { choose(null); query.focus(); };
image.onerror = () => {
  if (!selected) return;
  if (playing) {
    choose({ ...selected, animation: null });
    note.textContent = 'Анимация недоступна. Показываем статичный кадр.';
  } else {
    choose(null);
    note.textContent = 'Стикер недоступен. Выберите другой.';
  }
};

function render(items, term) {
  status.textContent = items.length ? 'По запросу «' + term + '» показано ' + items.length
    : 'Подходящих стикеров нет. Попробуйте другую фразу.';
  for (const item of items) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.dataset.id = item.id;
    cell.title = item.name;
    cell.setAttribute('aria-label', 'Выбрать «' + item.name + '»');
    const poster = new Image();
    poster.alt = '';
    poster.onerror = () => {
      if (!cell.isConnected) return;
      cell.remove();
      status.textContent = grid.childElementCount
        ? 'Часть превью недоступна. Показано ' + grid.childElementCount
        : 'Не загрузились превью. Попробуйте позже.';
    };
    poster.src = item.poster;
    cell.append(poster);
    cell.onclick = () => choose(item);
    grid.append(cell);
  }
  mark();
}

function run() {
  const term = query.value.trim();
  if (!term) { query.focus(); return; }
  if (retryAt > Date.now()) {
    status.textContent = 'Повторите через ' + Math.ceil((retryAt - Date.now()) / 1000) + ' с.';
    return;
  }
  grid.replaceChildren();
  status.textContent = 'Ищем…';
  find(term, items => render(items, term), error => {
    if (error.seconds) {
      retryAt = Date.now() + error.seconds * 1000;
      status.textContent = 'Достигнут лимит. Повторите через ' + error.seconds + ' с.';
    } else {
      status.textContent = 'Поиск недоступен. Проверьте соединение и нажмите «Найти» ещё раз.';
    }
  });
}

document.querySelector('form').onsubmit = event => { event.preventDefault(); run(); };
for (const button of document.querySelectorAll('.chips button')) {
  button.onclick = () => { query.value = button.textContent; run(); };
}
