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


@lru_cache(maxsize=4)
def _load_models(model_dir_str: str):
    model_dir = Path(model_dir_str)
    return (
        joblib.load(model_dir / "issue_type_model.joblib"),
        joblib.load(model_dir / "severity_model.joblib"),
        joblib.load(model_dir / "actionable_model.joblib"),
    )


def predict_single_with_confidence(
    fb_row: pd.DataFrame,
    stores_df: pd.DataFrame,
    taxonomy_df: pd.DataFrame,
    model_dir: Path,
) -> dict:
    """Predict a single feedback row and compute a margin-based confidence score (0..1)."""
    issue_model, sev_model, act_model = _load_models(str(model_dir.resolve()))

    X_base = prepare_feature_frame(fb_row, stores_df)
    pred_issue = issue_model.predict(X_base)

    # Compute confidence from top-1 vs top-2 LinearSVC decision margin gap
    scores = issue_model.decision_function(X_base)[0]
    sorted_scores = np.sort(np.asarray(scores, dtype=float))
    margin_gap = float(sorted_scores[-1] - sorted_scores[-2]) if len(sorted_scores) >= 2 else float(sorted_scores[-1])
    confidence = float(1.0 / (1.0 + np.exp(-2.2 * max(0.0, margin_gap) - 0.6)))
    confidence = round(min(0.99, max(0.50, confidence)), 3)

    X_sec = add_issue_context_features(X_base, pred_issue, taxonomy_df)
    pred_sev_raw = sev_model.predict(X_sec)
    pred_sev = apply_severity_floor(pred_sev_raw, pred_issue, taxonomy_df)

    pred_act_raw = act_model.predict(X_sec)
    pred_act = apply_actionable_guardrail(pred_act_raw, pred_issue)

    return {
        "issue_type_id": str(pred_issue[0]),
        "severity": str(pred_sev[0]),
        "actionable": int(pred_act[0]),
        "confidence": confidence,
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
