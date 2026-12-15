"""Feature engineering for RT-05 Voice-of-Store feedback classification.

Turns messy multilingual text and structured metadata (channel, rating,
store presence, locality mentions) into a Scikit-learn feature matrix.
All logic is purely row-level and causal (no future data or hardcoded IDs).
"""
from __future__ import annotations

import re
from typing import Dict, List

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import OneHotEncoder, StandardScaler

NUMERIC_FEATURE_COLS: List[str] = [
    "has_store_id",
    "rating_num",
    "has_rating",
    "text_len",
    "word_count",
    "mentions_locality",
    "is_routable_store",
]

SECONDARY_NUMERIC_COLS: List[str] = NUMERIC_FEATURE_COLS + [
    "pred_is_actionable_cat",
    "pred_is_digital_delivery",
    "can_route",
]

SEVERITY_RANK: Dict[str, int] = {"low": 0, "medium": 1, "high": 2, "critical": 3}
NON_ISSUE_TYPES = {"NI01", "NI02", "NI03"}
STORE_INDEPENDENT_ISSUES = {f"IT{i:02d}" for i in range(23, 30)}


def build_locality_map(store_master: pd.DataFrame) -> Dict[str, str]:
    """Extract lowercase locality names from store_master.csv.

    Follows the official evaluator convention:
    'Saffron Market Kothrud' -> 'kothrud'.
    """
    locality_map: Dict[str, str] = {}
    for row in store_master.itertuples(index=False):
        parts = str(row.store_name).split(" ", 2)
        if len(parts) == 3 and parts[2].strip():
            locality_map[str(row.store_id).upper()] = parts[2].strip().lower()
    return locality_map


def build_taxonomy_maps(taxonomy_df: pd.DataFrame) -> tuple[Dict[str, str], Dict[str, int]]:
    """Build lookup maps from issue_taxonomy.csv."""
    floor_map = dict(
        zip(
            taxonomy_df["issue_type_id"].astype(str).str.upper(),
            taxonomy_df["policy_severity_floor"].astype(str).str.lower(),
        )
    )
    actionable_cat_map = dict(
        zip(
            taxonomy_df["issue_type_id"].astype(str).str.upper(),
            pd.to_numeric(taxonomy_df["is_actionable_category"], errors="coerce").fillna(0).astype(int),
        )
    )
    return floor_map, actionable_cat_map


def prepare_feature_frame(
    feedback_df: pd.DataFrame,
    store_master: pd.DataFrame | None = None,
) -> pd.DataFrame:
    """Build a clean, row-level feature DataFrame from feedback.csv."""
    df = pd.DataFrame(index=feedback_df.index)

    clean_text = (
        feedback_df["text"]
        .fillna("")
        .astype(str)
        .str.replace(r"\s+", " ", regex=True)
        .str.strip()
    )
    df["clean_text"] = clean_text
    df["channel"] = feedback_df["channel"].fillna("unknown").astype(str).str.strip()

    store_col = feedback_df["store_id"].fillna("").astype(str).str.strip()
    df["has_store_id"] = (store_col != "").astype(float)

    rating_series = pd.to_numeric(feedback_df["rating"], errors="coerce")
    df["has_rating"] = rating_series.notna().astype(float)
    df["rating_num"] = rating_series.fillna(0.0).astype(float)

    df["text_len"] = clean_text.str.len().astype(float)
    df["word_count"] = clean_text.str.split().str.len().astype(float)

    if store_master is not None and not store_master.empty:
        locality_map = build_locality_map(store_master)
        localities = sorted(set(locality_map.values()), key=len, reverse=True)
        loc_pattern = re.compile(
            "|".join(re.escape(loc) for loc in localities if loc),
            flags=re.IGNORECASE,
        )
        mentions = clean_text.str.contains(loc_pattern, regex=True).astype(float)
    else:
        mentions = pd.Series(np.zeros(len(feedback_df), dtype=float), index=feedback_df.index)

    df["mentions_locality"] = mentions
    df["is_routable_store"] = ((df["has_store_id"] == 1.0) | (df["mentions_locality"] == 1.0)).astype(float)
    return df


