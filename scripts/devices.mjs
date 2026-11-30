/* devices.mjs: what `adb devices` says, read: which device the app goes on, or why it cannot go on yet.

   A phone on USB comes before an emulator: somebody who plugged a phone in wants the app on the phone.
   A phone that is plugged in but may not be used yet (the question on its screen has not been answered,
   or it does not answer) is said so; an emulator is not started in its place without a word.

     read(text)            → [{ id, state, emulator }]   state: 'device' | 'unauthorized' | 'offline' |
                                                                'nopermission' | another word of adb's
     choose(list, wanted)  → { use: id, others: [id…] }   put the app on this one
                             { wait: state, id }          it is there, but cannot be used yet
                             { missing: id }              the one asked for by name is not there
                             { start: true, seen: [] }    nothing usable: an emulator is to be started
       wanted: { device (an id), avd (a virtual device's name), phone (only a phone will do) } */

export function read(text) {
  /* The devices come after adb's heading; before it adb may say that it had to start its server. */
  const lines = String(text || '').split(/\r?\n/);
  return lines.slice(lines.findIndex(l => /^List of devices/.test(l)) + 1).map(l => l.trim()).filter(l => l && !l.startsWith('*'))
    .map(l => { const [id, ...rest] = l.split(/\s+/); return [id, rest.join(' ')]; }).filter(([id, state]) => id && state)
    .map(([id, state]) => ({ id, state: /^no permissions/.test(state) ? 'nopermission' : state.split(' ')[0], emulator: id.startsWith('emulator-') }));
}

export function choose(list, wanted = {}) {
  const ready = list.filter(d => d.state === 'device');
  if (wanted.device) {
    const d = list.find(x => x.id === wanted.device);
    return !d ? { missing: wanted.device } : d.state === 'device' ? { use: d.id, others: [] } : { wait: d.state, id: d.id };
  }
  if (wanted.avd) return { start: true, seen: [] };
  const phones = ready.filter(d => !d.emulator);
  if (phones.length) return { use: phones[0].id, others: phones.slice(1).map(d => d.id) };
  /* A phone is plugged in but cannot be used yet: that is what the owner has to know. */
  const held = list.find(d => !d.emulator && d.state !== 'device');
  if (held) return { wait: held.state, id: held.id };
  if (wanted.phone) return { wait: 'none', id: '' };
  const running = ready.filter(d => d.emulator);
  if (running.length) return { use: running[0].id, others: [] };
  return { start: true, seen: list.map(d => d.id) };
}
