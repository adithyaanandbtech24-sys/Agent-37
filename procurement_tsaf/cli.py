"""Step-by-Step Interactive & Automated CLI for the Procurement TSAF Pipeline.

Usage:
  python3 -m procurement_tsaf.cli run                          # Execute full 10-stage pipeline
  python3 -m procurement_tsaf.cli step --stage ingest          # Run only Stage 1: Ingestion & SHA-256
  python3 -m procurement_tsaf.cli step --stage preprocess      # Run Stages 1-4: Cleaning, Box-Cox & ADF
  python3 -m procurement_tsaf.cli step --stage train           # Run Stage 5-6: 9-Model CV & Leakage Audit
  python3 -m procurement_tsaf.cli step --stage forecast        # Run Stage 7-8: 90-Day Macro + Hub Forecast
  python3 -m procurement_tsaf.cli dashboard                    # Serve standalone HTML dashboard on localhost:8765
"""
from __future__ import annotations
import argparse
import functools
import http.server
import json
import socketserver
import threading
import time
import webbrowser
from datetime import datetime
from .config import CONFIG, DATA_CSV, DB_PATH, OUT_DIR
from .dashboard import write_html_dashboard
from .etl import prepare_series
from .evaluate import check_acceptance_criteria, evaluate_models
from .forecast import generate_forecasts
from .ingest import ingest_dataset
from .models import compute_acf_pacf
from .report import write_final_report
from .store import persist_outputs


def run_full_pipeline(series_key: str = "Air_Cargo_Index", quiet: bool = False) -> dict:
    t0 = time.time()
    if not quiet:
        print("=" * 72)
        print("  TSAF PROCUREMENT FORECASTING PIPELINE (v2.0)")
        print("=" * 72)

    # Stage 1: Data Ingestion
    ds = ingest_dataset(DATA_CSV)
    y_raw = ds.series[series_key]
    if not quiet:
        print(f"[Stage 1/6] Ingestion OK      | rows={ds.row_count}, sha256={ds.sha256[:12]}...")

    # Stages 2-4: Cleaning, Imputation, Box-Cox, Differencing, Decomposition
    prep = prepare_series(
        ds.dates,
        y_raw,
        series_key,
        lam=CONFIG["boxcox_lambda"],
        period=CONFIG["seasonal_period"],
        anomaly_z=CONFIG["anomaly_z_threshold"],
    )
    acf_pacf = compute_acf_pacf(prep.second_order_diff, max_lag=24)
    if not quiet:
        print(f"[Stage 2/6] Preprocessing OK  | BoxCox lam={CONFIG['boxcox_lambda']}, ADF t={prep.adf_stat} (p={prep.adf_pvalue})")

    # Stages 5-6: Model Training, Rolling-Origin CV & Zero-Leakage Audit
    metrics_rows, leakage_audit, best_preds = evaluate_models(
        prep.clean_values,
        origins=CONFIG["rolling_origins"],
        horizon=CONFIG["backtest_horizon"],
    )
    selected_model = metrics_rows[0]["model"]
    if not quiet:
        print(f"[Stage 3/6] Model CV OK       | Champion={selected_model}, WAPE={metrics_rows[0]['WAPE']}%, Leakage={max(leakage_audit.values())}")

    # Stages 7-8: Macro Forecast + Top-Down Hub Disaggregation
    macro_fc, hub_fc, recon_err = generate_forecasts(prep.clean_values, selected_model, CONFIG["hubs"])
    if not quiet:
        print(f"[Stage 4/6] Forecast OK       | +90d Point={macro_fc[-1]['point_forecast']}, Recon Err={recon_err}")

    # Stage 8b: Acceptance Criteria
    acceptance = check_acceptance_criteria(prep, metrics_rows, leakage_audit, macro_fc, hub_fc, recon_err)
    passed_ac = sum(1 for a in acceptance if a["status"] == "PASS")
    if not quiet:
        print(f"[Stage 5/6] Validation OK     | Acceptance Criteria: {passed_ac}/{len(acceptance)} PASS")

    summary = {
        "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "dataset": ds.provenance[0]["file_name"],
        "dataset_sha256": ds.sha256,
        "series": series_key,
        "boxcox_lambda": CONFIG["boxcox_lambda"],
        "observations": ds.row_count,
        "rolling_folds": len(CONFIG["rolling_origins"]),
        "selected_model": selected_model,
        "anomalies_flagged": prep.anomalies,
        "leakage_audit": leakage_audit,
        "reconciliation_max_err": recon_err,
        "elapsed_seconds": round(time.time() - t0, 3),
    }

    # Stages 9-10: Persist CSV, SQLite, JSON, Report & HTML Dashboard
    persist_outputs(OUT_DIR, DB_PATH, ds.provenance, prep, metrics_rows, macro_fc, hub_fc, acceptance, summary)
    report_path = write_final_report(OUT_DIR, summary, prep, metrics_rows, macro_fc, hub_fc, acceptance)
    dash_path = write_html_dashboard(OUT_DIR, summary, prep, acf_pacf, metrics_rows, best_preds, macro_fc, hub_fc, acceptance)
    if not quiet:
        print(f"[Stage 6/6] Artifacts Saved   | DB={DB_PATH.name}, Report={report_path.name}, Dashboard={dash_path.name}")
        print("=" * 72)

    return summary


