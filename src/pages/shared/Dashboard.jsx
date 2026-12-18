import { sessions as exampleSessions } from '../../data/sessions.js';
import { useMemo, useRef, useState } from 'react';
import { useFocusAfter } from '../../components/ui/keyboard.js';
import { journalValues, sessionWithRecord, weekIntensitySummary } from '../../data/trainingHistory.js';
import { historyForRole } from '../../data/groupHistory.js';
import { JournalModal, missingWellbeingFields } from '../../components/journal/JournalModal.jsx';
import { injuryRegions, wellbeingScales } from '../../domain/wellbeing.js';
import { weekPhase } from '../../data/phases.js';
import Toast, { useNotice } from '../../components/ui/Toast.jsx';
import HrPercent from '../../components/ui/HrPercent.jsx';
import WorkoutStatus from '../../components/ui/WorkoutStatus.jsx';
import './Dashboard.css';
import { format } from '../../utils/format.js';
import { DAYS_OF_WEEK, currentWeek as calendarWeek, daysUntil, sessionDayFields, shortDate, today as demoToday } from '../../domain/calendar.js';
import { currentUser } from '../../data/initialState.js';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Icon from '../../components/ui/Icon.jsx';

const dashboardSubtitles = {
  atleta: 'Este es el resumen de tu preparación para esta semana.',
  grupo: 'Esta semana entrenas con el plan de tu grupo.',
  entrenador: 'Tu propio entrenamiento de esta semana. Tus atletas están en «Atletas».',
};

