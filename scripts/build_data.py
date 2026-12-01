"""Generate the LabelLoop R2 synthetic data set (Day 10, section 4).

All data is FICTIONAL. This script only writes declared records to JSON files.
It does not compute impact outcomes or check results (those come from the engine,
and are compared against the hand-written answer key).
"""
import json
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "data", "source")
os.makedirs(OUT, exist_ok=True)

DEMO_CLOCK = "2026-12-01T10:00:00Z"
FRESH = "2026-12-01T09:00:00Z"


def meta(source, record_id, revision, approval="approved", retrieved_at=FRESH,
         effective_from="2026-01-01", effective_to=None, superseded=False):
    return {
        "source_system": source,
        "record_id": record_id,
        "revision": revision,
        "approval_state": approval,
        "retrieved_at": retrieved_at,
        "effective_from": effective_from,
        "effective_to": effective_to,
        "superseded": superseded,
    }


def dump(name, obj):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        json.dump(obj, f, indent=2, ensure_ascii=False)


# ---------------------------------------------------------------- config
dump("demo_config.json", {
    "_note": "SYNTHETIC DEMO DATA. Fictional company, device and people.",
    "demo_clock": DEMO_CLOCK,
    "company": {"name": "LL Demo Medical Inc. (fictional)", "country": "US"},
    "device": {"model": "LL-100", "name": "LL-100 Catheter Kit (fictional)"},
    "markets": ["EU", "US"],
    "people": {
        "labeling_lead": "S. Iyer (fictional)",
        "labeling_specialist": "P. Nair (fictional)",
        "ra_approver": "A. Rao (fictional)",
        "qa_approver": "M. Fernandes (fictional)",
        "data_steward": "D. Kapoor (fictional)",
        "data_owner_dependencies": "D. Kapoor (fictional)",
    },
    "high_risk_attributes": {
        "attributes": ["ATT-STERILE", "ATT-STMETHOD", "ATT-SINGLEUSE", "ATT-RX"],
        "meta": meta("RA", "RA-HRA-01", "1"),
        "designated_by": "A. Rao (fictional)",
    },
})

# ---------------------------------------------------------------- PLM
dump("plm_change_orders.json", [{
    "id": "CO-1042",
    "title": "Change sterilisation: ethylene oxide (EO) sterilisation -> gamma irradiation sterilisation",
    "status": "released",
    "affected_item": "LL-100",
    "attribute_changes": [{
        "attribute": "ATT-STMETHOD",
        "from_value": "ethylene_oxide",
        "to_value": "gamma_irradiation",
        "from_revision": "B",
        "to_revision": "C",
    }],
    "free_text": "Switch LL-100 kit from EO sterilisation to gamma irradiation at the contract steriliser from 1 Dec 2026.",
    "meta": meta("PLM", "CO-1042", "1", effective_from="2026-12-01"),
}])

attributes = [
    ("ATT-NAME", "Device name", "LL-100 Catheter Kit", "A"),
    ("ATT-REF", "Catalogue number", "LL-100", "A"),
    ("ATT-STERILE", "Sterile", "yes", "A"),
    ("ATT-SINGLEUSE", "Single use", "yes", "A"),
    ("ATT-RX", "Prescription use (US)", "yes", "A"),
    ("ATT-MATERIALS", "Materials", "Polyurethane; not made with natural rubber latex", "A"),
    ("ATT-SHELFLIFE", "Shelf life (months)", "36", "A"),
    ("ATT-STORAGE", "Storage temperature", "Store between 5 °C and 30 °C", "C"),
    ("ATT-INDICATIONS", "Indications (approved clinical text)", "CB-IFU-INDIC", "A"),
    ("ATT-MD", "Medical device indicator (EU)", "yes", "A"),
    ("ATT-MFR", "Manufacturer identity", "LL Demo Medical Inc., 1 Example Way, Springfield, USA (fictional)", "A"),
    ("ATT-AR", "EU authorised representative", "EU-AR Demo GmbH, Beispielstraße 1, Berlin, DE (fictional)", "A"),
    ("ATT-QTY-CARTON", "Units per shelf carton", "10", "A"),
    ("ATT-QTY-SHIP", "Cartons per shipper", "5", "A"),
]
plm_attrs = []
for aid, name, value, rev in attributes:
    plm_attrs.append({"attribute": aid, "name": name, "value": value,
                      "meta": meta("PLM", f"LL-100/{aid}", rev)})
