"""Run all 3 trained RT-05 models on feedback.csv to produce R5_predictions.csv.

Usage (from Zenith-2K26-main/):
    python -m ml.predict
"""
from __future__ import annotations

import argparse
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


@lru_cache(maxsize=4)
def _load_models(model_dir_str: str):
    model_dir = Path(model_dir_str)
    cal_path = model_dir / "issue_calibrator.joblib"
    calibrator = joblib.load(cal_path) if cal_path.exists() else None
    return (
        joblib.load(model_dir / "issue_type_model.joblib"),
        joblib.load(model_dir / "severity_model.joblib"),
        joblib.load(model_dir / "actionable_model.joblib"),
        calibrator,
    )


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
    """Predict a single feedback row with calibrated probability and low-confidence handling."""
    issue_model, sev_model, act_model, calibrator = _load_models(str(model_dir.resolve()))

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

    margin_conf = float(1.0 / (1.0 + np.exp(-2.0 * top_score)))
    if matched_content >= 2 and top_score > -0.25:
        raw_conf = max(cal_conf, 0.5 * cal_conf + 0.5 * margin_conf)
    else:
        raw_conf = cal_conf

    if top_score < 0.0:
        raw_conf *= float(np.exp(1.5 * top_score))

    if matched_content == 0:
        raw_conf = min(raw_conf, 0.25)

    confidence = round(min(0.99, max(0.01, raw_conf)), 3)
    is_low_confidence = bool(confidence < LOW_CONFIDENCE_THRESHOLD or matched_content == 0)

    if is_low_confidence:
        return {
            "issue_type_id": "UNCERTAIN",
            "suggested_issue_type_id": best_issue_id,
            "severity": "low",
            "actionable": 0,
            "confidence": confidence,
            "is_low_confidence": True,
        }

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
