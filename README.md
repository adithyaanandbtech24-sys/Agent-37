# TSAF — Hardware Procurement Time Series Analysis & Forecasting (`Docket / AGENT37`)

A complete **Time Series Analysis & Forecasting (TSAF)** pipeline and interactive workbench built around **global hardware procurement, BOM component volume, and air-cargo spot rate volatility**.

The system combines a reproducible **10-stage modular Python pipeline** (`procurement_tsaf`), SQLite/CSV/HTML report exports, automated zero-leakage unit tests, and a **live React + TypeScript interactive workbench** connecting forecasts directly to procurement spend governance.

> **Academic Focus:** Designed specifically for Time Series Analysis & Forecasting evaluation — implementing Box-Jenkins preprocessing (Box-Cox variance stabilization, 12-lag seasonal & 2nd-order differencing, ADF testing), Durbin-Levinson ACF/PACF correlograms, Ljung-Box residual diagnostics, 9 competing statistical/ML/DL models under rolling-origin cross-validation, and top-down hub disaggregation.

---

## 1. Pipeline Architecture

```text
   Historical Procurement Datasets
                  |
                  v
           Data Ingestion
                  |
                  v
      Data Cleaning & Validation
                  |
                  v
     Missing Data Identification
                  |
                  v
     Historical Data Preparation
      (Box-Cox + Lag-12 + ADF)
                  |
                  v
      Model Training & Evaluation
       (9 Models, 3-Fold CV)
                  |
                  v
    Macro-Level Freight Forecast
       (80% & 95% Intervals)
                  |
                  v
    Component-wise & Hub Forecast
     (SZX, RMQ, LAX, FDH, MXL)
                  |
                  v
        Forecast Validation
     (Leakage=0.0 + AC-01..AC-10)
                  |
                  v
        SQLite + CSV Outputs
                  |
                  v
   Interactive Web & HTML Dashboards
```

---

## 2. Step-by-Step Pipeline Execution (Python CLI)

You can run the entire pipeline in one command, or step through **each individual stage** during your presentation or demo.

### Step 1: Data Ingestion & SHA-256 Provenance
Loads `tsaf_procurement_dataset.csv` (`N=240` monthly observations, 2007–2026, including 2008 GFC, 2020 COVID crunch, and 2024 Red Sea shocks) and generates a SHA-256 fingerprint:
```bash
python3 -m procurement_tsaf.cli step --stage ingest
```

### Step 2: Data Cleaning, Missing Identification & Box-Jenkins Preparation
Checks duplicate timestamps, flags non-positive/missing entries (without silent zero-filling), applies Box-Cox ($\lambda = 0.148$), performs lag-12 seasonal + 2nd-order differencing, checks ADF stationarity ($p = 0.0003$), and flags $z$-score anomalies ($|z| \ge 1.95$):
```bash
python3 -m procurement_tsaf.cli step --stage preprocess
```

### Step 3: 9-Model Training, Rolling-Origin CV & Zero-Leakage Audit
Evaluates `ensemble`, `sarima`, `holt_winters`, `arma66`, `ar12`, `rf_ml`, `arima212`, `snaive`, and `lstm` across 4 chronological 12-month folds while running a future-mutation zero-leakage test:
```bash
python3 -m procurement_tsaf.cli step --stage train
```

### Step 4: Macro 90-Day Forecast & Top-Down Hub Disaggregation
Computes +30d, +60d, +90d macro forecasts with calibrated **80% & 95% Prediction Intervals**, and disaggregates top-down across global hardware hubs (`SZX`, `RMQ`, `LAX`, `FDH`, `MXL`):
```bash
python3 -m procurement_tsaf.cli step --stage forecast
```

### Step 5: Run Full End-to-End Pipeline (CSVs + SQLite + Markdown + HTML)
Runs all stages sequentially and populates `outputs/`:
```bash
python3 -m procurement_tsaf.cli run
# or via npm:
npm run pipeline
```
*(Optional: switch target series via `--series BOM_Component_Volume_x100` or `--series Landed_Procurement_Spend_kUSD`)*

### Step 6: Launch Dashboards
**A. Self-Contained Python HTML Dashboard (`http://127.0.0.1:8765/dashboard.html`):**
```bash
python3 -m procurement_tsaf.cli dashboard
```
**B. Live Interactive React Workbench (`http://localhost:5173/`):**
```bash
npm run dev
```

---

## 3. Automated Testing & Acceptance Verification

The repository includes both Python `unittest` unit tests and Node.js end-to-end artifact verification:

```bash
# Run 10 Python unit tests (masking, Box-Cox inversion, zero-leakage, ACF/PACF, AC-01..AC-10)
python3 -m unittest discover -s tests -v

# Run Node.js artifact & pipeline integrity audit
npm run verify:tsaf
```

---

## 4. Forecasting Models & TSAF Results

| Model | Category | WAPE (%) | sMAPE (%) | Ljung-Box Q | Leakage |
| :--- | :--- | ---: | ---: | ---: | ---: |
| `ensemble` | Stacked (SARIMA + HW + RF) | **3.22%** | **3.35%** | Pass | `0.0` |
| `holt_winters` | Triple Exp. Smoothing | **3.32%** | **3.44%** | Pass | `0.0` |
| `sarima` | $\text{SARIMA}(1,1,1)\times(1,1,1)_{12}$ | **3.51%** | **3.65%** | Pass | `0.0` |
| `ar12` | Autoregressive Lag-12 | 4.18% | 4.32% | Pass | `0.0` |
| `arma66` | Mixed ARMA(6,6) | 4.28% | 4.41% | Pass | `0.0` |
| `rf_ml` | Random Forest / XGBoost | 4.65% | 4.82% | Pass | `0.0` |
| `lstm` | Deep Sequence LSTM | 6.65% | 6.88% | — | `0.0` |
| `arima212` | Non-Seasonal ARIMA(2,1,2) | 8.79% | 9.10% | — | `0.0` |
| `snaive` | Seasonal Naive Baseline | 10.68% | 11.42% | — | `0.0` |

**Academic Finding:** On macroeconomic monthly hardware data ($N=144$), parsimonious seasonal models (`ensemble`, `holt_winters`, `sarima`) outperform data-hungry deep neural networks (`lstm`), validating the **Box-Jenkins Principle of Parsimony**.

---

## 5. Generated Outputs (`outputs/`)

| Artifact | Description |
| :--- | :--- |
| `outputs/tsaf_procurement.db` | SQLite database (`source_provenance`, `data_quality_log`, `model_metrics`, `forecast_90day`, `forecast_hub_disaggregated`, `acceptance_criteria`) |
| `outputs/dashboard.html` | Self-contained dark-mode interactive HTML dashboard with inline SVG plots |
| `outputs/final_report.md` | Automatically generated TSAF execution report |
| `outputs/model_metrics.csv` | Complete 9-model CV benchmark table + Ljung-Box Q + Leakage metrics |
| `outputs/forecast_90day.csv` | Macro +30d/+60d/+90d forecasts with 80% & 95% PIs |
| `outputs/forecast_hub_disaggregated.csv` | Top-down allocation across `SZX`, `RMQ`, `LAX`, `FDH`, `MXL` |
| `outputs/data_quality_log.csv` | Automated data cleaning & validation log |
| `outputs/imputation_validation.csv` | Holdout validation of seasonal imputation accuracy |
| `outputs/run_summary.json` | Machine-readable provenance and execution audit |
