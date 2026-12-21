import { useMemo, useState } from 'react';
import { isRecorded, journalValues, sessionWithRecord, weekIntensitySummary } from '../../data/trainingHistory.js';
import WorkoutStatus, { statusGlyphs } from '../ui/WorkoutStatus.jsx';
import { JournalModal } from '../journal/JournalModal.jsx';
import { logKey } from '../../domain/training.js';
import { format } from '../../utils/format.js';
import SoftHyphens from '../ui/SoftHyphens.jsx';
import { sessionDate, sessionDateKey, sessionDayFields, today, todayKey } from '../../domain/calendar.js';
import HrPercent from '../ui/HrPercent.jsx';
import { ArrowUpRight, CalendarDays, Footprints, NotebookPen, Square } from 'lucide-react';
import Icon from '../ui/Icon.jsx';
import { revealFocused } from '../ui/keyboard.js';
import './WeekBoard.css';

/**
 * Tablero de la semana completa con su resumen de carga: el de Diario, también en Inicio.
 * Cada columna comparte filas con las demás (subgrid), así que tarjeta, estado, botón y pie
 * quedan alineados en los siete días aunque las tarjetas tengan textos de distinta longitud.
 */
export default function WeekBoard({ role, week, sessions, history, onSession, setTrainingLogs, trainingLogs, fcMax = 200, athleteProfile, onSaved }) {
  const [journalDay, setJournalDay] = useState(null);
  const recordsById = useMemo(() => new Map(history.map((record) => [record.id, record])), [history]);

  const saveJournal = (day, values) => {
    setTrainingLogs((current) => ({ ...current, [logKey(week, day)]: values }));
    setJournalDay(null);
    onSaved?.(`Registro del ${day.toLocaleLowerCase('es-ES')} guardado`);
  };

  return (
    <section className="week-layout">
      <div className="week-board" onFocus={revealFocused}>
        <div className="week-grid">
          {sessions.map((session) => {
            const isFuture = sessionDate(week, session.day) > today();
            const isRest = !session.type || session.type === 'Descanso';
            const isToday = sessionDateKey(week, session.day) === todayKey();

            const record = recordsById.get(logKey(week, session.day));
            const hasEntry = isRecorded(record);
            // Sin estado: futuro, descanso o pendiente (hoy sin registrar).
            const status = record?.completionStatus === 'unreported' ? undefined : record?.completionStatus;

            const isCompleted = status === 'completed';
            const isPartial = status === 'partial';
            const isMissed = status === 'missed';

            let nextStatus;
            if (!status) nextStatus = 'completed';
            else if (isCompleted) nextStatus = 'partial';
            else if (isPartial) nextStatus = 'missed';
            else if (isMissed) nextStatus = 'completed';

            const icon = statusGlyphs[status] || <Icon icon={Square} />;
            const label = isCompleted ? 'Hecho' : isPartial ? 'A medias' : isMissed ? 'No hecho' : 'Marcar';
            // Nombre con el día: los siete botones decían solo «Hecho», «A medias» o «Marcar» (5.3f).
            const { date: dayNumber, month } = sessionDayFields(week, session.day);
            const attendanceState = isRest ? 'descanso' : status ? label.toLocaleLowerCase('es-ES') : isFuture ? 'aún no' : 'sin marcar';
            const attendanceLabel = `${session.day} ${dayNumber} ${month}: ${attendanceState}`;

            return (
              <article className={`day-column${isToday ? ' is-today' : ''}`} key={session.day}>
                <div className="day-heading" {...(isToday && { 'aria-current': 'date' })}><span>{session.day}</span><b>{sessionDate(week, session.day).getUTCDate()}</b>{isToday && <small>Hoy</small>}</div>
                <button className={`session-card ${session.tone}`} onClick={() => onSession(sessionWithRecord(session, record), week)}>
                  <div className="card-title"><SoftHyphens text={session.type} /><Icon icon={ArrowUpRight} size={14} /></div>
                  <div className="card-desc"><SoftHyphens text={session.desc} /></div>
                  {session.shoes && <div className="session-shoes-note with-icon"><Icon icon={Footprints} size={14} label="Zapatillas" />{session.shoes}</div>}
                  {/* Sin minutos ni km (descanso), una sola «—» (D27). */}
                  <div className="card-meta">
                    {session.mins || session.km ? <>
                      <span>{session.mins ? `${session.mins} min` : '—'}</span>
                      <span>{session.km ? `${format(session.km)} km` : '—'}</span>
                    </> : <span>—</span>}
                  </div>
                  <div className={`card-state ${status || ''}`}><i />{status ? record.status : session.state}</div>
                </button>
                <div className="diary-workout-status"><WorkoutStatus status={status || null} /></div>
                {role !== 'grupo' ? (
                  <button
                    className={`journal-button ${hasEntry ? 'has-entry' : ''}`}
                    onClick={() => setJournalDay(session)}
                    aria-label={`Abrir diario de entrenamiento del ${session.day}`}
                    title={isFuture ? 'No puedes registrar días futuros' : 'Registrar entrenamiento y bienestar'}
                    disabled={isFuture}
                    style={{ opacity: isFuture ? 0.5 : 1, cursor: isFuture ? 'not-allowed' : 'pointer' }}
                  >
                    <span aria-hidden="true"><Icon icon={NotebookPen} /></span>
                    <span>{hasEntry ? 'Editar' : 'Registrar'}</span>
                  </button>
                ) : (
                  <button
                    className={`journal-button ${isCompleted || isPartial ? 'has-entry' : ''}`}
                    onClick={() => {
                      const key = logKey(week, session.day);
                      setTrainingLogs((prev) => ({ ...prev, [key]: { ...prev[key], completionStatus: nextStatus } }));
                    }}
                    aria-label={attendanceLabel}
                    title={isRest ? 'Día de descanso: no hay asistencia que marcar' : isFuture ? 'No puedes registrar asistencia de días futuros' : 'Marcar asistencia'}
                    disabled={isFuture || isRest}
                    style={{ opacity: isFuture || isRest ? 0.5 : 1, cursor: isFuture || isRest ? 'not-allowed' : 'pointer' }}
                  >
                    <span aria-hidden="true">{icon}</span>
                    <span>{label}</span>
                  </button>
                )}
                {/* Mismo formato de km que la tarjeta (sin decimal fijo); el descanso, «—» (D43). */}
                <div className="day-load">
                  {isRest ? <span>—</span> : <>
                    <span>{format(status ? record.distance : session.km || 0)} km</span>
                    {status
                      ? <HrPercent averageHr={record.averageHr} fcMax={fcMax} />
                      : <span>{session.mins ? `${session.mins} min` : '—'}</span>}
                  </>}
                </div>
              </article>
            );
          })}
        </div>
      </div>
      <WeeklyLoad week={week} history={history} />

      {journalDay && (
        <JournalModal
          session={journalDay}
          initialValues={journalValues(recordsById.get(logKey(week, journalDay.day)), trainingLogs[logKey(week, journalDay.day)])}
          onClose={() => setJournalDay(null)}
          onSave={(values) => saveJournal(journalDay.day, values)}
          athleteProfile={athleteProfile}
        />
      )}
    </section>
  );
}

function WeeklyLoad({ week, history }) {
  const summary = weekIntensitySummary(history, week);
  const empty = summary.days === 0;
  const rows = [
    ['Kilómetros', summary.kilometers.map((value) => format(value))],
    ['Minutos', summary.minutes.map((value) => format(value, 0))],
  ].map(([label, values]) => [label, ...(empty ? values.map(() => '—') : values)]);

  return (
    <aside className="weekly-summary">
      <div className="summary-top"><div><h2>Semana {week}</h2></div><span className="summary-calendar"><Icon icon={CalendarDays} /></span></div>
      <div className="summary-labels"><span /><span>BAJA</span><span>MEDIA</span><span>ALTA</span><span>TOTAL</span></div>
      {rows.map(([label, ...values]) => (
        <div className="summary-row" key={label}>
          <b>{label}</b>
          {values.map((value, index) => <span className={index === values.length - 1 ? 'total' : ''} key={index}>{value}</span>)}
        </div>
      ))}
      <div className="summary-foot"><span>{empty ? 'Sin registros esta semana' : `Distribución registrada · ${summary.days} ${summary.days === 1 ? 'día' : 'días'}`}</span><span className="legend"><i className="low" /><i className="mid" /><i className="high" /></span></div>
    </aside>
  );
}
