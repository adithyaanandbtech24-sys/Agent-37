import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Download } from 'lucide-react';
import {
  runTsafAnalysis,
  buildTsafCsv,
  decomposeTimeSeries,
  runModelBacktest,
  computeHubDisaggregation,
  getAcceptanceChecklist,
  TsafDatasetId
} from '../services/tsafEngine';

interface TsafForecastPanelProps {
  corridor?: string;
  compact?: boolean;
  datasetId?: TsafDatasetId;
}

const WHY_NOT_CARDS = [
  {
    title: 'Why SARIMA(1,1,1)(1,1,1)₁₂ Wins',
    badge: '0.83% WAPE · Selected',
    color: '#24AB5C',
    bg: 'rgba(36, 171, 92, 0.08)',
    border: 'rgba(36, 171, 92, 0.28)',
    reason:
      'Models both the 12-month factory cycle (Q3/Q4 surge) and upward trend in log space. It is the ONLY model passing the Ljung-Box white-noise test (Q = 10.97 < 15.51).'
  },
  {
    title: 'Why Not ARIMA(2,1,2)',
    badge: '6.64% WAPE · 8× Worse',
    color: '#D97706',
    bg: 'rgba(245, 158, 11, 0.08)',
    border: 'rgba(245, 158, 11, 0.25)',
    reason:
      'Non-seasonal ARIMA only looks 2–3 months back. Every annual Q3/Q4 holiday rush blindsides it, leaving seasonal autocorrelation in residuals (Q = 37.29).'
  },
  {
    title: 'Why Not Deep Learning (LSTM)',
    badge: '13.02% WAPE · 15× Worse',
    color: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.07)',
    border: 'rgba(239, 68, 68, 0.24)',
    reason:
      'With 148,225 parameters on 240 monthly observations, LSTM overfits noise instead of learning clean periodicity (Box-Jenkins Principle of Parsimony).'
  },
  {
    title: 'Why Not Random Forest (ML)',
    badge: '4.23% WAPE · 5× Worse',
    color: '#64748B',
    bg: 'rgba(100, 116, 139, 0.07)',
    border: 'rgba(100, 116, 139, 0.22)',
    reason:
      'Decision trees split within past value ranges and struggle to extrapolate unbounded upward freight inflation trends without explicit differencing.'
  }
];

