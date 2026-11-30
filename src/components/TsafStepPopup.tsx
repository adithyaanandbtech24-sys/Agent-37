import React from 'react';
import { BookOpen, Sparkles, X, ArrowRight } from 'lucide-react';

export type ProcurementWorkflowStep = 'spec' | 'sourcing' | 'shipping' | 'dock';

interface TsafConceptInfo {
  stepLabel: string;
  tsafConcept: string;
  howUsed: string;
  formulaOrMetric: string;
  notebookRef: string;
}

const STEP_TSAF_MAP: Record<ProcurementWorkflowStep, TsafConceptInfo> = {
  spec: {
    stepLabel: 'Step 1 Executed · Requisition & BOM Spec',
    tsafConcept: 'Time Series Ingestion, Box-Cox (λ = 0.148) & Seasonality Check',
    howUsed:
      'Your BOM quantity is mapped onto 240 months (2007–2026) of procurement telemetry. Box-Cox stabilizes expanding variance and 2×12 decomposition separates secular growth (+2.18/mo) from Q3/Q4 factory rushes before quoting.',
    formulaOrMetric: 'ADF Stationary p = 0.0003 · 17 Historical Shocks Flagged (|z| ≥ 1.95)',
    notebookRef: '02_Chosen_Model_SARIMA_Final.ipynb (Steps 2–5)'
  },
  sourcing: {
    stepLabel: 'Step 2 Executed · Global Hub & AVL Sourcing',
    tsafConcept: 'Top-Down Hub Disaggregation (Macro → 5 Hubs)',
    howUsed:
      'The macro SARIMA +90d demand forecast (650.20 pts) is disaggregated top-down across Shenzhen (34%), Taichung (24%), Torrance (18%), Lake Constance (14%), and Mexicali (10%) to rank which suppliers have spare capacity.',
    formulaOrMetric: 'Max Reconciliation Error = 0.000000 · Exact Hub Sum Additivity',
    notebookRef: '02_Chosen_Model_SARIMA_Final.ipynb (Step 8)'
  },
  shipping: {
    stepLabel: 'Step 3 Executed · Carrier Dispatch & Flight Watch',
    tsafConcept: 'SARIMA(1,1,1)(1,1,1)₁₂ Forecast & 80% / 95% Prediction Intervals',
    howUsed:
      'Our #1 model (SARIMA) projects air-cargo spot rates +30d/+60d/+90d ahead. When the 80% upper prediction band breaches corridor capacity, Docket locks e-AWB contract freight 21+ days early to avoid spot charter surcharges.',
    formulaOrMetric: 'SARIMA WAPE = 0.83% · R² = 0.9968 · +90d 80% PI [631.6, 668.8]',
    notebookRef: '01_All_Models_Benchmark.ipynb & 02_Chosen_Model_SARIMA_Final.ipynb (Step 7)'
  },
  dock: {
    stepLabel: 'Step 4 Executed · Dock Scan, QA & 3-Way Match',
    tsafConcept: 'Residual White-Noise Check (Ljung-Box Q) & Anomaly Feedback',
    howUsed:
      'Actual landed cost and supplier lead time (Lead_Time_Days) are compared against SARIMA predictions. Any variance exceeding |z| ≥ 1.95 is flagged as a shock anomaly and fed back into the next rolling fold with 0.0 leakage.',
    formulaOrMetric: 'Ljung-Box Q = 10.97 (< 15.51 White Noise ✓) · Data Leakage = 0.0',
    notebookRef: '02_Chosen_Model_SARIMA_Final.ipynb (Steps 4 & 7)'
  }
};

interface TsafStepPopupProps {
  step: ProcurementWorkflowStep | null;
  onClose: () => void;
  onOpenTsafPage?: () => void;
}

export const TsafStepPopup: React.FC<TsafStepPopupProps> = ({ step, onClose, onOpenTsafPage }) => {
  if (!step) return null;
  const info = STEP_TSAF_MAP[step];

  return (
    <div
      role="dialog"
      aria-label="TSAF Concept Explanation"
      style={{
        position: 'fixed',
        bottom: 22,
        right: 22,
        zIndex: 1200,
        width: 'min(410px, calc(100vw - 32px))',
        background: '#07122B',
        color: '#F8FAFC',
        borderRadius: 14,
        border: '1px solid rgba(48, 158, 254, 0.45)',
        boxShadow: '0 20px 48px rgba(7, 18, 43, 0.35)',
        padding: '16px 18px',
        fontFamily: "'Inter', sans-serif"
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: '11px',
            fontWeight: 700,
            color: '#309EFE',
            fontFamily: "'Roboto Mono', monospace"
          }}
        >
          <Sparkles size={13} />
          {info.stepLabel}
        </span>
        <button
          onClick={onClose}
          aria-label="Close TSAF popup"
          style={{
            background: 'rgba(255,255,255,0.08)',
            border: 'none',
            borderRadius: 6,
            color: '#94A3B8',
            width: 24,
            height: 24,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer'
          }}
        >
          <X size={14} />
        </button>
      </div>

      <div style={{ fontSize: '14px', fontWeight: 700, color: '#FFFFFF', marginBottom: 6 }}>
        TSAF Used: {info.tsafConcept}
      </div>

      <p style={{ fontSize: '12.5px', color: '#CBD5E1', lineHeight: 1.5, margin: '0 0 10px 0' }}>
        {info.howUsed}
      </p>

      <div
        style={{
          background: 'rgba(36, 171, 92, 0.14)',
          border: '1px solid rgba(36, 171, 92, 0.35)',
          borderRadius: 8,
          padding: '7px 10px',
          fontFamily: "'Roboto Mono', monospace",
          fontSize: '11px',
          color: '#6EE7B7',
          marginBottom: 10
        }}
      >
        {info.formulaOrMetric}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '10.5px', color: '#94A3B8', fontFamily: "'Roboto Mono', monospace" }}>
          <BookOpen size={12} color="#309EFE" />
          {info.notebookRef}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          {onOpenTsafPage && (
            <button
              onClick={() => {
                onClose();
                onOpenTsafPage();
              }}
              style={{
                background: 'rgba(48, 158, 254, 0.16)',
                border: '1px solid rgba(48, 158, 254, 0.4)',
                color: '#309EFE',
                borderRadius: 6,
                padding: '5px 9px',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              View TSAF Proof
            </button>
          )}
          <button
            onClick={onClose}
            style={{
              background: '#309EFE',
              border: 'none',
              color: '#FFFFFF',
              borderRadius: 6,
              padding: '5px 11px',
              fontSize: '11px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              cursor: 'pointer'
            }}
          >
            Got it
            <ArrowRight size={11} />
          </button>
        </div>
      </div>
    </div>
  );
};
