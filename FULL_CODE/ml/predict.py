"""Run all 3 trained RT-05 models on feedback.csv to produce R5_predictions.csv.

Usage (from Zenith-2K26-main/):
    python -m ml.predict
"""
from __future__ import annotations

import argparse
import re
from functools import lru_cache
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from ml.features import (
    add_issue_context_features,
    apply_actionable_guardrail,
    apply_severity_floor,
    build_taxonomy_maps,
    prepare_feature_frame,
)

ROOT = Path(__file__).resolve().parents[1]


def predict_dataframe(
    fb_df: pd.DataFrame,
    stores_df: pd.DataFrame,
    taxonomy_df: pd.DataFrame,
    model_dir: Path,
) -> pd.DataFrame:
    """Predict issue_type_id, severity, and actionable for every row in fb_df."""
    issue_model = joblib.load(model_dir / "issue_type_model.joblib")
    sev_model = joblib.load(model_dir / "severity_model.joblib")
    act_model = joblib.load(model_dir / "actionable_model.joblib")

    X_base = prepare_feature_frame(fb_df, stores_df)
    pred_issue = issue_model.predict(X_base)

    X_sec = add_issue_context_features(X_base, pred_issue, taxonomy_df)
    pred_sev_raw = sev_model.predict(X_sec)
    pred_sev = apply_severity_floor(pred_sev_raw, pred_issue, taxonomy_df)

    pred_act_raw = act_model.predict(X_sec)
    pred_act = apply_actionable_guardrail(pred_act_raw, pred_issue)

    return pd.DataFrame(
        {
            "feedback_id": fb_df["feedback_id"].astype(str).values,
            "issue_type_id": pred_issue,
            "severity": pred_sev,
            "actionable": pred_act,
        }
    )


LOW_CONFIDENCE_THRESHOLD = 0.45
_STOPWORDS = {
    "in", "on", "at", "the", "a", "an", "is", "are", "was", "were", "to", "for",
    "of", "and", "or", "no", "not", "it", "my", "this", "that", "with", "from",
    "by", "be", "have", "has", "very", "too", "so", "me", "we", "you", "they",
}
_RETAIL_DOMAIN_RE = re.compile(
    r"\b(store|shop|supermarket|mart|aisle|shelves|shelf|rack|racks|counter|billing|checkout|"
    r"cashier|staff|employee|manager|guard|queue|line|wait|waiting|price|tag|mrp|offer|discount|"
    r"promo|coupon|loyalty|points|bill|receipt|invoice|pay|payment|upi|card|wallet|refund|return|"
    r"exchange|delivery|order|courier|parcel|slot|package|packet|snack|sealed|bought|purchase|"
    r"app|website|login|product|item|stock|contamination|glass|plastic|allergen|allergy|rash|"
    r"milk|doodh|bread|loaves|butter|egg|eggs|fruit|fruits|vegetable|vegetables|produce|sabzi|"
    r"tomato|tomatoes|meat|paneer|bakery|rice|biscuit|detergent|dairy|frozen|ice\s*cream|freezer|chiller|fridge|refrigerator|"
    r"cooling|ac|lift|elevator|light|lights|scale|printer|scanner|washroom|restroom|toilet|"
    r"parking|bag|bags|fresh|expired|expiry|stale|baasi|rotten|spoiled|damaged|leaking|broken|"
    r"dirty|smell|pest|cockroach|insect|fly|flies|wet|slip|hazard|wire|drip|leak|roof|ceiling|"
    r"service|visit|shopping|complaint|problem|issue|review|customer|experience|trolley|basket|mall|lobby|kiosk|"
    r"bheed|kharab|badboo|ganda|paise|wapas|thanda|check|fix|not\s+right|look\s+into)\b",
    re.IGNORECASE,
)
_AMBIGUOUS_COMPLAINT_RE = re.compile(
    r"\b(?:something\s+is\s+not\s+right|not\s+right|problem|issue|not\s+good|not\s+satisfied|"
    r"look\s+into|matter|please\s+check|check\s+this|complaint|experience|visit)\b",
    re.IGNORECASE,
)
_NON_COLD_APPLIANCE_RE = re.compile(
    r"\b(?:ac|air\s*condition\w*|lift|elevator|lights?|lighting|weighing\s*scale|pos|card\s*machine|billing\s*machine|printer)\b",
    re.IGNORECASE,
)
_COLD_CHAIN_WORD_RE = re.compile(
    r"\b(?:freezer|chiller|refrigerat\w*|frozen|ice\s*cream|deep\s*freeze\w*|cold\s*chain|cold\s*room|melting|thawed|dairy|milk)\b",
    re.IGNORECASE,
)
_PRAISE_RE = re.compile(
    r"\b(great|excellent|awesome|wonderful|super|amazing|friendly|helpful|polite|courteous|clean|neat|loved|best)\b",
    re.IGNORECASE,
)
_COMPLAINT_NEG_RE = re.compile(
    r"\b(not|bad|poor|issue|problem|rude|slow|long|broken|dirty|stale|expired|missing|wrong|failed|"
    r"late|queue|waiting|hot|smell|leak|warm|bug|crash|worst|terrible|horrible|damaged|delay)\b",
    re.IGNORECASE,
)


