export function sticker(item) {
  if (item?.type !== 'sticker' || item.rating !== 'g' || !Array.isArray(item.renditions)) return null;
  if (!/^[a-z0-9]{12}$/.test(item.id ?? '') || !/^[a-z0-9-]+$/.test(item.slug ?? '')) return null;
  const file = kind => item.renditions.find(r =>
    r?.kind === kind && String(r.url).startsWith('https://media.gifka.me/r/' + item.id + '/')
  )?.url;
  const poster = file('poster') ?? file('poster_jpeg');
  if (!poster) return null;
  return {
    id: item.id, name: item.title || 'Стикер', alt: item.altText || item.title || 'Стикер',
    poster, animation: file('webp'), href: 'https://gifka.me/stickers/' + item.slug + '-' + item.id,
  };
}

export async function search(text, signal, request = fetch) {
  const q = text.trim();
  if (!q) return [];
  const url = new URL('https://api.gifka.me/v1/search');
  url.search = new URLSearchParams({ q, type: 'sticker', rating: 'g', limit: '6' });
  const response = await request(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    credentials: 'omit', cache: 'no-store',
  });
  if (response.status === 429) {
    const { retryAfterSeconds } = await response.json().catch(() => ({}));
    const retry = new Error('Слишком много запросов.');
    retry.seconds = Number.isInteger(retryAfterSeconds) && retryAfterSeconds > 0 ? retryAfterSeconds : 60;
    throw retry;
  }
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const { items } = await response.json();
  if (!Array.isArray(items)) throw new TypeError('Неожиданный формат выдачи');
  return items.map(sticker).filter(Boolean);
}

// Устаревший ответ не должен заменять новую выдачу, даже если сеть проигнорировала отмену.
export function latest(load) {
  let current;
  return async (query, show, fail) => {
    current?.abort();
    const controller = current = new AbortController();
    try {
      const results = await load(query, controller.signal);
      if (current === controller) show(results);
    } catch (error) {
      if (current === controller) fail(error);
    }
  };
}
