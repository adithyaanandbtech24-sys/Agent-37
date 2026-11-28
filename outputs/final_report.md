# TSAF Final Execution Report — Global Hardware Procurement & Air-Cargo Index

- **Generated At:** 2026-11-28 19:24:17
- **Dataset:** `tsaf_procurement_dataset.csv` (`N=240` monthly observations)
- **SHA-256 Provenance:** `ebe5857a210e9bc08fae3276af97a9aa8a746dcc6ac88e2fa024e5a1c4eff34a`
- **Selected Champion Model:** `sarima`
- **Execution Runtime:** 0.073s

## 1. Box-Jenkins Preprocessing & Stationarity Diagnostics
- **Variance Stabilization:** Box-Cox Power Transform (`lambda = 0.148`)
- **Seasonal & Trend Differencing:** 12-Lag Seasonal Differencing (`s=12`) + 2nd-Order Differencing
- **ADF Unit-Root Test:** `t = -17.666` (`p = 0.0003`, Stationary Verified)
- **Residual Anomalies Flagged (`|z| >= 1.95`):** 17

## 2. 9-Model Benchmark Leaderboard (4-Fold Chronological Rolling-Origin CV)

| Model | Description | WAPE (%) | sMAPE (%) | RMSE | MAE | R2 | Ljung-Box Q | Leakage |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `sarima` | SARIMA(1,1,1)(1,1,1)12 | 0.83% | 0.85% | 5.37 | 4.43 | 0.9968 | 10.968 | 0.0 |
| `ensemble` | Stacked Ensemble (SARIMA + HW + AR12) | 1.29% | 1.3% | 8.59 | 6.85 | 0.9917 | 33.998 | 0.0 |
| `holt_winters` | Holt-Winters Triple Exp. Smoothing | 1.92% | 1.91% | 12.96 | 10.21 | 0.9812 | 41.488 | 0.0 |
| `ar12` | Autoregressive AR(12) (Ridge OLS) | 2.44% | 2.48% | 15.05 | 12.99 | 0.9747 | 81.191 | 0.0 |
| `arma66` | ARMA(6,6) Box-Jenkins | 2.45% | 2.48% | 14.94 | 13.02 | 0.975 | 89.581 | 0.0 |
| `rf_ml` | Non-Linear Lag-Vector Kernel / RF | 4.23% | 4.44% | 29.1 | 22.53 | 0.9053 | 86.486 | 0.0 |
| `snaive` | Seasonal Naive Baseline (Lag 12) | 4.87% | 4.96% | 30.79 | 25.91 | 0.8939 | 79.524 | 0.0 |
| `arima212` | ARIMA(2,1,2) Non-Seasonal | 6.64% | 6.37% | 46.75 | 35.35 | 0.7556 | 37.287 | 0.0 |
| `lstm` | Recurrent Sequence Network (LSTM) | 13.02% | 13.66% | 78.97 | 69.33 | 0.3025 | 53.131 | 0.0 |

## 3. 90-Day Macro Forecast with 80% & 95% Prediction Intervals

| Horizon | Model | Point Forecast | 80% PI [Low, High] | 95% PI [Low, High] |
| :--- | :--- | ---: | :--- | :--- |
| +30d | `sarima` | 660.25 | [654.05, 666.45] | [650.75, 669.75] |
| +60d | `sarima` | 641.55 | [629.14, 653.95] | [622.55, 660.55] |
| +90d | `sarima` | 650.2 | [631.59, 668.81] | [621.7, 678.7] |

## 4. Top-Down Hub & BOM Disaggregation (+90d Horizon)

| Hub | Name | Primary BOM Allocation | Share (%) | Allocated Index |
| :--- | :--- | :--- | ---: | ---: |
| `SZX` | Shenzhen Hub | Toray T700 Carbon Airframes | 34.0% | 221.07 |
| `RMQ` | Taichung Hub | CNC Aluminum & Gimbal Assemblies | 24.0% | 156.05 |
| `LAX` | Torrance Hub | STM32H7 Flight Controllers & Avionics | 18.0% | 117.04 |
| `FDH` | Lake Constance Hub | Brushless Propulsion & Telemetry | 14.0% | 91.03 |
| `MXL` | Mexicali Hub | Wiring Harnesses & LiPo Packs | 10.0% | 65.01 |

## 5. Automated SRS Acceptance Criteria Verification

| ID | Condition | Status | Evidence |
| :--- | :--- | :---: | :--- |
| `AC-01` | Dataset ingestion & SHA-256 provenance recorded | **PASS** | 240 monthly observations |
| `AC-02` | Duplicate dates, missing values, and negative counts validated | **PASS** | 4 DQ checks passed |
| `AC-03` | Missing values distinguished from zeros & validated on holdout | **PASS** | Max holdout seasonal imputation error = 5.92% |
| `AC-04` | Variance stabilization (Box-Cox lambda=0.148) & stationary ADF | **PASS** | ADF t=-17.666, p=0.0003 |
| `AC-05` | 9 statistical, ML & deep learning models evaluated without leakage | **PASS** | Max leakage diff = 0.0 |
| `AC-06` | Primary WAPE accuracy < 5.0% on 4-fold rolling-origin CV | **PASS** | Best (sarima): WAPE=0.83%, sMAPE=0.85% |
| `AC-07` | Strict 80% & 95% Prediction Interval monotonicity verified | **PASS** | 3 horizon forecasts with nested PIs |
| `AC-08` | Top-down Hub & BOM disaggregation reconciles to macro forecast | **PASS** | Max reconciliation diff = 0.000000 |
| `AC-09` | SQLite, CSV, JSON, Markdown & HTML dashboard artifacts generated | **PASS** | outputs/tsaf_procurement.db + CSVs + dashboard.html |
| `AC-10` | Residual white-noise Ljung-Box diagnostic passed | **PASS** | Q=10.968 < 15.507 critical |