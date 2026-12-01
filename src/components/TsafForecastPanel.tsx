import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Download } from 'lucide-react';
import {
  runTsafAnalysis,
  buildTsafCsv,
  decomposeTimeSeries,
  runModelBacktest,
  computeHubDisaggregation,
  getAcceptanceChecklist,
  TsafDatasetId,
  TsafModelId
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
      'Built for both 12-month factory rushes and long-term growth. Only model whose leftover errors are pure random noise (Q = 10.97 < 15.51).'
  },
  {
    title: 'Why Not ARIMA(2,1,2)',
    badge: '6.64% WAPE · 8× Worse',
    color: '#D97706',
    bg: 'rgba(245, 158, 11, 0.08)',
    border: 'rgba(245, 158, 11, 0.25)',
    reason:
      'Forgets the 12-month holiday cycle. It only looks 2–3 months back, so every annual Q3/Q4 surge surprises it.'
  },
  {
    title: 'Why Not Deep Learning (LSTM)',
    badge: '13.02% WAPE · 15× Worse',
    color: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.07)',
    border: 'rgba(239, 68, 68, 0.24)',
    reason:
      '148,225 parameters overfit 240 monthly points—memorizing random noise instead of the true seasonal rhythm.'
  },
  {
    title: 'Why Not Random Forest (ML)',
    badge: '4.23% WAPE · 5× Worse',
    color: '#64748B',
    bg: 'rgba(100, 116, 139, 0.07)',
    border: 'rgba(100, 116, 139, 0.22)',
    reason:
      'Decision trees stay trapped inside past price ceilings and struggle when freight rates climb higher than before.'
  }
];

const HUB_COLORS = ['#309EFE', '#24AB5C', '#8B5CF6', '#F59E0B', '#EC4899'];