# Sterilisation method: superseded rev B and current rev C
plm_attrs.append({"attribute": "ATT-STMETHOD", "name": "Sterilisation method", "value": "ethylene_oxide",
                  "meta": meta("PLM", "LL-100/ATT-STMETHOD", "B", effective_to="2026-11-30", superseded=True)})
plm_attrs.append({"attribute": "ATT-STMETHOD", "name": "Sterilisation method", "value": "gamma_irradiation",
                  "meta": meta("PLM", "LL-100/ATT-STMETHOD", "C", effective_from="2026-12-01")})
dump("plm_items.json", [{"item": "LL-100", "attributes": plm_attrs,
                         "meta": meta("PLM", "LL-100", "C")}])

dump("plm_packaging.json", [
    {"level": "PKG-POUCH", "name": "Unit pouch", "parent": "PKG-CARTON", "quantity_in_parent": 10,
     "sterile_barrier": True, "meta": meta("PLM", "PKG-POUCH", "A")},
    {"level": "PKG-CARTON", "name": "Shelf carton", "parent": "PKG-SHIPPER", "quantity_in_parent": 5,
     "sterile_barrier": False, "meta": meta("PLM", "PKG-CARTON", "A")},
    {"level": "PKG-SHIPPER", "name": "Shipper", "parent": None, "quantity_in_parent": None,
     "sterile_barrier": False, "meta": meta("PLM", "PKG-SHIPPER", "A")},
])

# ---------------------------------------------------------------- ERP
dump("erp_skus.json", [
    {"sku": "LL-100-C10", "description": "LL-100 kit, carton of 10",
     "packaging_levels": ["PKG-CARTON", "PKG-POUCH"], "sold_in": ["EU", "US"],
     "meta": meta("ERP", "LL-100-C10", "2")},
    {"sku": "LL-100-S50", "description": "LL-100 kit, shipper of 5 cartons",
     "packaging_levels": ["PKG-SHIPPER", "PKG-CARTON", "PKG-POUCH"], "sold_in": ["EU", "US"],
     "meta": meta("ERP", "LL-100-S50", "2")},
])

# ---------------------------------------------------------------- RIM (S4: EU record stale)
dump("rim_registrations.json", [
    {"market": "EU", "device": "LL-100", "status": "registered (CE, synthetic)",
     "change_status": {"CO-1042": "pending RA assessment"},
     "meta": meta("RIM", "RIM-EU-LL100", "R2", retrieved_at="2026-10-15T09:00:00Z")},
    {"market": "US", "device": "LL-100", "status": "cleared (synthetic 510(k) K000000, fictional)",
     "change_status": {"CO-1042": "pending RA assessment"},
     "meta": meta("RIM", "RIM-US-LL100", "R5")},
])
dump("fixture_S4_rim_reimport.json", [
    {"market": "EU", "device": "LL-100", "status": "registered (CE, synthetic)",
     "change_status": {"CO-1042": "pending RA assessment"},
     "meta": meta("RIM", "RIM-EU-LL100", "R3", retrieved_at="2026-12-01T10:30:00Z")},
])

# ---------------------------------------------------------------- eQMS
dump("eqms_changes.json", [{
    "change_record": "CR-77", "linked_change_order": "CO-1042",
    "approval_status": "awaiting approval",
    "approver_roles": {"RA": "A. Rao (fictional)", "QA": "M. Fernandes (fictional)"},
    "author": "P. Nair (fictional)",
    "labeling_procedure": "SOP-LBL-004 (fictional)",
    "meta": meta("eQMS", "CR-77", "1"),
}])

