"""Unit tests for validation, missing-data masking, Box-Cox inversion, zero-leakage, ACF/PACF, and top-down hub reconciliation."""
from __future__ import annotations
import math
import unittest
import numpy as np

from procurement_tsaf.config import CONFIG, DATA_CSV
from procurement_tsaf.etl import (
    STATUS_IMPUTED,
    STATUS_OBSERVED,
    boxcox,
    decompose_series,
    impute_missing_seasonal,
    inv_boxcox,
    prepare_series,
    validate_and_clean,
)
from procurement_tsaf.evaluate import check_acceptance_criteria, compute_metrics, evaluate_models
from procurement_tsaf.forecast import generate_forecasts
from procurement_tsaf.ingest import ingest_dataset
from procurement_tsaf.models import MODEL_METADATA, compute_acf_pacf, predict_step


class TestProcurementTsaf(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.dataset = ingest_dataset(DATA_CSV)
        cls.dates = cls.dataset.dates
        cls.y = cls.dataset.series["Air_Cargo_Index"]
        cls.prep = prepare_series(
            cls.dates,
            cls.y,
            "Air_Cargo_Index",
            lam=CONFIG["boxcox_lambda"],
            period=CONFIG["seasonal_period"],
        )

    def test_01_dataset_ingestion_and_provenance(self) -> None:
        self.assertEqual(self.dataset.row_count, 240)
        self.assertEqual(len(self.dataset.sha256), 64)
        self.assertEqual(len(self.dataset.series), 4)

    def test_02_duplicate_dates_detected(self) -> None:
        dup_dates = ["2020-01-01", "2020-01-01", "2020-02-01"]
        _, _, log = validate_and_clean(dup_dates, np.array([100.0, 105.0, 110.0]), "test")
        dup_entry = next(r for r in log if r["step"] == "duplicate_dates")
        self.assertEqual(dup_entry["status"], "WARN")
        self.assertEqual(dup_entry["count"], 1)

    def test_03_missing_and_negative_masked_not_zero_filled(self) -> None:
        arr = np.array([100.0, 110.0, -5.0, np.nan] + [120.0 + i for i in range(16)])
        dates = [f"2020-{i+1:02d}-01" for i in range(len(arr))]
        clean, status, log = validate_and_clean(dates, arr, "test")
        self.assertTrue(np.isnan(clean[2]))
        self.assertTrue(np.isnan(clean[3]))
        inv_entry = next(r for r in log if r["step"] == "invalid_values")
        self.assertEqual(inv_entry["status"], "ERROR")
        filled, filled_status, _ = impute_missing_seasonal(clean, status, period=12)
        self.assertFalse(np.isnan(filled).any())
        self.assertEqual(filled_status[2], STATUS_IMPUTED)
        self.assertEqual(filled_status[0], STATUS_OBSERVED)

    def test_04_boxcox_roundtrip_invertibility(self) -> None:
        lam = CONFIG["boxcox_lambda"]
        z = boxcox(self.y, lam)
        recovered = inv_boxcox(z, lam)
        self.assertTrue(np.allclose(self.y, recovered, rtol=1e-6))

    def test_05_stationarity_adf_verified(self) -> None:
        self.assertLess(self.prep.adf_pvalue, 0.05)
        self.assertLess(self.prep.adf_stat, -2.89)

    def test_06_decomposition_additivity(self) -> None:
        trend, seasonal, residual = decompose_series(self.y, period=12)
        valid_mask = ~np.isnan(trend)
        reconstructed = trend[valid_mask] + seasonal[valid_mask] + residual[valid_mask]
        self.assertTrue(np.allclose(self.y[valid_mask], reconstructed, atol=1e-6))

    def test_07_durbin_levinson_acf_pacf_bounds(self) -> None:
        corr = compute_acf_pacf(self.prep.second_order_diff, max_lag=18)
        self.assertEqual(len(corr), 18)
        for row in corr:
            self.assertGreaterEqual(row["acf"], -1.0)
            self.assertLessEqual(row["acf"], 1.0)
            self.assertGreaterEqual(row["pacf"], -1.0)
            self.assertLessEqual(row["pacf"], 1.0)

    def test_08_zero_leakage_across_all_nine_models(self) -> None:
        origin = CONFIG["rolling_origins"][0]
        corrupted = self.y.copy()
        corrupted[origin:] = 999999.0
        for model_id in MODEL_METADATA:
            p_clean = predict_step(self.y[:origin], model_id, step=1)
            p_corrupt = predict_step(corrupted[:origin], model_id, step=1)
            self.assertEqual(p_clean, p_corrupt, f"Leakage detected in model {model_id}")

    def test_09_metrics_computation_accuracy(self) -> None:
        m = compute_metrics(np.array([100.0, 200.0]), np.array([110.0, 190.0]))
        self.assertAlmostEqual(m["MAE"], 10.0, places=2)
        self.assertAlmostEqual(m["RMSE"], 10.0, places=2)
        self.assertAlmostEqual(m["WAPE"], round(20.0 / 300.0 * 100.0, 2), places=2)

    def test_10_forecast_intervals_and_hub_reconciliation(self) -> None:
        metrics_rows, leakage_audit, _ = evaluate_models(
            self.y, CONFIG["rolling_origins"], CONFIG["backtest_horizon"]
        )
        macro_fc, hub_fc, recon_err = generate_forecasts(self.y, metrics_rows[0]["model"], CONFIG["hubs"])
        self.assertEqual(len(macro_fc), 3)
        self.assertLess(recon_err, 1e-6)
        for row in macro_fc:
            self.assertLess(row["lower_95"], row["lower_80"])
            self.assertLess(row["lower_80"], row["point_forecast"])
            self.assertLess(row["point_forecast"], row["upper_80"])
            self.assertLess(row["upper_80"], row["upper_95"])

        ac = check_acceptance_criteria(self.prep, metrics_rows, leakage_audit, macro_fc, hub_fc, recon_err)
        self.assertTrue(all(a["status"] == "PASS" for a in ac))


if __name__ == "__main__":
    unittest.main(verbosity=2)
