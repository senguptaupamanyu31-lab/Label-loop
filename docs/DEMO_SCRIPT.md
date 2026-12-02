# Five-minute judge demo

Before you start: open the app, click **Reset** (top right), keep **Include S8** ticked on the Demo guide. Every step can be done with the yellow **Next step** button in the top bar, or from the page itself.

| Time | Click | Say |
|---|---|---|
| 0:00 | **Dashboard** | "LabelLoop sits on top of PLM, ERP, RIM, eQMS, labeling and UDI. It reads approved records only. This is a released change, CO-1042: the LL-100 kit moves from ethylene oxide to gamma sterilisation. Both markets start BLOCKED. Everything here is synthetic data for a fictional company." |
| 0:20 | **Change intake** → *Confirm intake & run impact analysis* | "The labeling lead confirms the change. Source checks run against the freshness policy: the EU registration is 47 days old against a 30-day limit, so EU is blocked. That's S4." |
| 0:45 | **Impact analysis**; click the EU pouch row | "Applicability first: five pairs are not applicable and say why. Seven are affected, each with its dependency path back to the approved link. The shipper is Cannot determine, not 'probably fine': its template prints a symbol its inventory doesn't list. That's S5." |
| 1:15 | **Next step** (run checks) → **Verification centre** | "Deterministic checks against the RA-approved rule subset. One fails: the US carton template hard-codes 5.2.3 where gamma needs 5.2.4. That's S3. AI can't clear this; only a fix and a re-run can." |
| 1:40 | **Label workspace**, choose LBL-POUCH-EU × EU | "Current label next to the proposed one, assembled from approved blocks and translations in EN, DE and FR. Every line traces to a source record and revision." |
| 2:00 | **Review & approval**: *Data owner: approve* first, then *Reviewer: accept*, then *Data owner: approve* | "S2. The IFU has a residue warning nobody linked. This is where the AI is: a neural language model, running in this browser tab, with no API. It ranks the 60 unlinked elements and puts the residue warning first, far above the rest, and shows why: closest in meaning to the linked sterilisation statement. (Optional, 15 seconds: in *Try the model* type "can it be used twice" — it finds "For single use only", with no word in common.) Watch: the data owner can't approve before the reviewer accepts — the engine refuses. Accepting alone changes nothing. Only both approvals create a link." |
| 2:35 | *Data steward: verify and update inventory*; then Verification: *apply template fix rev 5*, *Re-run checks* | "S5 resolved with a validation record, not an assumption. S3 fixed and re-verified." |
| 3:00 | Release readiness: *Re-import*; Review: *Record RA decision* (EU, US) | "S4 cleared by a re-import that meets all five policy conditions. S7: the app asks RA about a new UDI-DI; RA decides, the app never does." |
| 3:25 | Review: *Acknowledge* each difference (one click each; there is no "approve all"); S6 *Caught it*; *Sign (simulated)* RA then QA | "S6: a seeded label with 'Cathter' tests the human reviewer — no check claims to catch spelling. Then simulated RA and QA approvals, tied to this check run." |
| 3:55 | Release readiness | "Both markets RELEASE-READY. Now S8: PLM changes the storage temperature after we verified." Click *Apply PLM revision after checks*. "The release-time re-check catches it and blocks both markets, listing the exact input that changed." |
| 4:25 | **Next step** ×3 (re-run, RA, QA), then *Release EU*, *Release US* | "Re-verify, re-approve, release. The gate re-evaluates at the moment of release." |
| 4:45 | **Evidence pack** → *Download PDF* | "One evidence record: sources and revisions, impact, every check run, every human decision, gate results and SHA-256 hashes. It's prototype evidence, not a validated audit trail. AI proposes, deterministic checks verify, humans release." |

**Optional, if time allows (S9, about 40 s).** Label workspace → LBL-POUCH-EU × EU → *Artwork comparison*. "The data comparison shows two text changes; the artwork comparison draws both proofs and diffs them pixel by pixel: only the symbol and the statement changed, the barcode didn't." Click *S9: apply layout rev 2*. "The artwork agency narrowed the statement box and checked it against today's EO wording, which fits. The new German gamma wording doesn't: two lines would be cut off. No text record changed, so only the artwork check can see it." Re-run checks: CHK-ART-LAYOUT fails, EU is blocked. *Apply corrected layout rev 3*, re-run: it passes.

## Before you present: the AI model

- Open the site once on the machine you will present from, and wait until the header chip says **AI model on this device**. The first load downloads about 38 MB; after that the browser has it cached.
- If the chip says **AI model not loaded**, click it to retry. If it still fails (very old browser, blocked WebAssembly), the demo still works on the lexical baseline and says so; mention it rather than hide it.
- If asked "where is the AI?": Review & approval → S2 card. If asked "is it real?": Demo guide → *On-device AI model* shows the model name, size, licence and the SHA-256 it is checked against; the Review card shows the measured comparison with the baseline.
- If asked "is it generative?": no, by design. It ranks; it does not write. Slide 8 explains why prose and decisions are excluded.