# ---------------------------------------------------------------- content blocks and translations
blocks = {
    "CB-STERIL-ethylene_oxide": {
        "EN": "Sterilised using ethylene oxide.",
        "DE": "Sterilisiert mit Ethylenoxid.",
        "FR": "Stérilisé à l'oxyde d'éthylène."},
    "CB-STERIL-gamma_irradiation": {
        "EN": "Sterilised using gamma irradiation.",
        "DE": "Sterilisiert durch Gammabestrahlung.",
        "FR": "Stérilisé par irradiation gamma."},
    "CB-IFU-STERIL-ethylene_oxide": {
        "EN": "This device is supplied sterile. Sterilised using ethylene oxide. Do not resterilise.",
        "DE": "Dieses Produkt wird steril geliefert. Sterilisiert mit Ethylenoxid. Nicht resterilisieren.",
        "FR": "Ce dispositif est fourni stérile. Stérilisé à l'oxyde d'éthylène. Ne pas restériliser."},
    "CB-IFU-STERIL-gamma_irradiation": {
        "EN": "This device is supplied sterile. Sterilised using gamma irradiation. Do not resterilise.",
        "DE": "Dieses Produkt wird steril geliefert. Sterilisiert durch Gammabestrahlung. Nicht resterilisieren.",
        "FR": "Ce dispositif est fourni stérile. Stérilisé par irradiation gamma. Ne pas restériliser."},
    "CB-IFU-RESIDUE": {
        "EN": "Warning: the device may contain trace sterilant residues. Flush before use as described in section 5.",
        "DE": "Warnung: Das Produkt kann Spuren von Sterilisationsmittelrückständen enthalten. Vor Gebrauch wie in Abschnitt 5 beschrieben spülen.",
        "FR": "Avertissement : le dispositif peut contenir des traces de résidus de stérilisant. Rincer avant utilisation comme décrit à la section 5."},
    "CB-IFU-DESC": {
        "EN": "The LL-100 Catheter Kit is a single-use polyurethane catheter kit. Not made with natural rubber latex.",
        "DE": "Das LL-100 Katheter-Set ist ein Einweg-Katheterset aus Polyurethan. Nicht mit Naturkautschuklatex hergestellt.",
        "FR": "Le kit de cathéter LL-100 est un kit de cathéter en polyuréthane à usage unique. Non fabriqué avec du latex de caoutchouc naturel."},
    "CB-IFU-INDIC": {
        "EN": "Indicated for short-term drainage as directed by a physician (synthetic text).",
        "DE": "Indiziert zur kurzzeitigen Drainage nach ärztlicher Anweisung (synthetischer Text).",
        "FR": "Indiqué pour un drainage de courte durée selon les instructions d'un médecin (texte synthétique)."},
    "CB-IFU-SU": {
        "EN": "For single use only. Do not reuse.",
        "DE": "Nur zum Einmalgebrauch. Nicht wiederverwenden.",
        "FR": "À usage unique. Ne pas réutiliser."},
    "CB-IFU-STORAGE": {
        "EN": "Store between 5 °C and 30 °C. Keep dry.",
        "DE": "Zwischen 5 °C und 30 °C lagern. Trocken aufbewahren.",
        "FR": "Conserver entre 5 °C et 30 °C. Conserver au sec."},
    "CB-IFU-SYMKEY": {
        "EN": "Symbols used on the labels are explained in the symbol key table.",
        "DE": "Die auf den Etiketten verwendeten Symbole werden in der Symboltabelle erläutert.",
        "FR": "Les symboles utilisés sur les étiquettes sont expliqués dans le tableau des symboles."},
    "CB-RX": {"EN": "Rx only"},
    "CB-GLOSS-REF": {"EN": "Symbols glossary: see the LL-100 symbols glossary supplied with the product (fictional)."},
}
cb_records = []
trans_records = []
for cb, langs in blocks.items():
    cb_records.append({"content_block": cb, "languages": sorted(langs),
                       "meta": meta("Labeling", cb, "2" if "gamma" in cb else "1")})
    for lang, text in langs.items():
        trans_records.append({"content_block": cb, "language": lang, "text": text,
                              "version": "2" if "gamma" in cb else "1",
                              "meta": meta("Translation", f"{cb}/{lang}", "2" if "gamma" in cb else "1")})
dump("content_blocks.json", cb_records)
dump("translations.json", trans_records)

# ---------------------------------------------------------------- UDI master
dump("udi_master.json", [
    {"packaging_level": "PKG-POUCH", "di": "00614141100019", "issuing_agency": "GS1",
     "sterile_flag": True, "meta": meta("UDI", "DI-00614141100019", "1")},
    {"packaging_level": "PKG-CARTON", "di": "10614141100016", "issuing_agency": "GS1",
     "sterile_flag": True, "meta": meta("UDI", "DI-10614141100016", "1")},
    {"packaging_level": "PKG-SHIPPER", "di": "20614141100013", "issuing_agency": "GS1",
     "sterile_flag": True, "meta": meta("UDI", "DI-20614141100013", "1")},
])

