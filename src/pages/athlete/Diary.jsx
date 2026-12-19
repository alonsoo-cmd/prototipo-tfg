import { useMemo, useState } from 'react';
import { isRecorded, journalValues, sessionWithRecord, weekIntensitySummary } from '../../data/trainingHistory.js';
import { historyForRole } from '../../data/groupHistory.js';
import { sessions } from '../../data/sessions.js';
import WorkoutStatus, { statusGlyphs } from '../../components/ui/WorkoutStatus.jsx';
import WeekTimeline, { getWeekDateRange } from '../../components/ui/WeekTimeline.jsx';
import DiaryAveragesModal from '../../components/modals/DiaryAveragesModal.jsx';
import { JournalModal } from '../../components/journal/JournalModal.jsx';
import { logKey } from '../../domain/training.js';
import { weekPhase } from '../../data/phases.js';
import Toast, { useNotice } from '../../components/ui/Toast.jsx';
import './Diary.css';
import InfoTip, { TermLabel } from '../../components/ui/InfoTip.jsx';
import { format } from '../../utils/format.js';
import SoftHyphens from '../../components/ui/SoftHyphens.jsx';
import { CURRENT_WEEK, sessionDate, sessionDateKey, sessionDayFields, today, todayKey } from '../../domain/calendar.js';
import { groupBy, summarize, toDateKey } from '../shared/data/dataStats.js';
import HrPercent from '../../components/ui/HrPercent.jsx';
import { ArrowUpRight, CalendarDays, ChartBar, Footprints, NotebookPen, Square } from 'lucide-react';
import Icon from '../../components/ui/Icon.jsx';
import { revealFocused } from '../../components/ui/keyboard.js';



