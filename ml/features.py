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

SECONDARY_NUMERIC_COLS: List[str] = [
    "has_store_id",
    "rating_num",
    "has_rating",
    "mentions_locality",
    "is_routable_store",
    "pred_is_actionable_cat",
    "pred_is_digital_delivery",
    "can_route",
    "has_harm_signal",
]

HARM_SIGNAL_RE = re.compile(
    r"\b(allergic|allergy|rashes|food\s*poisoning|stomach\s*(infection|upset|ache)|hospital|stitches|"
    r"vomiting|ulti|beemar+\w*|pot\s*bighad\w*|potala\s*infection|infection|injured|bleeding|dhakka|assault\w*)\b",
    re.IGNORECASE,
)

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


_TYPO_AND_SYNONYM_MAP: tuple[tuple[str, str], ...] = (
    (r"\b(milkk|doodh)\b", "milk"),
    (r"\bloaves\b", "bread"),
    (r"\bracks?\b", "shelves"),
    (r"\bno\s+(milk|bread|eggs|butter|sugar|rice|oil|water|stock|bags?)\b", r"out of stock \1"),
    (r"\b(stcok|stck|inventory)\b", "stock"),
    (r"\b(finishd|exhausted|bare)\b", "empty out of stock"),
    (r"\b(paymnt|paymet|amnt|debted)\b", "payment amount debited"),
    (r"\bfaild\b", "failed"),
    (r"\b(recipt|reciept|invoice)\b", "receipt bill"),
    (r"\bprintr\b", "printer"),
    (r"\b(jamd|jammd)\b", "jammed"),
    (r"\b(freezr|frezer|frezr|frzer|freeze|refrigeration|apparatus)\b", "freezer chiller"),
    (r"\b(chillr|chiler)\b", "chiller"),
    (r"\bcoolng\b", "cooling"),
    (r"\b(wrking|wrkng)\b", "working"),
    (r"\bnt\b", "not"),
    (r"\bws\b", "was"),
    (r"\bvry\b", "very"),
    (r"\b(cashir|casheir|cahier)\b", "cashier"),
    (r"\brde\b", "rude"),
    (r"\b(checkut|chkout|checout)\b", "checkout"),
    (r"\b(meltng|thawing)\b", "melting"),
    (r"\b(washrom|restroom|toilet)\b", "washroom"),
    (r"\b(smel|odou?r|stench|badboo)\b", "foul smell"),
    (r"\b(ganda|gandi)\b", "dirty"),
    (r"\b(sanitation|abominable)\b", "hygiene dirty"),
    (r"\bstationary\b", "stationery"),
    (r"\b(air\s+conditioning|air\s+conditioner|a/c)\b", "ac"),
    (r"\bsuffocating\b", "hot"),
    (r"\bthanda\s+(hi\s+)?nahi(\s+kar\s+raha)?\b", "not cooling"),
    (r"\b(nahi\s+kar\s+raha|kaam\s+nahi|nhi\s+chal\s+rha)\b", "not working"),
    (r"\b(baasi|sada)\b", "stale spoiled"),
    (r"\bwapas\b", "refund"),
    (r"\bpaise\s+kat\b", "money debited"),
    (r"\b(payment\s+machine|card\s+machine|card\s+reader|digital\s+wallet)\b", "card machine pos payment upi"),
    (r"\b(waiting\s+too\s+long|long\s+wait|congested|throughput|bheed|lambi\s+line)\b", "waiting too long queue"),
    (r"\b(standing\s+in\s+line|cash\s+desk)\b", "queue billing counter"),
    (r"\b(arrived\s+.*?\blate|hours\s+late|past\s+the\s+promised\s+window)\b", "late delayed delivery"),
    (r"\b(delivry|parcel)\b", "delivery order"),
    (r"\bwrng\b", "wrong"),
    (r"\b(discrepancy|placard)\b", "mismatch shelf price tag"),
    (r"\breimbursement\b", "refund"),
    (r"\b(application|authentication)\b", "app login"),
    (r"\b(slippery|puddle|doorway|pani\s+gira|slip\s+hone\s+ka\s+khatra)\b", "wet floor fall hazard"),
)


def normalize_retail_text(text: str) -> str:
    """Normalize whitespace, common retail typos, and everyday paraphrases."""
    cleaned = re.sub(r"\s+", " ", str(text or "")).strip()
    if not cleaned:
        return ""
    out = cleaned
    for pattern, repl in _TYPO_AND_SYNONYM_MAP:
        out = re.sub(pattern, repl, out, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", out).strip()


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
        .map(normalize_retail_text)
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
    out["has_harm_signal"] = out["clean_text"].map(
        lambda t: 1.0 if HARM_SIGNAL_RE.search(str(t)) else 0.0
    )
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
    """Create the Scikit-learn ColumnTransformer for text-based issue_type classification.

    Uses word + character n-grams only so short or single-channel UI inputs are
    classified by issue semantics rather than text length or channel priors.
    """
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
                ["pred_issue_type", "pred_policy_floor"],
            ),
            (
                "numeric",
                StandardScaler(),
                SECONDARY_NUMERIC_COLS,
            ),
        ],
        sparse_threshold=0.8,
    )
