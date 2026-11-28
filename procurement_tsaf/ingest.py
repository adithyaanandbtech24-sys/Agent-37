"""Stage 1: Historical Dataset Ingestion & Cryptographic Source Provenance."""
from __future__ import annotations
import csv
import hashlib
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
import numpy as np


@dataclass
class IngestedDataset:
    dates: list[str]
    splits: list[str]
    series: dict[str, np.ndarray]
    sha256: str
    row_count: int
    provenance: list[dict]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ingest_dataset(csv_path: Path) -> IngestedDataset:
    """Load procurement CSV dataset, validate headers, and record SHA-256 provenance."""
    if not csv_path.exists():
        raise FileNotFoundError(f"Dataset not found: {csv_path}")

    file_hash = sha256_file(csv_path)
    dates: list[str] = []
    splits: list[str] = []
    cargo: list[float] = []
    bom: list[float] = []
    spend: list[float] = []
    lead: list[float] = []

    with csv_path.open("r", newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        required = {"Date", "Split", "Air_Cargo_Index", "BOM_Component_Volume_x100", "Landed_Procurement_Spend_kUSD"}
        if not reader.fieldnames or not required.issubset(set(reader.fieldnames)):
            raise ValueError(f"CSV missing required columns: {required - set(reader.fieldnames or [])}")

        for row in reader:
            dates.append(row["Date"].strip())
            splits.append(row["Split"].strip())
            cargo.append(_parse_float(row.get("Air_Cargo_Index", "")))
            bom.append(_parse_float(row.get("BOM_Component_Volume_x100", "")))
            spend.append(_parse_float(row.get("Landed_Procurement_Spend_kUSD", "")))
            lead.append(_parse_float(row.get("Lead_Time_Days", "18.0")))

    provenance = [
        {
            "source_id": "PROC_TSAF_01",
            "file_name": csv_path.name,
            "ingested_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "rows": len(dates),
            "date_start": dates[0] if dates else "",
            "date_end": dates[-1] if dates else "",
            "sha256": file_hash,
            "licence": "Academic / Supply Chain Telemetry",
        }
    ]

    return IngestedDataset(
        dates=dates,
        splits=splits,
        series={
            "Air_Cargo_Index": np.array(cargo, dtype=float),
            "BOM_Component_Volume_x100": np.array(bom, dtype=float),
            "Landed_Procurement_Spend_kUSD": np.array(spend, dtype=float),
            "Lead_Time_Days": np.array(lead, dtype=float),
        },
        sha256=file_hash,
        row_count=len(dates),
        provenance=provenance,
    )


def _parse_float(val: str) -> float:
    val = val.strip()
    if val == "" or val.lower() in {"nan", "null", "none"}:
        return float("nan")
    return float(val)