@lru_cache(maxsize=4)
def _load_models(model_dir_str: str):
    model_dir = Path(model_dir_str)
    cal_path = model_dir / "issue_calibrator.joblib"
    calibrator = joblib.load(cal_path) if cal_path.exists() else None
    sem_path = model_dir / "semantic_model.joblib"
    semantic_bundle = joblib.load(sem_path) if sem_path.exists() else None
    return (
        joblib.load(model_dir / "issue_type_model.joblib"),
        joblib.load(model_dir / "severity_model.joblib"),
        joblib.load(model_dir / "actionable_model.joblib"),
        calibrator,
        semantic_bundle,
    )


def _is_gibberish_or_empty(text: str) -> bool:
    """Detect non-word keyboard mashing or strings lacking real language tokens."""
    cleaned = str(text or "").strip()
    if not cleaned:
        return True
    words = [w for w in cleaned.split() if any(ch.isalpha() for ch in w)]
    if not words:
        return True
    # Keyboard mash check: long tokens without vowels or repetitive single-char spam
    vowels = set("aeiouyAEIOUY")
    real_words = [w for w in words if len(w) >= 2 and any(ch in vowels for ch in w)]
    if not real_words:
        return True
    return False


def _count_matched_content_words(issue_model, text: str) -> int:
    """Count non-stopword alphabetic tokens from `text` present in word_tfidf vocabulary."""
    prep = issue_model.named_steps.get("prep")
    if prep is None or "word_tfidf" not in prep.named_transformers_:
        return 1
    word_vec = prep.named_transformers_["word_tfidf"]
    vocab = getattr(word_vec, "vocabulary_", {})
    tokens = [t for t in word_vec.build_analyzer()(text) if " " not in t]
    content_tokens = [t for t in tokens if len(t) >= 2 and t.isalpha() and t not in _STOPWORDS]
    return sum(1 for t in content_tokens if t in vocab)


