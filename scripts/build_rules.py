"""Requirement-library subset and symbol map for the LabelLoop R2 demo (Day 10 D3).

SYNTHETIC: RA approval and independent review are simulated with fictional names.
Clause references follow ISO 15223-1:2021 as reproduced in manufacturers' public symbol
glossaries; the standard itself is paywalled, so the library stores references and
RA-written rule text, never the standard's wording.
"""
import json
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "data", "source")
FRESH = "2026-12-01T09:00:00Z"
RA = "A. Rao (fictional)"
INDEP = "R. Menon (fictional, second RA reviewer)"


def meta(record_id, revision="1", effective_from="2026-01-01", effective_to=None):
    return {"source_system": "RA", "record_id": record_id, "revision": revision,
            "approval_state": "approved", "retrieved_at": FRESH,
            "effective_from": effective_from, "effective_to": effective_to, "superseded": False}


STD = "ISO 15223-1:2021 + Amd 1:2025"
symbol_map = {
    "_note": "RA-approved, change-controlled symbol map (synthetic approval).",
    "standard": STD,
    "sterility_by_method": {
        "ethylene_oxide": {"clause": "5.2.3", "title": "Sterilized using ethylene oxide", "short": "STERILE EO"},
        "gamma_irradiation": {"clause": "5.2.4", "title": "Sterilized using irradiation", "short": "STERILE R"},
    },
    "static": {
        "MANUFACTURER": {"clause": "5.1.1", "title": "Manufacturer"},
        "EU_REP": {"clause": "5.1.2", "title": "Authorized representative (EU REP form, Amd 1:2025)"},
        "EC_REP": {"clause": "5.1.2", "title": "Authorized representative (EC REP form)",
                   "accepted_until": {"EU": "2031-06-17"}},
        "USE_BY": {"clause": "5.1.4", "title": "Use-by date"},
        "LOT": {"clause": "5.1.5", "title": "Batch code"},
        "REF": {"clause": "5.1.6", "title": "Catalogue number"},
        "KEEP_DRY": {"clause": "5.3.4", "title": "Keep dry"},
        "TEMP_LIMIT": {"clause": "5.3.7", "title": "Temperature limit"},
        "DO_NOT_REUSE": {"clause": "5.4.2", "title": "Do not re-use"},
        "MD": {"clause": "5.7.7", "title": "Medical device"},
    },
    "approved_by": RA,
    "meta": meta("SYMBOL-MAP", "4"),
}


def rule(rid, juris, source, clause, stype, edition, text, applies_to, check, high_risk,
         effective_from="2026-01-01", effective_to=None, presence_only=False):
    r = {"rule": rid, "jurisdiction": juris, "source": source, "clause": clause,
         "source_type": stype, "edition": edition, "rule_text": text,
         "applies_to": applies_to, "check": check, "high_risk": high_risk,
         "approved_by": RA, "independent_review_by": INDEP if high_risk else None,
         "prototype_scope": "presence check only" if presence_only else "full check",
         "meta": meta(rid, "1", effective_from, effective_to)}
    return r


UNIT_SALES = ["PKG-POUCH", "PKG-CARTON"]
SCOPE_NOTE = ("Demo simplification: the label-content rules (R-EU-02 to R-EU-05, R-US-01 to R-US-03) are checked on "
              "the pouch, the carton and the IFU only. The shipper (LL-100-S50, a fixed-quantity package of 5 cartons with "
              "its own DI) gets the rules that apply to every packaging level in this demo: the sterility symbol (R-GL-01, "
              "if present) and the UDI (R-GL-02). In a real deployment RA decides which label-content requirements apply "
              "to each packaging level.")