export default function Dashboard({ role, weeks, preparation = null, fcMax = 200, onNavigate, onSession, trainingLogs = {}, setTrainingLogs }) {
  const [journalOpen, setJournalOpen] = useState(false);
  // Inicio siempre muestra la semana que contiene hoy (calendar.js), no la elegida en Diario.
  const weekNumber = calendarWeek();
  const currentWeek = weeks.find((week) => week.number === weekNumber) || weeks[weeks.length - 1];
  const planWeekNumber = currentWeek?.number || weekNumber;
  const weekSessions = currentWeek?.days || exampleSessions;
  const today = demoToday();
  const todayIndex = (today.getUTCDay() + 6) % 7; // 0 = lunes
  const scheduledToday = weekSessions.find((session) => session.day === DAYS_OF_WEEK[todayIndex]);
  const todaySession = scheduledToday || weekSessions[0];
  const upcoming = upcomingDays(weeks, planWeekNumber, weekSessions, todayIndex);
  // Un solo historial para la franja y el resumen: el del grupo en Grupo, el individual en el resto (igual que Datos).
  const history = useMemo(() => historyForRole(role, trainingLogs, weeks), [role, trainingLogs, weeks]);
  const todayLogKey = `${currentWeek?.number || weekNumber}-${todaySession?.day}`;
  const todayLog = trainingLogs[todayLogKey];
  // Hoy según el historial: pendiente hasta que se registra (aquí, en Diario o en Datos).
  const todayRecord = history.find((record) => record.id === todayLogKey);
  const todayShown = todaySession && sessionWithRecord(todaySession, todayRecord);
  const todayDone = ['completed', 'partial'].includes(todayRecord?.completionStatus);
  const todayCard = todayDone ? todayShown : todaySession; // hecho: lo registrado; si no, lo previsto
  const todayMissed = todayRecord?.completionStatus === 'missed';
  const [wellbeingDraft, setWellbeingDraft] = useState(() => ({ injuries: todayLog?.injuries || [] }));
  const [injuryRegion, setInjuryRegion] = useState('');
  const [injuryLevel, setInjuryLevel] = useState(1);
  const [injuryDescription, setInjuryDescription] = useState('');
  // «Añadir molestia» y «Quitar» desaparecen al usarlos (5.3e). Añadir lleva el foco al «Quitar» de la
  // molestia nueva, como el diario (R5): su nombre dice qué zona se ha añadido y la zona sigue justo antes.
  // Quitar lo lleva al «Quitar» vecino o, si no queda ninguno, a la zona.
  const injuryRegionRef = useRef(null);
  const focusAfter = useFocusAfter();
  const [otherRegion, setOtherRegion] = useState('');
  const [saveStatus, setSaveStatus] = useState(null);
  const [toast, setToast] = useNotice(); // con clave: el mismo texto dos veces se anuncia dos veces (R5)
  const wellbeingMissing = missingWellbeingFields({ ...(todayLog || {}), ...wellbeingDraft });
  const wellbeingLogged = ['mood', 'fatigue', 'soreness', 'sleep', 'stress'].some((key) => todayLog?.[key] !== '' && todayLog?.[key] !== undefined);

  return (
    <div className="content dashboard">
      <section className="dashboard-heading">
        <h1>Hola, {currentUser.firstName}</h1>
        <p>{dashboardSubtitles[role] || dashboardSubtitles.atleta}</p>
      </section>

      {role !== 'grupo' && todaySession && <section className="today-training" aria-label="Entrenamiento de hoy">
        <div className="today-training-side">
          <button
            type="button"
            className="today-training-card"
            onClick={() => onSession?.(todayShown, planWeekNumber)}
            aria-label={`Ver detalles del entrenamiento de hoy: ${todaySession.type}`}
          >
            <span className="today-training-kicker">{todayDone ? 'ACTIVIDAD REGISTRADA' : todayMissed ? 'ENTRENO NO REALIZADO' : wellbeingLogged ? 'BIENESTAR REGISTRADO' : 'ENTRENO DE HOY'}</span>
            <strong>{todaySession.type}</strong>
            <span className="today-training-description">{todaySession.desc.replaceAll('\n', ' · ')}</span>
            <span className="today-training-duration">{todayCard.mins ? <><span className="num">{todayCard.mins}</span> min</> : 'Descanso'}{todayCard.km ? <> · <span className="num">{format(todayCard.km)}</span> km</> : ''}</span>
            <span className="today-training-cta">Detalles del entreno <Icon icon={ArrowUpRight} /></span>
          </button>
          <button
            type="button"
            className="button primary today-journal-button"
            onClick={() => setJournalOpen(true)}
            aria-label="Rellenar diario de hoy"
          >
            {todayDone || todayMissed ? 'Editar diario' : wellbeingLogged ? 'Completar diario' : 'Rellenar diario'}
          </button>
        </div>
        <div className="today-wellbeing-preview">
          <div className="today-wellbeing-title">
            <div className="eyebrow">BIENESTAR DE HOY <span className="journal-required-mark" aria-hidden="true">*</span></div>
            <span className={`wellbeing-progress ${wellbeingMissing.length ? '' : 'complete'}`} aria-live="polite">{5 - wellbeingMissing.length} de 5</span>
          </div>
          <p className="today-wellbeing-hint">1 = lo mejor · 10 = lo peor</p>
          <div className="today-wellbeing-ranges">{wellbeingScales.map(({ key, label, low, high }) => {
            const rawValue = wellbeingDraft[key] ?? todayLog?.[key];
            const numValue = Number(rawValue);
            const hasValue = rawValue !== '' && rawValue !== undefined && rawValue !== null && !Number.isNaN(numValue);
            const displayValue = hasValue ? numValue : null;
            return (
              <div className="today-wellbeing-row" key={key}>
                <label htmlFor={`today-${key}`}>{label}</label>
                <input
                  id={`today-${key}`}
                  className={`today-wellbeing-slider ${displayValue === null ? 'is-empty' : ''}`}
                  aria-required="true"
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={displayValue ?? 1}
                  aria-label={`${label} de hoy, de 1 (${low.toLocaleLowerCase('es-ES')}) a 10 (${high.toLocaleLowerCase('es-ES')})`}
                  title={`1 = ${low} · 10 = ${high}`}
                  aria-valuetext={displayValue !== null ? `${displayValue} de 10` : 'Sin registrar'}
                  onPointerDown={() => {
                    if (displayValue === null) {
                      setWellbeingDraft((current) => ({ ...current, [key]: 1 }));
                    }
                  }}
                  onKeyDown={(event) => {
                    if (displayValue === null && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) {
                      setWellbeingDraft((current) => ({ ...current, [key]: 1 }));
                      setSaveStatus(null);
                    }
                  }}
                  onChange={(event) => {
                    const nextValue = Number(event.target.value) || 1;
                    setWellbeingDraft((current) => ({ ...current, [key]: nextValue }));
                    setSaveStatus(null);
                  }}
                />
                <b
                  className={`today-wellbeing-badge ${displayValue !== null ? 'has-value' : 'is-empty'}`}
                  aria-label={displayValue !== null ? `${label}: ${displayValue} de 10` : `${label}: sin registrar`}
                  title={displayValue !== null ? `${displayValue}/10` : 'Sin registrar'}
                >
                  {displayValue !== null ? displayValue : '—'}
                </b>
              </div>
            );
          })}</div>
          <div className="today-health-injuries">
            <section className="today-health-section"><div className="eyebrow today-health-heading">SALUD</div>
              <div className="today-health-fields">
                <label>FC en reposo <span>ppm</span><input type="number" min="25" max="240" value={wellbeingDraft.restingHr ?? todayLog?.restingHr ?? ''} onChange={(event) => {
                  const val = event.target.value;
                  setWellbeingDraft((current) => ({ ...current, restingHr: val }));
                }} /></label>
                <label>HRV <span>ms</span><input type="number" min="0" value={wellbeingDraft.hrv ?? todayLog?.hrv ?? ''} onChange={(event) => {
                  const val = event.target.value;
                  setWellbeingDraft((current) => ({ ...current, hrv: val }));
                }} /></label>
              </div>
            </section>
            <section className="today-injury-section"><div className="eyebrow today-health-heading">MOLESTIAS</div>
              <div className="today-injury-editor">
                <label>Parte del cuerpo<select ref={injuryRegionRef} value={injuryRegion} onChange={(event) => { setInjuryRegion(event.target.value); setOtherRegion(''); setInjuryDescription(''); setInjuryLevel(1); }}><option value="">Selecciona una zona…</option>{injuryRegions.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}</select></label>
                {injuryRegion && <>
                  {injuryRegion === 'otro' && <label>Indica la zona<input value={otherRegion} onChange={(event) => setOtherRegion(event.target.value)} placeholder="Ej. zona lumbar" /></label>}
                  <label>Dolor · {injuryLevel}/10<input className="today-injury-slider" type="range" min="1" max="10" value={injuryLevel} onChange={(event) => setInjuryLevel(Number(event.target.value))} /></label>
                  <label>Descripción<textarea rows="2" value={injuryDescription} onChange={(event) => setInjuryDescription(event.target.value)} placeholder="Opcional" /></label>
                  <button className="button secondary dashboard-injury-add" type="button" disabled={injuryRegion === 'otro' && !otherRegion.trim()} onClick={() => {
                    const label = injuryRegion === 'otro' ? otherRegion.trim() : injuryRegions.find(({ id }) => id === injuryRegion)?.label;
                    const region = injuryRegion === 'otro' ? `otro:${otherRegion.trim().toLocaleLowerCase('es-ES')}` : injuryRegion;
                    const injury = { region, regionId: injuryRegion, regionLabel: label, otherRegion: injuryRegion === 'otro' ? otherRegion.trim() : '', level: injuryLevel, description: injuryDescription.trim() };
                    setWellbeingDraft((current) => ({ ...current, injuries: [...(current.injuries || todayLog?.injuries || []).filter((item) => item.region !== region && item.regionId !== injuryRegion), injury] }));
                    setInjuryRegion(''); setOtherRegion(''); setInjuryDescription(''); setInjuryLevel(1);
                    focusAfter(() => document.querySelector(`[data-injury-region="${CSS.escape(region)}"]`) || injuryRegionRef.current);
                  }}>Añadir molestia</button>
                </>}
              </div>
              {(wellbeingDraft.injuries || todayLog?.injuries || []).length > 0 && <ul className="today-injury-list">{(wellbeingDraft.injuries || todayLog?.injuries || []).map((injury, index, list) => <li key={injury.region}><span><b>{injury.regionLabel || injury.otherRegion || injury.region}</b><small>{injury.level}/10{injury.description ? ` · ${injury.description}` : ''}</small></span><button className="today-injury-remove" type="button" aria-label={`Quitar molestia en ${injury.regionLabel || injury.otherRegion || injury.region}`} data-injury-region={injury.region} onClick={() => {
                setWellbeingDraft((current) => ({ ...current, injuries: (current.injuries || todayLog?.injuries || []).filter((item) => item.region !== injury.region) }));
                const neighbour = list[index + 1] || list[index - 1];
                focusAfter(() => (neighbour && document.querySelector(`[data-injury-region="${CSS.escape(neighbour.region)}"]`)) || injuryRegionRef.current);
              }}>Quitar</button></li>)}</ul>}
            </section>
          </div>
          <button className="button primary today-save-button" type="button" onClick={() => {
            const missing = missingWellbeingFields({ ...(todayLog || {}), ...wellbeingDraft });
            if (missing.length) {
              setSaveStatus({ type: 'error', text: `El bienestar es obligatorio. Falta: ${missing.map(([, label]) => label).join(', ')}.` });
              return;
            }
            setTrainingLogs((current) => ({
              ...current,
              [todayLogKey]: { ...(current[todayLogKey] || {}), ...wellbeingDraft, injuries: wellbeingDraft.injuries || current[todayLogKey]?.injuries || [] },
            }));
            setWellbeingDraft((current) => ({ injuries: current.injuries || todayLog?.injuries || [] }));
            setSaveStatus(null);
            setToast('Bienestar de hoy guardado');
          }}>Guardar</button>
          {saveStatus && <p className={`today-save-status ${saveStatus.type}`} role="alert">{saveStatus.text}</p>}
          <button className="today-open-link with-icon" onClick={() => setJournalOpen(true)}>Registrar entrenamiento <Icon icon={ArrowUpRight} /></button>
        </div>
      </section>}

      <DashboardFacts role={role} history={history} weekNumber={planWeekNumber} weekSessions={weekSessions} preparation={preparation} fcMax={fcMax} />

      {journalOpen && <JournalModal
        session={todaySession}
        initialValues={{ ...journalValues(todayRecord, todayLog), ...wellbeingDraft }}
        hidePersonalFields
        onClose={() => setJournalOpen(false)}
        onSave={(values) => {
          setTrainingLogs((current) => ({ ...current, [todayLogKey]: values }));
          setWellbeingDraft({ injuries: values.injuries || [] });
          setSaveStatus(null);
          setToast('Diario de hoy guardado');
          setJournalOpen(false);
        }}
      />}

      <section className="dashboard-week panel">
        <div className="dashboard-week-heading">
          <div>
            <h2>Esta semana <span>· Semana {planWeekNumber}</span></h2>
            <p>Media Maratón Madrid · {weekPhase(weeks, planWeekNumber)}</p>
          </div>
        </div>
        <div className="dashboard-week-layout">
          <div className="dashboard-next">
            <ul className="dashboard-week-days" aria-label="Hoy y mañana">
              {upcoming.map(({ label, week, session }) => {
                const shown = label === 'Hoy' ? todayShown : session;
                const status = label === 'Hoy' && (todayDone || todayMissed) ? todayRecord.completionStatus : null;
                const { mins, km } = label === 'Hoy' ? todayCard : session;
                return (
                <li key={`${week}-${session.day}`}>
                  <button type="button" className={`dashboard-day ${session.tone || ''}`} onClick={() => onSession(shown, week)}>
                    <span className="dashboard-day-date"><b>{label}</b><small>{session.day} {dayLabel(week, session.day)}</small></span>
                    <span className="dashboard-day-type">{session.type}</span>
                    <span className="dashboard-day-session">{session.desc.replaceAll('\n', ' · ')}</span>
                    {/* Sin minutos ni km (descanso), una sola «—» (D27). */}
                    <span className="dashboard-day-metrics">{mins || km ? <><span>{mins ? <><span className="num">{mins}</span> min</> : '—'}</span><span>{km ? <><span className="num">{format(km)}</span> km</> : '—'}</span></> : <span>—</span>}</span>
                    <span className="dashboard-day-state">{status ? <span aria-hidden="true"><WorkoutStatus status={status} /></span> : <i />}{shown.state}</span>
                  </button>
                </li>
                );
              })}
            </ul>
            <button type="button" className="text-button dashboard-week-link with-icon" onClick={() => onNavigate('Diary')}>Ver la semana completa en Diario <Icon icon={ArrowRight} /></button>
          </div>
          <WeeklySummary weekNumber={planWeekNumber} history={history} />
        </div>
      </section>
      <Toast message={toast?.text || ''} id={toast?.id} onDone={() => setToast('')} />
    </div>
  );
}

