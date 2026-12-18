# PulseIQ — Five-Model ML Pipeline & Evaluation Report

This reference documents the Scikit-learn NLP pipeline, feature engineering, domain guardrails, and verified evaluation results for **PulseIQ (RT-05 Voice-of-Store Engine)**. For the main overview, see [README.md](../README.md).

---

## 1. Datasets & Leakage Prevention

- **`data/feedback.csv` (`39,769` records):** Synthetic 26-week multi-channel stream across 60 Saffron Retail Group stores (`online_review`, `in_app`, `staff_shift_note`, `call_centre_ticket`).
- **`data/feedback_labels_train.csv` (`3,000` labelled rows, Weeks 1–13):** Ground-truth labels across all 33 categories (`IT01`–`IT30` and `NI01`–`NI03`), 4 severity levels (`low`, `medium`, `high`, `critical`), and binary `actionable` (`0`/`1`).
- **`data/feedback_expanded_train.csv` (`69` curated domain examples):** Supplements rare operational & safety phrasing (`IT09`, `IT10`, `IT08`, `IT18`, `critical` harm consequences, positive staff compliments, and general off-topic noise) without touching or copying any evaluation set.
- **`data/unseen_eval.csv` (`40` independent cases):** Manually designed evaluation set testing paraphrasing, complex English, synonyms, spelling typos, short phrases, Hinglish code-mixing, non-retail noise, and ambiguous service complaints.

All secondary models (`severity_model.joblib`, `actionable_model.joblib`) are trained using **out-of-fold** (`StratifiedKFold(n_splits=5)`) issue predictions (`oof_issue`) rather than ground-truth issue labels, preventing target leakage.

---

## 2. Text Preprocessing & Feature Engineering (`ml/features.py`)

Before classification, `normalize_retail_text()` cleans incoming text:
- Fixes common customer typos and SMS shorthand (`milkk` → `milk`, `frezr`/`frezer` → `freezer`, `wrkng` → `working`, `cashir` → `cashier`, `rde` → `rude`, `checkut` → `checkout`, `loaves` → `bread`, `racks` → `shelves`).
- Maps everyday synonyms & Hinglish/transliterated phrases (`doodh` → `milk`, `bheed`/`lambi line` → `long queue`, `baasi`/`sada` → `stale spoiled`, `badboo` → `foul smell`, `ganda` → `dirty`, `paise kat` → `money debited`, `wapas` → `refund`, `thanda nahi` → `not cooling`, `pani gira` → `wet floor fall hazard`).
- Generates combined word `(1, 2)` TF-IDF and character `char_wb (3, 5)` TF-IDF representations.
- Extracts secondary risk feature `has_harm_signal` (detecting allergic reaction, stomach infection, food poisoning, hospital visit, stitches, vomiting, or physical assault) plus store-routability and taxonomy policy floors.

---

## 3. All Five Scikit-learn Models (`models/`)

| # | File | Model & Parameters | Responsibility |
|---|---|---|---|
| 1 | `issue_type_model.joblib` | `LinearSVC(C=0.5, class_weight="balanced")` | Predicts 33 classes (`IT01`–`IT30`, `NI01`–`NI03`). |
| 2 | `issue_calibrator.joblib` | 5-fold Sigmoid `CalibratedClassifierCV` on `LinearSVC` | Produces calibrated probability estimates for confidence thresholding (`< 0.45` triggers manual review). |
| 3 | `semantic_model.joblib` | `TfidfVectorizer` + 128-dim `TruncatedSVD` + `Normalizer` | Computes cosine similarity to per-class LSA centroids and an overall retail domain centroid (`retail_centroid`). |
| 4 | `severity_model.joblib` | `LinearSVC(C=0.5, class_weight="balanced")` + `apply_severity_floor()` | Predicts `low`, `medium`, `high`, or `critical` using text + predicted issue context + `has_harm_signal`, then enforces taxonomy minimum severity floors. |
| 5 | `actionable_model.joblib` | `LinearSVC(C=0.5, class_weight="balanced")` + `apply_actionable_guardrail()` | Predicts binary actionability (`1` vs. `0`) while forcing non-issue categories (`NI01`–`NI03`) to `0`. |

---

## 4. Guardrails, Boundaries & Combined Priority

- **3-Way Outcome Logic (`ml/predict.py`, `ml/api.py`):**
  1. `recognised`: Valid retail issue matched with confidence `>= 0.45` and retail vocabulary support.
  2. `irrelevant` (`NI03`): Gibberish or off-topic inputs without retail signal (`"What is the weather in Mumbai?"`, sports, SQL/code snippets) are marked non-actionable (`0`) so they never create store tasks or alerts.
  3. `new_retail_review` (`UNCERTAIN`): Ambiguous or unfamiliar retail complaints (for example `"The kids ball pit slide in the mall lobby is cracked"` or `"something is not right here"`) are saved cleanly with department `Needs Manual Review` and no error banner.
