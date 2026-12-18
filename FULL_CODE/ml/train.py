"""Train and cross-validate all 3 RT-05 classification models (Steps 2 & 3).

Models trained:
1. issue_type_id (33 classes) -> scored by Macro-F1
2. severity (4 classes)       -> scored by Weighted-F1 (+ taxonomy floor guardrail)
3. actionable (binary 0/1)    -> scored by Binary F1 (+ non-issue guardrail)

Usage (from Zenith-2K26-main/):
    python -m ml.train
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Callable

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import Pipeline, make_pipeline
from sklearn.preprocessing import Normalizer
from sklearn.svm import LinearSVC

from ml.features import (
    add_issue_context_features,
    apply_actionable_guardrail,
    apply_severity_floor,
    build_feature_preprocessor,
    build_secondary_preprocessor,
    normalize_retail_text,
    prepare_feature_frame,
)

ROOT = Path(__file__).resolve().parents[1]


def load_training_data(data_dir: Path) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Load feedback joined with training labels, store_master, and issue_taxonomy."""
    fb = pd.read_csv(data_dir / "feedback.csv", dtype={"store_id": str})
    labels = pd.read_csv(data_dir / "feedback_labels_train.csv", dtype=str)
    stores = pd.read_csv(data_dir / "store_master.csv", dtype=str)
    taxonomy = pd.read_csv(data_dir / "issue_taxonomy.csv", dtype=str)

    labels["actionable"] = labels["actionable"].astype(int)
    train_df = labels.merge(fb, on="feedback_id", how="inner")
    if len(train_df) != len(labels):
        raise ValueError(
            f"Expected {len(labels)} joined rows, got {len(train_df)}. Check feedback_id values."
        )

    sup_path = data_dir / "feedback_expanded_train.csv"
    if sup_path.exists():
        sup_df = pd.read_csv(sup_path, dtype={"store_id": str, "issue_type_id": str, "severity": str})
        sup_df["actionable"] = sup_df["actionable"].astype(int)
        sup_df["created_at"] = "2026-10-01T10:00:00"
        train_df = pd.concat([train_df, sup_df[train_df.columns.intersection(sup_df.columns)]], ignore_index=True)

    return train_df, stores, taxonomy


def build_issue_candidates() -> dict[str, Callable[[], Pipeline]]:
    """Candidate Scikit-learn pipelines for 33-class issue_type_id."""
    return {
        "LinearSVC(C=0.5, balanced)": lambda: Pipeline([
            ("prep", build_feature_preprocessor()),
            ("clf", LinearSVC(C=0.5, class_weight="balanced", random_state=42)),
        ]),
        "LinearSVC(C=0.8, balanced)": lambda: Pipeline([
            ("prep", build_feature_preprocessor()),
            ("clf", LinearSVC(C=0.8, class_weight="balanced", random_state=42)),
        ]),
        "LinearSVC(C=0.5, unweighted)": lambda: Pipeline([
            ("prep", build_feature_preprocessor()),
            ("clf", LinearSVC(C=0.5, class_weight=None, random_state=42)),
        ]),
    }


def build_secondary_candidates(preproc_fn: Callable) -> dict[str, Callable[[], Pipeline]]:
    """Candidate Scikit-learn pipelines for severity and actionable."""
    return {
        "LogReg(alpha=0.33, unweighted)": lambda: Pipeline([
            ("prep", preproc_fn()),
            ("clf", LogisticRegression(alpha=0.33, class_weight=None, max_iter=500, tol=1e-3, random_state=42)),
        ]),
        "LogReg(alpha=0.33, balanced)": lambda: Pipeline([
            ("prep", preproc_fn()),
            ("clf", LogisticRegression(alpha=0.33, class_weight="balanced", max_iter=500, tol=1e-3, random_state=42)),
        ]),
        "LinearSVC(C=0.5, unweighted)": lambda: Pipeline([
            ("prep", preproc_fn()),
            ("clf", LinearSVC(C=0.5, class_weight=None, random_state=42)),
        ]),
        "LinearSVC(C=0.5, balanced)": lambda: Pipeline([
            ("prep", preproc_fn()),
            ("clf", LinearSVC(C=0.5, class_weight="balanced", random_state=42)),
        ]),
    }


