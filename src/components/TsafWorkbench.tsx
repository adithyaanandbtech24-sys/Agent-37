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

        {/* Clean 3-Step TSAF Panel */}
        <TsafForecastPanel corridor="SZX → SFO" datasetId={datasetId} />
      </div>
    </div>
  );
};