# ---------------------------------------------------------------- labeling items
items = [
    {"item": "LBL-POUCH-EU", "name": "Pouch label, EU", "type": "label", "template": "TPL-POUCH-EU",
     "template_markets": ["EU"], "packaging_level": "PKG-POUCH", "languages": ["EN", "DE", "FR"]},
    {"item": "LBL-POUCH-US", "name": "Pouch label, US", "type": "label", "template": "TPL-POUCH-US",
     "template_markets": ["US"], "packaging_level": "PKG-POUCH", "languages": ["EN"]},
    {"item": "LBL-CARTON-EU", "name": "Shelf carton label, EU", "type": "label", "template": "TPL-CARTON-EU",
     "template_markets": ["EU"], "packaging_level": "PKG-CARTON", "languages": ["EN", "DE", "FR"]},
    {"item": "LBL-CARTON-US", "name": "Shelf carton label, US", "type": "label", "template": "TPL-CARTON-US",
     "template_markets": ["US"], "packaging_level": "PKG-CARTON", "languages": ["EN"]},
    {"item": "LBL-SHIPPER", "name": "Shipper label, global", "type": "label", "template": "TPL-SHIPPER",
     "template_markets": ["EU", "US"], "packaging_level": "PKG-SHIPPER", "languages": ["EN"]},
    {"item": "IFU-LL100", "name": "Instructions for use", "type": "ifu", "template": "TPL-IFU",
     "template_markets": ["EU", "US"], "packaging_level": "PKG-CARTON", "languages": ["EN", "DE", "FR"]},
    {"item": "GLOSSARY-US", "name": "Symbols glossary, US", "type": "glossary", "template": "TPL-GLOSSARY-US",
     "template_markets": ["US"], "packaging_level": "PKG-CARTON", "languages": ["EN"]},
]
for it in items:
    it["meta"] = meta("Labeling", it["item"], "3")
dump("labeling_items.json", items)

# ---------------------------------------------------------------- content elements
# (element_id, item, kind, binding, derivation sources)
# binding kinds: attr (value of attribute), symbol_attr (symbol via symbol_map from attribute value),
# symbol_static (fixed symbol), block (content block), block_by_attr (content block chosen by attribute value),
# literal_symbol (hard-coded symbol clause; used for seeded case S3), production (filled at print), udi (UDI master DI)
E = []


def el(eid, item, kind, binding, sources):
    E.append({"element": eid, "item": item, "kind": kind, "binding": binding, "derived_from": sources})


def common_label(prefix, item, market, pkg, qty_attr=None, eu=False, us=False, sterile_text=False):
    el(f"{prefix}-NAME", item, "text", {"type": "attr", "attribute": "ATT-NAME"}, ["ATT-NAME"])
    el(f"{prefix}-REF", item, "symbol+value", {"type": "symbol_static", "symbol": "REF", "attribute": "ATT-REF"}, ["ATT-REF"])
    if qty_attr:
        el(f"{prefix}-QTY", item, "text", {"type": "attr", "attribute": qty_attr}, [qty_attr])
    el(f"{prefix}-LOT", item, "symbol+value", {"type": "production", "symbol": "LOT", "field": "lot"}, ["PROD-LOT"])
    el(f"{prefix}-EXP", item, "symbol+value", {"type": "production", "symbol": "USE_BY", "field": "use_by",
                                               "date_format": "YYYY-MM-DD"}, ["ATT-SHELFLIFE"])
    el(f"{prefix}-STSYM", item, "symbol", {"type": "symbol_attr", "attribute": "ATT-STMETHOD"}, ["ATT-STMETHOD", "ATT-STERILE"])
    if sterile_text:
        el(f"{prefix}-STTXT", item, "text", {"type": "block_by_attr", "prefix": "CB-STERIL-", "attribute": "ATT-STMETHOD"}, ["ATT-STMETHOD"])
    el(f"{prefix}-SU", item, "symbol", {"type": "symbol_static", "symbol": "DO_NOT_REUSE"}, ["ATT-SINGLEUSE"])
    if us:
        el(f"{prefix}-RX", item, "text", {"type": "block", "block": "CB-RX"}, ["ATT-RX"])
    el(f"{prefix}-MFR", item, "symbol+value", {"type": "symbol_static", "symbol": "MANUFACTURER", "attribute": "ATT-MFR"}, ["ATT-MFR"])
    if eu:
        el(f"{prefix}-AR", item, "symbol+value", {"type": "symbol_static", "symbol": "EU_REP", "attribute": "ATT-AR"}, ["ATT-AR"])
        el(f"{prefix}-MD", item, "symbol", {"type": "symbol_static", "symbol": "MD"}, ["ATT-MD"])
    el(f"{prefix}-UDI", item, "udi", {"type": "udi", "packaging_level": pkg}, [f"UDI-{pkg}"])
    if us:
        el(f"{prefix}-GLREF", item, "text", {"type": "block", "block": "CB-GLOSS-REF"}, ["STATIC-GLOSSARY"])
    el(f"{prefix}-TEMP", item, "symbol+value", {"type": "symbol_static", "symbol": "TEMP_LIMIT", "attribute": "ATT-STORAGE"}, ["ATT-STORAGE"])


