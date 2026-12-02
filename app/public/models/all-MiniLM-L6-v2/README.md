# all-MiniLM-L6-v2 (8-bit quantised ONNX) as shipped with LabelLoop

This folder holds the one AI model the prototype runs. It is served by the site itself and executed in the
visitor's browser tab with ONNX Runtime Web (WebAssembly). No text is sent to any service.

| | |
|---|---|
| Model | `Xenova/all-MiniLM-L6-v2`, the ONNX export of `sentence-transformers/all-MiniLM-L6-v2` |
| What it is | A sentence-embedding model: BERT encoder, 6 layers, 384 dimensions, about 22.6 million parameters |
| File | `model_quantized.onnx`, 22,972,370 bytes |
| SHA-256 | `afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1` |
| Vocabulary | `vocab.txt`, the BERT uncased WordPiece vocabulary (30,522 entries), SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |
| Licence | Apache-2.0 (`LICENSE.txt` in this folder) |
| Official source | https://huggingface.co/Xenova/all-MiniLM-L6-v2 (file `onnx/model_quantized.onnx`) |

## How the file got here, and how to check it

The build environment could not reach huggingface.co, so the file was taken from a copy republished on the npm
registry (packages `@ryanstark24/sfgraph-models` 1.9.1 and `@clay-design-system/embeddings` 0.24.1 carry the same
bytes). It was accepted only because its SHA-256 equals the hash that the official Hugging Face page shows for
`onnx/model_quantized.onnx` (checked on 3 Dec 2026). To check it yourself:

    sha256sum model_quantized.onnx     # must print afdb6f1a...8bdb1

or download the file from the official page and compare. The app repeats this check in the browser every time
it loads the model and refuses a file that does not match (`app/src/lib/ai.ts`); `tests/test_ai.mjs` repeats it
on every build.

## What the model is allowed to do

It turns text into vectors. The engine's candidate ranker uses those vectors as a second, meaning-based score
next to its lexical baseline. The ranker only orders candidates for a person. It cannot create a dependency
link, declare an item unaffected, pass a check or release a label. See `docs/AI_MODEL.md`.
