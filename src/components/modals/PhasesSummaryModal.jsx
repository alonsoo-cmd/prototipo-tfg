import { getWeekStatus } from '../ui/WeekTimeline.jsx';
import { format } from '../../utils/format.js';
import { ArrowRight, ChevronDown, CircleDot, Footprints } from 'lucide-react';
import Icon from '../ui/Icon.jsx';

/** Resumen de la preparación agrupado por fases y semanas. */
export default function PhasesSummaryModal({ preparation, coachWeeks, week, onSelectWeek, onClose }) {
  const phases = Object.values(coachWeeks.reduce((groups, planWeek) => {
    const phase = planWeek.phase || 'Sin fase';
    groups[phase] ||= { name: phase, weeks: [] };
    groups[phase].weeks.push(planWeek);
    return groups;
  }, {}));

  return <>
    <div className="eyebrow">PREPARACIÓN ACTIVA · {preparation?.duration || '12 semanas'}</div>
    <h2 id="app-modal-title">Semanas y fases</h2>
    <p className="muted">Objetivos: {(preparation?.objectives || []).map((objective) => `${objective.name} (${objective.distance})`).join(' · ') || 'Media Maratón Madrid'}.</p>
    <div className="phase-workout-list">{phases.map((phase) => <details className="phase-workout-group" key={phase.name} open={phase.weeks.some((planWeek) => planWeek.number === week)}>
      <summary>{phase.name}<small>{phase.weeks.length} {phase.weeks.length === 1 ? 'semana' : 'semanas'}</small><Icon icon={ChevronDown} className="summary-chevron" /></summary>
      {phase.weeks.map((planWeek) => {
        const status = getWeekStatus(planWeek.number);
        return <details className={`phase-week ${planWeek.number === week ? 'current' : ''}`} key={planWeek.number} open={planWeek.number === week}>
          <summary style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>Semana {planWeek.number}</span>
            <span className={`week-timeline-badge with-icon ${status}`}>
              {status === 'past' && '✓ Realizada'}
              {status === 'current' && <><Icon icon={CircleDot} size={12} /> Actual</>}
              {status === 'future' && 'Planificada'}
            </span>
            {planWeek.number === week && <small>Semana seleccionada</small>}
            <button
              type="button"
              className="text-button with-icon"
              style={{ marginLeft: 'auto', fontSize: 'var(--text-sm)' }}
              onClick={(event) => {
                event.stopPropagation();
                onSelectWeek(planWeek.number);
              }}
            >
              Ir a semana <Icon icon={ArrowRight} />
            </button>
            <Icon icon={ChevronDown} className="summary-chevron" />
          </summary>
          <div className="phase-week-workouts">{planWeek.days.filter((day) => day.type).map((day) => <div className="phase-workout-item" key={day.day}>
            <div><b>{day.day} · {day.type}</b><small>{day.date} {day.month}</small></div>
            <p>{day.desc || day.blocks || 'Sin descripción'}</p>
            <span>{day.mins || 0} min · {format(day.km)} km{day.shoes && <> · <Icon icon={Footprints} size={14} label="Zapatillas" /> {day.shoes}</>}</span>
          </div>)}{!planWeek.days.some((day) => day.type) && <p className="phase-no-workouts">Todavía no hay entrenamientos planificados para esta semana.</p>}</div>
        </details>;
      })}
    </details>)}</div>
    <button className="button primary" onClick={onClose}>Cerrar resumen</button>
  </>;
}
