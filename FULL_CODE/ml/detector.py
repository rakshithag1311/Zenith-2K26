"""Causal weekly emerging-issue detector for RT-05 Voice-of-Store Engine.

Uses trained ML classifications + store locality recovery + store-volume and
chain-rate normalization. Strictly causal: for week w, only feedback with
created_at <= Sunday 23:59:59 of week w is ever inspected.

Usage:
    Full submission flags (run week-by-week causally):
        python ml/detector.py

    Single-week re-run interface (hackathon requirement):
        python ml/detector.py --feedback data/feedback.csv --as-of 2026-07-13 --out week.csv
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Dict, List

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ml.features import NON_ISSUE_TYPES, build_locality_map, build_taxonomy_maps  # noqa: E402
from ml.predict import predict_dataframe  # noqa: E402

FLAG_COLUMNS = [
    "as_of_week_start",
    "store_id",
    "issue_type_id",
    "confidence",
    "evidence_feedback_ids",
]


def resolve_ref_file(feedback_path: Path, filename: str) -> Path:
    """Read reference files from the folder containing --feedback (disguised-data safe)."""
    src_dir = feedback_path.resolve().parent
    candidate = src_dir / filename
    if candidate.exists():
        return candidate
    return ROOT / "data" / filename


def recover_store_ids(
    fb_df: pd.DataFrame,
    store_master: pd.DataFrame,
) -> pd.Series:
    """Fill missing store_id values by matching unique store localities in text."""
    locality_map = build_locality_map(store_master)
    # Match longer locality strings first to avoid partial substring collisions
    ordered_localities = sorted(locality_map.items(), key=lambda kv: len(kv[1]), reverse=True)

    raw_stores = fb_df["store_id"].fillna("").astype(str).str.strip().str.upper()
    raw_stores = raw_stores.where(
        ~raw_stores.isin({"UNASSIGNED", "STORE", "NONE", "NULL", "N/A", "UNKNOWN", "AUTO"}),
        "",
    )
    texts_lower = fb_df["text"].fillna("").astype(str).str.lower()

    resolved = raw_stores.copy()
    missing_mask = resolved == ""
    if missing_mask.any():
        import re

        store_id_re = re.compile(r"\b(ST-[A-Z0-9-]{3,12}|[A-Z]{3}-\d{2,4})\b", re.IGNORECASE)
        recovered_vals = []
        for txt in texts_lower[missing_mask]:
            found = ""
            m = store_id_re.search(txt)
            if m:
                found = m.group(1).upper()
            if not found:
                for sid, loc in ordered_localities:
                    if loc and loc in txt:
                        found = sid
                        break
            recovered_vals.append(found)
        resolved.loc[missing_mask] = recovered_vals
    return resolved


def to_week_start_monday(created_at: pd.Series) -> pd.Series:
    """Convert created_at timestamps to Monday YYYY-MM-DD week start strings."""
    dt_vals = pd.to_datetime(created_at)
    mondays = (dt_vals - pd.to_timedelta(dt_vals.dt.weekday, unit="D")).dt.normalize()
    return mondays.dt.strftime("%Y-%m-%d")


def detect_flags_for_week(
    causal_df: pd.DataFrame,
    target_week: str,
    weeks_so_far: List[str],
    store_master: pd.DataFrame,
    taxonomy_df: pd.DataFrame,
    max_flags_per_week: int = 3,
) -> List[dict]:
    """Detect emerging issues in target_week using ONLY rows in causal_df (<= Sunday)."""
    if causal_df.empty or target_week not in weeks_so_far:
        return []

    floor_map, _ = build_taxonomy_maps(taxonomy_df)
    store_names = dict(
        zip(
            store_master["store_id"].astype(str).str.upper(),
            store_master["store_name"].astype(str),
        )
    )

    df = causal_df[causal_df["resolved_store_id"] != ""].copy()
    if df.empty:
        return []

    # Total feedback volume per store per week (for volume/rate normalization)
    store_week_totals = (
        df.groupby(["resolved_store_id", "week_start"])
        .size()
        .unstack(fill_value=0)
        .reindex(columns=weeks_so_far, fill_value=0)
    )
    chain_week_totals = store_week_totals.sum(axis=0)

    issues = df[~df["issue_type_id"].isin(NON_ISSUE_TYPES)]
    if issues.empty:
        return []

    issue_counts = (
        issues.groupby(["resolved_store_id", "issue_type_id", "week_start"])
        .size()
        .unstack(fill_value=0)
        .reindex(columns=weeks_so_far, fill_value=0)
    )
    chain_issue_totals = issue_counts.groupby(level="issue_type_id").sum()

    cur_rows = issues[issues["week_start"] == target_week]
    if cur_rows.empty:
        return []

    evidence_map: Dict[tuple[str, str], List[str]] = (
        cur_rows.groupby(["resolved_store_id", "issue_type_id"])["feedback_id"]
        .apply(lambda s: sorted(set(s.astype(str))))
        .to_dict()
    )

    hist_weeks = [w for w in weeks_so_far if w < target_week][-8:]
    n_chain_cur = float(chain_week_totals.get(target_week, 0))

    candidates = []
    for (sid, issue_id), cur_count in issue_counts[target_week].items():
        cur_count = int(cur_count)
        if cur_count < 2:
            continue

        ev_ids = evidence_map.get((sid, issue_id), [])
        if len(ev_ids) < 2:
            continue

        n_store_cur = float(store_week_totals.loc[sid, target_week]) if sid in store_week_totals.index else float(cur_count)

        # 1. Leave-one-store-out chain background rate in the current week
        n_chain_issue_cur = float(chain_issue_totals.loc[issue_id, target_week]) if issue_id in chain_issue_totals.index else float(cur_count)
        other_chain_total = max(n_chain_cur - n_store_cur, 1.0)
        other_chain_issue = max(n_chain_issue_cur - cur_count, 0.0)
        chain_rate = other_chain_issue / other_chain_total
        exp_chain = n_store_cur * chain_rate

        # 2. Store's own historical rate over past up-to-8 weeks (volume-adjusted)
        if hist_weeks:
            hist_vals = issue_counts.loc[(sid, issue_id), hist_weeks].values.astype(float)
            hist_store_vols = store_week_totals.loc[sid, hist_weeks].values.astype(float)
            mean_vol = float(np.mean(hist_store_vols)) if len(hist_store_vols) else n_store_cur
            vol_ratio = n_store_cur / max(mean_vol, 1.0)
            mu_hist = float(np.mean(hist_vals)) * vol_ratio
            sd_hist = float(np.std(hist_vals, ddof=0))
        else:
            mu_hist = 0.0
            sd_hist = 0.0

        expected = max(exp_chain, mu_hist, 0.15)
        scale = max(sd_hist, float(np.sqrt(expected)), 0.5)
        z_excess = (cur_count - expected) / scale

        # Require stronger evidence for higher-background low-floor issues
        policy_floor = floor_map.get(issue_id, "low")
        min_count = 2 if policy_floor == "high" or mu_hist < 0.25 else 3
        if cur_count < min_count or z_excess < 3.0:
            continue

        priority = z_excess * (1.20 if policy_floor == "high" else 1.0)
        confidence = round(min(1.0, max(0.0, z_excess / 10.0)), 3)
        candidates.append(
            {
                "as_of_week_start": target_week,
                "store_id": sid,
                "store_name": store_names.get(sid, sid),
                "issue_type_id": issue_id,
                "priority": priority,
                "confidence": confidence,
                "evidence_feedback_ids": ";".join(ev_ids),
            }
        )

    candidates.sort(
        key=lambda r: (-r["priority"], r["store_name"], r["issue_type_id"])
    )
    selected = candidates[:max_flags_per_week]
    return [{k: row[k] for k in FLAG_COLUMNS} for row in selected]


def run_causal_detector(
    feedback_path: Path,
    model_dir: Path,
    as_of: str | None = None,
    out_path: Path | None = None,
) -> pd.DataFrame:
    """Run causal emerging-issue detection for one week (--as-of) or all weeks."""
    fb = pd.read_csv(feedback_path, dtype={"store_id": str})
    stores = pd.read_csv(resolve_ref_file(feedback_path, "store_master.csv"), dtype=str)
    taxonomy = pd.read_csv(resolve_ref_file(feedback_path, "issue_taxonomy.csv"), dtype=str)
    week_cal = pd.read_csv(resolve_ref_file(feedback_path, "week_calendar.csv"), dtype=str)
    all_weeks = week_cal["week_start"].tolist()

    fb["created_dt"] = pd.to_datetime(fb["created_at"])

    if as_of:
        monday = (pd.Timestamp(as_of) - pd.Timedelta(days=pd.Timestamp(as_of).weekday())).normalize()
        target_week = monday.strftime("%Y-%m-%d")
        cutoff = monday + pd.Timedelta(days=7)

        # Strictly causal filter: drop everything after Sunday 23:59:59
        fb_causal = fb[fb["created_dt"] < cutoff].copy()
        if not fb_causal.empty:
            preds = predict_dataframe(fb_causal, stores, taxonomy, model_dir)
            fb_causal["issue_type_id"] = preds["issue_type_id"].values
            fb_causal["severity"] = preds["severity"].values
            fb_causal["actionable"] = preds["actionable"].values
            fb_causal["resolved_store_id"] = recover_store_ids(fb_causal, stores)
            fb_causal["week_start"] = to_week_start_monday(fb_causal["created_at"])

        weeks_so_far = [w for w in all_weeks if w <= target_week]
        if target_week not in weeks_so_far:
            weeks_so_far.append(target_week)
        flags = detect_flags_for_week(fb_causal, target_week, weeks_so_far, stores, taxonomy)
        flags_df = pd.DataFrame(flags, columns=FLAG_COLUMNS)
        if out_path is not None:
            out_path.parent.mkdir(parents=True, exist_ok=True)
            flags_df.to_csv(out_path, index=False)
            print(f"as-of {target_week}: wrote {out_path} ({len(flags_df)} flags, {len(fb_causal)} rows used)")
        return flags_df

    # Full run: classify full stream once (row-level only, no cross-row leakage)
    # and run week-by-week detection using strictly <= week Sunday slices.
    preds = predict_dataframe(fb, stores, taxonomy, model_dir)
    fb["issue_type_id"] = preds["issue_type_id"].values
    fb["severity"] = preds["severity"].values
    fb["actionable"] = preds["actionable"].values
    fb["resolved_store_id"] = recover_store_ids(fb, stores)
    fb["week_start"] = to_week_start_monday(fb["created_at"])

    all_flags: List[dict] = []
    for idx, week in enumerate(all_weeks):
        cutoff = pd.Timestamp(week) + pd.Timedelta(days=7)
        causal_slice = fb[fb["created_dt"] < cutoff]
        all_flags.extend(
            detect_flags_for_week(causal_slice, week, all_weeks[: idx + 1], stores, taxonomy)
        )

    flags_df = pd.DataFrame(all_flags, columns=FLAG_COLUMNS)
    if out_path is not None:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        flags_df.to_csv(out_path, index=False)
        print(f"Wrote {len(flags_df)} causal flags to {out_path}")
    return flags_df


def main() -> None:
    parser = argparse.ArgumentParser(description="RT-05 Causal Emerging-Issue Detector")
    parser.add_argument("--feedback", type=Path, default=ROOT / "data" / "feedback.csv")
    parser.add_argument("--model-dir", type=Path, default=ROOT / "models")
    parser.add_argument("--as-of", dest="as_of", default=None, help="YYYY-MM-DD (any day in target week)")
    parser.add_argument("--out", type=Path, default=None, help="Output flags CSV path")
    args = parser.parse_args()

    out_path = args.out or (ROOT / "submission" / "R5_emerging_flags.csv")
    run_causal_detector(args.feedback, args.model_dir, as_of=args.as_of, out_path=out_path)

    if args.as_of is None:
        cmd_file = ROOT / "submission" / "detector_cmd.txt"
        cmd_file.write_text(
            "python ml/detector.py --feedback {feedback} --as-of {asof} --out {out}\n",
            encoding="utf-8",
        )
        print(f"Updated {cmd_file}")


if __name__ == "__main__":
    main()
