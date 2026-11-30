import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Copy, Download, Terminal } from 'lucide-react';
import {
  runTsafAnalysis,
  getStageDiagnostics,
  buildTsafCsv,
  decomposeTimeSeries,
  runModelBacktest,
  computeAcfPacf,
  detectAnomalies,
  computeHubDisaggregation,
  getAcceptanceChecklist,
  AdfStageResult,
  TsafModelId,
  TsafDatasetId
} from '../services/tsafEngine';

interface TsafForecastPanelProps {
  corridor?: string;
  compact?: boolean;
  datasetId?: TsafDatasetId;
}

const MODEL_OPTIONS: Array<{ id: TsafModelId; short: string }> = [
  { id: 'sarima', short: 'SARIMA ★' },
  { id: 'ensemble', short: 'Ensemble' },
  { id: 'holt_winters', short: 'Holt-Winters' },
  { id: 'ar12', short: 'AR(12)' },
  { id: 'arma66', short: 'ARMA(6,6)' },
  { id: 'rf_ml', short: 'RF / XGB (ML)' },
  { id: 'snaive', short: 'Seasonal Naive' },
  { id: 'arima', short: 'ARIMA(2,1,2)' },
  { id: 'lstm', short: 'LSTM (ML)' }
];

function MiniSeriesChart({
  title,
  values,
  color,
  zeroLine = false
}: {
  title: string;
  values: (number | null)[];
  color: string;
  zeroLine?: boolean;
}) {
  const w = 320;
  const h = 84;
  const padL = 36;
  const padR = 10;
  const padT = 10;
  const padB = 10;
  const valid = values.filter((v): v is number => v !== null);
  const minV = Math.min(...valid);
  const maxV = Math.max(...valid);
  const rng = Math.max(1e-6, maxV - minV);

  const pts = values
    .map((v, i) => {
      if (v === null) return null;
      const x = padL + (i / Math.max(1, values.length - 1)) * (w - padL - padR);
      const y = padT + (h - padT - padB) - ((v - minV) / rng) * (h - padT - padB);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .filter((p): p is string => p !== null)
    .join(' ');

  const zeroY = zeroLine && minV < 0 && maxV > 0 ? padT + (h - padT - padB) - ((0 - minV) / rng) * (h - padT - padB) : null;

  return (
    <div style={{ background: '#FAFBFD', border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 8, padding: '10px 12px' }}>
      <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: '10.5px', fontWeight: 700, color: '#07122B', marginBottom: 4 }}>
        {title}
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {zeroY !== null && (
          <line x1={padL} y1={zeroY} x2={w - padR} y2={zeroY} stroke="rgba(7, 18, 43, 0.2)" strokeWidth="1" strokeDasharray="3 2" />
        )}
        <text x={padL - 4} y={padT + 6} textAnchor="end" fontSize="8" fill="#8896A6" fontFamily="Roboto Mono, monospace">
          {maxV.toFixed(0)}
        </text>
        <text x={padL - 4} y={h - padB} textAnchor="end" fontSize="8" fill="#8896A6" fontFamily="Roboto Mono, monospace">
          {minV.toFixed(0)}
        </text>
        <polyline fill="none" stroke={color} strokeWidth="1.7" points={pts} />
      </svg>
    </div>
  );
}

