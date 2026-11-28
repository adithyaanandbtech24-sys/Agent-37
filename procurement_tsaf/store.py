"""Stage 9: Persist SQLite Database, CSV Files, and JSON Run Summary."""
from __future__ import annotations
import csv
import json
import sqlite3
from pathlib import Path


def _write_csv(path: Path, rows: list[dict], fieldnames: list[str] | None = None) -> None:
    if not rows:
        return
    cols = fieldnames or list(rows[0].keys())
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=cols)
        writer.writeheader()
        writer.writerows(rows)


def persist_outputs(
    out_dir: Path,
    db_path: Path,
    provenance: list[dict],
    prepared,
    metrics_rows: list[dict],
    macro_forecast: list[dict],
    hub_forecast: list[dict],
    acceptance: list[dict],
    summary: dict,
) -> None:
    """Write all CSVs, JSON summary, and SQLite relational tables into outputs/."""
    out_dir.mkdir(parents=True, exist_ok=True)

    _write_csv(out_dir / "source_provenance.csv", provenance)
    _write_csv(out_dir / "data_quality_log.csv", prepared.dq_log)
    _write_csv(out_dir / "imputation_validation.csv", prepared.imputation_validation)
    _write_csv(out_dir / "model_metrics.csv", metrics_rows)
    _write_csv(out_dir / "forecast_90day.csv", macro_forecast)
    _write_csv(out_dir / "forecast_hub_disaggregated.csv", hub_forecast)

    prep_rows = []
    for i, d in enumerate(prepared.dates):
        prep_rows.append({
            "date": d,
            "status": prepared.status_flags[i],
            "raw_value": round(float(prepared.raw_values[i]), 2),
            "boxcox_lambda_0148": round(float(prepared.boxcox_values[i]), 4),
            "seasonal_diff_12": "" if str(prepared.seasonal_diff_12[i]) == "nan" else round(float(prepared.seasonal_diff_12[i]), 4),
            "trend_ma12": "" if str(prepared.trend[i]) == "nan" else round(float(prepared.trend[i]), 2),
            "seasonal_component": round(float(prepared.seasonal[i]), 2),
            "residual": "" if str(prepared.residual[i]) == "nan" else round(float(prepared.residual[i]), 2),
        })
    _write_csv(out_dir / "preprocessed_series.csv", prep_rows)

    (out_dir / "run_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    conn = sqlite3.connect(db_path)
    cur = conn.cursor()

    cur.execute("DROP TABLE IF EXISTS source_provenance")
    cur.execute("CREATE TABLE source_provenance (source_id TEXT, file_name TEXT, ingested_at TEXT, rows INTEGER, date_start TEXT, date_end TEXT, sha256 TEXT, licence TEXT)")
    for r in provenance:
        cur.execute("INSERT INTO source_provenance VALUES (?, ?, ?, ?, ?, ?, ?, ?)", tuple(r.values()))

    cur.execute("DROP TABLE IF EXISTS data_quality_log")
    cur.execute("CREATE TABLE data_quality_log (series TEXT, step TEXT, status TEXT, count INTEGER, detail TEXT)")
    for r in prepared.dq_log:
        cur.execute("INSERT INTO data_quality_log VALUES (?, ?, ?, ?, ?)", tuple(r.values()))

    cur.execute("DROP TABLE IF EXISTS model_metrics")
    cur.execute("CREATE TABLE model_metrics (model TEXT, name TEXT, mse REAL, rmse REAL, mae REAL, mape REAL, smape REAL, wape REAL, r2 REAL, ljung_box_q REAL, white_noise INTEGER, leakage REAL)")
    for r in metrics_rows:
        cur.execute(
            "INSERT INTO model_metrics VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (r["model"], r["name"], r["MSE"], r["RMSE"], r["MAE"], r["MAPE"], r["sMAPE"], r["WAPE"], r["R2"], r["ljung_box_q"], int(r["white_noise"]), r["leakage"]),
        )

    cur.execute("DROP TABLE IF EXISTS forecast_90day")
    cur.execute("CREATE TABLE forecast_90day (horizon TEXT, model TEXT, point_forecast REAL, lower_80 REAL, upper_80 REAL, lower_95 REAL, upper_95 REAL)")
    for r in macro_forecast:
        cur.execute("INSERT INTO forecast_90day VALUES (?, ?, ?, ?, ?, ?, ?)", tuple(r.values()))

    cur.execute("DROP TABLE IF EXISTS forecast_hub_disaggregated")
    cur.execute("CREATE TABLE forecast_hub_disaggregated (horizon TEXT, hub_id TEXT, hub_name TEXT, primary_bom TEXT, share_pct REAL, allocated_index_pts REAL, lower_80 REAL, upper_80 REAL)")
    for r in hub_forecast:
        cur.execute("INSERT INTO forecast_hub_disaggregated VALUES (?, ?, ?, ?, ?, ?, ?, ?)", tuple(r.values()))

    cur.execute("DROP TABLE IF EXISTS acceptance_criteria")
    cur.execute("CREATE TABLE acceptance_criteria (id TEXT, condition TEXT, status TEXT, evidence TEXT)")
    for r in acceptance:
        cur.execute("INSERT INTO acceptance_criteria VALUES (?, ?, ?, ?)", tuple(r.values()))

    conn.commit()
    conn.close()