export default function Diary({
  role,
  week,
  setWeek,
  preparation = null,
  onSession,
  onPhases,
  coachWeeks,
  trainingLogs,
  setTrainingLogs,
  athleteProfile = { fcMax: 200, sex: null },
}) {
  const [journalDay, setJournalDay] = useState(null);
  const [showAverages, setShowAverages] = useState(false);
  const [toast, setToast] = useNotice(); // con clave: el mismo texto dos veces se anuncia dos veces (R5)
  const visibleWeek = coachWeeks.find((item) => item.number === week);
  const weekSessions = visibleWeek?.days || sessions;
  const objectives = preparation?.objectives || [];
  const primaryObjective = objectives[0];
  const fcMax = athleteProfile?.fcMax || 200;

  // «Últimos 7 días»: el mismo historial por rol que el resumen semanal, Inicio y Datos (el del grupo en Grupo),
  // del 29 oct al 4 nov (hoy y los seis días anteriores, 1.11), sin días futuros ni sin registrar.
  // Mismo cálculo que Datos > Últimos 7 días: un resumen por día; km y minutos sumados; FC y WT, media de los días con dato.
  const history = useMemo(() => historyForRole(role, trainingLogs, coachWeeks), [role, trainingLogs, coachWeeks]);
  const stats = useMemo(() => lastSevenDaysStats(history), [history]);
  // Estado de cada día del tablero: el de ese mismo historial (los días futuros no tienen registro).
  const recordsById = useMemo(() => new Map(history.map((record) => [record.id, record])), [history]);
  const averageHr = stats.averageHr;

  const saveJournal = (day, values) => {
    setTrainingLogs((current) => ({ ...current, [logKey(week, day)]: values }));
    setJournalDay(null);
    setToast(`Registro del ${day.toLocaleLowerCase('es-ES')} guardado`);
  };

  return (
    <div className="content diary-page">
      <div className="page-heading">
        <div>
          <h1>{primaryObjective?.name || 'Media Maratón Madrid'} <span className="phase-badge">{weekPhase(coachWeeks, week)}</span><InfoTip term="fases" /></h1>
          <p>{objectives.length > 1 ? `Objetivos · ${objectives.map((objective) => `${objective.name} (${objective.distance})`).join(' · ')}` : `Objetivo · ${primaryObjective?.distance || 'Media maratón'} · ${primaryObjective?.eventDate ? formatGoalDate(primaryObjective.eventDate) : '6 diciembre 2026'}`}</p>
        </div>
      </div>

      <WeekTimeline
        weeks={coachWeeks}
        selectedWeek={week}
        onSelectWeek={setWeek}
        currentWeek={CURRENT_WEEK}
      />

      <section className="diary-stats" aria-label="Estadísticas de los últimos siete días">
        <div className="diary-stats-heading">
          <div>
            <div className="eyebrow">ÚLTIMOS 7 DÍAS</div>
            <small>{stats.daysLogged} {stats.daysLogged === 1 ? 'día registrado' : 'días registrados'}</small>
          </div>
          <button className="text-button averages-trigger" onClick={() => setShowAverages(true)} aria-label="Ver medias semanales y mensuales"><Icon icon={ChartBar} size={14} />Ver medias</button>
        </div>
        <Stat label="Kilómetros" value={formatNumber(stats.kilometers, 1)} unit="km" hero />
        <Stat label="Minutos" value={formatNumber(stats.minutes)} unit="min" />
        <Stat label="% FC máx medio" value={<HrPercent averageHr={averageHr} fcMax={fcMax} />} />
        <Stat label="Media WT diaria" value={stats.averageWt === null ? '—' : formatNumber(stats.averageWt, 1)} unit={stats.averageWt === null ? '' : '/ 50'} />
      </section>

      <div className="week-control">
        <div>
          <strong>Semana {week} · {getWeekDateRange(week)}</strong>
        </div>
        <button className="text-button with-icon" onClick={onPhases}>Resumen de fases <Icon icon={ArrowUpRight} /></button>
      </div>

      <section className="week-layout">
        <div className="week-board" onFocus={revealFocused}>
          <div className="week-grid">
            {weekSessions.map((session) => {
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
                      title={isFuture ? "No puedes registrar días futuros" : "Registrar entrenamiento y bienestar"}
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
                        setTrainingLogs((prev) => ({
                          ...prev,
                          [key]: {
                            ...prev[key],
                            completionStatus: nextStatus,
                          }
                        }));
                      }}
                      aria-label={attendanceLabel}
                      title={isRest ? 'Día de descanso: no hay asistencia que marcar' : isFuture ? "No puedes registrar asistencia de días futuros" : "Marcar asistencia"}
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
      </section>

      {journalDay && (
        <JournalModal
          session={journalDay}
          initialValues={journalValues(recordsById.get(logKey(week, journalDay.day)), trainingLogs[logKey(week, journalDay.day)])}
          onClose={() => setJournalDay(null)}
          onSave={(values) => saveJournal(journalDay.day, values)}
          athleteProfile={athleteProfile}
        />
      )}

      {showAverages && (
        <DiaryAveragesModal
          onClose={() => setShowAverages(false)}
          history={history}
          coachWeeks={coachWeeks}
          currentWeek={week}
          fcMax={fcMax}
        />
      )}
      <Toast message={toast?.text || ''} id={toast?.id} onDone={() => setToast('')} />
    </div>
  );
}

/** Hoy y los seis días anteriores del historial, resumidos como en Datos > Últimos 7 días. */
function lastSevenDaysStats(history) {
  const start = today();
  start.setUTCDate(start.getUTCDate() - 6);
  const from = toDateKey(start);
  const to = todayKey();
  const records = history.filter((record) => record.date >= from && record.date <= to && isRecorded(record));
  const days = [...groupBy(records, (record) => record.date).entries()].map(([date, dayRecords]) => summarize(dayRecords, date, date));
  const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
  return {
    kilometers: days.reduce((sum, day) => sum + day.kilometers, 0),
    minutes: days.reduce((sum, day) => sum + day.minutes, 0),
    averageHr: mean(days.map((day) => day.averageHr).filter((value) => value !== null)),
    averageWt: mean(days.map((day) => day.wellbeingTotal).filter((value) => value !== null)),
    daysLogged: days.length,
  };
}

/** Cifra del bloque «Últimos 7 días». `hero`: la protagonista del bloque (4.7b), con la cifra en mono y la unidad aparte. */
function Stat({ label, value, unit, hero = false }) {
  return (
    <div className={`diary-stat${hero ? ' is-hero' : ''}`}>
      <span><TermLabel>{label}</TermLabel></span>
      {hero
        ? <strong><span className="num">{value}</span>{unit && <> <span className="unit">{unit}</span></>}</strong>
        : <strong>{value}<small>{unit ? ` ${unit}` : ''}</small></strong>}
    </div>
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

function formatNumber(value, decimals = 0) {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: decimals }).format(value);
}

function formatGoalDate(value) {
  return new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
}
