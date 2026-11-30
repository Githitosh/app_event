/* packed.mjs: a list of announcements as it is written down, each post's words once.

   A month's schedule gives twenty events from one post, and since the memo of an event is the whole of
   its post (and of what was read off its picture), each of the twenty would carry the same thousand
   letters. Written down (the app's own folder, a backup file) the words of a post stand once, and each
   event points at them. The web page of the same name keeps its list the same way; a list written the
   earlier way (each event with its own copy) is still read.

     packList(list)    [{ found, src }]  →  { srcs: [src…], items: [{ found, s }] }
     unpackList(kept)  either shape      →  [{ found, src }] */

export function packList(list) {
  const srcs = [], at = new Map();
  const items = (Array.isArray(list) ? list : []).filter(it => it && it.found && it.src).map(it => {
    const k = JSON.stringify(it.src);
    if (!at.has(k)) { at.set(k, srcs.length); srcs.push(it.src); }
    return { found: it.found, s: at.get(k) };
  });
  return { srcs, items };
}
export const unpackList = p => (Array.isArray(p) ? p.filter(it => it && it.found && it.src)
  : p && Array.isArray(p.items) && Array.isArray(p.srcs) ? p.items.map(it => ({ found: it && it.found, src: p.srcs[it && it.s] })).filter(it => it.found && it.src) : []);
