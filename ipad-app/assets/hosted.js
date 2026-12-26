// App Store build only: videos that Apple hosts. hosted.json lists them, and hosted.rs has the files once they are downloaded.
(() => {
  const get = window.fetch, list = get('hosted.json').then(r => r.json())
    .then(({ packs }) => new Map(packs.flatMap(p => p.files.map(f => [f, { id: p.id, title: p.title, bytes: p.bytes }])))).catch(() => new Map());
  window.fetch = async (what, how) => {
    const path = typeof what === 'string' && /(?:^|\/)(packs\/[a-z0-9-]+\/[^?#/]+\.mp4)$/.exec(what)?.[1], pack = path && (await list).get(path);
    if (!pack) return get(what, how);
    const answer = await get('/hosted/' + path);
    if (!answer.ok) (parent.__missing ||= []).push(pack);
    return answer;
  };
})();
