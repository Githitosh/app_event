/* dom.mjs: the small things every screen is built with.

   Whatever comes from a post or an account's name is put on the page as text (textContent), never as
   markup. */

export function h(tag, props, ...kids) {
  const el = tag === 'svg' || tag === 'path' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  /* Lists inside lists are opened all the way: an array left whole would be written out as words. */
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid);
  return el;
}
export const icon = (d, cls) => { const s = h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: cls }); s.append(h('path', { d })); return s; };
export const PIN = 'M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21zM12 12.5a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z';
export const CHEV = 'M6 9l6 6 6-6';
export const LEFT = 'M15 6l-6 6 6 6';
export const UP = 'M6 15l6-6 6 6';
export const TOP = 'M6 5h12M6 18l6-6 6 6';
export const LINES = 'M5 7h14M5 12h14M5 17h14';
export const RIGHT = 'M9 6l6 6-6 6';
export const CROSS = 'M6 6l12 12M18 6L6 18';
export const PEN = 'M4 20h4L19.5 8.5l-4-4L4 16v4zM13.5 6.5l4 4';
export const STAR = 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z';
export const CAL = 'M6 5h12a2.5 2.5 0 0 1 2.5 2.5v10A2.5 2.5 0 0 1 18 20H6a2.5 2.5 0 0 1-2.5-2.5v-10A2.5 2.5 0 0 1 6 5zM3.5 10h17M8 3v4M16 3v4';

/* A question with two answers, in the app's own language (the phone's own boxes speak the phone's).
   → true when the reader agrees. */
/* A name asked for in a box. Resolves to what was written (the field is named `label`), or to null
   when the box was closed without a word. `more`: what else is chosen in the box, under the name (the
   colour and the photo of a favourite's round picture). `aside`: a button of the caller's own, beside
   the two that close the box (it does not close it). */
export function nameBox({ title, lead, value, save, cancel, aside, more }) {
  const probe = document.createElement('dialog');
  if (typeof probe.showModal !== 'function') return Promise.resolve(window.prompt(title + '\n' + lead, value));
  return new Promise(done => {
    let out = null;
    const field = h('input', { type: 'text', name: 'label', value, maxlength: '400', 'aria-label': title, autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'done' });
    const close = v => { out = v; box.close(); };
    const head = h('h2', { text: title, tabindex: more ? '-1' : null });
    /* Enter saves, but not the Enter that chooses a word while Japanese is being typed. */
    field.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) { ev.preventDefault(); close(field.value); } });
    const box = h('dialog', { class: 'ask-box name-box' },
      head, h('p', { text: lead }), field, more || null,
      h('div', { class: 'links' },
        aside || null,
        h('button', { class: 'btn small ghost', type: 'button', value: 'no', text: cancel, onclick: () => close(null) }),
        h('button', { class: 'btn small save', type: 'button', value: 'yes', text: save, onclick: () => close(field.value) })));
    box.addEventListener('close', () => { box.remove(); done(out); });
    document.body.append(box);
    box.showModal();
    /* With more than a name to choose, the name is not asked for at once: a phone's keys would come up
       and stand over the rest of the box. */
    if (more) head.focus(); else field.focus();
  });
}

/* A photo the reader chose on the device, for a favourite's round picture. All of it is done here, on
   the device: the file is opened by the browser (photoOpen; the picture opened is never put on the page
   as a picture element), drawn into the frame the reader moves and enlarges it in (photoDraw: `square`
   is what of the photo stands in the frame, lib/own.mjs fitPhoto), and what the frame holds at the end
   is drawn small and written out as a JPEG in a data: address (photoCut).

     photoOpen(file)                       → { img, w, h }, or null when the file is no picture that can be read
     photoDraw(pic, square, canvas)        the square of the photo, drawn to fill the canvas
     photoCut(pic, square, side, most)     → the address (`side` dots wide, `most` letters at most), or '' */
export async function photoOpen(file) {
  try {
    const whole = await new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => fail(r.error); r.readAsDataURL(file); });
    if (typeof whole !== 'string' || !whole.startsWith('data:image/')) return null;
    const img = new Image();
    await new Promise((done, fail) => { img.onload = done; img.onerror = () => fail(new Error('no picture')); img.src = whole; });
    const w = img.naturalWidth, tall = img.naturalHeight;
    return w && tall ? { img, w, h: tall } : null;
  } catch (e) { return null; }
}
export function photoDraw(pic, square, canvas) {
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);          // a picture one can see through stands on white
  g.imageSmoothingQuality = 'high';
  g.drawImage(pic.img, square.x - square.cut / 2, square.y - square.cut / 2, square.cut, square.cut, 0, 0, canvas.width, canvas.height);
}
export function photoCut(pic, square, side = 128, most = 40000) {
  try {
    const c = document.createElement('canvas');
    c.width = side; c.height = side;
    photoDraw(pic, square, c);
    /* (a picture with much in it is written a little more coarsely, so that it stays small) */
    for (const q of [0.82, 0.6, 0.4]) { const out = c.toDataURL('image/jpeg', q); if (out.startsWith('data:image/jpeg;base64,') && out.length <= most) return out; }
  } catch (e) { /* no picture comes of it */ }
  return '';
}
/* A box with fields of the caller's own, and two buttons. → true when it was saved, false when it was
   closed without. `check`: asked when the box is to be saved; while it says no, the box stays open (the
   caller says in the box what is missing: a passing message would stand behind it). */
export function formBox({ title, body, save, cancel, check }) {
  const probe = document.createElement('dialog');
  if (typeof probe.showModal !== 'function') return Promise.resolve(false);
  return new Promise(done => {
    const head = h('h2', { text: title, tabindex: '-1' });
    const box = h('dialog', { class: 'ask-box name-box form-box' }, head, body,
      h('div', { class: 'links' },
        h('button', { class: 'btn small ghost', type: 'button', value: 'no', text: cancel, onclick: () => box.close('no') }),
        h('button', { class: 'btn small save', type: 'button', value: 'yes', text: save, onclick: () => { if (!check || check()) box.close('yes'); } })));
    box.addEventListener('close', () => { box.remove(); done(box.returnValue === 'yes'); });
    document.body.append(box);
    box.showModal();
    head.focus();
  });
}
export function confirmBox(message, yes, no, danger) {
  const probe = document.createElement('dialog');
  if (typeof probe.showModal !== 'function') return Promise.resolve(window.confirm(message));
  return new Promise(done => {
    const box = h('dialog', { class: 'ask-box' },
      h('p', { text: message }),
      h('div', { class: 'links' },
        h('button', { class: 'btn small ghost', type: 'button', value: 'no', text: no, onclick: () => box.close('no') }),
        h('button', { class: 'btn small' + (danger ? ' danger-fill' : ''), type: 'button', value: 'yes', text: yes, onclick: () => box.close('yes') })));
    box.addEventListener('close', () => { box.remove(); done(box.returnValue === 'yes'); });
    document.body.append(box);
    box.showModal();
  });
}

/* A few words at the foot of the screen, gone after a moment. */
let toastTimer = 0;
export function toast(text) {
  let box = document.getElementById('toast');
  if (!box) { box = h('div', { id: 'toast', class: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
  box.textContent = text;
  box.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('on'), 3600);
}