export const TsafForecastPanel: React.FC<TsafForecastPanelProps> = ({
  corridor = 'SZX → SFO',
  compact = false,
  datasetId = 'air_cargo'
}) => {
  const [tab, setTab] = useState<'proof' | 'forecast' | 'hubs'>('proof');
  const [compareModel, setCompareModel] = useState<TsafModelId>('lstm');
  const [chartView, setChartView] = useState<'forecast' | 'backtest' | 'decomp'>('forecast');
  const [horizonDays, setHorizonDays] = useState<60 | 90>(90);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hoverHubIdx, setHoverHubIdx] = useState<number | null>(null);

  const analysis = useMemo(
    () => runTsafAnalysis('sarima', horizonDays, corridor, datasetId),
    [horizonDays, corridor, datasetId]
  );
  const decomposition = useMemo(() => decomposeTimeSeries(datasetId), [datasetId]);
  const sarimaBt = useMemo(() => runModelBacktest('sarima', datasetId), [datasetId]);
  const compareBt = useMemo(() => runModelBacktest(compareModel, datasetId), [compareModel, datasetId]);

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

  // Interactive Chart Geometry (Tab 2)
  const svgW = 740;
  const svgH = compact ? 195 : 250;
  const padL = 48;
  const padR = 18;
  const padT = 22;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const activeLen =
    chartView === 'backtest'
      ? sarimaBt.points.length
      : chartView === 'decomp'
        ? decomposition.observed.length
        : analysis.series.length;

  const activeSeriesValues = useMemo(() => {
    if (chartView === 'backtest') {
      return sarimaBt.points.flatMap((p) => [p.actual, p.predicted]);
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
  }, [chartView, sarimaBt, decomposition, analysis]);

  const minVal = Math.floor(Math.min(...activeSeriesValues) * 0.94);
  const maxVal = Math.ceil(Math.max(...activeSeriesValues) * 1.04);
  const range = Math.max(1, maxVal - minVal);

  const xForIdx = (idx: number, len = activeLen) => padL + (idx / Math.max(1, len - 1)) * plotW;
  const yForVal = (val: number) => padT + plotH - ((val - minVal) / range) * plotH;

  const buildPolyline = (vals: (number | null | undefined)[], totalLen: number) =>
    vals
      .map((v, i) => {
        if (v === null || v === undefined) return null;
        return `${xForIdx(i, totalLen).toFixed(1)},${yForVal(v).toFixed(1)}`;
      })
      .filter((p): p is string => p !== null)
      .join(' ');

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

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * svgW;
    const norm = Math.max(0, Math.min(1, (relX - padL) / plotW));
    const idx = Math.round(norm * (activeLen - 1));
    setHoverIdx(idx);
  };

  const hoveredInfo = useMemo(() => {
    if (hoverIdx === null || hoverIdx < 0 || hoverIdx >= activeLen) return null;
    if (chartView === 'forecast') {
      const p = analysis.series[hoverIdx];
      return {
        label: p.label,
        primaryLabel: p.actual !== undefined ? 'Actual' : 'SARIMA Forecast',
        primaryVal: (p.actual ?? p.forecast ?? 0).toFixed(2),
        secondary: p.lower80 !== undefined && p.actual === undefined ? `80% [${p.lower80.toFixed(1)}–${p.upper80?.toFixed(1)}]` : undefined,
        yPlot: yForVal(p.actual ?? p.forecast ?? minVal)
      };
    }
    if (chartView === 'backtest') {
      const p = sarimaBt.points[hoverIdx];
      return {
        label: p.label,
        primaryLabel: 'Actual vs SARIMA',
        primaryVal: `${p.actual.toFixed(1)} vs ${p.predicted.toFixed(1)}`,
        secondary: `Error: ${(p.actual - p.predicted).toFixed(2)}`,
        yPlot: yForVal(p.predicted)
      };
    }
    const obs = decomposition.observed[hoverIdx];
    const tr = decomposition.trend[hoverIdx];
    return {
      label: decomposition.labels[hoverIdx],
      primaryLabel: 'Observed',
      primaryVal: obs.toFixed(2),
      secondary: tr !== null ? `Trend: ${tr.toFixed(2)}` : undefined,
      yPlot: yForVal(obs)
    };
  }, [hoverIdx, activeLen, chartView, analysis, sarimaBt, decomposition, minVal]);

  // Mini Head-to-Head Showdown SVG (Tab 1)
  const showdownVals = useMemo(
    () => [
      ...sarimaBt.points.map((p) => p.actual),
      ...sarimaBt.points.map((p) => p.predicted),
      ...compareBt.points.map((p) => p.predicted)
    ],
    [sarimaBt, compareBt]
  );
  const sdMin = Math.floor(Math.min(...showdownVals) * 0.94);
  const sdMax = Math.ceil(Math.max(...showdownVals) * 1.04);
  const sdRng = Math.max(1, sdMax - sdMin);
  const sdLine = (vals: number[]) =>
    vals
      .map((v, i) => {
        const x = 14 + (i / Math.max(1, vals.length - 1)) * 412;
        const y = 12 + (116 - ((v - sdMin) / sdRng) * 102);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  // Donut Ring Geometry (Tab 3)
  const donutSegments = useMemo(() => {
    const r = 64;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    return hubDisagg.rows.map((h, i) => {
      const dash = (h.sharePct / 100) * circ;
      const seg = { ...h, color: HUB_COLORS[i % HUB_COLORS.length], dash, offset, circ, r };
      offset += dash;
      return seg;
    });
  }, [hubDisagg]);

  return (
    <div
      style={{
        background: '#FFFFFF',
        border: '1px solid rgba(7, 18, 43, 0.1)',
        borderRadius: 14,
        overflow: 'hidden',
        width: '100%',
        boxSizing: 'border-box',
        boxShadow: '0 8px 28px rgba(7, 18, 43, 0.05)'
      }}
    >
      {/* Clean 3-Tab Header */}
      <div
        style={{
          padding: '11px 16px',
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
              { id: 'proof', label: '1. Why SARIMA? (Interactive Proof)' },
              { id: 'forecast', label: '2. SARIMA Forecast & Chart' },
              { id: 'hubs', label: '3. Hub Allocation (5 Factories)' }
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  padding: '7px 14px',
                  borderRadius: 8,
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

      {/* TAB 1: INTERACTIVE MODEL SHOWDOWN */}
      {tab === 'proof' && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
            {/* Left: Clickable Bar Chart */}
            <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 10, padding: '14px 16px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#07122B' }}>
                Error Comparison (WAPE % — Click Any Bar!)
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', marginBottom: 12 }}>
                Click any model below to compare its curve against SARIMA on the right.
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {sortedBenchmarks.map((b, idx) => {
                  const isWinner = b.id === 'sarima';
                  const isSelected = b.id === compareModel;
                  const isBad = b.wape >= 6.0;
                  const barColor = isWinner ? '#24AB5C' : isBad ? '#EF4444' : '#309EFE';
                  const widthPct = Math.max(5, (b.wape / maxWape) * 100);
                  return (
                    <div
                      key={b.id}
                      onClick={() => setCompareModel(b.id)}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '148px 1fr 64px',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: '11.5px',
                        padding: '4px 6px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        background: isSelected ? 'rgba(48, 158, 254, 0.1)' : 'transparent',
                        border: isSelected ? '1px solid rgba(48, 158, 254, 0.35)' : '1px solid transparent'
                      }}
                    >
                      <div style={{ fontWeight: isWinner || isSelected ? 700 : 500, color: '#07122B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        #{idx + 1} {b.name.split(' ')[0]}
                      </div>
                      <div style={{ height: 12, background: '#F1F5F9', borderRadius: 6, overflow: 'hidden' }}>
                        <div style={{ width: `${widthPct}%`, height: '100%', background: barColor, borderRadius: 6 }} />
                      </div>
                      <div style={{ fontFamily: "'Roboto Mono', monospace", textAlign: 'right', fontWeight: 700, color: barColor }}>
                        {b.wape.toFixed(2)}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Live Head-to-Head Sparkline */}
            <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 10, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#07122B' }}>
                    Live Showdown: SARIMA vs. {compareBt.modelName.split(' ')[0]}
                  </div>
                  <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: '11px', fontWeight: 700, color: '#309EFE' }}>
                    WAPE: 0.83% vs {compareBt.wape}%
                  </span>
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: 2 }}>
                  Solid Black = Real Data · Green = SARIMA · Red Dashed = {compareBt.modelName.split(' ')[0]}
                </div>
              </div>

              <svg viewBox="0 0 440 135" style={{ width: '100%', height: 'auto', display: 'block', margin: '10px 0' }}>
                <line x1="14" y1="120" x2="426" y2="120" stroke="#E2E8F0" strokeWidth="1" />
                <polyline fill="none" stroke="#07122B" strokeWidth="2.2" points={sdLine(sarimaBt.points.map((p) => p.actual))} />
                <polyline fill="none" stroke="#24AB5C" strokeWidth="2.0" points={sdLine(sarimaBt.points.map((p) => p.predicted))} />
                {compareModel !== 'sarima' && (
                  <polyline fill="none" stroke="#EF4444" strokeWidth="2.0" strokeDasharray="5 3" points={sdLine(compareBt.points.map((p) => p.predicted))} />
                )}
              </svg>

              <div style={{ padding: '8px 10px', borderRadius: 8, background: '#FAFBFD', border: '1px solid rgba(7, 18, 43, 0.07)', fontSize: '11.5px', color: '#334155' }}>
                <strong>Takeaway:</strong>{' '}
                {analysis.benchmarks.find((b) => b.id === compareModel)?.interpretation}
              </div>
            </div>
          </div>

          {/* 4 Plain-English Reason Cards */}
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
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#07122B', marginBottom: 4 }}>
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

      {/* TAB 2: INTERACTIVE HOVER FORECAST CHART */}
      {tab === 'forecast' && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'forecast', label: '90-Day Forecast (80% & 95% Bands)' },
                  { id: 'backtest', label: 'SARIMA Accuracy (48 Test Months)' },
                  { id: 'decomp', label: '20-Year Trend & Shocks' }
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  onClick={() => {
                    setChartView(v.id);
                    setHoverIdx(null);
                  }}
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

          {/* Interactive SVG with Hover Crosshair & Floating Tooltip */}
          <div style={{ position: 'relative' }}>
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              onMouseMove={handleSvgMouseMove}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ width: '100%', height: 'auto', display: 'block', cursor: 'crosshair' }}
            >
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
                  {band80Poly && <polygon points={band80Poly} fill="rgba(48, 158, 254, 0.25)" />}
                  <polyline fill="none" stroke="#07122B" strokeWidth="2.2" points={buildPolyline(analysis.series.map((p) => p.actual), analysis.series.length)} />
                  <polyline fill="none" stroke="#309EFE" strokeWidth="2.5" strokeDasharray="5 3" points={buildPolyline(analysis.series.map((p) => p.forecast), analysis.series.length)} />
                </>
              )}

              {chartView === 'backtest' && (
                <>
                  <polyline fill="none" stroke="#07122B" strokeWidth="2.2" points={buildPolyline(sarimaBt.points.map((p) => p.actual), sarimaBt.points.length)} />
                  <polyline fill="none" stroke="#24AB5C" strokeWidth="2.3" strokeDasharray="5 3" points={buildPolyline(sarimaBt.points.map((p) => p.predicted), sarimaBt.points.length)} />
                </>
              )}

              {chartView === 'decomp' && (
                <>
                  <polyline fill="none" stroke="#07122B" strokeWidth="1.6" points={buildPolyline(decomposition.observed, decomposition.observed.length)} />
                  <polyline fill="none" stroke="#309EFE" strokeWidth="2.3" points={buildPolyline(decomposition.trend, decomposition.trend.length)} />
                  {[
                    { idx: 26, lbl: '08 GFC' },
                    { idx: 170, lbl: '20 COVID' },
                    { idx: 209, lbl: '24 Red Sea' }
                  ].map((sh) => (
                    <g key={sh.lbl}>
                      <circle cx={xForIdx(sh.idx, decomposition.observed.length)} cy={yForVal(decomposition.observed[sh.idx])} r="4.5" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1.5" />
                      <text x={xForIdx(sh.idx, decomposition.observed.length)} y={yForVal(decomposition.observed[sh.idx]) - 9} textAnchor="middle" fontSize="8.5" fontWeight="bold" fill="#EF4444">
                        {sh.lbl}
                      </text>
                    </g>
                  ))}
                </>
              )}

              {hoverIdx !== null && hoveredInfo && (
                <g>
                  <line x1={xForIdx(hoverIdx)} y1={padT} x2={xForIdx(hoverIdx)} y2={svgH - padB} stroke="#309EFE" strokeWidth="1.2" strokeDasharray="3 3" />
                  <circle cx={xForIdx(hoverIdx)} cy={hoveredInfo.yPlot} r="4.8" fill="#309EFE" stroke="#FFFFFF" strokeWidth="2" />
                </g>
              )}
            </svg>

            {hoveredInfo && (
              <div
                style={{
                  position: 'absolute',
                  top: 8,
                  right: 14,
                  background: '#07122B',
                  color: '#FFFFFF',
                  borderRadius: 8,
                  padding: '7px 11px',
                  fontSize: '11px',
                  fontFamily: "'Roboto Mono', monospace",
                  boxShadow: '0 8px 20px rgba(7, 18, 43, 0.25)',
                  pointerEvents: 'none'
                }}
              >
                <div style={{ color: '#309EFE', fontWeight: 700 }}>{hoveredInfo.label}</div>
                <div>
                  {hoveredInfo.primaryLabel}: <strong>{hoveredInfo.primaryVal}</strong>
                </div>
                {hoveredInfo.secondary && <div style={{ color: '#6EE7B7' }}>{hoveredInfo.secondary}</div>}
              </div>
            )}
          </div>

          {/* Clean 3-Row Forecast Table */}
          <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 8, padding: '10px 14px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(7, 18, 43, 0.08)', color: '#64748B', fontSize: '11px' }}>
                  <th style={{ textAlign: 'left', padding: '4px 0' }}>Horizon</th>
                  <th style={{ textAlign: 'right', padding: '4px 8px' }}>SARIMA Point</th>
                  <th style={{ textAlign: 'right', padding: '4px 8px' }}>80% Safe Range</th>
                  <th style={{ textAlign: 'right', padding: '4px 0' }}>95% Worst-Case Range</th>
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
              <strong>Action ({corridor}):</strong> {analysis.advisory.recommendedAction}
            </span>
            <span style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, color: '#24AB5C', fontSize: '11px' }}>
              Est. {analysis.advisory.estimatedSavingsPct}% Savings
            </span>
          </div>
        </div>
      )}

      {/* TAB 3: INTERACTIVE HUB DONUT + ALLOCATION */}
      {tab === 'hubs' && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, alignItems: 'center' }}>
            {/* Interactive Donut Ring */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 12, background: '#FAFBFD', borderRadius: 12, border: '1px solid rgba(7, 18, 43, 0.07)' }}>
              <svg width="180" height="180" viewBox="0 0 180 180">
                <g transform="rotate(-90 90 90)">
                  {donutSegments.map((seg, i) => (
                    <circle
                      key={seg.hubId}
                      cx="90"
                      cy="90"
                      r={seg.r}
                      fill="transparent"
                      stroke={seg.color}
                      strokeWidth={hoverHubIdx === i ? 24 : 18}
                      strokeDasharray={`${seg.dash} ${seg.circ - seg.dash}`}
                      strokeDashoffset={-seg.offset}
                      onMouseEnter={() => setHoverHubIdx(i)}
                      onMouseLeave={() => setHoverHubIdx(null)}
                      style={{ cursor: 'pointer', transition: 'stroke-width 0.15s ease' }}
                    />
                  ))}
                </g>
                <text x="90" y="84" textAnchor="middle" fontSize="11" fill="#64748B" fontFamily="Roboto Mono, monospace">
                  {hoverHubIdx !== null ? donutSegments[hoverHubIdx].hubId : '+90d Total'}
                </text>
                <text x="90" y="103" textAnchor="middle" fontSize="16" fontWeight="bold" fill="#07122B" fontFamily="Funnel Display, sans-serif">
                  {hoverHubIdx !== null
                    ? donutSegments[hoverHubIdx].allocatedPoint.toFixed(1)
                    : (targetPoint.forecast ?? 650.2).toFixed(1)}
                </text>
              </svg>
              <div style={{ fontSize: '11px', color: '#24AB5C', fontWeight: 700, fontFamily: "'Roboto Mono', monospace" }}>
                Recon Diff = {hubDisagg.reconDiff.toFixed(6)} ✓
              </div>
            </div>

            {/* Hub Breakdown Table */}
            <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 10, padding: '12px 14px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#07122B', marginBottom: 8 }}>
                5-Factory Top-Down Split ({targetPoint.label})
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(7, 18, 43, 0.08)', color: '#64748B', fontSize: '11px' }}>
                    <th style={{ textAlign: 'left', padding: '4px 0' }}>Factory Hub</th>
                    <th style={{ textAlign: 'left', padding: '4px 8px' }}>BOM Part</th>
                    <th style={{ textAlign: 'right', padding: '4px 8px' }}>Share</th>
                    <th style={{ textAlign: 'right', padding: '4px 0' }}>Forecast</th>
                  </tr>
                </thead>
                <tbody>
                  {hubDisagg.rows.map((h, i) => (
                    <tr
                      key={h.hubId}
                      onMouseEnter={() => setHoverHubIdx(i)}
                      onMouseLeave={() => setHoverHubIdx(null)}
                      style={{
                        borderBottom: '1px solid rgba(7, 18, 43, 0.04)',
                        background: hoverHubIdx === i ? 'rgba(48, 158, 254, 0.08)' : 'transparent',
                        cursor: 'pointer'
                      }}
                    >
                      <td style={{ padding: '7px 0', fontWeight: 700, color: '#07122B', fontFamily: "'Roboto Mono', monospace" }}>
                        <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: HUB_COLORS[i % HUB_COLORS.length], marginRight: 6 }} />
                        {h.hubId}
                      </td>
                      <td style={{ padding: '7px 8px', color: '#475569' }}>{h.primaryBom}</td>
                      <td style={{ textAlign: 'right', padding: '7px 8px', fontFamily: "'Roboto Mono', monospace" }}>{h.sharePct}%</td>
                      <td style={{ textAlign: 'right', padding: '7px 0', fontFamily: "'Roboto Mono', monospace", fontWeight: 700, color: '#309EFE' }}>
                        {h.allocatedPoint.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
          {tab === 'proof' && 'Step 1 of 3 · Click any model bar to compare curves live'}
          {tab === 'forecast' && 'Step 2 of 3 · Move mouse over chart to inspect exact monthly values'}
          {tab === 'hubs' && 'Step 3 of 3 · Hover any donut slice or row to inspect factory split'}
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
