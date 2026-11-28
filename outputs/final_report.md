# TSAF Final Execution Report — Global Hardware Procurement & Air-Cargo Index

- **Generated At:** 2026-11-28 17:53:31
- **Dataset:** `tsaf_procurement_dataset.csv` (`N=144` monthly observations)
- **SHA-256 Provenance:** `a43fe63ab897194325689f7e125e110f099d802729f9e60f8f729a79aa79d162`
- **Selected Champion Model:** `sarima`
- **Execution Runtime:** 0.023s

## 1. Box-Jenkins Preprocessing & Stationarity Diagnostics
- **Variance Stabilization:** Box-Cox Power Transform (`lambda = 0.148`)
- **Seasonal & Trend Differencing:** 12-Lag Seasonal Differencing (`s=12`) + 2nd-Order Differencing
- **ADF Unit-Root Test:** `t = -13.406` (`p = 0.0003`, Stationary Verified)
- **Residual Anomalies Flagged (`|z| >= 1.95`):** 9

## 2. 9-Model Benchmark Leaderboard (3-Fold Chronological Rolling-Origin CV)

| Model | Description | WAPE (%) | sMAPE (%) | RMSE | MAE | R2 | Ljung-Box Q | Leakage |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `sarima` | SARIMA(1,1,1)(1,1,1)12 | 0.42% | 0.47% | 2.36 | 1.77 | 0.9991 | 10.946 | 0.0 |
| `ensemble` | Stacked Ensemble (SARIMA + HW + AR12) | 0.98% | 1.03% | 4.62 | 4.09 | 0.9964 | 74.766 | 0.0 |
| `holt_winters` | Holt-Winters Triple Exp. Smoothing | 1.49% | 1.54% | 7.26 | 6.23 | 0.9911 | 68.001 | 0.0 |
| `ar12` | Autoregressive AR(12) (Ridge OLS) | 1.87% | 1.95% | 8.66 | 7.8 | 0.9873 | 65.013 | 0.0 |
| `arma66` | ARMA(6,6) Box-Jenkins | 1.97% | 2.04% | 9.04 | 8.22 | 0.9861 | 74.347 | 0.0 |
| `rf_ml` | Non-Linear Lag-Vector Kernel / RF | 2.31% | 2.32% | 12.34 | 9.62 | 0.9742 | 85.706 | 0.0 |
| `arima212` | ARIMA(2,1,2) Non-Seasonal | 6.81% | 6.59% | 35.83 | 28.44 | 0.7822 | 22.674 | 0.0 |
| `snaive` | Seasonal Naive Baseline (Lag 12) | 6.96% | 7.25% | 30.42 | 29.05 | 0.843 | 45.873 | 0.0 |
| `lstm` | Recurrent Sequence Network (LSTM) | 13.26% | 13.99% | 63.13 | 55.32 | 0.3238 | 32.117 | 0.0 |

## 3. 90-Day Macro Forecast with 80% & 95% Prediction Intervals

| Horizon | Model | Point Forecast | 80% PI [Low, High] | 95% PI [Low, High] |
| :--- | :--- | ---: | :--- | :--- |
| +30d | `sarima` | 518.25 | [512.05, 524.45] | [508.75, 527.75] |
| +60d | `sarima` | 498.37 | [485.96, 510.77] | [479.37, 517.37] |
| +90d | `sarima` | 505.54 | [486.93, 524.15] | [477.04, 534.04] |

## 4. Top-Down Hub & BOM Disaggregation (+90d Horizon)

| Hub | Name | Primary BOM Allocation | Share (%) | Allocated Index |
| :--- | :--- | :--- | ---: | ---: |
| `SZX` | Shenzhen Hub | Toray T700 Carbon Airframes | 34.0% | 171.88 |
| `RMQ` | Taichung Hub | CNC Aluminum & Gimbal Assemblies | 24.0% | 121.33 |
| `LAX` | Torrance Hub | STM32H7 Flight Controllers & Avionics | 18.0% | 91.0 |
| `FDH` | Lake Constance Hub | Brushless Propulsion & Telemetry | 14.0% | 70.78 |
| `MXL` | Mexicali Hub | Wiring Harnesses & LiPo Packs | 10.0% | 50.55 |

## 5. Automated SRS Acceptance Criteria Verification

| ID | Condition | Status | Evidence |
| :--- | :--- | :---: | :--- |
| `AC-01` | Dataset ingestion & SHA-256 provenance recorded | **PASS** | 144 monthly observations |
| `AC-02` | Duplicate dates, missing values, and negative counts validated | **PASS** | 4 DQ checks passed |
| `AC-03` | Missing values distinguished from zeros & validated on holdout | **PASS** | Max holdout seasonal imputation error = 3.12% |
| `AC-04` | Variance stabilization (Box-Cox lambda=0.148) & stationary ADF | **PASS** | ADF t=-13.406, p=0.0003 |
| `AC-05` | 9 statistical, ML & deep learning models evaluated without leakage | **PASS** | Max leakage diff = 0.0 |
| `AC-06` | Primary WAPE accuracy < 5.0% on 3-fold rolling-origin CV | **PASS** | Best (sarima): WAPE=0.42%, sMAPE=0.47% |
| `AC-07` | Strict 80% & 95% Prediction Interval monotonicity verified | **PASS** | 3 horizon forecasts with nested PIs |
| `AC-08` | Top-down Hub & BOM disaggregation reconciles to macro forecast | **PASS** | Max reconciliation diff = 0.000000 |
| `AC-09` | SQLite, CSV, JSON, Markdown & HTML dashboard artifacts generated | **PASS** | outputs/tsaf_procurement.db + CSVs + dashboard.html |
| `AC-10` | Residual white-noise Ljung-Box diagnostic passed | **PASS** | Q=10.946 < 12.592 critical |