def train_all_models(data_dir: Path, model_dir: Path) -> None:
    """Train and cross-validate issue_type, severity, and actionable models."""
    train_df, stores, taxonomy = load_training_data(data_dir)
    X_base = prepare_feature_frame(train_df, stores)
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    model_dir.mkdir(parents=True, exist_ok=True)

    # ------------------------------------------------------------------
    # 1. Issue Type (33 classes)
    # ------------------------------------------------------------------
    y_issue = train_df["issue_type_id"].values
    print(f"Training samples: {len(train_df)} | Step 1/3: issue_type_id (33 classes)", flush=True)

    best_issue_name, best_issue_score, oof_issue = "", -1.0, None
    for name, make_pipe in build_issue_candidates().items():
        oof = cross_val_predict(make_pipe(), X_base, y_issue, cv=cv, n_jobs=-1)
        score = float(f1_score(y_issue, oof, average="macro"))
        print(f"  {name:<32} -> 5-fold Macro-F1 = {score:.4f}", flush=True)
        if score > best_issue_score:
            best_issue_score, best_issue_name, oof_issue = score, name, oof

    print(f"  -> Selected: {best_issue_name} (Macro-F1 = {best_issue_score:.4f})", flush=True)
    issue_model = build_issue_candidates()[best_issue_name]()
    issue_model.fit(X_base, y_issue)
    joblib.dump(issue_model, model_dir / "issue_type_model.joblib")

    # Fit 5-fold sigmoid probability calibrator on the same text features for reliable confidence scoring
    X_base_mat = issue_model.named_steps["prep"].transform(X_base)
    issue_calibrator = CalibratedClassifierCV(
        LinearSVC(C=0.8, class_weight="balanced", random_state=42),
        cv=5,
        method="sigmoid",
    )
    issue_calibrator.fit(X_base_mat, y_issue)
    joblib.dump(issue_calibrator, model_dir / "issue_calibrator.joblib")

    # Fit LSA semantic embedding model on training + taxonomy texts for OOV / synonym generalisation
    tax_texts = (taxonomy["issue_type"].fillna("") + " " + taxonomy["description"].fillna("")).map(normalize_retail_text).tolist()
    tax_labels = taxonomy["issue_type_id"].astype(str).tolist()
    sem_texts = X_base["clean_text"].tolist() + tax_texts
    sem_labels = np.concatenate([y_issue, np.array(tax_labels, dtype=object)])

    sem_embedder = make_pipeline(
        TfidfVectorizer(ngram_range=(1, 2), min_df=1, max_features=35000, sublinear_tf=True),
        TruncatedSVD(n_components=128, random_state=42),
        Normalizer(copy=False),
    )
    sem_vecs = sem_embedder.fit_transform(sem_texts)
    sem_classes = sorted(set(sem_labels))
    centroids = []
    for cls in sem_classes:
        c_vec = sem_vecs[sem_labels == cls].mean(axis=0)
        norm = float(np.linalg.norm(c_vec))
        centroids.append(c_vec / norm if norm > 0 else c_vec)
    centroid_matrix = np.vstack(centroids)
    retail_mask = np.array([c != "NI03" for c in sem_classes])
    retail_centroid = centroid_matrix[retail_mask].mean(axis=0)
    retail_norm = float(np.linalg.norm(retail_centroid))
    if retail_norm > 0:
        retail_centroid = retail_centroid / retail_norm

    joblib.dump(
        {
            "embedder": sem_embedder,
            "classes": sem_classes,
            "centroids": centroid_matrix,
            "retail_centroid": retail_centroid,
        },
        model_dir / "semantic_model.joblib",
    )

    # Use out-of-fold issue predictions to build context features without leakage
    X_sec = add_issue_context_features(X_base, oof_issue, taxonomy)

    # ------------------------------------------------------------------
    # 2. Severity (4 classes: low, medium, high, critical)
    # ------------------------------------------------------------------
    y_sev = train_df["severity"].values
    print("\nStep 2/3: severity (4 classes, with taxonomy policy floor)", flush=True)

    best_sev_name, best_sev_score, oof_sev_final = "", -1.0, None
    sec_candidates = build_secondary_candidates(build_secondary_preprocessor)
    for name, make_pipe in sec_candidates.items():
        oof_raw = cross_val_predict(make_pipe(), X_sec, y_sev, cv=cv, n_jobs=-1)
        oof_final = apply_severity_floor(oof_raw, oof_issue, taxonomy)
        score = float(f1_score(y_sev, oof_final, average="weighted"))
        print(f"  {name:<32} -> 5-fold Weighted-F1 = {score:.4f}", flush=True)
        if score > best_sev_score:
            best_sev_score, best_sev_name, oof_sev_final = score, name, oof_final

    print(f"  -> Selected: {best_sev_name} (Weighted-F1 = {best_sev_score:.4f})", flush=True)
    print(classification_report(y_sev, oof_sev_final, digits=3, zero_division=0), flush=True)
    sev_model = build_secondary_candidates(build_secondary_preprocessor)[best_sev_name]()
    sev_model.fit(X_sec, y_sev)
    joblib.dump(sev_model, model_dir / "severity_model.joblib")

    # ------------------------------------------------------------------
    # 3. Actionable (binary 0/1)
    # ------------------------------------------------------------------
    y_act = train_df["actionable"].values
    print("Step 3/3: actionable (binary 0/1, with non-issue guardrail)", flush=True)

    best_act_name, best_act_score, oof_act_final = "", -1.0, None
    for name, make_pipe in sec_candidates.items():
        oof_raw = cross_val_predict(make_pipe(), X_sec, y_act, cv=cv, n_jobs=-1)
        oof_final = apply_actionable_guardrail(oof_raw, oof_issue)
        score = float(f1_score(y_act, oof_final, pos_label=1))
        print(f"  {name:<32} -> 5-fold Actionable F1 = {score:.4f}", flush=True)
        if score > best_act_score:
            best_act_score, best_act_name, oof_act_final = score, name, oof_final

    print(f"  -> Selected: {best_act_name} (Actionable F1 = {best_act_score:.4f})", flush=True)
    act_model = build_secondary_candidates(build_secondary_preprocessor)[best_act_name]()
    act_model.fit(X_sec, y_act)
    joblib.dump(act_model, model_dir / "actionable_model.joblib")

    combined = 0.50 * best_issue_score + 0.25 * best_sev_score + 0.25 * best_act_score
    print("\n" + "=" * 68, flush=True)
    print(f"5-FOLD CV CLASSIFICATION SCORE: {combined:.4f} (vs baseline 0.5791)", flush=True)
    print(f"  Issue Type Macro-F1 (0.50): {best_issue_score:.4f}", flush=True)
    print(f"  Severity Weighted-F1(0.25): {best_sev_score:.4f}", flush=True)
    print(f"  Actionable F1       (0.25): {best_act_score:.4f}", flush=True)
    print("=" * 68, flush=True)
    print(f"All 3 models saved to: {model_dir}", flush=True)

    # Save honest 5-fold cross-validation metrics & confusion matrix for AI Performance page
    sev_labels = ["critical", "high", "medium", "low"]
    sev_cm = confusion_matrix(y_sev, oof_sev_final, labels=sev_labels).tolist()

    # Group 33 issue classes by owning department from taxonomy for readable bar chart
    dept_map = dict(zip(taxonomy["issue_type_id"], taxonomy["owner_function"]))
    y_dept_true = np.array([dept_map.get(c, "Other") for c in y_issue])
    y_dept_pred = np.array([dept_map.get(c, "Other") for c in oof_issue])
    dept_report = classification_report(y_dept_true, y_dept_pred, output_dict=True, zero_division=0)
    category_eval = []
    for dept_name in ["Store Ops", "Supply Chain", "Merchandising", "Digital", "HR", "None (not actionable)"]:
        if dept_name in dept_report:
            m = dept_report[dept_name]
            label = "Store Operations" if dept_name == "Store Ops" else ("Non-Issue / Praise" if dept_name.startswith("None") else dept_name)
            category_eval.append(
                {
                    "category": label,
                    "precision": round(float(m["precision"]) * 100.0, 1),
                    "recall": round(float(m["recall"]) * 100.0, 1),
                    "f1": round(float(m["f1-score"]) * 100.0, 1),
                    "support": int(m["support"]),
                }
            )

    cv_metrics = {
        "nSamples": int(len(train_df)),
        "issueMacroF1": round(best_issue_score * 100.0, 2),
        "issueAccuracy": round(float(accuracy_score(y_issue, oof_issue)) * 100.0, 2),
        "severityWeightedF1": round(best_sev_score * 100.0, 2),
        "severityAccuracy": round(float(accuracy_score(y_sev, oof_sev_final)) * 100.0, 2),
        "actionableF1": round(best_act_score * 100.0, 2),
        "actionableAccuracy": round(float(accuracy_score(y_act, oof_act_final)) * 100.0, 2),
        "actionablePrecision": round(float(precision_score(y_act, oof_act_final, pos_label=1)) * 100.0, 2),
        "actionableRecall": round(float(recall_score(y_act, oof_act_final, pos_label=1)) * 100.0, 2),
        "combinedClassificationScore": round(combined, 4),
        "confusionMatrixSeverity": {
            "labels": ["Critical", "High", "Medium", "Low"],
            "matrix": sev_cm,
        },
        "categoryEvalPerformance": category_eval,
    }
    out_dir = ROOT / "outputs"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "cv_metrics.json").write_text(json.dumps(cv_metrics, indent=2), encoding="utf-8")
    print(f"Saved honest 5-fold CV metrics to: {out_dir / 'cv_metrics.json'}", flush=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train all 3 RT-05 classification models")
    parser.add_argument("--data-dir", type=Path, default=ROOT / "data")
    parser.add_argument("--model-dir", type=Path, default=ROOT / "models")
    args = parser.parse_args()
    train_all_models(args.data_dir, args.model_dir)


if __name__ == "__main__":
    main()