common_label("PEU", "LBL-POUCH-EU", "EU", "PKG-POUCH", eu=True, sterile_text=True)
common_label("PUS", "LBL-POUCH-US", "US", "PKG-POUCH", us=True)
common_label("CEU", "LBL-CARTON-EU", "EU", "PKG-CARTON", qty_attr="ATT-QTY-CARTON", eu=True)
common_label("CUS", "LBL-CARTON-US", "US", "PKG-CARTON", qty_attr="ATT-QTY-CARTON", us=True)

# Shipper: 7 rendered elements, of which SHP-KEEPDRY is not in the expected inventory (seeded case S5)
el("SHP-NAME", "LBL-SHIPPER", "text", {"type": "attr", "attribute": "ATT-NAME"}, ["ATT-NAME"])
el("SHP-REF", "LBL-SHIPPER", "symbol+value", {"type": "symbol_static", "symbol": "REF", "attribute": "ATT-REF"}, ["ATT-REF"])
el("SHP-QTY", "LBL-SHIPPER", "text", {"type": "attr", "attribute": "ATT-QTY-SHIP"}, ["ATT-QTY-SHIP"])
el("SHP-LOT", "LBL-SHIPPER", "symbol+value", {"type": "production", "symbol": "LOT", "field": "lot"}, ["PROD-LOT"])
el("SHP-UDI", "LBL-SHIPPER", "udi", {"type": "udi", "packaging_level": "PKG-SHIPPER"}, ["UDI-PKG-SHIPPER"])
el("SHP-TEMP", "LBL-SHIPPER", "symbol+value", {"type": "symbol_static", "symbol": "TEMP_LIMIT", "attribute": "ATT-STORAGE"}, ["ATT-STORAGE"])
el("SHP-KEEPDRY", "LBL-SHIPPER", "symbol", {"type": "symbol_static", "symbol": "KEEP_DRY"}, ["ATT-STORAGE"])

# IFU: IFU-RESIDUE is linked only to ATT-MATERIALS (seeded case S2: it also depends on ATT-STMETHOD)
el("IFU-DESC", "IFU-LL100", "section", {"type": "block", "block": "CB-IFU-DESC"}, ["ATT-NAME", "ATT-MATERIALS"])
el("IFU-INDIC", "IFU-LL100", "section", {"type": "block", "block": "CB-IFU-INDIC"}, ["ATT-INDICATIONS"])
el("IFU-STERIL", "IFU-LL100", "section", {"type": "block_by_attr", "prefix": "CB-IFU-STERIL-", "attribute": "ATT-STMETHOD"}, ["ATT-STMETHOD", "ATT-STERILE"])
el("IFU-RESIDUE", "IFU-LL100", "section", {"type": "block", "block": "CB-IFU-RESIDUE"}, ["ATT-MATERIALS"])
el("IFU-SU", "IFU-LL100", "section", {"type": "block", "block": "CB-IFU-SU"}, ["ATT-SINGLEUSE"])
el("IFU-STORAGE", "IFU-LL100", "section", {"type": "block", "block": "CB-IFU-STORAGE"}, ["ATT-STORAGE"])
el("IFU-SYMKEY", "IFU-LL100", "section", {"type": "symbol_table", "attributes": ["ATT-STMETHOD"],
                                          "static_symbols": ["DO_NOT_REUSE", "LOT", "REF", "USE_BY", "MANUFACTURER", "TEMP_LIMIT"],
                                          "block": "CB-IFU-SYMKEY"}, ["ATT-STMETHOD", "ATT-SINGLEUSE"])
