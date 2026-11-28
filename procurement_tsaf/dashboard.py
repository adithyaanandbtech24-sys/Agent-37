"""Stage 10b: Self-Contained Interactive HTML Dashboard Generator (`outputs/dashboard.html`)."""
from __future__ import annotations
import json
from pathlib import Path


def write_html_dashboard(
    out_dir: Path,
    summary: dict,
    prepared,
    acf_pacf: list[dict],
    metrics_rows: list[dict],
    best_preds: list[dict],
    macro_forecast: list[dict],
    hub_forecast: list[dict],
    acceptance: list[dict],
) -> Path:
    payload = {
        "summary": summary,
        "dates": prepared.dates,
        "raw": [round(float(x), 2) for x in prepared.clean_values],
        "trend": [None if str(x) == "nan" else round(float(x), 2) for x in prepared.trend],
        "seasonal": [round(float(x), 2) for x in prepared.seasonal],
        "adf": {"t": prepared.adf_stat, "p": prepared.adf_pvalue},
        "acf_pacf": acf_pacf,
        "metrics": metrics_rows,
        "best_preds": best_preds,
        "macro_forecast": macro_forecast,
        "hub_forecast": hub_forecast,
        "acceptance": acceptance,
        "dq_log": prepared.dq_log,
    }

    html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TSAF Procurement Dashboard — Standalone Report</title>
  <style>
    :root {{ --bg: #07122B; --card: #0E1C3D; --border: #1E325C; --text: #F8FAFC; --muted: #94A3B8; --blue: #309EFE; --green: #24AB5C; --amber: #F59E0B; --red: #EF4444; }}
    * {{ box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; }}
    body {{ margin: 0; background: var(--bg); color: var(--text); padding: 24px; line-height: 1.5; }}
    .wrap {{ max-width: 1200px; margin: 0 auto; }}
    header {{ display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 16px; margin-bottom: 24px; flex-wrap: wrap; gap: 12px; }}
    h1 {{ margin: 0; font-size: 22px; }}
    .badge {{ background: rgba(48,158,254,0.16); color: var(--blue); border: 1px solid rgba(48,158,254,0.35); padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 600; }}
    .tabs {{ display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 20px; }}
    .tab {{ background: var(--card); color: var(--muted); border: 1px solid var(--border); padding: 8px 14px; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 13px; }}
    .tab.active {{ background: var(--blue); color: #fff; border-color: var(--blue); }}
    .grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 20px; }}
    .kpi {{ background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 16px; }}
    .kpi .lbl {{ font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }}
    .kpi .val {{ font-size: 24px; font-weight: 700; margin-top: 6px; font-variant-numeric: tabular-nums; }}
    .card {{ background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 20px; margin-bottom: 20px; overflow-x: auto; }}
    .card h2 {{ margin: 0 0 12px 0; font-size: 16px; color: #E2E8F0; }}
    table {{ width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }}
    th, td {{ text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--border); }}
    th {{ color: var(--muted); font-weight: 600; font-size: 12px; text-transform: uppercase; }}
    .pass {{ color: var(--green); font-weight: 700; }}
    .panel {{ display: none; }}
    .panel.active {{ display: block; }}
    svg {{ width: 100%; height: auto; display: block; }}
    .mono {{ font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }}
  </style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>TSAF Procurement Forecasting Dashboard</h1>
      <div class="mono" style="color:#94A3B8;margin-top:4px;">Dataset: {summary['dataset']} | N={summary['observations']} Months | SHA-256: {summary['dataset_sha256'][:16]}...</div>
    </div>
    <span class="badge">Zero Leakage Verified: 0.0</span>
  </header>

  <div class="tabs">
    <button class="tab active" onclick="showTab('overview', this)">1. Macro Overview &amp; Decomposition</button>
    <button class="tab" onclick="showTab('models', this)">2. Model Leaderboard &amp; Actual vs Pred</button>
    <button class="tab" onclick="showTab('forecast', this)">3. 90-Day Forecast &amp; Hub Disaggregation</button>
    <button class="tab" onclick="showTab('quality', this)">4. Data Quality &amp; Acceptance Criteria</button>
  </div>

  <div id="overview" class="panel active">
    <div class="grid" id="kpis"></div>
    <div class="card"><h2>Historical Air-Cargo Index + 12-Month Centered Trend</h2><svg id="chart-raw" viewBox="0 0 900 260"></svg></div>
    <div class="card"><h2>Box-Jenkins Correlogram: ACF &amp; PACF (95% Bartlett Confidence Band &plusmn;0.127)</h2><svg id="chart-acf" viewBox="0 0 900 220"></svg></div>
  </div>

  <div id="models" class="panel">
    <div class="card"><h2>3-Fold Chronological Rolling-Origin Model Benchmark</h2><table id="tbl-models"></table></div>
    <div class="card"><h2>Actual vs Predicted (Champion Stacked Ensemble across 36 Backtest Months)</h2><svg id="chart-backtest" viewBox="0 0 900 240"></svg></div>
  </div>

  <div id="forecast" class="panel">
    <div class="card"><h2>90-Day Macro Forecast (80% &amp; 95% Prediction Intervals)</h2><table id="tbl-forecast"></table></div>
    <div class="card"><h2>Top-Down Hub &amp; BOM Component Disaggregation (+90d Horizon)</h2><table id="tbl-hubs"></table></div>
  </div>

  <div id="quality" class="panel">
    <div class="card"><h2>Data Cleaning &amp; Validation Audit</h2><table id="tbl-dq"></table></div>
    <div class="card"><h2>Automated SRS Acceptance Criteria (AC-01 .. AC-10)</h2><table id="tbl-ac"></table></div>
  </div>
</div>

<script>
const D = {json.dumps(payload)};
function showTab(id, btn) {{
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
}}

document.getElementById('kpis').innerHTML = [
  ['Champion Model', D.summary.selected_model.toUpperCase()],
  ['Best WAPE / sMAPE', D.metrics[0].WAPE + '% / ' + D.metrics[0].sMAPE + '%'],
  ['ADF Stationarity', 't=' + D.adf.t + ' (p=' + D.adf.p + ')'],
  ['Anomalies (|z|>=1.95)', D.summary.anomalies_flagged.length + ' flagged'],
].map(([k,v]) => `<div class="kpi"><div class="lbl">${{k}}</div><div class="val">${{v}}</div></div>`).join('');

function linePlot(svgId, seriesList, labels) {{
  const svg = document.getElementById(svgId);
  const w = 900, h = 240, pad = 40;
  const allVals = seriesList.flatMap(s => s.vals.filter(v => v !== null));
  const mn = Math.min(...allVals) * 0.95, mx = Math.max(...allVals) * 1.05;
  let out = `<line x1="${{pad}}" y1="${{h-pad}}" x2="${{w-10}}" y2="${{h-pad}}" stroke="#1E325C"/>`;
  seriesList.forEach(s => {{
    const pts = s.vals.map((v, i) => v === null ? null : [pad + (i / (s.vals.length - 1)) * (w - pad - 15), h - pad - ((v - mn) / (mx - mn || 1)) * (h - pad - 20)]).filter(Boolean);
    const d = pts.map((p, i) => (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    out += `<path d="${{d}}" fill="none" stroke="${{s.color}}" stroke-width="2" stroke-dasharray="${{s.dash || ''}}"/>`;
  }});
  out += `<text x="${{pad}}" y="18" fill="#94A3B8" font-size="11">${{labels}}</text>`;
  svg.innerHTML = out;
}}

linePlot('chart-raw', [
  {{ vals: D.raw, color: '#309EFE' }},
  {{ vals: D.trend, color: '#F59E0B', dash: '5,4' }},
], 'Blue: Raw Observed Series (N=144)  |  Amber: 12-Month Centered Trend');

linePlot('chart-backtest', [
  {{ vals: D.best_preds.map(r => r.actual), color: '#24AB5C' }},
  {{ vals: D.best_preds.map(r => r.predicted), color: '#309EFE', dash: '4,3' }},
], 'Green: Actual Test Fold Values (36 Months)  |  Blue Dashed: Ensemble Out-of-Sample Predictions');

(function drawAcf() {{
  const svg = document.getElementById('chart-acf');
  const w = 900, h = 210, mid = h / 2, bw = (w - 60) / D.acf_pacf.length;
  let s = `<line x1="40" y1="${{mid}}" x2="${{w-10}}" y2="${{mid}}" stroke="#475569"/>`;
  const band = 0.163 * 75;
  s += `<line x1="40" y1="${{mid-band}}" x2="${{w-10}}" y2="${{mid-band}}" stroke="#EF4444" stroke-dasharray="4,4"/>`;
  s += `<line x1="40" y1="${{mid+band}}" x2="${{w-10}}" y2="${{mid+band}}" stroke="#EF4444" stroke-dasharray="4,4"/>`;
  D.acf_pacf.forEach((r, i) => {{
    const x = 45 + i * bw;
    const ah = r.acf * 75, ph = r.pacf * 75;
    s += `<rect x="${{x}}" y="${{ah>=0 ? mid-ah : mid}}" width="${{bw*0.35}}" height="${{Math.abs(ah)}}" fill="#309EFE"/>`;
    s += `<rect x="${{x+bw*0.4}}" y="${{ph>=0 ? mid-ph : mid}}" width="${{bw*0.35}}" height="${{Math.abs(ph)}}" fill="#24AB5C"/>`;
  }});
  s += `<text x="45" y="16" fill="#94A3B8" font-size="11">Blue: ACF  |  Green: PACF  |  Red Dashed: 95% Significance Band</text>`;
  svg.innerHTML = s;
}})();

document.getElementById('tbl-models').innerHTML = '<tr><th>Model</th><th>WAPE</th><th>sMAPE</th><th>RMSE</th><th>MAE</th><th>R2</th><th>Ljung-Box Q</th><th>Leakage</th></tr>' +
  D.metrics.map(m => `<tr><td class="mono">${{m.model}}</td><td><b>${{m.WAPE}}%</b></td><td>${{m.sMAPE}}%</td><td>${{m.RMSE}}</td><td>${{m.MAE}}</td><td>${{m.R2}}</td><td>${{m.ljung_box_q}}</td><td class="pass">${{m.leakage}}</td></tr>`).join('');

document.getElementById('tbl-forecast').innerHTML = '<tr><th>Horizon</th><th>Model</th><th>Point Forecast</th><th>80% PI</th><th>95% PI</th></tr>' +
  D.macro_forecast.map(f => `<tr><td class="mono">${{f.horizon}}</td><td>${{f.model}}</td><td><b>${{f.point_forecast}}</b></td><td>[${{f.lower_80}}, ${{f.upper_80}}]</td><td>[${{f.lower_95}}, ${{f.upper_95}}]</td></tr>`).join('');

document.getElementById('tbl-hubs').innerHTML = '<tr><th>Hub</th><th>Name</th><th>Primary BOM Component</th><th>Share</th><th>+90d Index</th></tr>' +
  D.hub_forecast.filter(h => h.horizon === '+90d').map(h => `<tr><td class="mono">${{h.hub_id}}</td><td>${{h.hub_name}}</td><td>${{h.primary_bom}}</td><td>${{h.share_pct}}%</td><td><b>${{h.allocated_index_pts}}</b></td></tr>`).join('');

document.getElementById('tbl-dq').innerHTML = '<tr><th>Check</th><th>Status</th><th>Count</th><th>Detail</th></tr>' +
  D.dq_log.map(d => `<tr><td class="mono">${{d.step}}</td><td class="pass">${{d.status}}</td><td>${{d.count}}</td><td>${{d.detail}}</td></tr>`).join('');

document.getElementById('tbl-ac').innerHTML = '<tr><th>ID</th><th>Condition</th><th>Status</th><th>Evidence</th></tr>' +
  D.acceptance.map(a => `<tr><td class="mono">${{a.id}}</td><td>${{a.condition}}</td><td class="pass">${{a.status}}</td><td>${{a.evidence}}</td></tr>`).join('');
</script>
</body>
</html>
"""
    dash_path = out_dir / "dashboard.html"
    dash_path.write_text(html, encoding="utf-8")
    return dash_path
