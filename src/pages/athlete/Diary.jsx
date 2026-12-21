import { useMemo, useState } from 'react';
import { isRecorded } from '../../data/trainingHistory.js';
import { historyForRole } from '../../data/groupHistory.js';
import { sessions } from '../../data/sessions.js';
import WeekTimeline, { getWeekDateRange } from '../../components/ui/WeekTimeline.jsx';
import WeekBoard from '../../components/week/WeekBoard.jsx';
import DiaryAveragesModal from '../../components/modals/DiaryAveragesModal.jsx';
import { weekPhase } from '../../data/phases.js';
import Toast, { useNotice } from '../../components/ui/Toast.jsx';
import './Diary.css';
import InfoTip, { TermLabel } from '../../components/ui/InfoTip.jsx';
import { CURRENT_WEEK, today, todayKey } from '../../domain/calendar.js';
import { groupBy, summarize, toDateKey } from '../shared/data/dataStats.js';
import HrPercent from '../../components/ui/HrPercent.jsx';
import { ArrowUpRight, ChartBar } from 'lucide-react';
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
  const averageHr = stats.averageHr;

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

      <WeekBoard
        role={role}
        week={week}
        sessions={weekSessions}
        history={history}
        onSession={onSession}
        trainingLogs={trainingLogs}
        setTrainingLogs={setTrainingLogs}
        fcMax={fcMax}
        athleteProfile={athleteProfile}
        onSaved={setToast}
      />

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

function formatNumber(value, decimals = 0) {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: decimals }).format(value);
}

function formatGoalDate(value) {
  return new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
}
