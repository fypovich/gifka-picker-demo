import test from 'node:test';
import assert from 'node:assert/strict';
import { sticker, search, latest } from './search.mjs';

const item = {
  id: 'abc123abc123', slug: 'spasibo', title: 'Спасибо', type: 'sticker', rating: 'g',
  renditions: [
    { kind: 'webp', url: 'https://media.gifka.me/r/abc123abc123/v1/200.webp' },
    { kind: 'poster', url: 'https://media.gifka.me/r/abc123abc123/v1/poster.webp' },
  ],
};
const signal = new AbortController().signal;

test('В запросе только поисковая фраза и фильтры', async () => {
  const [picked] = await search('  ура + 🎉  ', signal, async (url, opts) => {
    assert.equal(url.origin + url.pathname, 'https://api.gifka.me/v1/search');
    assert.deepEqual(Object.fromEntries(url.searchParams), { q: 'ура + 🎉', type: 'sticker', rating: 'g', limit: '6' });
    assert.equal(opts.credentials, 'omit');
    return Response.json({ items: [item] });
  });
  assert.equal(picked.poster, item.renditions[1].url);
  assert.equal(picked.animation, item.renditions[0].url);
  assert.equal(picked.href, 'https://gifka.me/stickers/spasibo-abc123abc123');
});

test('Отбрасываем неподходящие карточки, чужие хосты и отсутствующие постеры', () => {
  for (const patch of [{ rating: 'r' }, { type: 'gif' }, { slug: '../' }, { renditions: [] },
    { renditions: [{ kind: 'poster', url: 'https://example.org/poster.webp' }] }]) {
    assert.equal(sticker({ ...item, ...patch }), null);
  }
  assert.equal(sticker({ ...item, renditions: [item.renditions[1]] }).animation, undefined);
});

test('Пустой поиск не создаёт трафик', async () => {
  assert.deepEqual(await search('   ', signal, () => assert.fail()), []);
  assert.deepEqual(await search('ура', signal, async () => Response.json({ items: [] })), []);
});

test('Лимит учитывает время из ответа', async () => {
  await assert.rejects(search('ура', signal, async () => Response.json({ retryAfterSeconds: 14 }, { status: 429 })),
    { seconds: 14 });
  await assert.rejects(search('ура', signal, async () => new Response('', { status: 429 })), { seconds: 60 });
});

test('Ошибки сети, HTTP и формата не маскируются пустой выдачей', async () => {
  await assert.rejects(search('ура', signal, async () => { throw new Error('offline'); }), /offline/);
  await assert.rejects(search('ура', signal, async () => new Response(null, { status: 503 })), /503/);
  await assert.rejects(search('ура', signal, async () => Response.json({})), /формат/);
});

test('Медленный ответ на первый запрос не затирает второй', async () => {
  const shown = [];
  let resolveFirst;
  let previousSignal;
  const load = latest((q, token) => q === 'старый' ? new Promise(resolve => {
    previousSignal = token;
    resolveFirst = resolve;
  }) : ['ура']);
  const old = load('старый', data => shown.push(data), assert.fail);
  await load('новый', data => shown.push(data), assert.fail);
  assert.equal(previousSignal.aborted, true);
  resolveFirst(['спасибо']);
  await old;
  assert.deepEqual(shown, [['ура']]);
});