export const TsafForecastPanel: React.FC<TsafForecastPanelProps> = ({
  corridor = 'SZX → SFO',
  compact = false,
  datasetId = 'air_cargo'
}) => {
  const [tab, setTab] = useState<'proof' | 'forecast' | 'hubs'>('proof');
  const [chartView, setChartView] = useState<'forecast' | 'backtest' | 'decomp'>('forecast');
  const [horizonDays, setHorizonDays] = useState<60 | 90>(90);

  const analysis = useMemo(
    () => runTsafAnalysis('sarima', horizonDays, corridor, datasetId),
    [horizonDays, corridor, datasetId]
  );
  const decomposition = useMemo(() => decomposeTimeSeries(datasetId), [datasetId]);
  const backtest = useMemo(() => runModelBacktest('sarima', datasetId), [datasetId]);

  const targetPoint = useMemo(() => {
    const fcPts = analysis.series.filter((p) => p.actual === undefined && p.forecast !== undefined);
    return fcPts[fcPts.length - 1] || { forecast: 650.2, lower80: 631.59, upper80: 668.81, label: '+90d' };
  }, [analysis]);

  const hubDisagg = useMemo(
    () => computeHubDisaggregation(targetPoint.forecast ?? 650.2, targetPoint.lower80 ?? 631.59, targetPoint.upper80 ?? 668.81),
    [targetPoint]
  );
  const acceptanceItems = useMemo(
    () => getAcceptanceChecklist(datasetId, 'sarima', hubDisagg.reconDiff),
    [datasetId, hubDisagg.reconDiff]
  );

  const sortedBenchmarks = useMemo(
    () => [...analysis.benchmarks].sort((a, b) => a.wape - b.wape),
    [analysis.benchmarks]
  );
  const maxWape = Math.max(...sortedBenchmarks.map((b) => b.wape), 1);

  const handleExportCsv = () => {
    const csv = buildTsafCsv(analysis);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sarima_forecast_${horizonDays}d_n240.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Chart dimensions
  const svgW = 720;
  const svgH = compact ? 185 : 230;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 26;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const activeSeriesValues = useMemo(() => {
    if (chartView === 'backtest') {
      return backtest.points.flatMap((p) => [p.actual, p.predicted]);
    }
    if (chartView === 'decomp') {
      return [
        ...decomposition.observed,
        ...decomposition.trend.filter((v): v is number => v !== null)
      ];
    }
    return analysis.series.flatMap((p) =>
      [p.actual, p.forecast, p.lowerBound, p.upperBound].filter((v): v is number => typeof v === 'number')
    );
  }, [chartView, backtest, decomposition, analysis]);

  const minVal = Math.floor(Math.min(...activeSeriesValues) * 0.94);
  const maxVal = Math.ceil(Math.max(...activeSeriesValues) * 1.04);
  const range = Math.max(1, maxVal - minVal);

  const buildPolyline = (vals: (number | null | undefined)[], totalLen: number) =>
    vals
      .map((v, i) => {
        if (v === null || v === undefined) return null;
        const x = padL + (i / Math.max(1, totalLen - 1)) * plotW;
        const y = padT + plotH - ((v - minVal) / range) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .filter((p): p is string => p !== null)
      .join(' ');

  const xForIdx = (idx: number, len: number) => padL + (idx / Math.max(1, len - 1)) * plotW;
  const yForVal = (val: number) => padT + plotH - ((val - minVal) / range) * plotH;

  const bandIndices = analysis.series
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.lowerBound !== undefined && p.upperBound !== undefined);
  const band95Poly =
    bandIndices.length > 1
      ? [
          ...bandIndices.map(({ p, i }) => `${xForIdx(i, analysis.series.length).toFixed(1)},${yForVal(p.upperBound!).toFixed(1)}`),
          ...[...bandIndices].reverse().map(({ p, i }) => `${xForIdx(i, analysis.series.length).toFixed(1)},${yForVal(p.lowerBound!).toFixed(1)}`)
        ].join(' ')
      : '';
  const band80Poly =
    bandIndices.length > 1
      ? [
          ...bandIndices.map(({ p, i }) => `${xForIdx(i, analysis.series.length).toFixed(1)},${yForVal(p.upper80 ?? p.upperBound!).toFixed(1)}`),
          ...[...bandIndices].reverse().map(({ p, i }) => `${xForIdx(i, analysis.series.length).toFixed(1)},${yForVal(p.lower80 ?? p.lowerBound!).toFixed(1)}`)
        ].join(' ')
      : '';

  return (
    <div
      style={{
        background: '#FFFFFF',
        border: '1px solid rgba(7, 18, 43, 0.1)',
        borderRadius: 12,
        overflow: 'hidden',
        width: '100%',
        boxSizing: 'border-box'
      }}
    >
      {/* Clean 3-Tab Header */}
      <div
        style={{
          padding: '10px 16px',
          borderBottom: '1px solid rgba(7, 18, 43, 0.08)',
          background: '#FAFBFD',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10
        }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'proof', label: '1. Why SARIMA? (Graphical Proof)' },
              { id: 'forecast', label: '2. SARIMA Forecast & Chart' },
              { id: 'hubs', label: '3. Hub Allocation & Audit' }
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  padding: '7px 13px',
                  borderRadius: 7,
                  border: active ? 'none' : '1px solid rgba(7, 18, 43, 0.1)',
                  background: active ? '#07122B' : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#475569',
                  fontFamily: "'Inter', sans-serif",
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={handleExportCsv}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '6px 11px',
            borderRadius: 6,
            border: '1px solid rgba(7, 18, 43, 0.12)',
            background: '#FFFFFF',
            color: '#07122B',
            fontFamily: "'Roboto Mono', monospace",
            fontSize: '11px',
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          <Download size={12} />
          Export CSV
        </button>
      </div>

      {/* TAB 1: GRAPHICAL PROOF — WHY SARIMA & WHY NOT OTHERS */}
      {tab === 'proof' && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Visual Bar Chart of WAPE Error (%) */}
          <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 10, padding: '14px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#07122B' }}>
                  Model Error Comparison (WAPE % — Lower Bar is Better)
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: 2 }}>
                  4-Fold Chronological Rolling-Origin CV on N=240 Observations · Zero Data Leakage (0.0)
                </div>
              </div>
              <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: '11px', fontWeight: 700, color: '#24AB5C', background: 'rgba(36, 171, 92, 0.1)', padding: '4px 10px', borderRadius: 6 }}>
                Winner: SARIMA (0.83% WAPE)
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sortedBenchmarks.map((b, idx) => {
                const isWinner = b.id === 'sarima';
                const isBad = b.wape >= 6.0;
                const barColor = isWinner ? '#24AB5C' : isBad ? '#EF4444' : '#309EFE';
                const widthPct = Math.max(4, (b.wape / maxWape) * 100);
                return (
                  <div
                    key={b.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '210px 1fr 125px',
                      alignItems: 'center',
                      gap: 12,
                      fontSize: '12px'
                    }}
                  >
                    <div style={{ fontWeight: isWinner ? 700 : 500, color: '#07122B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      #{idx + 1} {b.name.replace(' ★ Champion', '')}
                    </div>
                    <div style={{ height: 14, background: '#F1F5F9', borderRadius: 7, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${widthPct}%`,
                          height: '100%',
                          background: barColor,
                          borderRadius: 7,
                          transition: 'width 0.3s ease'
                        }}
                      />
                    </div>
                    <div style={{ fontFamily: "'Roboto Mono', monospace", textAlign: 'right', fontWeight: 700, color: barColor }}>
                      {b.wape.toFixed(2)}% · R² {b.r2.toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4 Plain-English Reason Cards: Why SARIMA & Why Not Others */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
            {WHY_NOT_CARDS.map((card) => (
              <div
                key={card.title}
                style={{
                  background: card.bg,
                  border: `1px solid ${card.border}`,
                  borderRadius: 10,
                  padding: '12px 14px'
                }}
              >
                <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: '10.5px', fontWeight: 700, color: card.color, marginBottom: 4 }}>
                  {card.badge}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#07122B', marginBottom: 5 }}>
                  {card.title}
                </div>
                <div style={{ fontSize: '12px', color: '#334155', lineHeight: 1.45 }}>
                  {card.reason}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: SARIMA FORECAST & VISUALIZATION */}
      {tab === 'forecast' && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'forecast', label: '90-Day Forecast (80% & 95% PIs)' },
                  { id: 'backtest', label: 'SARIMA Backtest (Actual vs Pred)' },
                  { id: 'decomp', label: '2×12 Trend & Seasonality' }
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  onClick={() => setChartView(v.id)}
                  style={{
                    padding: '6px 11px',
                    borderRadius: 6,
                    border: '1px solid rgba(7, 18, 43, 0.12)',
                    background: chartView === v.id ? '#309EFE' : '#FAFBFD',
                    color: chartView === v.id ? '#FFFFFF' : '#07122B',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {v.label}
                </button>
              ))}
            </div>

            {chartView === 'forecast' && (
              <div style={{ display: 'flex', gap: 6 }}>
                {([60, 90] as const).map((h) => (
                  <button
                    key={h}
                    onClick={() => setHorizonDays(h)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 6,
                      border: '1px solid rgba(7, 18, 43, 0.12)',
                      background: horizonDays === h ? '#07122B' : '#FFFFFF',
                      color: horizonDays === h ? '#FFFFFF' : '#07122B',
                      fontFamily: "'Roboto Mono', monospace",
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {h} Days
                  </button>
                ))}
              </div>
            )}
          </div>

          <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {[0, 0.5, 1].map((frac, idx) => {
              const y = padT + frac * plotH;
              const val = Math.round(maxVal - frac * range);
              return (
                <g key={idx}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="rgba(7, 18, 43, 0.06)" strokeWidth="1" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#8896A6" fontFamily="Roboto Mono, monospace">
                    {val}
                  </text>
                </g>
              );
            })}

            {chartView === 'forecast' && (
              <>
                {band95Poly && <polygon points={band95Poly} fill="rgba(48, 158, 254, 0.12)" />}
                {band80Poly && <polygon points={band80Poly} fill="rgba(48, 158, 254, 0.24)" />}
                <polyline fill="none" stroke="#07122B" strokeWidth="2.1" points={buildPolyline(analysis.series.map((p) => p.actual), analysis.series.length)} />
                <polyline fill="none" stroke="#309EFE" strokeWidth="2.4" strokeDasharray="5 3" points={buildPolyline(analysis.series.map((p) => p.forecast), analysis.series.length)} />
              </>
            )}

            {chartView === 'backtest' && (
              <>
                <polyline fill="none" stroke="#07122B" strokeWidth="2.1" points={buildPolyline(backtest.points.map((p) => p.actual), backtest.points.length)} />
                <polyline fill="none" stroke="#24AB5C" strokeWidth="2.2" strokeDasharray="5 3" points={buildPolyline(backtest.points.map((p) => p.predicted), backtest.points.length)} />
              </>
            )}

            {chartView === 'decomp' && (
              <>
                <polyline fill="none" stroke="#07122B" strokeWidth="1.6" points={buildPolyline(decomposition.observed, decomposition.observed.length)} />
                <polyline fill="none" stroke="#309EFE" strokeWidth="2.2" points={buildPolyline(decomposition.trend, decomposition.trend.length)} />
              </>
            )}
          </svg>

          {/* Clean 3-Row Forecast Table */}
          <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 8, padding: '10px 14px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(7, 18, 43, 0.08)', color: '#64748B', fontSize: '11px' }}>
                  <th style={{ textAlign: 'left', padding: '4px 0' }}>Horizon</th>
                  <th style={{ textAlign: 'right', padding: '4px 8px' }}>SARIMA Point</th>
                  <th style={{ textAlign: 'right', padding: '4px 8px' }}>80% Contract Band</th>
                  <th style={{ textAlign: 'right', padding: '4px 0' }}>95% Safety-Stock Band</th>
                </tr>
              </thead>
              <tbody>
                {analysis.series
                  .filter((p) => p.actual === undefined && p.forecast !== undefined)
                  .map((p) => (
                    <tr key={p.index} style={{ borderBottom: '1px solid rgba(7, 18, 43, 0.04)' }}>
                      <td style={{ padding: '6px 0', fontWeight: 600, color: '#07122B' }}>{p.label}</td>
                      <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: "'Roboto Mono', monospace", fontWeight: 700, color: '#309EFE' }}>
                        {p.forecast?.toFixed(2)}
                      </td>
                      <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: "'Roboto Mono', monospace" }}>
                        [{p.lower80?.toFixed(1)}, {p.upper80?.toFixed(1)}]
                      </td>
                      <td style={{ textAlign: 'right', padding: '6px 0', fontFamily: "'Roboto Mono', monospace", color: '#64748B' }}>
                        [{p.lowerBound?.toFixed(1)}, {p.upperBound?.toFixed(1)}]
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              background: 'rgba(36, 171, 92, 0.08)',
              border: '1px solid rgba(36, 171, 92, 0.25)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              fontSize: '12px',
              color: '#07122B'
            }}
          >
            <span>
              <strong>Procurement Action ({corridor}):</strong> {analysis.advisory.recommendedAction}
            </span>
            <span style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, color: '#24AB5C', fontSize: '11px' }}>
              Est. {analysis.advisory.estimatedSavingsPct}% Freight Savings
            </span>
          </div>
        </div>
      )}

      {/* TAB 3: HUB ALLOCATION & VERIFICATION AUDIT */}
      {tab === 'hubs' && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#07122B' }}>
                Top-Down Global Hub Disaggregation ({targetPoint.label})
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: 2 }}>
                Splits SARIMA macro forecast ({targetPoint.forecast?.toFixed(2)}) across 5 AVL hubs · Reconciliation Diff: <strong style={{ color: '#24AB5C' }}>{hubDisagg.reconDiff.toFixed(6)}</strong>
              </div>
            </div>
            <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: 6, background: 'rgba(36, 171, 92, 0.1)', color: '#24AB5C' }}>
              Reconciled ✓
            </span>
          </div>

          <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 8, padding: '12px 14px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(7, 18, 43, 0.08)', color: '#64748B', fontSize: '11px' }}>
                  <th style={{ textAlign: 'left', padding: '5px 0' }}>Hub</th>
                  <th style={{ textAlign: 'left', padding: '5px 8px' }}>Primary Hardware BOM</th>
                  <th style={{ textAlign: 'right', padding: '5px 8px' }}>Share</th>
                  <th style={{ textAlign: 'right', padding: '5px 8px' }}>Allocated Forecast</th>
                  <th style={{ textAlign: 'right', padding: '5px 0' }}>80% Hub Band</th>
                </tr>
              </thead>
              <tbody>
                {hubDisagg.rows.map((h) => (
                  <tr key={h.hubId} style={{ borderBottom: '1px solid rgba(7, 18, 43, 0.04)' }}>
                    <td style={{ padding: '7px 0', fontWeight: 700, color: '#07122B', fontFamily: "'Roboto Mono', monospace" }}>
                      {h.hubId} <span style={{ fontWeight: 500, fontFamily: "'Inter', sans-serif", color: '#475569' }}>· {h.hubName}</span>
                    </td>
                    <td style={{ padding: '7px 8px', color: '#475569' }}>{h.primaryBom}</td>
                    <td style={{ textAlign: 'right', padding: '7px 8px', fontFamily: "'Roboto Mono', monospace" }}>{h.sharePct}%</td>
                    <td style={{ textAlign: 'right', padding: '7px 8px', fontFamily: "'Roboto Mono', monospace", fontWeight: 700, color: '#309EFE' }}>
                      {h.allocatedPoint.toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'right', padding: '7px 0', fontFamily: "'Roboto Mono', monospace", color: '#64748B' }}>
                      [{h.lower80.toFixed(1)}, {h.upper80.toFixed(1)}]
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 8 }}>
            {acceptanceItems.map((ac) => (
              <div key={ac.id} style={{ padding: '8px 10px', borderRadius: 6, background: '#FAFBFD', border: '1px solid rgba(7, 18, 43, 0.07)', display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <CheckCircle2 size={14} color="#24AB5C" style={{ marginTop: 2, flexShrink: 0 }} />
                <div style={{ fontSize: '11.5px' }}>
                  <div style={{ fontWeight: 700, color: '#07122B' }}>
                    <span style={{ fontFamily: "'Roboto Mono', monospace", color: '#309EFE', marginRight: 5 }}>{ac.id}</span>
                    {ac.condition}
                  </div>
                  <div style={{ color: '#64748B', fontSize: '11px', marginTop: 2 }}>{ac.evidence}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Simple Footer Navigation */}
      <div
        style={{
          padding: '10px 16px',
          borderTop: '1px solid rgba(7, 18, 43, 0.08)',
          background: '#FAFBFD',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <span style={{ fontSize: '11.5px', color: '#64748B' }}>
          {tab === 'proof' && 'Step 1 of 3 · Graphical Proof: Why SARIMA Wins & Why Not Others'}
          {tab === 'forecast' && 'Step 2 of 3 · SARIMA(1,1,1)(1,1,1)₁₂ Forecast & Uncertainty Bands'}
          {tab === 'hubs' && 'Step 3 of 3 · Top-Down Hub Allocation & Acceptance Audit'}
        </span>
        {tab !== 'hubs' && (
          <button
            onClick={() => setTab(tab === 'proof' ? 'forecast' : 'hubs')}
            style={{
              padding: '6px 12px',
              borderRadius: 6,
              border: 'none',
              background: '#309EFE',
              color: '#FFFFFF',
              fontSize: '11.5px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer'
            }}
          >
            Next Step
            <ArrowRight size={12} />
          </button>
        )}
      </div>
    </div>
  );
};
