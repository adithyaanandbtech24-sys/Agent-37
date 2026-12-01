import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FileCode2, ShieldCheck, TrendingUp } from 'lucide-react';
import { TsafForecastPanel } from './TsafForecastPanel';
import { TSAF_DATASETS, TsafDatasetId } from '../services/tsafEngine';

interface TsafWorkbenchProps {
  onLaunchProcurementTerminal: () => void;
  onOpenOpsConsole: () => void;
}

export const TsafWorkbench: React.FC<TsafWorkbenchProps> = ({
  onLaunchProcurementTerminal
}) => {
  const [datasetId, setDatasetId] = useState<TsafDatasetId>('air_cargo');

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#FAFBFD',
        paddingTop: 72,
        paddingBottom: 56,
        paddingLeft: 24,
        paddingRight: 24,
        boxSizing: 'border-box'
      }}
    >
      <div style={{ maxWidth: 1080, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* High-Impact Obsidian Hero Banner */}
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: 'linear-gradient(135deg, #07122B 0%, #0D1F4A 65%, #112A63 100%)',
            borderRadius: 16,
            padding: '22px 24px',
            color: '#FFFFFF',
            border: '1px solid rgba(48, 158, 254, 0.28)',
            boxShadow: '0 16px 40px rgba(7, 18, 43, 0.14)'
          }}
        >
          {/* Subtle Ambient Glow */}
          <div
            style={{
              position: 'absolute',
              top: -60,
              right: -40,
              width: 260,
              height: 260,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(48,158,254,0.28) 0%, rgba(48,158,254,0) 70%)',
              pointerEvents: 'none'
            }}
          />

          <div
            style={{
              position: 'relative',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 16
            }}
          >
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '11px', fontWeight: 700, color: '#309EFE', fontFamily: "'Roboto Mono', monospace", marginBottom: 6 }}>
                <TrendingUp size={13} />
                DOCKET / AGENT-37 · HARDWARE SUPPLY CHAIN TSAF
              </div>
              <h1
                style={{
                  fontFamily: "'Funnel Display', sans-serif",
                  fontSize: '26px',
                  fontWeight: 700,
                  color: '#FFFFFF',
                  margin: 0,
                  letterSpacing: '-0.02em'
                }}
              >
                Procurement Forecasting · Why SARIMA Wins
              </h1>
              <p style={{ fontSize: '13px', color: '#CBD5E1', margin: '5px 0 0' }}>
                20 Years of Monthly Telemetry (2007–2026) · 9 Models Tested · 1 Champion Selected
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <select
                value={datasetId}
                onChange={(e) => setDatasetId(e.target.value as TsafDatasetId)}
                aria-label="Select Procurement Dataset"
                style={{
                  padding: '9px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#FFFFFF',
                  fontFamily: "'Inter', sans-serif",
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {TSAF_DATASETS.map((ds) => (
                  <option key={ds.id} value={ds.id} style={{ color: '#07122B' }}>
                    Dataset: {ds.name}
                  </option>
                ))}
              </select>

              <button
                onClick={onLaunchProcurementTerminal}
                style={{
                  padding: '9px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#309EFE',
                  color: '#FFFFFF',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  cursor: 'pointer',
                  boxShadow: '0 6px 20px rgba(48, 158, 254, 0.4)'
                }}
              >
                Run Procurement Workflow (Live Pop-Ups)
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* 4 Crisp Hero KPI Pills */}
          <div
            style={{
              position: 'relative',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 10,
              marginTop: 18
            }}
          >
            {[
              { label: 'Champion Model', value: 'SARIMA', sub: '0.83% WAPE Error', accent: '#24AB5C' },
              { label: 'Accuracy Fit (R²)', value: '99.68%', sub: 'Ljung-Box Q=10.97 ✓', accent: '#309EFE' },
              { label: 'Data Leakage', value: '0.0', sub: '4-Fold Rolling Proof', accent: '#24AB5C' },
              { label: 'Dataset Horizon', value: '240 Mo', sub: '2007–2026 · 5 Hubs', accent: '#F59E0B' }
            ].map((k) => (
              <div
                key={k.label}
                style={{
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: 10,
                  padding: '10px 14px'
                }}
              >
                <div style={{ fontSize: '10.5px', color: '#94A3B8', fontFamily: "'Roboto Mono', monospace", textTransform: 'uppercase' }}>
                  {k.label}
                </div>
                <div style={{ fontSize: '20px', fontWeight: 700, color: k.accent, marginTop: 2, fontFamily: "'Funnel Display', sans-serif" }}>
                  {k.value}
                </div>
                <div style={{ fontSize: '11px', color: '#CBD5E1', marginTop: 1 }}>{k.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* What Our .ipynb Notebooks Do (Simple 2-Card Explainer) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 12
          }}
        >
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid rgba(7, 18, 43, 0.09)',
              borderRadius: 12,
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 5
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: "'Roboto Mono', monospace", fontSize: '11.5px', fontWeight: 700, color: '#309EFE' }}>
                <FileCode2 size={14} />
                01_All_Models_Benchmark.ipynb
              </span>
              <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#64748B', background: '#F1F5F9', padding: '2px 8px', borderRadius: 4 }}>
                The Test
              </span>
            </div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#07122B' }}>
              Tests All 9 Models Side-by-Side
            </div>
            <p style={{ fontSize: '12px', color: '#475569', margin: 0, lineHeight: 1.5 }}>
              Compares Statistical, ML, and Deep Learning models on 240 months (`0.0` leakage) to prove why <strong>SARIMA</strong> beats ARIMA and LSTM.
            </p>
          </div>

          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid rgba(36, 171, 92, 0.35)',
              borderRadius: 12,
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 5
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: "'Roboto Mono', monospace", fontSize: '11.5px', fontWeight: 700, color: '#24AB5C' }}>
                <BookOpen size={14} />
                02_Chosen_Model_SARIMA_Final.ipynb
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '10.5px', fontWeight: 700, color: '#24AB5C', background: 'rgba(36,171,92,0.1)', padding: '2px 8px', borderRadius: 4 }}>
                <CheckCircle2 size={11} />
                Final Model
              </span>
            </div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#07122B' }}>
              Runs Only SARIMA End-to-End
            </div>
            <p style={{ fontSize: '12px', color: '#475569', margin: 0, lineHeight: 1.5 }}>
              Cleans data, removes seasonality, forecasts 90 days ahead (80% &amp; 95% bands), and splits orders across our 5 global factories.
            </p>
          </div>
        </div>

        {/* Interactive Graphical TSAF Explorer */}
        <TsafForecastPanel corridor="SZX → SFO" datasetId={datasetId} />

        {/* Subtle Footer Verification Badge */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, fontSize: '11.5px', color: '#64748B' }}>
          <ShieldCheck size={13} color="#24AB5C" />
          <span>Interactive SVG Visuals · Hover charts to inspect exact values · Click any model bar to compare against SARIMA</span>
        </div>
      </div>
    </div>
  );
};
