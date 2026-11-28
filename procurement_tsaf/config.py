"""Central configuration for the TSAF Procurement Forecasting pipeline."""
from __future__ import annotations
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_CSV = ROOT / "tsaf_procurement_dataset.csv"
OUT_DIR = ROOT / "outputs"
DB_PATH = OUT_DIR / "tsaf_procurement.db"

CONFIG = {
    "dataset_name": "tsaf_procurement_dataset.csv",
    "target_series": {
        "Air_Cargo_Index": "Macro Air-Cargo Spot Rate Index (Points)",
        "BOM_Component_Volume_x100": "BOM Component Demand Volume (x100 Units)",
        "Landed_Procurement_Spend_kUSD": "Landed Hardware Procurement Spend ($k USD)",
        "Lead_Time_Days": "Average Supplier Lead Time (Days)",
    },
    "boxcox_lambda": 0.148,
    "seasonal_period": 12,
    "rolling_origins": [180, 192, 204, 216],  # 4 chronological 12-month backtest folds (2022-2025)
    "backtest_horizon": 12,
    "forecast_horizons_days": [30, 60, 90],
    "anomaly_z_threshold": 1.95,
    "z_80": 1.2816,
    "z_95": 1.9600,
    "hubs": [
        {"hub_id": "SZX", "name": "Shenzhen Hub", "share": 0.34, "primary_bom": "Toray T700 Carbon Airframes"},
        {"hub_id": "RMQ", "name": "Taichung Hub", "share": 0.24, "primary_bom": "CNC Aluminum & Gimbal Assemblies"},
        {"hub_id": "LAX", "name": "Torrance Hub", "share": 0.18, "primary_bom": "STM32H7 Flight Controllers & Avionics"},
        {"hub_id": "FDH", "name": "Lake Constance Hub", "share": 0.14, "primary_bom": "Brushless Propulsion & Telemetry"},
        {"hub_id": "MXL", "name": "Mexicali Hub", "share": 0.10, "primary_bom": "Wiring Harnesses & LiPo Packs"},
    ],
}
