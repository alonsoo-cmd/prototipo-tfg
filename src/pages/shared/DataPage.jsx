import { useMemo, useState } from 'react';
import { historyForRole } from '../../data/groupHistory.js';
import { capitalize, createRollingLoad, groupBy, matchesPeriod, monthFormatter, summarize, summarizeTypes, summarizeZones } from './data/dataStats.js';
import { DataSection } from './data/DataSection.jsx';
import { ChartsSection } from './data/ChartsSection.jsx';
import './DataPage.css';
import InfoTip from '../../components/ui/InfoTip.jsx';
import { dayDate, today } from '../../domain/calendar.js';
import { useTabs } from '../../components/ui/keyboard.js';

const SECTIONS = ['data', 'charts'];

export default function DataPage({ trainingLogs = {}, setTrainingLogs, onSession, role, coachWeeks = [], fcMax = 200, withoutPlan = false }) {
  const [section, setSection] = useState('data');
  const [period, setPeriod] = useState('last30');
  const [phase, setPhase] = useState('all');
  const { tabProps, panelProps } = useTabs(SECTIONS, section, setSection);

  // Sin preparación no hay entrenamientos que mostrar: el historial de ejemplo es el de la preparación.
  const history = useMemo(() => (withoutPlan ? [] : historyForRole(role, trainingLogs, coachWeeks)), [withoutPlan, trainingLogs, role, coachWeeks]);
  const phaseFilterOptions = [...new Set(history.map((record) => record.phase).filter(Boolean))];

  const availableMonths = [...new Set(history.map((record) => record.date.slice(0, 7)))].sort();
  const rangeFilteredRecords = history.filter((record) => matchesPeriod(record.date, period, availableMonths));
  const filteredRecords = rangeFilteredRecords.filter((record) => phase === 'all' || record.phase === phase);
  const weekGroups = groupBy(filteredRecords, (record) => record.preparationWeek);
  const weeklyRows = [...weekGroups.entries()].map(([week, records]) => summarize(records, `Semana ${week}`, week));
  const dailyRows = [...groupBy(filteredRecords, (record) => record.date).entries()]
    .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
    .map(([date, records]) => summarize(records, dayDate(date), date));

  const denseTrend = useMemo(() => {
    let startDate, endDate;
    if (period === 'last30') {
      endDate = today();
      startDate = new Date(endDate);
      startDate.setUTCDate(startDate.getUTCDate() - 29);
    } else if (period === 'all') {
      if (!dailyRows.length) return [];
      startDate = new Date(`${dailyRows.at(-1).date}T00:00:00Z`);
      endDate = new Date(`${dailyRows[0].date}T00:00:00Z`);
    } else {
      const [year, month] = period.split('-').map(Number);
      startDate = new Date(Date.UTC(year, month - 1, 1));
      endDate = new Date(Date.UTC(year, month, 0));
      // El historial llega hasta hoy: las gráficas del mes, también.
      if (endDate > today()) endDate = today();
    }
    const days = [];
    let current = new Date(startDate);
    while (current <= endDate) {
      const dateStr = current.toISOString().slice(0, 10);
      const row = dailyRows.find(r => r.key === dateStr);
      days.push(row || { key: dateStr, date: dateStr, empty: true });
      current.setUTCDate(current.getUTCDate() + 1);
    }
    return days;
  }, [period, dailyRows]);

  // Días que el periodo puede tener datos: del inicio del periodo (o del historial, si empieza después) a hoy
  // (o al fin del mes). El calendario atenúa el resto: los días de otro periodo y los futuros (D19).
  const periodRange = useMemo(() => {
    const todayIso = today().toISOString().slice(0, 10);
    const firstIso = history.reduce((first, record) => (record.date < first ? record.date : first), todayIso);
    let start = firstIso;
    let end = todayIso;
    if (period === 'last30') {
      const from = today();
      from.setUTCDate(from.getUTCDate() - 29);
      start = from.toISOString().slice(0, 10);
    } else if (period !== 'all') {
      const [year, month] = period.split('-').map(Number);
      start = `${period}-01`;
      const monthEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
      if (monthEnd < end) end = monthEnd;
    }
    return { start: start < firstIso ? firstIso : start, end };
  }, [period, history]);

  const recentSevenDays = dailyRows.slice(0, 7).reverse();
  const chartWeeks = weeklyRows;
  const typeBreakdown = summarizeTypes(filteredRecords);
  const zoneTotals = summarizeZones(filteredRecords);
  const wellnessTrend = dailyRows.slice(0, 30).reverse();
  const rollingLoad = useMemo(() => createRollingLoad(history.filter((record) => phase === 'all' || record.phase === phase), denseTrend), [history, phase, denseTrend]);

  return (
    <div className="content data-page">
      <div className="page-heading">
        <div>
          <h1>Datos de entrenamiento</h1>
          <p>Consulta los entrenamientos, la carga y la evolución de tus métricas.</p>
        </div>
      </div>

      <div className="data-toolbar">
        <div className="data-tabs" role="tablist" aria-label="Sección de datos">
          <button {...tabProps('data')} className={section === 'data' ? 'active' : ''}>Datos</button>
          <button {...tabProps('charts')} className={section === 'charts' ? 'active' : ''}>Gráficas</button>
        </div>
        <div className="data-filters">
          <label>
            <span>Periodo</span>
            <select value={period} onChange={(event) => setPeriod(event.target.value)}>
              <option value="last30">Últimos 30 días</option>
              <option value="all">Todo el periodo</option>
              {availableMonths.map((month) => <option key={month} value={month}>{capitalize(monthFormatter.format(new Date(`${month}-01T00:00:00Z`)))}</option>)}
            </select>
          </label>
          <label>
            <span>Fase <InfoTip term="fases" /></span>
            <select value={phase} onChange={(event) => setPhase(event.target.value)}>
              <option value="all">Todas las fases</option>
              {phaseFilterOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div {...panelProps()}>
      {section === 'data' ? (
        <DataSection
          records={filteredRecords}
          periodRange={periodRange}
          recentSevenDays={recentSevenDays}
          onSession={onSession}
          setTrainingLogs={setTrainingLogs}
          fcMax={fcMax}
        />
      ) : (
        <ChartsSection
          role={role}
          weeklyRows={chartWeeks}
          typeBreakdown={typeBreakdown}
          zoneTotals={zoneTotals}
          denseTrend={denseTrend}
          rollingLoad={rollingLoad}
          onSession={onSession}
        />
      )}
      </div>
    </div>
  );
}
