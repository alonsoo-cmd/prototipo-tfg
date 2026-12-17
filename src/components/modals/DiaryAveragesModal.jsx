import { useState, useMemo } from 'react';
import { getWeekDateRange } from '../ui/WeekTimeline.jsx';
import { isRecorded } from '../../data/trainingHistory.js';
import { wellbeingFields } from '../../domain/wellbeing.js';
import { wellbeingColor } from '../../domain/intensity.js';
import './DiaryAveragesModal.css';
import InfoTip, { TermLabel } from '../ui/InfoTip.jsx';
import HrPercent from '../ui/HrPercent.jsx';
import ModalShell from './ModalShell.jsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Icon from '../ui/Icon.jsx';

const monthFormatter = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });


/** `history`: el historial por rol de Diario (`historyForRole`), el mismo que usan Inicio y Datos. */
export default function DiaryAveragesModal({ onClose, history, coachWeeks, currentWeek, fcMax = 200 }) {
  const [mode, setMode] = useState('weekly');
  const [selectedWeek, setSelectedWeek] = useState(currentWeek);

  const availableMonths = useMemo(() => {
    return [...new Set(history.map((r) => r.date.slice(0, 7)))].sort();
  }, [history]);

  const [selectedMonthIndex, setSelectedMonthIndex] = useState(() => {
    const record = history.find((r) => r.preparationWeek === currentWeek);
    if (record) {
      const index = availableMonths.indexOf(record.date.slice(0, 7));
      return index >= 0 ? index : 0;
    }
    return Math.max(0, availableMonths.length - 1); // semana futura sin registros (Grupo): el último mes con datos
  });

  const selectedMonth = availableMonths[selectedMonthIndex] || '';

  // Solo días ya registrados: hoy, si está pendiente, no cuenta para las medias.
  const records = useMemo(() => {
    const reported = history.filter(isRecorded);
    if (mode === 'weekly') {
      return reported.filter((r) => r.preparationWeek === selectedWeek);
    }
    return reported.filter((r) => r.date.startsWith(selectedMonth));
  }, [mode, selectedWeek, selectedMonth, history]);

  const averages = useMemo(() => computeAverages(records), [records]);

  const weekPhase = coachWeeks.find((w) => w.number === selectedWeek)?.phase || '';
  const weekDateRange = getWeekDateRange(selectedWeek);
  const monthLabel = selectedMonth
    ? capitalize(monthFormatter.format(new Date(`${selectedMonth}-01T00:00:00Z`)))
    : '';
  const maxWeek = coachWeeks.length;

  return (
    <ModalShell className="diary-averages-modal" labelledBy="diary-averages-title" onClose={onClose}>
        <h2 id="diary-averages-title">Valores medios</h2>
        <p className="muted">Medias de todas las variables registradas en el diario.</p>

        {/* ── Mode toggle ── */}
        <div className="averages-mode-toggle" role="tablist" aria-label="Tipo de agrupación">
          <button
            role="tab"
            aria-selected={mode === 'weekly'}
            className={mode === 'weekly' ? 'active' : ''}
            onClick={() => setMode('weekly')}
          >
            Semanal
          </button>
          <button
            role="tab"
            aria-selected={mode === 'monthly'}
            className={mode === 'monthly' ? 'active' : ''}
            onClick={() => setMode('monthly')}
          >
            Mensual
          </button>
        </div>

        {/* ── Period navigation ── */}
        <div className="averages-period-nav">
          {mode === 'weekly' ? (
            <>
              <button type="button" className="bare-arrow" onClick={() => setSelectedWeek(Math.max(1, selectedWeek - 1))} aria-label="Semana anterior"><Icon icon={ChevronLeft} /></button>
              <div>
                <strong>Semana {selectedWeek}</strong>
                <small>{weekPhase} · {weekDateRange}</small>
              </div>
              <button type="button" className="bare-arrow" onClick={() => setSelectedWeek(Math.min(maxWeek, selectedWeek + 1))} aria-label="Semana siguiente"><Icon icon={ChevronRight} /></button>
            </>
          ) : (
            <>
              <button type="button" className="bare-arrow" onClick={() => setSelectedMonthIndex(Math.max(0, selectedMonthIndex - 1))} aria-label="Mes anterior"><Icon icon={ChevronLeft} /></button>
              <div>
                <strong>{monthLabel}</strong>
              </div>
              <button type="button" className="bare-arrow" onClick={() => setSelectedMonthIndex(Math.min(availableMonths.length - 1, selectedMonthIndex + 1))} aria-label="Mes siguiente"><Icon icon={ChevronRight} /></button>
            </>
          )}
        </div>

        <div className="averages-days-count">
          {records.length} {records.length === 1 ? 'día con datos' : 'días con datos'}
        </div>

        {averages ? (
          <div className="averages-blocks">
            {/* ── Training ── */}
            <div className="averages-block">
              <div className="averages-block-title">Entrenamiento</div>
              <div className="averages-metrics-grid has-hero-row">
                <AvgMetric label="Distancia" value={fmt(averages.distanceAvg, 1)} unit="km/día" hero />
                <AvgMetric label="Duración" value={fmt(averages.minutesAvg, 0)} unit="min/día" />
                <AvgMetric label="FC media" value={fmt(averages.averageHr, 0)} unit="ppm" />
                <AvgMetric label="% FC máx medio" value={<HrPercent averageHr={averages.averageHr} fcMax={fcMax} />} />
              </div>
              <div className="averages-totals">
                Totales: <span className="num">{fmt(averages.distanceTotal, 1)}</span> km · <span className="num">{fmt(averages.minutesTotal, 0)}</span> min
              </div>
            </div>

            {/* ── Health ── */}
            <div className="averages-block">
              <div className="averages-block-title">Salud</div>
              <div className="averages-metrics-grid two-cols">
                <AvgMetric label="FC en reposo" value={fmt(averages.restingHr, 0)} unit="ppm" hero />
                <AvgMetric label="HRV" value={fmt(averages.hrv, 0)} unit="ms" />
              </div>
            </div>

            {/* ── Wellbeing ── */}
            <div className="averages-block">
              <div className="averages-block-title">Bienestar personal <small>Escala 1–10</small></div>
              <div className="averages-wellbeing-list">
                {wellbeingFields.map(([key, label]) => (
                  <WellbeingBar key={key} label={label} value={averages[key]} />
                ))}
              </div>
              <div className="averages-wt-total is-hero">
                Media WT total <InfoTip term="wt" />: <strong><span className="num">{fmt(averages.wellbeingTotalAvg, 1)}</span>{averages.wellbeingTotalAvg !== null && <> <span className="unit">/ 50</span></>}</strong>
              </div>
            </div>
          </div>
        ) : (
          <div className="averages-empty">
            <p>No hay datos registrados en este periodo.</p>
          </div>
        )}

        <div className="inline-actions">
          <button className="button primary" type="button" onClick={onClose}>Cerrar</button>
        </div>
    </ModalShell>
  );
}