rules = [
    rule("R-GL-01", ["EU", "US"], "ISO 15223-1 (via MDR Annex I 23.1; 21 CFR 801.15)", "5.2.3 / 5.2.4",
         "standard", STD,
         "The sterility symbol on every label, symbol key and glossary entry must match the current sterilisation-method attribute via the symbol map.",
         {"element_binding": "symbol_attr:ATT-STMETHOD"}, "CHK-STSYM", True),
    rule("R-EU-01", ["EU"], "EU MDR 2017/745 Annex I", "23.2(l); 23.3(c)", "law", "2017/745 (as amended)",
         "Labels on sterile-barrier packaging must state the sterilisation method, matching the current attribute, in every required language.",
         {"packaging": "sterile_barrier", "item_type": "label"}, "CHK-EU-METHOD", True),
    rule("R-EU-02", ["EU"], "EU MDR Annex I; ISO 15223-1 (Amd 1:2025)", "23.2(d); 5.1.2", "law+standard",
         "2017/745; " + STD,
         "A non-EU manufacturer's EU labels must carry the authorised-representative symbol and address. EU REP is accepted; EC REP is accepted until the transition end date.",
         {"item_type": "label", "manufacturer_outside_EU": True, "packaging_levels": UNIT_SALES}, "CHK-AR-EU", False),
    rule("R-EU-03", ["EU"], "EU MDR Annex I", "23.2(q)", "law", "2017/745 (as amended)",
         "EU labels must indicate that the product is a medical device.",
         {"item_type": "label", "packaging_levels": UNIT_SALES}, "CHK-MD-EU", False, presence_only=True),
    rule("R-EU-04", ["EU"], "EU MDR Annex I", "23.2(j)", "law", "2017/745 (as amended)",
         "The use-by date must show at least the year and month.",
         {"item_type": "label", "element_field": "use_by", "packaging_levels": UNIT_SALES}, "CHK-DATE-EU", False),
    rule("R-EU-05", ["EU"], "EU MDR Art. 10(11) (Member State language rules)", "Art. 10(11)", "law",
         "2017/745 (as amended)",
         "EU labels and IFU must carry the demo's required language set (EN, DE, FR), each from an approved translation version. Demo simplification of Member State rules.",
         {"item_type": ["label", "ifu"], "packaging_levels": UNIT_SALES}, "CHK-LANG-EU", False, presence_only=True),
    rule("R-US-01", ["US"], "21 CFR 801.18", "801.18", "law", "current eCFR",
         "Dates on US labels must use the YYYY-MM-DD format.",
         {"item_type": "label", "element_field": "use_by", "packaging_levels": UNIT_SALES}, "CHK-DATE-US", False),
    rule("R-US-02", ["US"], "21 CFR 801.109", "801.109", "law", "current eCFR",
         "Prescription devices must carry 'Rx only' (or the federal caution statement) on US labels and the IFU.",
         {"item_type": ["label", "ifu"], "attribute_condition": {"ATT-RX": "yes"}, "packaging_levels": UNIT_SALES}, "CHK-RX-US", True),
    rule("R-US-03", ["US"], "21 CFR 801.15", "801.15", "law", "current eCFR",
         "US labels using stand-alone symbols must reference the symbols glossary.",
         {"item_type": "label", "packaging_levels": UNIT_SALES}, "CHK-GLOSS-US", False, presence_only=True),
    rule("R-GL-02", ["EU", "US"], "21 CFR 801.20/801.40; EU MDR Art. 27, Annex I 23.2(h); GS1 General Specifications",
         "801.20, 801.40; Art. 27", "law+issuing agency", "current",
         "The UDI on each label and each higher-level device package must parse as valid GS1 data, have a correct GTIN check digit, and match the UDI master DI for its packaging level. Shipping containers whose contents vary are exempt (21 CFR 801.20(c) and 830.3; MDR Annex VI Part C 3.2); the demo shipper is a fixed-quantity package with its own DI, so it is checked.",
         {"element_binding": "udi"}, "CHK-UDI", True),
    rule("R-GL-03", ["EU", "US"], "Internal quality rule (supports EU MDR Annex I 23.1 and Art. 10(11) language provisions)", "n/a",
         "internal quality rule", "LabelLoop demo rule set 1",
         "Every language version of a text block must carry the same numbers and units and the approved termbase equivalent of each safety or warning term found in the English text.",
         {"item_type": ["label", "ifu"], "min_languages": 2, "packaging_levels": UNIT_SALES}, "CHK-TRANS-CONSIST", True),
    rule("R-GL-04", ["EU", "US"], "Internal quality rule (supports EU MDR Annex I 23.1(a) legibility and 21 CFR 801.15 prominence of required statements)", "n/a",
         "internal quality rule", "LabelLoop demo rule set 1",
         "On the approved artwork layout every element must have a position, every line of text must fit inside its box (nothing truncated), boxes must not overlap or leave the label, text must be at least the layout's minimum size, and the UDI DataMatrix module size must be at least the printer specification's minimum.",
         {}, "CHK-ART-LAYOUT", True),
]

udi_trigger_rules = [
    {"rule": "R-UDI-EU", "jurisdiction": "EU", "source": "EU MDR Annex VI Part C", "clause": "3.9; 5.8",
     "rule_text": "If a changed attribute is a listed new-UDI-DI trigger, flag 'new UDI-DI likely - RA to confirm'; otherwise, if a high-risk attribute changed, raise 'RA to confirm whether a new UDI-DI or database update is needed'. Never conclude automatically.",
     "listed_trigger_attributes": ["ATT-NAME", "ATT-STERILE", "ATT-SINGLEUSE", "ATT-QTY-CARTON", "ATT-QTY-SHIP"],
     "outcome_type": "RA question", "approved_by": RA, "meta": meta("R-UDI-EU")},
    {"rule": "R-UDI-US", "jurisdiction": "US", "source": "21 CFR 830.50; 830.330", "clause": "830.50; 830.330",
     "rule_text": "A new DI is required for a new version or model or a new device package; this is an RA judgement. Raise 'RA to confirm' whenever a high-risk attribute changes. Never conclude automatically.",
     "listed_trigger_attributes": [],
     "outcome_type": "RA question", "approved_by": RA, "meta": meta("R-UDI-US")},
]

with open(os.path.join(OUT, "symbol_map.json"), "w", encoding="utf-8") as f:
    json.dump(symbol_map, f, indent=2, ensure_ascii=False)
with open(os.path.join(OUT, "requirement_library.json"), "w", encoding="utf-8") as f:
    json.dump({"rules": rules, "udi_trigger_rules": udi_trigger_rules, "scope_note": SCOPE_NOTE,
               "_note": "Validated EU and US requirement subsets only; not complete regulatory coverage."},
              f, indent=2, ensure_ascii=False)
print(len(rules), "rules;", len(udi_trigger_rules), "UDI trigger rules")
