"""Bundle data/source/*.json into data/LabelLoop_synthetic_data_bundle.json (one key per file, sorted)."""
import glob, json, os
D = os.path.join(os.path.dirname(__file__), "..", "data")
b = {os.path.basename(f)[:-5]: json.load(open(f, encoding="utf-8")) for f in sorted(glob.glob(os.path.join(D, "source", "*.json")))}
with open(os.path.join(D, "LabelLoop_synthetic_data_bundle.json"), "w", encoding="utf-8") as f:
    json.dump(b, f, indent=1, ensure_ascii=False)
print(len(b), "collections")
