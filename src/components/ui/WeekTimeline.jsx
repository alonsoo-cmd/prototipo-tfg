import { useEffect, useRef } from 'react';
import { CURRENT_WEEK, weekRange } from '../../domain/calendar.js';
import { ArrowRight, ChevronLeft, ChevronRight, CircleDot } from 'lucide-react';
import Icon from './Icon.jsx';
import { revealFocused, scrollBehavior } from './keyboard.js';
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
  const prevRef = useRef(null);
  const nextRef = useRef(null);
  // Control que desaparece o se deshabilita al usarlo (5.3e): a dónde va el foco tras el cambio de semana.
  const pendingFocus = useRef(null);
  const selectWeek = (week, focusTarget) => { pendingFocus.current = focusTarget; onSelectWeek(week); };

  // Mantiene visible la semana elegida (solo desplaza la tira en horizontal, nunca la página).
  useEffect(() => {
    const strip = stripRef.current;
    const card = strip?.querySelector('.week-timeline-card.selected');
    if (!strip || !card) return;
    const target = card.offsetLeft - strip.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, target), behavior: scrollBehavior() });
  }, [selectedWeek]);

  // «Semana anterior» en la primera (o «siguiente» en la última) se deshabilita: el foco pasa a la otra
  // flecha. «Volver a semana actual» desaparece: el foco pasa a la semana elegida de la tira.
  useEffect(() => {
    const target = pendingFocus.current;
    pendingFocus.current = null;
    if (!target) return;
    const element = target === 'prev' ? prevRef.current : target === 'next' ? nextRef.current : stripRef.current?.querySelector('.week-timeline-card.selected');
    if (element && !element.disabled) element.focus({ preventScroll: target === 'selected' });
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
            onClick={() => selectWeek(currentWeek, 'selected')}
            aria-label={`Volver a la semana actual, Semana ${currentWeek}`}
          >
            Volver a semana actual ({currentWeek}) <Icon icon={ArrowRight} />
          </button>
        )}
        {showArrows && weeks.length > 0 && <div className="week-timeline-arrows">
          <button ref={prevRef} type="button" className="bare-arrow" onClick={() => { const week = Math.max(firstWeek, selectedWeek - 1); selectWeek(week, week <= firstWeek ? 'next' : null); }} disabled={selectedWeek <= firstWeek} aria-label="Semana anterior"><Icon icon={ChevronLeft} /></button>
          <span aria-live="polite">Semana {selectedWeek}</span>
          <button ref={nextRef} type="button" className="bare-arrow" onClick={() => { const week = Math.min(lastWeek, selectedWeek + 1); selectWeek(week, week >= lastWeek ? 'prev' : null); }} disabled={selectedWeek >= lastWeek} aria-label="Semana siguiente"><Icon icon={ChevronRight} /></button>
        </div>}
        </div>
      </div>

      {/* Botones de selección, no pestañas (5.3c): la tira no controla un panel propio, sino la semana que
          enseña toda la página, y es una lista larga que se desplaza; cada semana es una parada del tabulador. */}
      <div ref={stripRef} className="week-timeline-strip" role="group" aria-label="Lista de semanas" onFocus={revealFocused}>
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
          <button type="button" className="with-icon" onClick={() => selectWeek(currentWeek, 'selected')}>
            Volver a la semana actual (Semana {currentWeek}) <Icon icon={ArrowRight} />
          </button>
        </div>
      )}
    </div>
  );
}
