import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FileCode2 } from 'lucide-react';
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
        paddingTop: 74,
        paddingBottom: 48,
        paddingLeft: 24,
        paddingRight: 24,
        boxSizing: 'border-box'
      }}
    >
      <div style={{ maxWidth: 1060, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Clean Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12
          }}
        >
          <div>
            <h1
              style={{
                fontFamily: "'Funnel Display', sans-serif",
                fontSize: '23px',
                fontWeight: 700,
                color: '#07122B',
                margin: 0,
                letterSpacing: '-0.02em'
              }}
            >
              Procurement TSAF · Why SARIMA Wins
            </h1>
            <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0' }}>
              240 Monthly Observations (2007–2026) · 4-Fold Rolling CV · 0.0 Data Leakage
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <select
              value={datasetId}
              onChange={(e) => setDatasetId(e.target.value as TsafDatasetId)}
              aria-label="Select Procurement Dataset"
              style={{
                padding: '8px 11px',
                borderRadius: 8,
                border: '1px solid rgba(7, 18, 43, 0.14)',
                background: '#FFFFFF',
                color: '#07122B',
                fontFamily: "'Inter', sans-serif",
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {TSAF_DATASETS.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  Dataset: {ds.name}
                </option>
              ))}
            </select>

            <button
              onClick={onLaunchProcurementTerminal}
              className="btn-primary"
              style={{
                padding: '8px 14px',
                fontSize: '12px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer'
              }}
            >
              Run Procurement Workflow (Live TSAF Pop-Ups)
              <ArrowRight size={13} />
            </button>
          </div>
        </div>

        {/* What Our .ipynb Notebooks Do (Zero Clutter 2-Card Explainer) */}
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
              padding: '14px 16px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: "'Roboto Mono', monospace", fontSize: '11.5px', fontWeight: 700, color: '#309EFE' }}>
                <FileCode2 size={14} />
                01_All_Models_Benchmark.ipynb
              </span>
              <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#64748B', background: '#F1F5F9', padding: '2px 8px', borderRadius: 4 }}>
                Model Selection
              </span>
            </div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#07122B', marginBottom: 4 }}>
              Benchmarks All 9 Models Side-by-Side
            </div>
            <p style={{ fontSize: '12px', color: '#475569', margin: 0, lineHeight: 1.5 }}>
              Tests Statistical, Exponential, ML (Random Forest), Deep Learning (LSTM), and Ensemble models on 4 chronological folds (`0.0` leakage) to prove why <strong>SARIMA</strong> is selected.
            </p>
          </div>

          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid rgba(36, 171, 92, 0.32)',
              borderRadius: 12,
              padding: '14px 16px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: "'Roboto Mono', monospace", fontSize: '11.5px', fontWeight: 700, color: '#24AB5C' }}>
                <BookOpen size={14} />
                02_Chosen_Model_SARIMA_Final.ipynb
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '10.5px', fontWeight: 700, color: '#24AB5C', background: 'rgba(36,171,92,0.1)', padding: '2px 8px', borderRadius: 4 }}>
                <CheckCircle2 size={11} />
                Final Production
              </span>
            </div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#07122B', marginBottom: 4 }}>
              End-to-End Pipeline Using Only SARIMA(1,1,1)(1,1,1)₁₂
            </div>
            <p style={{ fontSize: '12px', color: '#475569', margin: 0, lineHeight: 1.5 }}>
              Runs Ingestion &rarr; Box-Cox (&lambda;=0.148) &rarr; ADF (p=0.0003) &rarr; SARIMA (0.83% WAPE) &rarr; 90-Day Forecast (80/95% PIs) &rarr; 5-Hub PO Allocation. (Modular steps in <code>notebooks/00–04</code>.)
            </p>
          </div>
        </div>

        {/* Clean 3-Tab Graphical TSAF Explorer */}
        <TsafForecastPanel corridor="SZX → SFO" datasetId={datasetId} />
      </div>
    </div>
  );
};
