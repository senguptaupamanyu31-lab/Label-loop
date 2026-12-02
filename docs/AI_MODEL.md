# The on-device AI model

Added 3 Dec 2026. This note says what the model is, what it is allowed to do, how it was measured and where it stops.

## In one paragraph

The prototype's one AI use is T2, "suggest hidden dependencies": when a product attribute changes, find label
elements that depend on it but have no approved link. Until 3 Dec 2026 the candidate ranker was a TF-IDF
similarity and the suggestion text was pre-written. The ranker now also runs a real neural language model,
`all-MiniLM-L6-v2`, inside the browser tab. The model file ships with the site, is checked against a pinned
SHA-256 before use, and nothing is sent to any service. The model only orders candidates for a person.

## The model

| | |
|---|---|
| Model | `Xenova/all-MiniLM-L6-v2` (ONNX export of `sentence-transformers/all-MiniLM-L6-v2`) |
| Type | Sentence-embedding model: BERT encoder, 6 layers, 384 dimensions, about 22.6 million parameters (counted from the shipped file; the full published model, which also has a pooling layer this export drops, is usually quoted as 22.7 million). It is not a generative model and writes no text |
| File | `app/public/models/all-MiniLM-L6-v2/model_quantized.onnx`, 8-bit quantised, 22,972,370 bytes |
| SHA-256 | `afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1`, equal to the hash on the official Hugging Face page |
| Licence | Apache-2.0 |
| Runtime | ONNX Runtime Web 1.31.1, WebAssembly, one thread, in the browser tab (and the same runtime in Node for the tests) |
| Tokenizer | BERT uncased WordPiece, written in `app/src/engine/embedder.mjs`; it reproduces the Hugging Face `tokenizers` library on all 83 texts of the demo corpus and on 15 hard strings (accents, symbols, control characters) |
| Network | None at run time beyond the site itself. No API, no key, no account |

Provenance of the file is in `app/public/models/all-MiniLM-L6-v2/README.md`.

## What it may and may not do

It may turn text into vectors, so the candidate ranker can score by meaning as well as by shared characters.

It may not create a dependency link, declare an item unaffected, decide applicability or a UDI question, pass
or clear a check, or release. Those stay with deterministic rules and named people, exactly as before. The
engine never loads the model: the browser hands it vectors, and without vectors the engine behaves as it did
before (the previous and the new engine give identical outputs over the whole demo flow when no model is used;
the final evidence-manifest hash is the same).

## How the ranking works

For the changed attribute the engine builds the same query material for both scores: the attribute name with
its old and new values and symbol titles, and the text of every element already linked to that attribute.

- Lexical baseline: TF-IDF cosine similarity on character 4-grams (unchanged).
- Neural: cosine similarity between the element's embedding and the mean of the embeddings of the query pieces.
- Order shown: reciprocal rank fusion of the two ranks with k = 60, the usual default. Nothing was tuned on
  this data. The choice of mean-of-pieces and of rank fusion was made before the results were looked at.

The card explains each ranking with values it computes: the already-linked text closest in meaning, with its
similarity, and the words that contribute most to the lexical score. No model writes the explanation.

## Loading, integrity and fallback

1. The app starts loading the model in the background shortly after it opens (not when the browser asks to
   save data). About 23 MB for the model and 15 MB for the runtime, once; the browser caches both.
2. The model and vocabulary bytes are hashed with SHA-256 in the browser. If either differs from the pinned
   value the model is refused and never used (tested by changing one bit of the file).
3. If the model cannot load for any reason, the app keeps working on the lexical baseline, labels the
   suggestion as recorded and illustrative, and disables "Try the model". Nothing in the workflow waits for AI.

## What was measured

All on the synthetic demo data, written by the team. These numbers show the mechanism works. They are not
evidence of accuracy on real labels.

**Leave-one-link-out.** Each approved dependency link is hidden in turn and the ranker must find the hidden
element among about 64 candidates. Ties count against the ranker.

| Ranker | With a hint from other labels (55 trials): first / in top 3 | From the attribute name and value alone (59 trials): first / in top 3 |
|---|---|---|
| Lexical baseline | 41 / 49 | 34 / 40 |
| Neural model | 49 / 51 | 36 / 41 |
| Combined | 48 / 52 | 36 / 42 |

The neural model finds 8 more hidden links first than the baseline when it has hints. The gain is small from
the name and value alone. Combining the two is about the same as the neural model on its own here.

**The demo change (CO-1042, ethylene oxide to gamma).** IFU-RESIDUE, the residue warning nobody linked, is the
top candidate of 60: neural score 0.601 (next best 0.348), lexical 0.219 (next best 0.062).

**Replay.** The 21-order replay stays rules-only: 13 of 15 seeded defects blocked. As a measurement only, in
the 5 cases that hide a dependency link the ranker puts the hidden element first in 4. The two cases the rules
miss: CO-R20 (residue warning wrongly validated as unrelated to the sterilisation method) is placed first of
60; CO-R21 (residue warning's link to the materials attribute removed) is placed 13th of 67. The second is a
dependency the wording does not express, so a similarity model does not find it. It stays a residual risk.

**Free-text probes.** "can it be used twice" finds "For single use only. Do not reuse." (0.586, next 0.216).
"keep it cold" finds the storage temperature text. No word is shared in either case.

One other way of building the query vector (score against the single closest piece instead of the mean) was
computed once out of interest: 50 of 55 and 36 of 59. It is not used and not reported elsewhere.

## Traceability

When the reviewer accepts or rejects the suggestion and the model has ranked the candidates, the decision
record stores what the model showed: model id, SHA-256, runtime, the element's position, both scores and
ranks, and the model's top open candidate. The evidence manifest then reports `ran_live: true` with these
values, marked as reported by the browser. Without a model run the manifest keeps its earlier wording.

## Limits

- Not generative. It does not draft label wording, summarise, translate or answer questions.
- Similarity is not dependency. A high score means "look here", never "this is affected".
- English text only in this prototype; inputs are cut at 128 tokens.
- Synthetic labels share wording across items, which makes the test easier than real label sets.
- It misses dependencies the wording does not express (CO-R21).
- The model is a public general-purpose model, not trained on labelling text and not validated for this use.
  A production use would need a held-out test with thresholds fixed in advance, as slide 8 of the deck says.
- 8-bit quantisation gives slightly different vectors on different runtimes (cosine above 0.995 against the
  Python reference). The browser and the Node tests use the same WebAssembly runtime and agree exactly.
- First load downloads about 38 MB.

## Tests

- `tests/test_ai.mjs` (7, real model in Node, no network): file hashes, tokenizer against reference ids,
  deterministic unit vectors, meaning without shared words, S2 ranking, the leave-one-link-out counts above,
  the replay measurement above. Runs on every build (`npm run build`).
- `tests/test_engine.js` (4 added): the engine's handling of supplied vectors, missing vectors, decision
  evidence and the manifest, using toy vectors.
- `tests/e2e_ai.cjs` (35, Chrome only; Firefox and Safari not tested): the model loads and is verified; ranking, explanation and evaluation in the
  browser equal the Node numbers; "Try the model"; decision evidence in the exported JSON; every request in
  the session stays on the site's own origin; fallback when the model is unreachable, and retry from the status
  chip; refusal of a file with one changed bit; no overflow at 375 px. The suite also passes with the build
  served under a sub-path by a different static server, as on GitHub Pages. The live GitHub Pages site itself
  could not be reached from the build environment, so it was not tested there.
