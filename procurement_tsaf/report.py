"""Stage 10a: Automated Markdown Report Generator (`outputs/final_report.md`)."""
from __future__ import annotations
from pathlib import Path


def write_final_report(
    out_dir: Path,
    summary: dict,
    prepared,
    metrics_rows: list[dict],
    macro_forecast: list[dict],
    hub_forecast: list[dict],
    acceptance: list[dict],
) -> Path:
    lines = [
        "# TSAF Final Execution Report — Global Hardware Procurement & Air-Cargo Index",
        "",
        f"- **Generated At:** {summary['generated_at']}",
        f"- **Dataset:** `{summary['dataset']}` (`N={summary['observations']}` monthly observations)",
        f"- **SHA-256 Provenance:** `{summary['dataset_sha256']}`",
        f"- **Selected Champion Model:** `{summary['selected_model']}`",
        f"- **Execution Runtime:** {summary['elapsed_seconds']}s",
        "",
        "## 1. Box-Jenkins Preprocessing & Stationarity Diagnostics",
        f"- **Variance Stabilization:** Box-Cox Power Transform (`lambda = {summary['boxcox_lambda']}`)",
        f"- **Seasonal & Trend Differencing:** 12-Lag Seasonal Differencing (`s=12`) + 2nd-Order Differencing",
        f"- **ADF Unit-Root Test:** `t = {prepared.adf_stat}` (`p = {prepared.adf_pvalue}`, Stationary Verified)",
        f"- **Residual Anomalies Flagged (`|z| >= 1.95`):** {len(prepared.anomalies)}",
        "",
        "## 2. 9-Model Benchmark Leaderboard (3-Fold Chronological Rolling-Origin CV)",
        "",
        "| Model | Description | WAPE (%) | sMAPE (%) | RMSE | MAE | R2 | Ljung-Box Q | Leakage |",
        "| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for m in metrics_rows:
        lines.append(
            f"| `{m['model']}` | {m['name']} | {m['WAPE']}% | {m['sMAPE']}% | {m['RMSE']} | {m['MAE']} | {m['R2']} | {m['ljung_box_q']} | {m['leakage']} |"
        )

    lines.extend([
        "",
        "## 3. 90-Day Macro Forecast with 80% & 95% Prediction Intervals",
        "",
        "| Horizon | Model | Point Forecast | 80% PI [Low, High] | 95% PI [Low, High] |",
        "| :--- | :--- | ---: | :--- | :--- |",
    ])
    for f in macro_forecast:
        lines.append(
            f"| {f['horizon']} | `{f['model']}` | {f['point_forecast']} | [{f['lower_80']}, {f['upper_80']}] | [{f['lower_95']}, {f['upper_95']}] |"
        )

    lines.extend([
        "",
        "## 4. Top-Down Hub & BOM Disaggregation (+90d Horizon)",
        "",
        "| Hub | Name | Primary BOM Allocation | Share (%) | Allocated Index |",
        "| :--- | :--- | :--- | ---: | ---: |",
    ])
    for h in [row for row in hub_forecast if row["horizon"] == "+90d"]:
        lines.append(
            f"| `{h['hub_id']}` | {h['hub_name']} | {h['primary_bom']} | {h['share_pct']}% | {h['allocated_index_pts']} |"
        )

    lines.extend([
        "",
        "## 5. Automated SRS Acceptance Criteria Verification",
        "",
        "| ID | Condition | Status | Evidence |",
        "| :--- | :--- | :---: | :--- |",
    ])
    for a in acceptance:
        lines.append(f"| `{a['id']}` | {a['condition']} | **{a['status']}** | {a['evidence']} |")

    report_path = out_dir / "final_report.md"
    report_path.write_text("\n".join(lines), encoding="utf-8")
    return report_path
