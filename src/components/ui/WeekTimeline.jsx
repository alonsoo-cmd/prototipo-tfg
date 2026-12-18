import { useEffect, useRef } from 'react';
import { CURRENT_WEEK, weekRange } from '../../domain/calendar.js';
import { ArrowRight, ChevronLeft, ChevronRight, CircleDot } from 'lucide-react';
import Icon from './Icon.jsx';
import './WeekTimeline.css';

export function getWeekStatus(weekNumber, currentWeek = CURRENT_WEEK) {
  if (weekNumber < currentWeek) return 'past';
  if (weekNumber === currentWeek) return 'current';
  return 'future';
}

export function getWeekStatusLabel(status) {
  switch (status) {
    case 'past':
      return 'Realizada';
    case 'current':
      return 'Actual';
    case 'future':
      return 'Planificada';
    default:
      return '';
  }
}

/** Rango de fechas de la semana: «2 — 8 nov». */
export function getWeekDateRange(weekNumber) {
  return weekRange(weekNumber);
}

export default function WeekTimeline({
  weeks = [],
  selectedWeek,
  onSelectWeek,
  currentWeek = CURRENT_WEEK,
  showReturnButton = true,
  title = 'Histórico de la preparación',
  subtitle = 'Navegar por semanas',
  showArrows = true,
}) {
  const isViewingDifferentWeek = selectedWeek !== currentWeek;
  const selectedStatus = getWeekStatus(selectedWeek, currentWeek);
  const stripRef = useRef(null);
  const weekNumbers = weeks.map((item) => item.number);
  const firstWeek = Math.min(...weekNumbers);
  const lastWeek = Math.max(...weekNumbers);

  // Mantiene visible la semana elegida (solo desplaza la tira en horizontal, nunca la página).
  useEffect(() => {
    const strip = stripRef.current;
    const card = strip?.querySelector('.week-timeline-card.selected');
    if (!strip || !card) return;
    const target = card.offsetLeft - strip.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [selectedWeek]);

  return (
    <div className="week-timeline-container" aria-label="Histórico de semanas de la preparación">
      <div className="week-timeline-header">
        <div className="week-timeline-title">
          <span className="eyebrow">{title.toUpperCase()}</span>
          <strong>{subtitle}</strong>
        </div>
        <div className="week-timeline-actions">
        {showReturnButton && isViewingDifferentWeek && (
          <button
            type="button"
            className="return-current-week-btn with-icon"
            onClick={() => onSelectWeek(currentWeek)}
            aria-label={`Volver a la semana actual, Semana ${currentWeek}`}
          >
            Volver a semana actual ({currentWeek}) <Icon icon={ArrowRight} />
          </button>
        )}
        {showArrows && weeks.length > 0 && <div className="week-timeline-arrows">
          <button type="button" className="bare-arrow" onClick={() => onSelectWeek(Math.max(firstWeek, selectedWeek - 1))} disabled={selectedWeek <= firstWeek} aria-label="Semana anterior"><Icon icon={ChevronLeft} /></button>
          <span aria-live="polite">Semana {selectedWeek}</span>
          <button type="button" className="bare-arrow" onClick={() => onSelectWeek(Math.min(lastWeek, selectedWeek + 1))} disabled={selectedWeek >= lastWeek} aria-label="Semana siguiente"><Icon icon={ChevronRight} /></button>
        </div>}
        </div>
      </div>

      {/* Botones de selección, no pestañas (5.3c): la tira no controla un panel propio, sino la semana que
          enseña toda la página, y es una lista larga que se desplaza; cada semana es una parada del tabulador. */}
      <div ref={stripRef} className="week-timeline-strip" role="group" aria-label="Lista de semanas">
        {weeks.map((item) => {
          const weekNum = item.number;
          const status = getWeekStatus(weekNum, currentWeek);
          const isSelected = weekNum === selectedWeek;
          const dateRange = getWeekDateRange(weekNum);

          return (
            <button
              key={weekNum}
              type="button"
              aria-pressed={isSelected}
              className={`week-timeline-card ${status} ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelectWeek(weekNum)}
            >
              <div className="week-timeline-card-top">
                <span className="week-timeline-num">Semana {weekNum}</span>
                <span className={`week-timeline-badge with-icon ${status}`}>
                  {status === 'past' && '✓ Realizada'}
                  {status === 'current' && <><Icon icon={CircleDot} size={12} /> Actual</>}
                  {status === 'future' && 'Planificada'}
                </span>
              </div>
              <span className="week-timeline-dates">{dateRange}</span>
              <span className="week-timeline-phase">{item.phase || 'Fase activa'}</span>
            </button>
          );
        })}
      </div>

      {isViewingDifferentWeek && (
        <div className={`week-history-alert ${selectedStatus}`} role="status">
          <span>
            {selectedStatus === 'past'
              ? `Estás consultando el histórico de la Semana ${selectedWeek} (Realizada).`
              : `Estás consultando la planificación de la Semana ${selectedWeek} (Planificada).`}
          </span>
          <button type="button" className="with-icon" onClick={() => onSelectWeek(currentWeek)}>
            Volver a la semana actual (Semana {currentWeek}) <Icon icon={ArrowRight} />
          </button>
        </div>
      )}
    </div>
  );
}