def add_issue_context_features(
    feature_df: pd.DataFrame,
    pred_issue_types: pd.Series | np.ndarray,
    taxonomy_df: pd.DataFrame,
) -> pd.DataFrame:
    """Attach predicted issue type and taxonomy policy signals for severity/actionable models."""
    out = feature_df.copy()
    floor_map, actionable_cat_map = build_taxonomy_maps(taxonomy_df)

    pred_series = pd.Series(pred_issue_types, index=out.index).astype(str).str.upper()
    out["pred_issue_type"] = pred_series
    out["pred_policy_floor"] = pred_series.map(floor_map).fillna("low")
    out["pred_is_actionable_cat"] = pred_series.map(actionable_cat_map).fillna(0).astype(float)
    out["pred_is_digital_delivery"] = pred_series.isin(STORE_INDEPENDENT_ISSUES).astype(float)
    out["can_route"] = (
        (out["is_routable_store"] == 1.0) | (out["pred_is_digital_delivery"] == 1.0)
    ).astype(float)
    return out


def apply_severity_floor(
    pred_severities: np.ndarray | pd.Series,
    pred_issue_types: np.ndarray | pd.Series,
    taxonomy_df: pd.DataFrame,
) -> np.ndarray:
    """Enforce the taxonomy rule: severity = max(policy_severity_floor, predicted_severity)."""
    floor_map, _ = build_taxonomy_maps(taxonomy_df)
    out = []
    for sev, issue in zip(pred_severities, pred_issue_types):
        sev_str = str(sev).lower()
        floor_str = floor_map.get(str(issue).upper(), "low")
        if SEVERITY_RANK.get(sev_str, 0) < SEVERITY_RANK.get(floor_str, 0):
            out.append(floor_str)
        else:
            out.append(sev_str)
    return np.array(out, dtype=object)


def apply_actionable_guardrail(
    pred_actionable: np.ndarray | pd.Series,
    pred_issue_types: np.ndarray | pd.Series,
) -> np.ndarray:
    """Enforce that non-issue categories (NI01-NI03) are never marked actionable."""
    out = np.asarray(pred_actionable, dtype=int).copy()
    is_non_issue = np.array([str(x).upper() in NON_ISSUE_TYPES for x in pred_issue_types])
    out[is_non_issue] = 0
    return out


def build_feature_preprocessor() -> ColumnTransformer:
    """Create the Scikit-learn ColumnTransformer for text + metadata features."""
    return ColumnTransformer(
        transformers=[
            (
                "word_tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=30000,
                    sublinear_tf=True,
                ),
                "clean_text",
            ),
            (
                "char_tfidf",
                TfidfVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    min_df=3,
                    max_features=40000,
                    sublinear_tf=True,
                ),
                "clean_text",
            ),
            (
                "channel_ohe",
                OneHotEncoder(handle_unknown="ignore"),
                ["channel"],
            ),
            (
                "numeric",
                StandardScaler(),
                NUMERIC_FEATURE_COLS,
            ),
        ],
        sparse_threshold=0.8,
    )


def build_secondary_preprocessor() -> ColumnTransformer:
    """Create preprocessor for severity & actionable models (includes predicted issue context)."""
    return ColumnTransformer(
        transformers=[
            (
                "word_tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=25000,
                    sublinear_tf=True,
                ),
                "clean_text",
            ),
            (
                "char_tfidf",
                TfidfVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    min_df=3,
                    max_features=35000,
                    sublinear_tf=True,
                ),
                "clean_text",
            ),
            (
                "cat_ohe",
                OneHotEncoder(handle_unknown="ignore"),
                ["channel", "pred_issue_type", "pred_policy_floor"],
            ),
            (
                "numeric",
                StandardScaler(),
                SECONDARY_NUMERIC_COLS,
            ),
        ],
        sparse_threshold=0.8,
    )