function WeeklySummary({ weekNumber, history }) {
  const summary = weekIntensitySummary(history, weekNumber);
  const empty = summary.days === 0;
  const rows = [
    ['Kilómetros', summary.kilometers.map((value) => format(value))],
    ['Minutos', summary.minutes.map((value) => format(value, 0))],
    ['% minutos', summary.percent.map((value) => format(value, 0))],
  ].map(([label, values]) => [label, ...(empty ? values.map(() => '—') : values)]);

  return (
    <aside className="dashboard-summary" aria-label={`Resumen semanal, semana ${weekNumber}`}>
      <div className="dashboard-summary-title">Semana {weekNumber} <small>· {empty ? 'sin registros' : `${summary.days} ${summary.days === 1 ? 'día registrado' : 'días registrados'}`}</small></div>
      <table>
        <thead><tr><th></th><th>Baja</th><th>Media</th><th>Alta</th><th>Total</th></tr></thead>
        <tbody>
          {rows.map(([label, ...values]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {values.map((value, index) => <td className={index === values.length - 1 ? 'total' : ''} key={index}>{value}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </aside>
  );
}

/**
 * Franja de Inicio: días hasta el objetivo, km de la semana (hechos frente a planificados)
 * y última sesión registrada. Recibe el mismo historial que el resumen semanal y que Datos.
 */
function DashboardFacts({ role, history, weekNumber, weekSessions, preparation, fcMax }) {
  const done = history.filter((record) => ['completed', 'partial'].includes(record.completionStatus));
  // Los km hechos son el Total del resumen semanal: misma función y mismo historial.
  const doneKm = weekIntensitySummary(history, weekNumber).kilometers[3];
  const plannedKm = weekSessions.reduce((sum, session) => sum + (Number(session.km) || 0), 0);
  const progress = plannedKm ? Math.min(100, Math.round(doneKm / plannedKm * 100)) : 0;
  const last = [...done].sort((a, b) => b.date.localeCompare(a.date))[0];
  // El grupo no tiene un objetivo propio en los datos: la cuenta atrás solo sale con preparación individual.
  const objective = role !== 'grupo' ? preparation?.objectives?.[0] : null;
  const remaining = objective?.eventDate ? daysUntil(objective.eventDate) : null;
  // Cifra protagonista de la franja (4.7b): los días hasta el objetivo; sin cuenta atrás (Grupo, o ya es el día), los km de la semana.
  const daysHero = remaining > 0;

  return (
    <section className="dashboard-facts" aria-label="Resumen de la preparación">
      {objective?.eventDate && <div className="dashboard-fact">
        <span className="dashboard-fact-label">Días hasta el objetivo</span>
        <strong className={`dashboard-fact-value${daysHero ? ' is-hero' : ''}`}>{remaining > 0
          ? <><span className="num">{remaining}</span> <span className="unit">{remaining === 1 ? 'día' : 'días'}</span></>
          : remaining === 0 ? 'Es hoy' : 'Ya se celebró'}</strong>
        <span className="dashboard-fact-detail">{objective.name} · {shortDate(objective.eventDate)}</span>
      </div>}
      <div className="dashboard-fact">
        <span className="dashboard-fact-label">Km de esta semana</span>
        {daysHero
          ? <strong className="dashboard-fact-value"><span className="num">{format(doneKm)}</span> de <span className="num">{format(plannedKm)}</span> km</strong>
          : <strong className="dashboard-fact-value is-hero"><span className="num">{format(doneKm)}</span> <span className="unit">de <span className="num">{format(plannedKm)}</span> km</span></strong>}
        <span className="dashboard-fact-bar" role="progressbar" aria-label="Km hechos frente a planificados" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress}><i style={{ width: `${progress}%` }} /></span>
        <span className="dashboard-fact-detail">Semana {weekNumber} · hasta hoy</span>
      </div>
      <div className="dashboard-fact">
        <span className="dashboard-fact-label">Última sesión registrada</span>
        {last ? <>
          <strong className="dashboard-fact-value">{last.distance ? <><span className="num">{format(last.distance)}</span> km · </> : ''}<span className="num">{format(last.minutes, 0)}</span> min</strong>
          <span className="dashboard-fact-detail">{last.day} {dayLabel(last.preparationWeek, last.day)} · {last.type} · <HrPercent averageHr={last.averageHr} fcMax={fcMax} /> FC máx.</span>
        </> : <span className="dashboard-fact-detail">Aún no hay sesiones registradas.</span>}
      </div>
    </section>
  );
}

/**
 * Hoy y mañana dentro del plan. Si hoy es domingo, «mañana» es el lunes de la semana
 * siguiente; si esa semana no existe en el plan, solo se muestra hoy.
 */
function upcomingDays(weeks, weekNumber, weekSessions, todayIndex) {
  const todaySession = weekSessions.find((session) => session.day === DAYS_OF_WEEK[todayIndex]);
  const days = todaySession ? [{ label: 'Hoy', week: weekNumber, session: todaySession }] : [];
  const tomorrowWeek = todayIndex < 6 ? weekNumber : weekNumber + 1;
  const tomorrowDays = todayIndex < 6 ? weekSessions : weeks.find((week) => week.number === tomorrowWeek)?.days;
  const tomorrow = tomorrowDays?.find((session) => session.day === DAYS_OF_WEEK[(todayIndex + 1) % 7]);
  if (tomorrow) days.push({ label: 'Mañana', week: tomorrowWeek, session: tomorrow });
  return days;
}

/** «4 nov»: fecha real del día dentro de la semana de la preparación. */
function dayLabel(weekNumber, day) {
  const { date, month } = sessionDayFields(weekNumber, day);
  return `${date} ${month}`;
}