el("IFU-RX", "IFU-LL100", "section", {"type": "block", "block": "CB-RX", "markets": ["US"]}, ["ATT-RX"])

# US symbols glossary
el("GL-STSYM", "GLOSSARY-US", "glossary_entry", {"type": "symbol_attr", "attribute": "ATT-STMETHOD"}, ["ATT-STMETHOD", "ATT-STERILE"])
el("GL-SU", "GLOSSARY-US", "glossary_entry", {"type": "symbol_static", "symbol": "DO_NOT_REUSE"}, ["ATT-SINGLEUSE"])
for s, eid in [("REF", "GL-REF"), ("LOT", "GL-LOT"), ("USE_BY", "GL-EXP"), ("MANUFACTURER", "GL-MFR"), ("TEMP_LIMIT", "GL-TEMP")]:
    el(eid, "GLOSSARY-US", "glossary_entry", {"type": "symbol_static", "symbol": s}, ["STATIC-GLOSSARY"])

for e in E:
    e["meta"] = meta("Labeling", e["element"], "3")
dump("content_elements.json", E)

# ---------------------------------------------------------------- dependency links (approved, versioned)
links = []
n = 0
for e in E:
    for src in e["derived_from"]:
        n += 1
        links.append({"link": f"LNK-{n:03d}", "from": src, "to_element": e["element"],
                      "meta": meta("Labeling", f"LNK-{n:03d}", "1"),
                      "approved_by": "D. Kapoor (fictional)"})
dump("dependency_links.json", links)

# ---------------------------------------------------------------- mapping validations for high-risk attributes
# For each element and each high-risk attribute: validated_linked / validated_unlinked.
# Deliberately MISSING (unvalidated) for two seeded gaps:
#   IFU-RESIDUE x ATT-STMETHOD  (case S2)
#   SHP-KEEPDRY x ATT-STMETHOD  (case S5)
HRA = ["ATT-STERILE", "ATT-STMETHOD", "ATT-SINGLEUSE", "ATT-RX"]
gaps = {("IFU-RESIDUE", "ATT-STMETHOD"), ("SHP-KEEPDRY", "ATT-STMETHOD")}
vals = []
for e in E:
    for a in HRA:
        if (e["element"], a) in gaps:
            continue
        status = "validated_linked" if a in e["derived_from"] else "validated_unlinked"
        vals.append({"element": e["element"], "attribute": a, "status": status,
                     "reviewed_by": ["S. Iyer (fictional)", "A. Rao (fictional)"],
                     "meta": meta("Labeling", f"VAL/{e['element']}/{a}", "1")})
dump("mapping_validations.json", vals)

# ---------------------------------------------------------------- expected-content inventories
inv = {}
for e in E:
    inv.setdefault(e["item"], []).append(e["element"])
inv["LBL-SHIPPER"].remove("SHP-KEEPDRY")  # seeded case S5
dump("content_inventories.json", [
    {"item": k, "expected_elements": v, "meta": meta("Labeling", f"INV-{k}", "1")} for k, v in inv.items()])
dump("fixture_S5_inventory_update.json", {
    "item": "LBL-SHIPPER",
    "add_element": "SHP-KEEPDRY",
    "steward_verification": {
        "approved_source": "ISO 15223-1 'Keep dry' symbol from the RA-approved symbol map; storage attribute ATT-STORAGE",
        "owner": "D. Kapoor (fictional)",
        "applicability": "EU and US (global shipper)",
        "dependency_status": {"ATT-STMETHOD": "validated_unlinked", "ATT-STORAGE": "validated_linked"},
        "verified_by": "D. Kapoor (fictional)", "reviewed_by": "A. Rao (fictional)",
    },
    "mapping_validation_records": [
        {"element": "SHP-KEEPDRY", "attribute": "ATT-STMETHOD", "status": "validated_unlinked",
         "reviewed_by": ["D. Kapoor (fictional)", "A. Rao (fictional)"],
         "meta": meta("Labeling", "VAL/SHP-KEEPDRY/ATT-STMETHOD", "1", retrieved_at="2026-12-01T11:00:00Z")},
    ],
    "meta": meta("Labeling", "INV-LBL-SHIPPER", "2", retrieved_at="2026-12-01T11:00:00Z"),
})

# ---------------------------------------------------------------- templates (S3: carton US rev 4 hard-codes the EO symbol)
templates = []
for it in items:
    t = {"template": it["template"], "item": it["item"], "revision": "3",
         "slots": [x["element"] for x in E if x["item"] == it["item"]], "overrides": {},
         "meta": meta("Labeling", it["template"], "3")}
    templates.append(t)