/* ── Sub-components ── */

/** Media de una variable. `hero`: la protagonista de su bloque (4.7b), con la cifra en mono y la unidad aparte. */
function AvgMetric({ label, value, unit: valueUnit, hero = false }) {
  const unit = value === '—' ? '' : valueUnit; // sin dato, sin unidad
  return (
    <div className={`avg-metric${hero ? ' is-hero' : ''}`}>
      <span className="avg-metric-label"><TermLabel>{label}</TermLabel></span>
      {hero
        ? <strong className="avg-metric-value"><span className="num">{value}</span>{unit && <> <span className="unit">{unit}</span></>}</strong>
        : <strong className="avg-metric-value">{value}<small>{unit ? ` ${unit}` : ''}</small></strong>}
    </div>
  );
}

function WellbeingBar({ label, value }) {
  const numValue = value ?? 0;
  const color = numValue === 0 ? 'var(--ink-t50)' : wellbeingColor(numValue);
  const widthPercent = numValue ? (numValue / 10) * 100 : 0;

  return (
    <div className="avg-wellbeing-row">
      <span className="avg-wellbeing-label">{label}</span>
      <div className="avg-wellbeing-track">
        <div className="avg-wellbeing-fill" style={{ width: `${widthPercent}%`, background: color }} />
      </div>
      <strong className="avg-wellbeing-value" style={{ color }}>{value !== null ? fmt(value, 1) : '—'}</strong>
    </div>
  );
}

/* ── Helpers ── */

function computeAverages(records) {
  if (!records.length) return null;

  const avg = (values) => {
    const valid = values.filter((v) => Number.isFinite(v) && v > 0);
    return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
  };

  const sum = (values) => values.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);

  return {
    daysCount: records.length,
    distanceTotal: sum(records.map((r) => r.distance)),
    distanceAvg: avg(records.map((r) => r.distance)),
    minutesTotal: sum(records.map((r) => r.minutes)),
    minutesAvg: avg(records.map((r) => r.minutes)),
    averageHr: avg(records.map((r) => r.averageHr)),
    restingHr: avg(records.map((r) => r.restingHr)),
    hrv: avg(records.map((r) => r.hrv)),
    mood: avg(records.map((r) => r.mood)),
    fatigue: avg(records.map((r) => r.fatigue)),
    soreness: avg(records.map((r) => r.soreness)),
    sleep: avg(records.map((r) => r.sleep)),
    stress: avg(records.map((r) => r.stress)),
    wellbeingTotalAvg: avg(records.map((r) => r.wellbeingTotal)),
  };
}

function fmt(value, decimals = 0) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: decimals }).format(value);
}

function capitalize(value) {
  return value.charAt(0).toLocaleUpperCase('es-ES') + value.slice(1);
}
