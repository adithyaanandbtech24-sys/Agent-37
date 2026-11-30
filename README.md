# Global Hardware Procurement Time-Series Analysis & Forecasting (`Docket / AGENT37`)

[![Python 3.10+](https://img.shields.io/badge/python-3.10+-blue.svg)](https://www.python.org/downloads/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)
[![Dataset: 240 Months](https://img.shields.io/badge/Dataset-240%20Months%20(2007--2026)-success.svg)](tsaf_procurement_dataset.csv)
[![Leakage: 0.0](https://img.shields.io/badge/Data%20Leakage-0.0%20Verified-brightgreen.svg)](tests/test_tsaf_core.py)

An end-to-end **Time Series Analysis & Forecasting (TSAF)** framework for global hardware procurement, BOM component demand, and trans-Pacific air-cargo spot capacity—combining **5 sequential Jupyter notebooks**, a **10-stage modular Python pipeline (`procurement_tsaf`)**, automated **zero-leakage tests**, and a **live React + TypeScript interactive workbench**.

---

## Core Procurement Telemetry (`N = 240` Months, 2007–2026)

| Feature Name | Description | Supply-Chain Role |
| :--- | :--- | :--- |
| `Air_Cargo_Index` | Trans-Pacific Air-Cargo Spot Rate Index | Primary freight capacity & spot-pricing benchmark |
| `BOM_Component_Volume_x100` | Discrete Hardware BOM Volume (×100 units) | Carbon airframes, STM32 MCUs, gimbal actuators |
| `Landed_Procurement_Spend_kUSD` | Landed Hardware Spend ($k USD) | Total landed cost incl. duties, freight & compliance |
| `Lead_Time_Days` | Average Supplier Lead Time (Days) | Cross-border transit & customs clearance latency |

### Macroeconomic Regimes & Supply-Chain Shocks
1. **Nominal Seasonal Baseload (`2007–2026`)**: Compound secular trend (`+2.18/mo`) with 12-month annual periodicity (Q3 production ramp & Q4 fiscal-year surge).
2. **2008–09 Global Financial Crisis Contraction (`2008-09`–`2009-09`)**: Macroeconomic freight demand dip (`Mean = 130.44`).
3. **2020–21 COVID-19 Air-Cargo & Chip Crunch (`2020-07`–`2021-11`)**: Severe capacity squeeze (`Peak = 620.16`).
4. **2024 Red Sea Diversion Freight Surge (`2024-01`–`2024-11`)**: Maritime-to-air spillover shock (`Peak = 719.10`).

---

## Primary Notebooks (All Models vs. Chosen Single Model)

1. **[`01_All_Models_Benchmark.ipynb`](01_All_Models_Benchmark.ipynb)** — Benchmarks all **9 models** (`SARIMA`, `Ensemble`, `Holt-Winters`, `AR(12)`, `ARMA(6,6)`, `Random Forest`, `Seasonal Naive`, `ARIMA(2,1,2)`, `LSTM`) across 4 chronological folds (`0.0` leakage) to justify selecting **`SARIMA(1,1,1)(1,1,1)12`** as the #1 champion (`0.83%` WAPE, `R² = 0.9968`).
2. **[`02_Chosen_Model_SARIMA_Final.ipynb`](02_Chosen_Model_SARIMA_Final.ipynb)** — Dedicated end-to-end production notebook using **only our chosen single model (`SARIMA(1,1,1)(1,1,1)12`)** on `Air_Cargo_Index` (`N=240`, 2007–2026): Ingestion, Cleaning, 2×12 Decomposition, Box-Cox + ADF, ACF/PACF, SARIMA 4-fold CV + Ljung-Box white-noise check (`Q = 10.968`), 90-Day Forecast (80% & 95% PIs), and Top-Down Hub Disaggregation.

---

## Modular Notebook Pipeline (Step-by-Step)

Each stage of the TSAF workflow is cleanly separated into its own runnable notebook (works both locally and in **Google Colab** via auto-clone):

### [`notebooks/00_data_exploration.ipynb`](notebooks/00_data_exploration.ipynb) — Exploratory Data Analysis
- Loads `tsaf_procurement_dataset.csv` (`240` months: `192` Train / `48` Test) and verifies SHA-256 provenance.
- Audits duplicate timestamps, missing values, and cross-series summary statistics.
- Inspects the 3 macroeconomic supply-chain shock regimes and plots all 4 telemetry channels.

### [`notebooks/01_preprocessing_and_stationarity.ipynb`](notebooks/01_preprocessing_and_stationarity.ipynb) — Box-Jenkins Preprocessing
- Classical **2×12 centered moving average decomposition** ($Y_t = T_t + S_t + R_t$).
- Residual anomaly detection ($|z| \ge 1.95$), flagging `17` shock outliers.
- **Box-Cox transformation** ($\lambda = 0.148$) + lag-12 seasonal & 2nd-order differencing.
- **Augmented Dickey-Fuller (ADF)** verification (`t = -17.666`, `p = 0.0003`) & **Durbin-Levinson ACF/PACF** (`±0.1304` Bartlett bands).

### [`notebooks/02_forecasting_models.ipynb`](notebooks/02_forecasting_models.ipynb) — 9 Causal Forecasting Models
- Implements `snaive`, `arima212`, `ar12`, `arma66`, `holt_winters`, `sarima`, `rf_ml`, `lstm`, and `ensemble` strictly causally.

### [`notebooks/03_evaluation_and_leakage.ipynb`](notebooks/03_evaluation_and_leakage.ipynb) — Benchmark & Zero-Leakage Audit
- Evaluates all 9 models across **4 chronological rolling-origin folds** (`[180, 192, 204, 216]`).
- Verifies **0.0 data leakage** via future-mutation testing and **Ljung-Box $Q$** residual whiteness (`Q = 10.97 < 15.507`).
- Demonstrates the **Box-Jenkins Principle of Parsimony**: `SARIMA(1,1,1)(1,1,1)12` (`0.83%` WAPE, `R² = 0.9968`) outperforms `ARIMA(2,1,2)` (`6.64%` WAPE) and `LSTM` (`13.02%` WAPE).

### [`notebooks/04_forecast_and_hub_disaggregation.ipynb`](notebooks/04_forecast_and_hub_disaggregation.ipynb) — 90-Day Forecast & Hub Allocation
- Generates `+30d`, `+60d`, `+90d` macro forecasts with calibrated **80% & 95% Prediction Intervals**.
- Disaggregates top-down across 5 global AVL hubs (`SZX`, `RMQ`, `LAX`, `FDH`, `MXL`) with `0.000000` reconciliation error.
- Verifies all **10 SRS Acceptance Criteria (`AC-01`..`AC-10`)**.

---

## Repository Structure

```text
Agent-37/
├── 01_All_Models_Benchmark.ipynb         # All 9 models benchmarked side-by-side
├── 02_Chosen_Model_SARIMA_Final.ipynb    # Chosen single model (SARIMA) end-to-end
├── notebooks/                            # Modular step-by-step TSAF notebooks (00–04)
├── procurement_tsaf/                     # 10-stage modular Python CLI package
├── outputs/                              # SQLite DB, CSVs, final_report.md, dashboard.html
├── tests/                                # Python unit tests (10/10) + Node integrity audit
├── src/                                  # Interactive React 19 + TypeScript Web Workbench
├── tsaf_procurement_dataset.csv          # 240-month procurement telemetry (2007–2026)
└── README.md
```

---

## Quickstart (CLI, Tests & Interactive Web Workbench)

### 1. Run Python Pipeline & Unit Tests
```bash
git clone https://github.com/adithyaanandbtech24-sys/Agent-37.git
cd Agent-37

# Run full 10-stage pipeline (exports SQLite, CSVs, Markdown report, HTML dashboard)
python3 -m procurement_tsaf.cli run

# Run 10 automated Python unit tests (masking, Box-Cox invertibility, zero-leakage, AC-01..AC-10)
python3 -m unittest discover -s tests -v
```

### 2. Launch the Interactive React Web Workbench (`http://localhost:5173/`)
```bash
npm install
npm run dev
```

### 3. Open Standalone HTML Dashboard (`http://127.0.0.1:8765/dashboard.html`)
```bash
python3 -m procurement_tsaf.cli dashboard
```

---

## Model Benchmark Summary (4-Fold Rolling-Origin CV)

| Model | Family | WAPE | sMAPE | RMSE | $R^2$ | Ljung-Box $Q$ | Leakage |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `sarima` | Statistical | **0.83%** | **0.85%** | **5.37** | **0.9968** | **10.97** (Pass) | `0.0` |
| `ensemble` | Ensemble | 1.29% | 1.30% | 8.59 | 0.9917 | 34.00 | `0.0` |
| `holt_winters` | Exponential | 1.92% | 1.91% | 12.96 | 0.9812 | 41.49 | `0.0` |
| `ar12` | Statistical | 2.44% | 2.48% | 15.05 | 0.9747 | 81.19 | `0.0` |
| `arma66` | Statistical | 2.45% | 2.48% | 14.94 | 0.9750 | 89.58 | `0.0` |
| `rf_ml` | Machine Learning | 4.23% | 4.44% | 29.10 | 0.9053 | 86.49 | `0.0` |
| `snaive` | Baseline | 4.87% | 4.96% | 30.79 | 0.8939 | 79.52 | `0.0` |
| `arima212` | Statistical | 6.64% | 6.37% | 46.75 | 0.7556 | 37.29 | `0.0` |
| `lstm` | Deep Learning | 13.02% | 13.66% | 78.97 | 0.3025 | 53.13 | `0.0` |