for t in templates:
    if t["template"] == "TPL-CARTON-US":
        t["revision"] = "4"
        t["meta"] = meta("Labeling", "TPL-CARTON-US", "4")
        t["overrides"] = {"CUS-STSYM": {"type": "literal_symbol", "clause": "5.2.3",
                                        "_note": "seeded defect S3: symbol hard-coded instead of bound to ATT-STMETHOD"}}
dump("templates.json", templates)
dump("fixture_S3_template_fix.json", {
    "template": "TPL-CARTON-US", "item": "LBL-CARTON-US", "revision": "5", "overrides": {},
    "change_note": "CUS-STSYM bound to ATT-STMETHOD via the symbol map",
    "meta": meta("Labeling", "TPL-CARTON-US", "5", retrieved_at="2026-12-01T11:30:00Z"),
})

# ---------------------------------------------------------------- production sample values (for proofs)
dump("production_sample.json", {"lot": "DEMO123", "use_by": "2029-12-15",
                                 "_note": "sample values for proof rendering only"})

# ---------------------------------------------------------------- freshness policy (planning values for the demo)
dump("freshness_policy.json", {
    "max_age_days": {"PLM": 1, "ERP": 7, "RIM": 30, "eQMS": 1, "Labeling": 1, "Translation": 7, "UDI": 7, "RA": 30},
    "meta": meta("RA", "FRESH-POLICY", "1"),
    "reimport_clears_stale_block_only_if": [
        "retrieved_at is newer than the stale record's retrieved_at",
        "revision is newer than the stale record's revision",
        "approval_state is approved",
        "the record is in effect (effective dates valid, not superseded)",
        "the re-imported record is itself within max_age_days",
    ],
    "_note": "Demo values; real limits are agreed with the manufacturer in P0.",
})

# ---------------------------------------------------------------- rules-only keyword baseline (RA-maintained)
dump("keyword_baseline.json", {
    "ATT-STMETHOD": ["ethylene oxide", "EtO", "EO sterilis", "sterilised using", "sterilized using",
                     "irradiation", "gamma", "Ethylenoxid", "Gammabestrahlung", "oxyde d'éthylène", "irradiation gamma"],
    "meta": meta("RA", "KW-BASELINE", "1"),
})

# ---------------------------------------------------------------- approved termbase (Translation; used by R-GL-03)
dump("termbase.json", {
    "_note": "Synthetic approved termbase: safety and warning terms that must appear consistently in every language version of a text block.",
    "languages": ["EN", "DE", "FR"],
    "terms": [
        {"id": "T-WARN", "EN": "Warning", "DE": "Warnung", "FR": "Avertissement"},
        {"id": "T-SINGLEUSE", "EN": "single use", "DE": "Einmalgebrauch", "FR": "usage unique"},
        {"id": "T-NOREUSE", "EN": "Do not reuse", "DE": "Nicht wiederverwenden", "FR": "Ne pas réutiliser"},
        {"id": "T-NORESTER", "EN": "Do not resterilise", "DE": "Nicht resterilisieren", "FR": "Ne pas restériliser"},
        {"id": "T-STERILE", "EN": "sterile", "DE": "steril", "FR": "stérile"},
        {"id": "T-EO", "EN": "ethylene oxide", "DE": "Ethylenoxid", "FR": "oxyde d'éthylène"},
        {"id": "T-GAMMA", "EN": "gamma irradiation", "DE": "Gammabestrahlung", "FR": "irradiation gamma"},
        {"id": "T-KEEPDRY", "EN": "Keep dry", "DE": "Trocken aufbewahren", "FR": "Conserver au sec"},
        {"id": "T-LATEX", "EN": "natural rubber latex", "DE": "Naturkautschuklatex", "FR": "latex de caoutchouc naturel"},
        {"id": "T-RESIDUE", "EN": "residues", "DE": "Rückständen", "FR": "résidus"},
    ],
    "meta": meta("Translation", "TERMBASE-LL", "1"),
})

