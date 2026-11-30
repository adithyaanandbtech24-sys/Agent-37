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
    stepLabel: 'Step 1 · Order & Part Details',
    tsafConcept: 'Cleaning Data & Checking Busy Seasons',
    howUsed:
      'We look at 20 years of past orders to see which months are normally busy (like before holidays) and smooth out sudden price jumps so we know the real demand before asking suppliers for quotes.',
    formulaOrMetric: '240 Months Checked · 17 Unusual Spikes Found & Handled',
    notebookRef: '02_Chosen_Model_SARIMA_Final.ipynb (Steps 2–5)'
  },
  sourcing: {
    stepLabel: 'Step 2 · Finding Suppliers',
    tsafConcept: 'Splitting Total Demand Across 5 Factories',
    howUsed:
      'We take our total 90-day forecast (650.20) and divide it fairly across our 5 factory hubs — Shenzhen (34%), Taichung (24%), Torrance (18%), Lake Constance (14%), and Mexicali (10%) — to see who has free capacity.',
    formulaOrMetric: 'All 5 Factory Shares Add Up 100% Exactly (0.000000 Error)',
    notebookRef: '02_Chosen_Model_SARIMA_Final.ipynb (Step 8)'
  },
  shipping: {
    stepLabel: 'Step 3 · Booking Air Freight',
    tsafConcept: 'SARIMA Forecast + Safe Price Range (80% & 95%)',
    howUsed:
      'Our best model (SARIMA) predicts shipping demand 30, 60, and 90 days ahead. If the forecast shows flights getting crowded, we book cargo space 21+ days early so we do not pay expensive last-minute rates.',
    formulaOrMetric: 'SARIMA Error = 0.83% (99.7% Match) · Safe Band: [631.6 – 668.8]',
    notebookRef: '01_All_Models_Benchmark.ipynb & 02_Chosen_Model_SARIMA_Final.ipynb (Step 7)'
  },
  dock: {
    stepLabel: 'Step 4 · Delivery & Invoice Check',
    tsafConcept: 'Spotting Delays & Learning From Actuals',
    howUsed:
      'We compare the real delivery time and final bill against what SARIMA predicted. If a shipment is unusually late or costly, we flag it as an anomaly and feed the real numbers back to keep future forecasts sharp.',
    formulaOrMetric: 'Forecast Errors Are Pure Random Noise ✓ · Zero Data Leakage (0.0)',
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
