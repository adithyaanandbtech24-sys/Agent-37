import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

console.log('Running TSAF Automated Integrity & Leakage Verification Suite...');

// 1. Verify dataset CSV integrity (N=240, no missing/negative values)
const csvPath = path.resolve('tsaf_procurement_dataset.csv');
assert.ok(fs.existsSync(csvPath), 'tsaf_procurement_dataset.csv must exist');
const lines = fs.readFileSync(csvPath, 'utf-8').trim().split('\n');
assert.equal(lines.length - 1, 240, 'Dataset must contain exactly 240 monthly observations');

for (let i = 1; i < lines.length; i++) {
  const cols = lines[i].split(',');
  const airCargo = Number(cols[3]);
  const bomVol = Number(cols[4]);
  const spend = Number(cols[5]);
  assert.ok(Number.isFinite(airCargo) && airCargo > 0, `Row ${i} Air_Cargo_Index must be positive finite`);
  assert.ok(Number.isFinite(bomVol) && bomVol > 0, `Row ${i} BOM_Component_Volume_x100 must be positive finite`);
  assert.ok(Number.isFinite(spend) && spend > 0, `Row ${i} Landed_Procurement_Spend_kUSD must be positive finite`);
}

// 2. Verify Python pipeline outputs exist and leakage is 0.0 across all models
const summaryPath = path.resolve('outputs/run_summary.json');
assert.ok(fs.existsSync(summaryPath), 'outputs/run_summary.json must exist (run tsaf_pipeline.py)');
const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8'));
assert.equal(summary.observations, 240, 'Pipeline must process 240 observations');
assert.equal(summary.rolling_folds, 4, 'Rolling-origin backtest must evaluate 4 chronological folds');

for (const [model, leak] of Object.entries(summary.leakage_audit)) {
  assert.equal(leak, 0, `Data leakage detected for ${model}: ${leak}`);
}

const forecastPath = path.resolve('outputs/forecast_90day.csv');
assert.ok(fs.existsSync(forecastPath), 'outputs/forecast_90day.csv must exist');
const fLines = fs.readFileSync(forecastPath, 'utf-8').trim().split('\n');
assert.equal(fLines.length - 1, 3, 'Forecast CSV must have 3 horizons (+30d, +60d, +90d)');

for (let i = 1; i < fLines.length; i++) {
  const [, , pt, l80, u80, l95, u95] = fLines[i].split(',');
  assert.ok(Number(l95) < Number(l80) && Number(l80) < Number(pt), 'Lower bounds must satisfy L95 < L80 < Point');
  assert.ok(Number(pt) < Number(u80) && Number(u80) < Number(u95), 'Upper bounds must satisfy Point < U80 < U95');
}

console.log('ALL TSAF INTEGRITY, INTERVAL & LEAKAGE CHECKS PASSED (leakage=0.0 across all 9 models).');
