# vendor/tesseract

The engine that reads the letters in a picture, kept here so that the page asks no other site for it and
no picture leaves the visitor's device to be read.

| File | From | Licence |
|---|---|---|
| `tesseract.esm.min.js`, `worker.min.js` | npm `tesseract.js` 7.0.0 (`dist/`) | Apache-2.0 (`LICENSE-tesseract.js.md`) |
| `core/tesseract-core-*-lstm.wasm.js` | npm `tesseract.js-core` 6.1.2 (the LSTM cores: plain, SIMD, relaxed SIMD; the worker picks one) | Apache-2.0 (`LICENSE-tesseract.js-core`) |
| `lang/jpn.traineddata.gz` | npm `@tesseract.js-data/jpn` 1.0.0 (`4.0.0_best_int`), the Japanese data of tesseract-ocr/tessdata | Apache-2.0 |

`src/app/core.mjs` starts it with `workerPath`, `corePath` and `langPath` set to these folders, which the
build copies into the app as they are (but for the Japanese data, which `scripts/build.mjs` unpacks:
Android's packer unpacks any `.gz` file and takes the ending off its name, so the app asks for
`jpn.traineddata`), so nothing is fetched from a CDN (the app reads pictures with the
phone in any state but for the picture itself, which comes from `pbs.twimg.com`). To update: `npm pack` the three packages at the new versions and copy the same files.