# ---------------------------------------------------------------- approved change vocabulary (rules-based typed-request parser)
dump("change_vocabulary.json", {
    "_note": "Synthetic, RA/labeling-approved vocabulary for turning a typed change request into a PROPOSED structured change. A human always confirms.",
    "products": [{"item": "LL-100", "terms": ["ll-100", "ll100", "ll 100", "catheter kit"]}],
    "attributes": [
        {"attribute": "ATT-STMETHOD", "terms": ["sterilisation method", "sterilization method", "sterilisation", "sterilization", "sterilise", "sterilize", "sterilised", "sterilized", "steriliser", "sterilizer"],
         "values": {"ethylene_oxide": ["ethylene oxide", "ethylene-oxide", "eto", "eo"], "gamma_irradiation": ["gamma irradiation", "gamma radiation", "gamma"]}},
        {"attribute": "ATT-STORAGE", "terms": ["storage temperature", "storage condition", "storage"], "values": {}},
    ],
    "from_cues": ["from", "replace", "replacing", "instead of", "currently", "was"],
    "to_cues": ["to", "with", "into", "->", "→", "now", "becomes"],
    "meta": meta("RA", "CHANGE-VOCAB", "1"),
})

# ---------------------------------------------------------------- T2 illustrative output (S2) -- NOT a live model result
dump("t2_illustrative_output.json", {
    "_label": "ILLUSTRATIVE OUTPUT - precomputed for the demo, not a live AI result",
    "change_order": "CO-1042", "attribute": "ATT-STMETHOD",
    "suggestions": [{
        "rank": 1, "element": "IFU-RESIDUE", "item": "IFU-LL100",
        "passage": "Warning: the device may contain trace sterilant residues. Flush before use as described in section 5.",
        "reason": "The warning concerns residues of the sterilant, which depend on the sterilisation method (ethylene oxide).",
        "proposed_link": {"from": "ATT-STMETHOD", "to_element": "IFU-RESIDUE"},
    }],
})
dump("fixture_S2_decisions.json", {
    "reviewer_acceptance": {"element": "IFU-RESIDUE", "decision": "accepted as relevant",
                            "by": "S. Iyer (fictional)", "reason": "EO residue warning no longer applies after gamma"},
    "data_owner_approval": {"new_link": {"from": "ATT-STMETHOD", "to_element": "IFU-RESIDUE"},
                            "by": "D. Kapoor (fictional)", "validation_status": "validated_linked",
                            "meta": meta("Labeling", "LNK-NEW-001", "1", retrieved_at="2026-12-01T11:15:00Z")},
})

# ---------------------------------------------------------------- RA decision playback (S7) -- fictional, predefined
dump("fixture_S7_ra_decision.json", {
    "_label": "FICTIONAL PREDEFINED RA DECISION for demo playback; not derived from any rule",
    "question": "Does CO-1042 require a new UDI-DI or a UDI database update in each market?",
    "decisions": {
        "EU": {"decision": "No new UDI-DI", "rationale": "Sterile status and need for sterilisation are unchanged; method is not a listed Annex VI Part C 3.9 trigger (fictional RA assessment)",
               "reminder": "Verify the EU UDI/EUDAMED record for LL-100 within 30 days (reminder only)"},
        "US": {"decision": "No new DI", "rationale": "Change does not create a new version or model (fictional RA assessment)",
               "reminder": "Verify the GUDID record for LL-100 before first labeling with changed information (reminder only)"},
    },
    "by": "A. Rao (fictional)",
})

# ---------------------------------------------------------------- seeded reviewer test (S6)
dump("fixture_S6_seeded_label.json", {
    "_label": "SEEDED TEST LABEL - deliberate error for reviewer attention; never releasable",
    "test_id": "SEED-TEST-01", "based_on": "LBL-POUCH-US",
    "deliberate_error": {"element": "PUS-NAME", "shown_text": "LL-100 Cathter Kit", "correct_text": "LL-100 Catheter Kit"},
    "why_not_caught_by_checks": "No Stage 4 check compares device-name spelling; this tests the human reviewer.",
})

# ---------------------------------------------------------------- S8 stretch: PLM revision bumped after checks
dump("fixture_S8_plm_revision_bump.json", {
    "attribute": "ATT-STORAGE",
    "new_value": "Store between 5 °C and 25 °C",
    "meta": meta("PLM", "LL-100/ATT-STORAGE", "D", retrieved_at="2026-12-01T12:00:00Z", effective_from="2026-12-01"),
})

print(f"Wrote {len(os.listdir(OUT))} files; {len(E)} content elements; {len(links)} links; {len(vals)} validations")
