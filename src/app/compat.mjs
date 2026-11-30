/* compat.mjs: one thing some web views do not have yet, given to them. Loaded before everything else.

   lib/readers.mjs gives each read twenty seconds with AbortSignal.timeout. An Android web view older
   than Chrome 103 does not know it, and every read would then look like "no connection".
   (An iPhone needs no such help: the app asks for iOS 16.4, where everything it uses is there.) */
if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout !== 'function') {
  AbortSignal.timeout = ms => {
    const stop = new AbortController();
    setTimeout(() => stop.abort(new DOMException('The read took too long.', 'TimeoutError')), ms);
    return stop.signal;
  };
}
