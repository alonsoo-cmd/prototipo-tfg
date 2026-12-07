import { useMemo, useState } from 'react';
import { weekIntensitySummary } from '../../data/trainingHistory.js';
import { historyForRole } from '../../data/groupHistory.js';
import { sessions } from '../../data/sessions.js';
import WorkoutStatus, { statusGlyphs } from '../../components/ui/WorkoutStatus.jsx';
import WeekTimeline, { getWeekDateRange } from '../../components/ui/WeekTimeline.jsx';
import DiaryAveragesModal from '../../components/modals/DiaryAveragesModal.jsx';
import { wellbeingFields } from '../../domain/wellbeing.js';
import { JournalModal } from '../../components/journal/JournalModal.jsx';
import { logKey, numberFrom } from '../../domain/training.js';
import { weekPhase } from '../../data/phases.js';
import Toast from '../../components/ui/Toast.jsx';
import './Diary.css';
import InfoTip, { TermLabel } from '../../components/ui/InfoTip.jsx';
import { format } from '../../utils/format.js';
import { CURRENT_WEEK, sessionDate, today } from '../../domain/calendar.js';
import HrPercent from '../../components/ui/HrPercent.jsx';
import { ArrowUpRight, CalendarDays, ChartBar, Footprints, NotebookPen, Square } from 'lucide-react';
import Icon from '../../components/ui/Icon.jsx';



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
  const [toast, setToast] = useState('');
  const visibleWeek = coachWeeks.find((item) => item.number === week);
  const weekSessions = visibleWeek?.days || sessions;
  const objectives = preparation?.objectives || [];
  const primaryObjective = objectives[0];
  const savedLogs = weekSessions
    .map((session) => trainingLogs[logKey(week, session.day)])
    .filter(Boolean);

  const totals = savedLogs.reduce((result, log) => ({
    kilometers: result.kilometers + numberFrom(log.distance),
    minutes: result.minutes + numberFrom(log.minutes),
  }), { kilometers: 0, minutes: 0 });
  const hrLogs = savedLogs.map((log) => numberFrom(log.averageHr)).filter((value) => value > 0);
  const averageHr = hrLogs.length ? hrLogs.reduce((sum, value) => sum + value, 0) / hrLogs.length : null;
  const fcMax = athleteProfile?.fcMax || 200;

  const wellbeingLogs = savedLogs.filter((log) => wellbeingFields.some(([key]) => log[key] !== '' && log[key] !== undefined));
  const averageWt = wellbeingLogs.length
    ? wellbeingLogs.reduce((total, log) => total + wellbeingFields.reduce((sum, [key]) => sum + numberFrom(log[key]), 0), 0) / wellbeingLogs.length
    : null;
  const stats = { ...totals, averageWt, daysLogged: savedLogs.length };

  const saveJournal = (day, values) => {
    setTrainingLogs((current) => ({ ...current, [logKey(week, day)]: values }));
    setJournalDay(null);
    setToast(`Registro del ${day.toLocaleLowerCase('es-ES')} guardado`);
  };

  return (
    <div className="content diary-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">PREPARACIÓN ACTIVA <span className="bullet">•</span> EJEMPLO</div>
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
        <Stat label="Kilómetros" value={formatNumber(stats.kilometers)} unit="km" />
        <Stat label="Minutos" value={formatNumber(stats.minutes)} unit="min" />
        <Stat label="% FC máx medio" value={<HrPercent averageHr={averageHr} fcMax={fcMax} />} />
        <Stat label="Media WT diaria" value={stats.averageWt === null ? '—' : formatNumber(stats.averageWt, 1)} unit="/ 50" />
      </section>

      <div className="week-control">
        <div>
          <strong>Semana {week} · {getWeekDateRange(week)}</strong>
        </div>
        <button className="text-button with-icon" onClick={onPhases}>Resumen de fases <Icon icon={ArrowUpRight} /></button>
      </div>

      <section className="week-layout">
        <div className="week-board">
          <div className="week-grid">
            {weekSessions.map((session) => {
              const isFuture = sessionDate(week, session.day) > today();

              const logEntry = trainingLogs[logKey(week, session.day)];
              const status = logEntry?.completionStatus;
              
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

              return (
                <article className="day-column" key={session.day}>
                  <div className="day-heading"><span>{session.day}</span><b>{sessionDate(week, session.day).getUTCDate()}</b></div>
                  <button className={`session-card ${session.tone}`} onClick={() => onSession(session, week)}>
                    <div className="card-title">{session.type}<Icon icon={ArrowUpRight} size={14} /></div>
                    <div className="card-desc">{session.desc}</div>
                    {session.shoes && <div className="session-shoes-note with-icon"><Icon icon={Footprints} size={14} label="Zapatillas" />{session.shoes}</div>}
                    <div className="card-meta">
                      <span>{session.mins ? `${session.mins} min` : '—'}</span>
                      <span>{session.km ? `${format(session.km)} km` : '—'}</span>
                    </div>
                    <div className="card-state"><i />{session.state}</div>
                  </button>
                  <div className="diary-workout-status"><WorkoutStatus status={status || null} /></div>
                  {role !== 'grupo' ? (
                    <button
                      className={`journal-button ${logEntry ? 'has-entry' : ''}`}
                      onClick={() => setJournalDay(session)}
                      aria-label={`Abrir diario de entrenamiento del ${session.day}`}
                      title={isFuture ? "No puedes registrar días futuros" : "Registrar entrenamiento y bienestar"}
                      disabled={isFuture}
                      style={{ opacity: isFuture ? 0.5 : 1, cursor: isFuture ? 'not-allowed' : 'pointer' }}
                    >
                      <span aria-hidden="true"><Icon icon={NotebookPen} /></span>
                      <span>{logEntry ? 'Editado' : 'Registrar'}</span>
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
                      title={isFuture ? "No puedes registrar asistencia de días futuros" : "Marcar asistencia"}
                      disabled={isFuture}
                      style={{ opacity: isFuture ? 0.5 : 1, cursor: isFuture ? 'not-allowed' : 'pointer' }}
                    >
                      <span aria-hidden="true">{icon}</span>
                      <span>{label}</span>
                    </button>
                  )}
                  <div className="day-load">
                    <span>{format(logEntry?.distance || session.km || 0, 1)} km</span>
                    {logEntry?.averageHr
                      ? <HrPercent averageHr={logEntry.averageHr} fcMax={fcMax} />
                      : <span>{session.mins ? `${session.mins} min` : '—'}</span>}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
        <WeeklyLoad role={role} week={week} coachWeeks={coachWeeks} trainingLogs={trainingLogs} />
      </section>

      {journalDay && (
        <JournalModal
          session={journalDay}
          initialValues={trainingLogs[logKey(week, journalDay.day)]}
          onClose={() => setJournalDay(null)}
          onSave={(values) => saveJournal(journalDay.day, values)}
          athleteProfile={athleteProfile}
        />
      )}

      {showAverages && (
        <DiaryAveragesModal
          onClose={() => setShowAverages(false)}
          trainingLogs={trainingLogs}
          coachWeeks={coachWeeks}
          currentWeek={week}
          fcMax={fcMax}
        />
      )}
      <Toast message={toast} onDone={() => setToast('')} />
    </div>
  );
}

function Stat({ label, value, unit }) {
  return (
    <div className="diary-stat">
      <span><TermLabel>{label}</TermLabel></span>
      <strong>{value}<small>{unit ? ` ${unit}` : ''}</small></strong>
    </div>
  );
}

function WeeklyLoad({ role, week, coachWeeks, trainingLogs }) {
  // En Grupo, el historial del grupo, como en Inicio y Datos.
  const history = useMemo(() => historyForRole(role, trainingLogs, coachWeeks), [role, trainingLogs, coachWeeks]);
  const summary = weekIntensitySummary(history, week);
  const empty = summary.days === 0;
  const rows = [
    ['Kilómetros', summary.kilometers.map((value) => format(value))],
    ['Minutos', summary.minutes.map((value) => format(value, 0))],
  ].map(([label, values]) => [label, ...(empty ? values.map(() => '—') : values)]);

  return (
    <aside className="weekly-summary">
      <div className="summary-top"><div><div className="eyebrow">RESUMEN</div><h2>Semana {week}</h2></div><span className="summary-calendar"><Icon icon={CalendarDays} /></span></div>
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