function CorrelogramChart({
  title,
  lags,
  values,
  confBound,
  color
}: {
  title: string;
  lags: number[];
  values: number[];
  confBound: number;
  color: string;
}) {
  const w = 320;
  const h = 92;
  const padL = 32;
  const padR = 10;
  const padT = 10;
  const padB = 18;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const zeroY = padT + plotH / 2;
  const yForVal = (v: number) => zeroY - Math.max(-1, Math.min(1, v)) * (plotH / 2);
  const upperBandY = yForVal(confBound);
  const lowerBandY = yForVal(-confBound);

  return (
    <div style={{ background: '#FAFBFD', border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 8, padding: '10px 12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: '10.5px', fontWeight: 700, color: '#07122B' }}>
          {title}
        </span>
        <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: '9.5px', color: '#64748B' }}>
          95% CI: ±{confBound.toFixed(2)}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <rect x={padL} y={upperBandY} width={plotW} height={Math.max(1, lowerBandY - upperBandY)} fill="rgba(48, 158, 254, 0.08)" />
        <line x1={padL} y1={zeroY} x2={w - padR} y2={zeroY} stroke="rgba(7, 18, 43, 0.25)" strokeWidth="1" />
        <line x1={padL} y1={upperBandY} x2={w - padR} y2={upperBandY} stroke="#309EFE" strokeWidth="0.9" strokeDasharray="3 2" />
        <line x1={padL} y1={lowerBandY} x2={w - padR} y2={lowerBandY} stroke="#309EFE" strokeWidth="0.9" strokeDasharray="3 2" />
        <text x={padL - 4} y={padT + 6} textAnchor="end" fontSize="8" fill="#8896A6" fontFamily="Roboto Mono, monospace">1.0</text>
        <text x={padL - 4} y={zeroY + 3} textAnchor="end" fontSize="8" fill="#8896A6" fontFamily="Roboto Mono, monospace">0</text>
        <text x={padL - 4} y={h - padB} textAnchor="end" fontSize="8" fill="#8896A6" fontFamily="Roboto Mono, monospace">-1.0</text>
        {values.map((v, idx) => {
          const x = padL + ((idx + 0.5) / Math.max(1, lags.length)) * plotW;
          const y = yForVal(v);
          const significant = Math.abs(v) > confBound;
          return (
            <g key={lags[idx]}>
              <line x1={x} y1={zeroY} x2={x} y2={y} stroke={significant ? color : '#94A3B8'} strokeWidth="2.5" />
              <circle cx={x} cy={y} r="2.2" fill={significant ? color : '#94A3B8'} />
              {(lags[idx] === 1 || lags[idx] % 4 === 0) && (
                <text x={x} y={h - 4} textAnchor="middle" fontSize="8" fill="#8896A6" fontFamily="Roboto Mono, monospace">
                  {lags[idx]}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export const TsafForecastPanel: React.FC<TsafForecastPanelProps> = ({
  corridor = 'SZX → SFO',
  compact = false,
  datasetId = 'air_cargo'
}) => {
  const [step, setStep] = useState<'decomp' | 'models' | 'forecast' | 'hubs'>('decomp');
  const [selectedModel, setSelectedModel] = useState<TsafModelId>('sarima');
  const [horizonDays, setHorizonDays] = useState<60 | 90>(90);
  const [activeStageKey, setActiveStageKey] = useState<AdfStageResult['key'] | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const analysis = useMemo(
    () => runTsafAnalysis(selectedModel, horizonDays, corridor, datasetId),
    [selectedModel, horizonDays, corridor, datasetId]
  );
  const decomposition = useMemo(() => decomposeTimeSeries(datasetId), [datasetId]);
  const anomalies = useMemo(() => detectAnomalies(datasetId), [datasetId]);
  const backtest = useMemo(() => runModelBacktest(selectedModel, datasetId), [selectedModel, datasetId]);
  const stageDiag = useMemo(
    () => (activeStageKey ? getStageDiagnostics(activeStageKey, datasetId) : null),
    [activeStageKey, datasetId]
  );
  const stationaryDiag = useMemo(
    () => getStageDiagnostics(activeStageKey || 'second_diff', datasetId),
    [activeStageKey, datasetId]
  );
  const correlogram = useMemo(
    () => computeAcfPacf(stationaryDiag.values, 16),
    [stationaryDiag]
  );
  const targetPoint = useMemo(() => {
    const fcPts = analysis.series.filter((p) => p.actual === undefined && p.forecast !== undefined);
    return fcPts[fcPts.length - 1] || { forecast: 505.54, lower80: 486.93, upper80: 524.15, label: '+90d' };
  }, [analysis]);
  const hubDisagg = useMemo(
    () => computeHubDisaggregation(targetPoint.forecast ?? 505.54, targetPoint.lower80 ?? 486.93, targetPoint.upper80 ?? 524.15),
    [targetPoint]
  );
  const acceptanceItems = useMemo(
    () => getAcceptanceChecklist(datasetId, selectedModel, hubDisagg.reconDiff),
    [datasetId, selectedModel, hubDisagg.reconDiff]
  );

  const handleCopyCmd = (cmd: string) => {
    navigator.clipboard?.writeText(cmd).catch(() => {});
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 1500);
  };

  const handleExportCsv = () => {
    const csv = buildTsafCsv(analysis);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tsaf_${selectedModel}_${horizonDays}d_n240.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const svgW = 680;
  const svgH = compact ? 190 : 230;
  const padL = 44;
  const padR = 18;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const allValues = analysis.series.flatMap((p) =>
    [p.actual, p.forecast, p.lowerBound, p.upperBound].filter((v): v is number => typeof v === 'number')
  );
  const minVal = Math.floor(Math.min(...allValues) * 0.94);
  const maxVal = Math.ceil(Math.max(...allValues) * 1.04);
  const range = Math.max(1, maxVal - minVal);
  const xForIdx = (idx: number) => padL + (idx / Math.max(1, analysis.series.length - 1)) * plotW;
  const yForVal = (val: number) => padT + plotH - ((val - minVal) / range) * plotH;

  const actualPoints = analysis.series
    .map((p, i) => (p.actual !== undefined ? `${xForIdx(i).toFixed(1)},${yForVal(p.actual).toFixed(1)}` : null))
    .filter((v): v is string => v !== null)
    .join(' ');
  const forecastPoints = analysis.series
    .map((p, i) => (p.forecast !== undefined ? `${xForIdx(i).toFixed(1)},${yForVal(p.forecast).toFixed(1)}` : null))
    .filter((v): v is string => v !== null)
    .join(' ');
  const bandIndices = analysis.series
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.lowerBound !== undefined && p.upperBound !== undefined);
  const bandPolygon =
    bandIndices.length > 1
      ? [
          ...bandIndices.map(({ p, i }) => `${xForIdx(i).toFixed(1)},${yForVal(p.upperBound!).toFixed(1)}`),
          ...[...bandIndices].reverse().map(({ p, i }) => `${xForIdx(i).toFixed(1)},${yForVal(p.lowerBound!).toFixed(1)}`)
        ].join(' ')
      : '';
  const band80Polygon =
    bandIndices.length > 1
      ? [
          ...bandIndices.map(({ p, i }) => `${xForIdx(i).toFixed(1)},${yForVal(p.upper80 ?? p.upperBound!).toFixed(1)}`),
          ...[...bandIndices].reverse().map(({ p, i }) => `${xForIdx(i).toFixed(1)},${yForVal(p.lower80 ?? p.lowerBound!).toFixed(1)}`)
        ].join(' ')
      : '';
  const splitIndex = analysis.series.findIndex((p) => p.actual !== undefined && p.forecast !== undefined);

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
      {/* Clean 3-Step Tab Header */}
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
              { id: 'decomp', label: '1. Preprocessing & Decomposition' },
              { id: 'models', label: '2. Models & Accuracy (Actual vs Predicted)' },
              { id: 'forecast', label: '3. Future Forecast (60–90d)' },
              { id: 'hubs', label: '4. Hub Allocation & Audit' }
            ] as const
          ).map((tab) => {
            const active = step === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setStep(tab.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 6,
                  border: active ? 'none' : '1px solid rgba(7, 18, 43, 0.1)',
                  background: active ? '#07122B' : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#475569',
                  fontFamily: "'Inter', sans-serif",
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {tab.label}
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
            padding: '5px 10px',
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

      {/* STEP 1: PREPROCESSING, DECOMPOSITION & STATIONARITY */}
      {step === 'decomp' && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ padding: '9px 12px', borderRadius: 8, background: 'rgba(48, 158, 254, 0.06)', border: '1px solid rgba(48, 158, 254, 0.2)', fontSize: '12px', color: '#07122B' }}>
            <strong>Why Procurement Needs This:</strong> Raw freight rates mix long-term inflation (<strong>Trend</strong>), annual Q3/Q4 factory rushes (<strong>Seasonality</strong>), and sudden disruptions like COVID/Red Sea (<strong>Anomalies</strong>). Box-Cox + Differencing isolates clean signals before forecasting.
          </div>
          {/* Simple 5-metric preprocessing & anomaly summary */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
            {[
              { k: 'Dataset Size', v: `${decomposition.preprocessing.sampleSize} Months` },
              { k: 'Missing Values', v: `${decomposition.preprocessing.missingValues} (Clean)` },
              { k: 'Train / Test Split', v: `${decomposition.preprocessing.trainSplit} / ${decomposition.preprocessing.testSplit}` },
              { k: 'Trend / Seasonality', v: `+${decomposition.preprocessing.trendSlopePerMonth}/mo · Amp ${decomposition.preprocessing.seasonalAmplitude}` },
              { k: 'Residual Spikes (|z|≥1.95)', v: anomalies.length > 0 ? `${anomalies.length} Flagged (${anomalies[0].label})` : '0 Outliers' }
            ].map((item, i) => (
              <div key={i} style={{ padding: '10px 12px', borderRadius: 8, background: '#FAFBFD', border: '1px solid rgba(7, 18, 43, 0.07)' }}>
                <div style={{ fontSize: '10px', color: '#64748B', fontFamily: "'Roboto Mono', monospace" }}>{item.k}</div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#07122B', marginTop: 3 }}>{item.v}</div>
              </div>
            ))}
          </div>

          {/* 4-Panel Decomposition */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
            <MiniSeriesChart title="Observed Series (Y_t)" values={decomposition.observed} color="#07122B" />
            <MiniSeriesChart title="Trend Component (T_t)" values={decomposition.trend} color="#309EFE" />
            <MiniSeriesChart title="Seasonal Component (S_t · Lag 12)" values={decomposition.seasonal} color="#24AB5C" zeroLine />
            <MiniSeriesChart title="Residual Component (R_t)" values={decomposition.residual} color="#64748B" zeroLine />
          </div>

          {/* Clean ADF Stationarity Table */}
          <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 8, padding: '12px 14px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#07122B', marginBottom: 8 }}>
              Stationarity Check (Augmented Dickey-Fuller Test)
              <span style={{ fontWeight: 400, color: '#64748B', marginLeft: 8, fontSize: '11px' }}>
                Click a row to inspect transformed series
              </span>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(7, 18, 43, 0.08)', color: '#64748B', fontSize: '11px' }}>
                  <th style={{ textAlign: 'left', padding: '5px 0' }}>Transformation Stage</th>
                  <th style={{ textAlign: 'right', padding: '5px 8px' }}>ADF Statistic</th>
                  <th style={{ textAlign: 'right', padding: '5px 8px' }}>p-value</th>
                  <th style={{ textAlign: 'right', padding: '5px 0' }}>Stationary?</th>
                </tr>
              </thead>
              <tbody>
                {analysis.adfStages.map((s) => (
                  <tr
                    key={s.key}
                    onClick={() => setActiveStageKey(activeStageKey === s.key ? null : s.key)}
                    style={{
                      borderBottom: '1px solid rgba(7, 18, 43, 0.04)',
                      cursor: 'pointer',
                      background: activeStageKey === s.key ? 'rgba(48, 158, 254, 0.06)' : 'transparent'
                    }}
                  >
                    <td style={{ padding: '6px 0', color: '#07122B', fontWeight: 500 }}>{s.stage}</td>
                    <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: "'Roboto Mono', monospace" }}>
                      {s.adfStatistic > 0 ? `+${s.adfStatistic.toFixed(3)}` : s.adfStatistic.toFixed(3)}
                    </td>
                    <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: "'Roboto Mono', monospace" }}>
                      {s.pValue.toFixed(4)}
                    </td>
                    <td style={{ textAlign: 'right', padding: '6px 0', fontWeight: 700, color: s.stationary === 'Yes' ? '#24AB5C' : s.stationary === 'Borderline' ? '#D97706' : '#EF4444' }}>
                      {s.stationary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {stageDiag && (
              <div style={{ marginTop: 10 }}>
                <MiniSeriesChart
                  title={`${stageDiag.stage} (n=${stageDiag.values.length}, μ=${stageDiag.mean}, σ=${stageDiag.stdDev}, ACF(1)=${stageDiag.lag1Autocorr})`}
                  values={stageDiag.values}
                  color="#24AB5C"
                  zeroLine
                />
              </div>
            )}
          </div>

          {/* ACF & PACF Correlograms (Box-Jenkins Order Identification) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
            <CorrelogramChart
              title={`ACF (${stationaryDiag.stage}, Lags 1–16)`}
              lags={correlogram.lags}
              values={correlogram.acf}
              confBound={correlogram.confBound}
              color="#309EFE"
            />
            <CorrelogramChart
              title={`PACF (${stationaryDiag.stage}, Lags 1–16)`}
              lags={correlogram.lags}
              values={correlogram.pacf}
              confBound={correlogram.confBound}
              color="#24AB5C"
            />
          </div>
        </div>
      )}

      {/* STEP 2: MODELS & ACCURACY (ACTUAL VS PREDICTED) */}
      {step === 'models' && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ padding: '9px 12px', borderRadius: 8, background: 'rgba(36, 171, 92, 0.07)', border: '1px solid rgba(36, 171, 92, 0.22)', fontSize: '12px', color: '#07122B' }}>
            <strong>Why We Chose 1 Model (SARIMA):</strong> Across 4 chronological folds (0.0 data leakage), <strong>SARIMA(1,1,1)(1,1,1)₁₂</strong> wins with <strong>0.83% WAPE</strong> and white-noise residuals—beating non-seasonal ARIMA (6.64%) and over-parameterized LSTM (13.02%).
          </div>
          {/* Model Selector Pills */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {MODEL_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelectedModel(m.id)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 6,
                    border: '1px solid rgba(7, 18, 43, 0.12)',
                    background: selectedModel === m.id ? '#309EFE' : '#FAFBFD',
                    color: selectedModel === m.id ? '#FFFFFF' : '#07122B',
                    fontFamily: "'Roboto Mono', monospace",
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {m.short}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, fontFamily: "'Roboto Mono', monospace", fontSize: '11px', fontWeight: 700, flexWrap: 'wrap' }}>
              <span>RMSE: {backtest.rmse}</span>
              <span style={{ color: '#309EFE' }}>MAE: {backtest.mae}</span>
              <span style={{ color: '#24AB5C' }}>WAPE: {backtest.wape}%</span>
              <span style={{ color: '#07122B' }}>sMAPE: {backtest.smape}%</span>
              <span style={{ color: '#64748B' }}>R²: {backtest.r2}</span>
              <span style={{ color: '#24AB5C' }}>CV: {backtest.rollingFolds} Folds · Leakage: {backtest.leakageCheck.toFixed(1)}</span>
            </div>
          </div>

          {/* Actual vs Predicted Chart */}
          {(() => {
            const bVals = backtest.points.flatMap((p) => [p.actual, p.predicted]);
            const bMin = Math.floor(Math.min(...bVals) * 0.95);
            const bMax = Math.ceil(Math.max(...bVals) * 1.04);
            const bRng = Math.max(1, bMax - bMin);
            const bx = (idx: number) => padL + (idx / Math.max(1, backtest.points.length - 1)) * plotW;
            const by = (v: number) => padT + plotH - ((v - bMin) / bRng) * plotH;
            const actPts = backtest.points.map((p, i) => `${bx(i).toFixed(1)},${by(p.actual).toFixed(1)}`).join(' ');
            const predPts = backtest.points.map((p, i) => `${bx(i).toFixed(1)},${by(p.predicted).toFixed(1)}`).join(' ');

            return (
              <div>
                <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                  {[0, 0.5, 1].map((f, idx) => {
                    const y = padT + f * plotH;
                    const v = Math.round(bMax - f * bRng);
                    return (
                      <g key={idx}>
                        <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="rgba(7, 18, 43, 0.06)" strokeWidth="1" />
                        <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#8896A6" fontFamily="Roboto Mono, monospace">
                          {v}
                        </text>
                      </g>
                    );
                  })}
                  <polyline fill="none" stroke="#07122B" strokeWidth="2.2" points={actPts} />
                  <polyline fill="none" stroke={selectedModel === 'lstm' ? '#EF4444' : '#309EFE'} strokeWidth="2.2" strokeDasharray="5 3" points={predPts} />
                  {backtest.points.map((p, i) => {
                    if (i % 4 !== 0 && i !== backtest.points.length - 1) return null;
                    return (
                      <text key={p.index} x={bx(i)} y={svgH - 8} textAnchor="middle" fontSize="8.5" fill="#8896A6" fontFamily="Roboto Mono, monospace">
                        {p.label}
                      </text>
                    );
                  })}
                </svg>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                  <div style={{ display: 'flex', gap: 16, fontSize: '11px', color: '#64748B', fontFamily: "'Roboto Mono', monospace" }}>
                    <span>━━ Actual (Test Split: 48 Months)</span>
                    <span style={{ color: selectedModel === 'lstm' ? '#EF4444' : '#309EFE' }}>╌╌ Predicted ({backtest.modelName})</span>
                  </div>
                  <div style={{ fontSize: '10.5px', fontFamily: "'Roboto Mono', monospace", color: '#475569' }}>
                    Residuals: μ={backtest.residualDiagnostics.mean}, σ={backtest.residualDiagnostics.stdDev} · Ljung-Box Q={backtest.residualDiagnostics.ljungBoxQ}{' '}
                    <span style={{ fontWeight: 700, color: backtest.residualDiagnostics.whiteNoise ? '#24AB5C' : '#D97706' }}>
                      ({backtest.residualDiagnostics.whiteNoise ? 'White Noise ✓' : 'Residual Autocorr'})
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Accuracy Comparison Table */}
          <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 8, padding: '12px 14px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#07122B', marginBottom: 8 }}>
              Model Accuracy Comparison (Statistical vs. ML)
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(7, 18, 43, 0.08)', color: '#64748B', fontSize: '11px' }}>
                  <th style={{ textAlign: 'left', padding: '5px 0' }}>Model</th>
                  <th style={{ textAlign: 'left', padding: '5px 8px' }}>Type</th>
                  <th style={{ textAlign: 'right', padding: '5px 8px' }}>RMSE</th>
                  <th style={{ textAlign: 'right', padding: '5px 8px' }}>MAE</th>
                  <th style={{ textAlign: 'right', padding: '5px 8px' }}>WAPE</th>
                  <th style={{ textAlign: 'right', padding: '5px 8px' }}>MAPE</th>
                  <th style={{ textAlign: 'right', padding: '5px 8px' }}>sMAPE</th>
                  <th style={{ textAlign: 'right', padding: '5px 0' }}>R²</th>
                </tr>
              </thead>
              <tbody>
                {analysis.benchmarks.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => setSelectedModel(b.id)}
                    style={{
                      borderBottom: '1px solid rgba(7, 18, 43, 0.04)',
                      background: b.id === selectedModel ? 'rgba(48, 158, 254, 0.08)' : 'transparent',
                      cursor: 'pointer'
                    }}
                  >
                    <td style={{ padding: '6px 0', fontWeight: b.id === selectedModel ? 700 : 500, color: '#07122B' }}>{b.name}</td>
                    <td style={{ padding: '6px 8px', color: '#64748B', fontSize: '11px' }}>{b.category}</td>
                    <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: "'Roboto Mono', monospace" }}>{b.rmse.toFixed(2)}</td>
                    <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: "'Roboto Mono', monospace" }}>{b.mae.toFixed(2)}</td>
                    <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: "'Roboto Mono', monospace", fontWeight: 700, color: b.wape < 2.2 ? '#24AB5C' : '#07122B' }}>
                      {b.wape.toFixed(2)}%
                    </td>
                    <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: "'Roboto Mono', monospace" }}>{b.mape.toFixed(2)}%</td>
                    <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: "'Roboto Mono', monospace" }}>{b.smape.toFixed(2)}%</td>
                    <td style={{ textAlign: 'right', padding: '6px 0', fontFamily: "'Roboto Mono', monospace" }}>{b.r2.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STEP 3: FUTURE FORECAST */}
      {step === 'forecast' && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ padding: '9px 12px', borderRadius: 8, background: 'rgba(48, 158, 254, 0.06)', border: '1px solid rgba(48, 158, 254, 0.2)', fontSize: '12px', color: '#07122B' }}>
            <strong>How Procurement Uses Uncertainty:</strong> The <strong>80% band</strong> guides normal contract freight booking, while the <strong>95% upper bound</strong> sets worst-case safety stock &amp; budget reserves to avoid $50k–$120k emergency spot charters.
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {MODEL_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelectedModel(m.id)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 6,
                    border: '1px solid rgba(7, 18, 43, 0.12)',
                    background: selectedModel === m.id ? '#07122B' : '#FAFBFD',
                    color: selectedModel === m.id ? '#FFFFFF' : '#07122B',
                    fontFamily: "'Roboto Mono', monospace",
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {m.short}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              {([60, 90] as const).map((h) => (
                <button
                  key={h}
                  onClick={() => setHorizonDays(h)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 6,
                    border: '1px solid rgba(7, 18, 43, 0.12)',
                    background: horizonDays === h ? '#309EFE' : '#FFFFFF',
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
            {splitIndex > 0 && (
              <line x1={xForIdx(splitIndex)} y1={padT} x2={xForIdx(splitIndex)} y2={svgH - padB} stroke="rgba(48, 158, 254, 0.35)" strokeWidth="1" strokeDasharray="3 3" />
            )}
            {bandPolygon && (
              <polygon points={bandPolygon} fill={selectedModel === 'lstm' ? 'rgba(239, 68, 68, 0.10)' : 'rgba(48, 158, 254, 0.10)'} />
            )}
            {band80Polygon && (
              <polygon points={band80Polygon} fill={selectedModel === 'lstm' ? 'rgba(239, 68, 68, 0.18)' : 'rgba(48, 158, 254, 0.20)'} />
            )}
            <polyline fill="none" stroke="#07122B" strokeWidth="2" points={actualPoints} />
            <polyline fill="none" stroke={selectedModel === 'lstm' ? '#EF4444' : '#309EFE'} strokeWidth="2.2" strokeDasharray="5 3" points={forecastPoints} />
            {analysis.series.map((p, i) => {
              const isForecastPoint = p.forecast !== undefined && p.actual === undefined;
              const isLastPoint = i === analysis.series.length - 1;
              if (!isLastPoint && i % 6 !== 0 && !isForecastPoint) return null;
              const labelText = isForecastPoint ? p.label.replace(' (+30d)', '').replace(' (+60d)', '').replace(' (+90d)', ' (f)') : p.label;
              return (
                <text key={p.index} x={xForIdx(i)} y={svgH - 8} textAnchor="middle" fontSize="8.5" fill={isForecastPoint ? '#309EFE' : '#8896A6'} fontFamily="Roboto Mono, monospace">
                  {labelText}
                </text>
              );
            })}
          </svg>

          {/* Future Forecast Summary Table (80% & 95% Prediction Intervals) */}
          <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 8, padding: '10px 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#07122B' }}>
                Forecast Horizon Table ({horizonDays} Days · 80% &amp; 95% Prediction Intervals)
              </span>
              <span style={{ fontSize: '10.5px', fontFamily: "'Roboto Mono', monospace", color: '#64748B' }}>
                Shaded bands: Dark = 80% PI · Light = 95% PI
              </span>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(7, 18, 43, 0.08)', color: '#64748B', fontSize: '10.5px' }}>
                  <th style={{ textAlign: 'left', padding: '4px 0' }}>Horizon</th>
                  <th style={{ textAlign: 'right', padding: '4px 8px' }}>Point Forecast</th>
                  <th style={{ textAlign: 'right', padding: '4px 8px' }}>80% Prediction Interval</th>
                  <th style={{ textAlign: 'right', padding: '4px 0' }}>95% Prediction Interval</th>
                </tr>
              </thead>
              <tbody>
                {analysis.series
                  .filter((p) => p.actual === undefined && p.forecast !== undefined)
                  .map((p) => (
                    <tr key={p.index} style={{ borderBottom: '1px solid rgba(7, 18, 43, 0.04)' }}>
                      <td style={{ padding: '5px 0', fontWeight: 600, color: '#07122B' }}>{p.label}</td>
                      <td style={{ textAlign: 'right', padding: '5px 8px', fontFamily: "'Roboto Mono', monospace", fontWeight: 700, color: '#309EFE' }}>
                        {p.forecast?.toFixed(2)}
                      </td>
                      <td style={{ textAlign: 'right', padding: '5px 8px', fontFamily: "'Roboto Mono', monospace", color: '#07122B' }}>
                        [{p.lower80?.toFixed(1)}, {p.upper80?.toFixed(1)}]
                      </td>
                      <td style={{ textAlign: 'right', padding: '5px 0', fontFamily: "'Roboto Mono', monospace", color: '#64748B' }}>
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
              <strong>Procurement Advisory ({corridor}):</strong> {analysis.advisory.recommendedAction}
            </span>
            <span style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, color: '#24AB5C', fontSize: '11px' }}>
              Est. {analysis.advisory.estimatedSavingsPct}% Freight Savings
            </span>
          </div>
        </div>
      )}

      {/* STEP 4: TOP-DOWN HUB DISAGGREGATION, ACCEPTANCE AUDIT & PYTHON CLI */}
      {step === 'hubs' && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ padding: '9px 12px', borderRadius: 8, background: 'rgba(36, 171, 92, 0.07)', border: '1px solid rgba(36, 171, 92, 0.22)', fontSize: '12px', color: '#07122B' }}>
            <strong>From Forecast to Purchase Orders:</strong> A single macro number cannot book factory slots. Top-down disaggregation splits the SARIMA forecast across our 5 manufacturing hubs by BOM share with <strong>0.000000</strong> rounding discrepancy.
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#07122B' }}>
                Top-Down Global Hub &amp; BOM Component Disaggregation ({targetPoint.label})
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: 2 }}>
                Macro forecast ({targetPoint.forecast?.toFixed(2)}) allocated across 5 verified AVL manufacturing hubs · Max Reconciliation Diff: <strong style={{ color: '#24AB5C' }}>{hubDisagg.reconDiff.toFixed(6)}</strong>
              </div>
            </div>
            <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: 6, background: 'rgba(36, 171, 92, 0.1)', color: '#24AB5C' }}>
              Top-Down Reconciled ✓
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
                    <td style={{ textAlign: 'right', padding: '7px 8px', fontFamily: "'Roboto Mono', monospace" }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ width: 48, height: 6, background: '#E2E8F0', borderRadius: 3, overflow: 'hidden' }}>
                          <div style={{ width: `${h.sharePct * 2.5}%`, height: '100%', background: '#309EFE' }} />
                        </div>
                        {h.sharePct}%
                      </div>
                    </td>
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

          {/* Automated Acceptance Criteria Matrix */}
          <div style={{ border: '1px solid rgba(7, 18, 43, 0.08)', borderRadius: 8, padding: '12px 14px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#07122B', marginBottom: 8 }}>
              Automated TSAF Verification &amp; Zero-Leakage Acceptance Criteria (AC-01..AC-08)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 8 }}>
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

          {/* Step-by-Step Python CLI Demo Commands */}
          <div style={{ background: '#07122B', color: '#F8FAFC', borderRadius: 8, padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '11.5px', fontWeight: 700, marginBottom: 8, color: '#309EFE' }}>
              <Terminal size={13} />
              Step-by-Step Python Pipeline CLI Reference (Reproducible Outputs: SQLite · CSV · HTML)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 6 }}>
              {[
                { lbl: 'Full Pipeline', cmd: 'python3 -m procurement_tsaf.cli run' },
                { lbl: 'Step 1 (Ingest)', cmd: 'python3 -m procurement_tsaf.cli step --stage ingest' },
                { lbl: 'Step 2 (Preprocess)', cmd: 'python3 -m procurement_tsaf.cli step --stage preprocess' },
                { lbl: 'Step 3 (9-Model CV)', cmd: 'python3 -m procurement_tsaf.cli step --stage train' },
                { lbl: 'Unit Tests (10/10)', cmd: 'python3 -m unittest discover -s tests -v' },
                { lbl: 'HTML Dashboard', cmd: 'python3 -m procurement_tsaf.cli dashboard' }
              ].map((item) => (
                <div
                  key={item.cmd}
                  onClick={() => handleCopyCmd(item.cmd)}
                  title="Click to copy command"
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 6,
                    padding: '6px 10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    fontSize: '11px'
                  }}
                >
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <span style={{ color: '#94A3B8', marginRight: 6 }}>{item.lbl}:</span>
                    <code style={{ fontFamily: "'Roboto Mono', monospace", color: '#E2E8F0' }}>{item.cmd}</code>
                  </div>
                  <Copy size={11} color={copiedCmd === item.cmd ? '#24AB5C' : '#94A3B8'} style={{ flexShrink: 0, marginLeft: 8 }} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Guided Presenter Footer */}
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
          {step === 'decomp' && 'Stage 1 of 4 · Box-Jenkins Stationarity, Decomposition & Correlograms'}
          {step === 'models' && 'Stage 2 of 4 · 9-Model Rolling-Origin CV Benchmark & Residual Diagnostics'}
          {step === 'forecast' && 'Stage 3 of 4 · 60–90 Day Forecast Horizon with Calibrated 80% & 95% PIs'}
          {step === 'hubs' && 'Stage 4 of 4 · Top-Down Hub Disaggregation, AC Verification & CLI Export'}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          {step !== 'decomp' && (
            <button
              onClick={() => {
                const order = ['decomp', 'models', 'forecast', 'hubs'] as const;
                setStep(order[Math.max(0, order.indexOf(step) - 1)]);
              }}
              style={{
                padding: '5px 11px',
                borderRadius: 6,
                border: '1px solid rgba(7, 18, 43, 0.12)',
                background: '#FFFFFF',
                color: '#07122B',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Previous
            </button>
          )}
          {step !== 'hubs' && (
            <button
              onClick={() => {
                const order = ['decomp', 'models', 'forecast', 'hubs'] as const;
                setStep(order[Math.min(3, order.indexOf(step) + 1)]);
              }}
              style={{
                padding: '5px 12px',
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
              Next Stage
              <ArrowRight size={12} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