def predict_single_with_confidence(
    fb_row: pd.DataFrame,
    stores_df: pd.DataFrame,
    taxonomy_df: pd.DataFrame,
    model_dir: Path,
) -> dict:
    """Predict a single feedback row with hybrid LinearSVC + LSA semantic similarity and 3-way outcome."""
    issue_model, sev_model, act_model, calibrator, semantic_bundle = _load_models(str(model_dir.resolve()))

    raw_text = str(fb_row["text"].iloc[0]) if "text" in fb_row.columns and not fb_row.empty else ""
    if _is_gibberish_or_empty(raw_text):
        return {
            "outcome_status": "irrelevant",
            "issue_type_id": "NI03",
            "suggested_issue_type_id": "NI03",
            "severity": "low",
            "actionable": 0,
            "confidence": 0.9,
            "is_low_confidence": False,
        }

    X_base = prepare_feature_frame(fb_row, stores_df)
    pred_issue = issue_model.predict(X_base)
    best_issue_id = str(pred_issue[0])

    scores = np.asarray(issue_model.decision_function(X_base)[0], dtype=float)
    top_idx = int(np.argmax(scores))
    top_score = float(scores[top_idx])

    norm_text = str(X_base["clean_text"].iloc[0]) if "clean_text" in X_base.columns and not X_base.empty else ""
    matched_content = _count_matched_content_words(issue_model, norm_text)

    if calibrator is not None:
        X_mat = issue_model.named_steps["prep"].transform(X_base)
        probs = calibrator.predict_proba(X_mat)[0]
        cal_classes = list(calibrator.classes_)
        cal_idx = cal_classes.index(best_issue_id) if best_issue_id in cal_classes else int(np.argmax(probs))
        cal_conf = float(probs[cal_idx])
    else:
        cal_conf = float(1.0 / (1.0 + np.exp(-2.0 * top_score)))

    # LSA semantic similarity against class centroids & retail domain
    lsa_best_class = best_issue_id
    lsa_best_sim = 0.0
    lsa_pred_sim = 0.0
    retail_sim = 1.0
    if semantic_bundle is not None:
        vec = semantic_bundle["embedder"].transform([norm_text])[0]
        sem_classes = semantic_bundle["classes"]
        sims = semantic_bundle["centroids"] @ vec
        best_sem_idx = int(np.argmax(sims))
        lsa_best_class = str(sem_classes[best_sem_idx])
        lsa_best_sim = float(sims[best_sem_idx])
        if best_issue_id in sem_classes:
            lsa_pred_sim = float(sims[sem_classes.index(best_issue_id)])
        retail_sim = float(vec @ semantic_bundle["retail_centroid"])

    has_retail_vocab = bool(_RETAIL_DOMAIN_RE.search(raw_text) or _RETAIL_DOMAIN_RE.search(norm_text))
    has_ambig_cue = bool(_AMBIGUOUS_COMPLAINT_RE.search(raw_text) or _AMBIGUOUS_COMPLAINT_RE.search(norm_text))

    # Separate retail-domain relevance check using retail vocabulary, LSA centroid, and content match
    is_retail_relevant = True
    if semantic_bundle is not None:
        strong_cat_signal = bool(
            best_issue_id != "NI03" and cal_conf >= 0.55 and matched_content >= 2 and retail_sim >= 0.22
        )
        is_retail_relevant = bool(
            strong_cat_signal
            or (
                (has_retail_vocab or has_ambig_cue)
                and (
                    retail_sim >= 0.14
                    or lsa_best_sim >= 0.30
                    or matched_content >= 1
                    or has_ambig_cue
                )
            )
        )
    else:
        is_retail_relevant = has_retail_vocab or has_ambig_cue

    # If text is an ambiguous service complaint without clear category evidence, route to manual review instead of irrelevant
    if has_ambig_cue and best_issue_id == "NI03":
        return {
            "outcome_status": "uncertain",
            "issue_type_id": "UNCERTAIN",
            "suggested_issue_type_id": lsa_best_class if lsa_best_class != "NI03" else "NI02",
            "severity": "low",
            "actionable": 0,
            "confidence": round(min(0.44, max(0.18, retail_sim)), 3),
            "is_low_confidence": True,
        }

    # Non-retail / irrelevant check
    if not is_retail_relevant or (best_issue_id == "NI03" and not has_ambig_cue and retail_sim < 0.28):
        return {
            "outcome_status": "irrelevant",
            "issue_type_id": "NI03",
            "suggested_issue_type_id": "NI03",
            "severity": "low",
            "actionable": 0,
            "confidence": round(max(cal_conf, 0.75), 3),
            "is_low_confidence": False,
        }

    # If LinearSVC predicted NI03 despite retail-domain vocabulary + semantic relevance, flag ambiguous/new retail issue
    if best_issue_id == "NI03":
        is_short_ambig = len(norm_text.split()) <= 5
        return {
            "outcome_status": "uncertain" if is_short_ambig else "new_retail_review",
            "issue_type_id": "UNCERTAIN",
            "suggested_issue_type_id": lsa_best_class if lsa_best_class != "NI03" else "NI02",
            "severity": "low",
            "actionable": 0,
            "confidence": round(min(0.44, max(0.20, retail_sim)), 3),
            "is_low_confidence": True,
        }

    margin_conf = float(1.0 / (1.0 + np.exp(-2.0 * top_score)))
    if (matched_content >= 2 and top_score > -0.25) or (
        matched_content >= 1 and cal_conf >= 0.36 and (top_score >= -0.18 or lsa_pred_sim >= 0.30)
    ):
        raw_conf = max(cal_conf, 0.5 * cal_conf + 0.5 * margin_conf)
    else:
        raw_conf = cal_conf

    # Positive praise protection: do not let LSA override NI01 compliments into an issue category
    has_clear_praise = bool(_PRAISE_RE.search(raw_text) and not _COMPLAINT_NEG_RE.search(raw_text))
    if best_issue_id == "NI01" and has_clear_praise:
        raw_conf = max(raw_conf, cal_conf, 0.72)
    else:
        if top_score < -0.25:
            raw_conf *= float(np.exp(1.5 * top_score))

        # Hybrid semantic rescue when vocabulary differs from training but LSA similarity is strong
        if semantic_bundle is not None and lsa_best_class != "NI03" and lsa_best_sim >= 0.42 and retail_sim >= 0.16:
            if matched_content == 0 or raw_conf < LOW_CONFIDENCE_THRESHOLD:
                best_issue_id = lsa_best_class
                pred_issue = np.array([best_issue_id], dtype=object)
                raw_conf = max(raw_conf, 0.45 * cal_conf + 0.55 * lsa_best_sim)
        elif matched_content == 0:
            raw_conf = min(raw_conf, 0.25)

    # Guard against vague negative phrases with no concrete issue signal (e.g. "not good experience")
    is_vague_short = (
        len(norm_text.split()) <= 4
        and best_issue_id == "NI01"
        and any(neg in norm_text.lower() for neg in ("not ", "bad ", "poor ", "issue", "problem", "wrong"))
    )

    confidence = round(min(0.99, max(0.01, raw_conf)), 3)
    is_low_confidence = bool(
        is_vague_short
        or confidence < LOW_CONFIDENCE_THRESHOLD
        or (matched_content == 0 and lsa_best_sim < 0.42)
    )

    if is_low_confidence:
        return {
            "outcome_status": "uncertain",
            "issue_type_id": "UNCERTAIN",
            "suggested_issue_type_id": best_issue_id,
            "severity": "low",
            "actionable": 0,
            "confidence": confidence,
            "is_low_confidence": True,
        }

    # Preserve taxonomy boundaries:
    # - IT11 explicitly excludes refrigeration/cold-chain (IT10)
    # - IT10 applies to refrigeration/cold-chain, NOT non-cold store AC/lift/lights (IT11)
    if best_issue_id == "IT11":
        from ml.unification import is_cold_chain_equipment_text

        if is_cold_chain_equipment_text(raw_text) or is_cold_chain_equipment_text(norm_text):
            best_issue_id = "IT10"
            pred_issue = np.array(["IT10"], dtype=object)
    elif best_issue_id == "IT10":
        if (
            (_NON_COLD_APPLIANCE_RE.search(raw_text) or _NON_COLD_APPLIANCE_RE.search(norm_text))
            and not (_COLD_CHAIN_WORD_RE.search(raw_text) or _COLD_CHAIN_WORD_RE.search(norm_text))
        ):
            best_issue_id = "IT11"
            pred_issue = np.array(["IT11"], dtype=object)

    X_sec = add_issue_context_features(X_base, pred_issue, taxonomy_df)
    pred_sev_raw = sev_model.predict(X_sec)
    pred_sev = apply_severity_floor(pred_sev_raw, pred_issue, taxonomy_df)

    pred_act_raw = act_model.predict(X_sec)
    pred_act = apply_actionable_guardrail(pred_act_raw, pred_issue)

    _, actionable_cat_map = build_taxonomy_maps(taxonomy_df)
    is_cat_actionable = actionable_cat_map.get(best_issue_id.upper(), 0) == 1
    sev_str = str(pred_sev[0]).lower()
    final_act = int(pred_act[0])
    if is_cat_actionable and (sev_str in {"medium", "high", "critical"} or confidence >= 0.50):
        final_act = 1

    return {
        "outcome_status": "recognised",
        "issue_type_id": best_issue_id,
        "suggested_issue_type_id": best_issue_id,
        "severity": sev_str,
        "actionable": final_act,
        "confidence": confidence,
        "is_low_confidence": False,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate RT-05 predictions CSV")
    parser.add_argument("--feedback", type=Path, default=ROOT / "data" / "feedback.csv")
    parser.add_argument("--model-dir", type=Path, default=ROOT / "models")
    parser.add_argument("--out", type=Path, default=ROOT / "submission" / "R5_predictions.csv")
    args = parser.parse_args()

    src_dir = args.feedback.resolve().parent
    stores_path = src_dir / "store_master.csv" if (src_dir / "store_master.csv").exists() else ROOT / "data" / "store_master.csv"
    tax_path = src_dir / "issue_taxonomy.csv" if (src_dir / "issue_taxonomy.csv").exists() else ROOT / "data" / "issue_taxonomy.csv"

    fb_df = pd.read_csv(args.feedback, dtype={"store_id": str})
    stores_df = pd.read_csv(stores_path, dtype=str)
    taxonomy_df = pd.read_csv(tax_path, dtype=str)

    preds = predict_dataframe(fb_df, stores_df, taxonomy_df, args.model_dir)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    preds.to_csv(args.out, index=False)
    print(f"Wrote {len(preds)} predictions to {args.out}")


if __name__ == "__main__":
    main()
