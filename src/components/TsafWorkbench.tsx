import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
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
        paddingBottom: 40,
        paddingLeft: 24,
        paddingRight: 24,
        boxSizing: 'border-box'
      }}
    >
      <div style={{ maxWidth: 1080, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Minimal Header */}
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
                fontSize: '22px',
                fontWeight: 700,
                color: '#07122B',
                margin: 0,
                letterSpacing: '-0.02em'
              }}
            >
              Procurement Time Series Analysis &amp; Forecasting
            </h1>
            <p style={{ fontSize: '12.5px', color: '#64748B', margin: '3px 0 0' }}>
              Preprocessing · Decomposition · ARIMA / SARIMA / Holt-Winters / ML Comparison · Future Forecast
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <select
              value={datasetId}
              onChange={(e) => setDatasetId(e.target.value as TsafDatasetId)}
              aria-label="Select Procurement Dataset"
              style={{
                padding: '7px 10px',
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
                padding: '7px 14px',
                fontSize: '12px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer'
              }}
            >
              Procurement Terminal
              <ArrowRight size={13} />
            </button>
          </div>
        </div>

        {/* Plain-English Procurement ↔ TSAF Bridge */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 10
          }}
        >
          {[
            {
              step: '1 · Historical Telemetry',
              tsaf: 'Decomposition & Stationarity',
              why: 'Separates freight inflation from Q3/Q4 factory rushes & shocks (2008 GFC, 2020 COVID, 2024 Red Sea).'
            },
            {
              step: '2 · Choosing 1 Model',
              tsaf: 'SARIMA (0.83% WAPE)',
              why: 'Beats ARIMA & LSTM because only SARIMA models the 12-month factory cycle cleanly.'
            },
            {
              step: '3 · Risk & Buffering',
              tsaf: '80% & 95% Intervals',
              why: 'Sets safety-stock buffers and locks e-AWB air-cargo contracts before spot rates spike.'
            },
            {
              step: '4 · Supplier Execution',
              tsaf: 'Top-Down Hub Split',
              why: 'Allocates macro demand to Shenzhen, Taichung, Torrance, Lake Constance & Mexicali POs.'
            }
          ].map((c) => (
            <div
              key={c.step}
              style={{
                background: '#FFFFFF',
                border: '1px solid rgba(7, 18, 43, 0.08)',
                borderRadius: 10,
                padding: '10px 12px'
              }}
            >
              <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#309EFE', fontFamily: "'Roboto Mono', monospace" }}>
                {c.step} → {c.tsaf}
              </div>
              <div style={{ fontSize: '11.5px', color: '#475569', marginTop: 4, lineHeight: 1.4 }}>
                {c.why}
              </div>
            </div>
          ))}
        </div>

        {/* Clean 4-Step TSAF Panel */}
        <TsafForecastPanel corridor="SZX → SFO" datasetId={datasetId} />
      </div>
    </div>
  );
};