def run_step(stage: str, series_key: str) -> None:
    ds = ingest_dataset(DATA_CSV)
    if stage == "ingest":
        print(json.dumps(ds.provenance, indent=2))
        return
    prep = prepare_series(ds.dates, ds.series[series_key], series_key, lam=CONFIG["boxcox_lambda"], period=CONFIG["seasonal_period"])
    if stage in {"clean", "preprocess"}:
        print(json.dumps({"dq_log": prep.dq_log, "adf_stat": prep.adf_stat, "adf_pvalue": prep.adf_pvalue, "anomalies": prep.anomalies}, indent=2))
        return
    metrics_rows, leakage_audit, _ = evaluate_models(prep.clean_values, CONFIG["rolling_origins"], CONFIG["backtest_horizon"])
    if stage == "train":
        print(json.dumps({"metrics": metrics_rows, "leakage_audit": leakage_audit}, indent=2))
        return
    macro_fc, hub_fc, recon_err = generate_forecasts(prep.clean_values, metrics_rows[0]["model"], CONFIG["hubs"])
    if stage == "forecast":
        print(json.dumps({"macro_forecast": macro_fc, "hub_disaggregation_90d": [h for h in hub_fc if h["horizon"] == "+90d"], "recon_err": recon_err}, indent=2))
        return
    run_full_pipeline(series_key=series_key)


def serve_dashboard(port: int = 8765) -> None:
    if not (OUT_DIR / "dashboard.html").exists():
        run_full_pipeline(quiet=True)
    Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(OUT_DIR))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", port), Handler) as httpd:
        url = f"http://127.0.0.1:{port}/dashboard.html"
        print(f"Standalone TSAF HTML Dashboard live at {url} (Ctrl+C to stop)")
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("Stopped dashboard server.")


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(prog="procurement_tsaf")
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="Run the full end-to-end 10-stage TSAF pipeline")
    r.add_argument("--series", default="Air_Cargo_Index", choices=list(CONFIG["target_series"].keys()))
    r.add_argument("--open", action="store_true", help="Open standalone HTML dashboard after run")

    s = sub.add_parser("step", help="Inspect and execute an individual pipeline stage")
    s.add_argument("--stage", required=True, choices=["ingest", "clean", "preprocess", "train", "forecast", "export"])
    s.add_argument("--series", default="Air_Cargo_Index", choices=list(CONFIG["target_series"].keys()))

    d = sub.add_parser("dashboard", help="Serve outputs/dashboard.html locally")
    d.add_argument("--port", type=int, default=8765)

    args = ap.parse_args(argv)
    if args.cmd == "run":
        run_full_pipeline(series_key=args.series)
        if args.open:
            serve_dashboard()
    elif args.cmd == "step":
        run_step(args.stage, series_key=args.series)
    elif args.cmd == "dashboard":
        serve_dashboard(port=args.port)


if __name__ == "__main__":
    main()