- **Cold-Chain Boundary (`IT10` vs. `IT11`):** Refrigeration/freezer failures (`IT10`) are separated from general AC/lights/POS breakdowns (`IT11`) in both `ml/predict.py` and `ml/unification.py` regardless of wording.
- **Praise Protection:** Positive feedback praising helpful or friendly staff (`_PRAISE_RE` without complaint cues) stays `NI01: Praise / compliment` (`actionable = 0`).
- **Combined Priority Formula (`ml/unification.py`):**
  - Combines base severity rank, independent customer & employee report counts, repeat volume, recency, customer/operations dual impact, and mandatory safety floors.
  - Low-severity scores are capped (`<= 56.0`), High spans `68.0–84.0`, and Critical spans `85.0–100.0` so large counts of low-severity noise cannot outrank critical safety issues.

---

## 5. Complete Evaluation Results

### A. Strict 80/20 Stratified Holdout Split (`2,400` Train / `600` Unseen Test from `feedback_labels_train.csv`)
- **Issue Type (33 classes):** Accuracy = **92.17%**, Macro-F1 = **0.9129**, Weighted-F1 = **0.9212**, Macro-Precision = **0.9277**, Macro-Recall = **0.9079**
- **Calibrator:** Mean max probability = `0.7262` (`0.7593` on correct predictions vs. `0.3371` on incorrect predictions)
- **Semantic LSA (standalone):** Accuracy = `47.00%`, Macro-F1 = `0.4650`
- **Severity (4 classes + floor):** Accuracy = **91.17%**, Macro-F1 = **0.8714**, Weighted-F1 = **0.9107**
  - `critical` (`sup=9`): P `1.000`, R `0.667`, F1 **`0.800`**
  - `high` (`sup=114`): P `0.912`, R `0.816`, F1 `0.861`
  - `medium` (`sup=142`): P `0.870`, R `0.894`, F1 `0.882`
  - `low` (`sup=335`): P `0.928`, R `0.958`, F1 `0.943`
- **Actionable (`0`/`1` + guardrail):** Accuracy = **97.17%**, Binary-F1 = **0.9763**, Precision = `0.9615`, Recall = `0.9915`
- **Department Routing (5 departments):** Accuracy = **94.50%**, Macro-F1 = **0.9466**
- **Observed Weakest vs. Strongest Holdout Classes:** Low-sample classes such as `IT10` (`F1=0.750`), `IT09` (`0.800`), `IT18` (`0.818`), and `IT08` (`0.824`) trail well-represented categories like `IT04`, `IT05`, `IT21`, `IT23`, `IT26`, and `NI03` (`1.000`).

### B. Full 5-Fold Cross-Validation (`outputs/cv_metrics.json`, `N = 3,069`)
- **Combined Classification Score:** **0.9354**
- **Issue Type:** Accuracy `93.06%`, Macro-F1 `92.27%`
- **Severity:** Accuracy `92.38%`, Weighted-F1 `92.31%` (Severity Confusion Matrix rows `[Critical, High, Medium, Low]`: `[[33, 15, 0, 1], [0, 453, 27, 55], [0, 3, 704, 53], [1, 25, 54, 1645]]`)
- **Actionable:** Accuracy `96.77%`, F1 `97.33%` (Precision `96.26%`, Recall `98.42%`)
- **Per-Department 5-Fold Performance:**
  - `Store Operations`: P `95.3%`, R `94.7%`, F1 `95.0%` (`support=788`)
  - `Supply Chain`: P `95.1%`, R `96.6%`, F1 `95.8%` (`support=644`)
  - `Merchandising`: P `95.3%`, R `96.1%`, F1 `95.7%` (`support=441`)
  - `Digital`: P `96.9%`, R `98.0%`, F1 `97.4%` (`support=409`)
  - `HR`: P `97.1%`, R `95.3%`, F1 `96.2%` (`support=277`)
  - `Non-Issue / Praise`: P `97.6%`, R `95.9%`, F1 `96.7%` (`support=510`)

### C. Curated & Automated Integration Suites
- **`data/unseen_eval.csv`:** **40/40 passed** (executed inside automated test suite).
- **`python -m unittest discover -s tests -v`:** **24/24 passed** (`14` in `tests/test_email_notifications.py` + `10` in `tests/test_unified_store_intelligence.py`, using mocked Supabase & Resend HTTP transport).

---

## 6. Attribution, Originality & Third-Party Libraries

- **Team Work (`rakshithag1311` / Zenith 2K26):** Retail RT-05 architecture customization, unified customer–employee store intelligence workflow, canonical store matching, combined priority rules, UI flows, and end-to-end validation.
- **AI-Assisted Development:** Parts of refactoring, ML hyperparameter/normalization tuning, SQL migration drafting, automated tests, and documentation were developed with AI coding assistant support (Google Antigravity / Gemini) and verified against the project test suites.
- **Third-Party Open-Source Libraries & Starter Assets:** React 19, Vite, TypeScript, Tailwind CSS, Recharts, Three.js, Motion, FastAPI, Uvicorn, Pydantic, Scikit-learn, pandas, NumPy, joblib, Supabase JS client, Resend API, plus the synthetic RT-05 dataset & `evaluate.py` scaffold from TalentAP Mega Hackathon 2026 (`PACK_README.md`).
