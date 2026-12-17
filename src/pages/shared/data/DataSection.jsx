import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { getWeekDateRange } from '../../../components/ui/WeekTimeline.jsx';
import { workoutColor } from '../../../data/coachAthletes.js';
import { capitalize, formatDate, formatNumber, groupBy, monthFormatter, sessionFromRecord, toDateKey } from './dataStats.js';
import { PanelHeading, SummaryTable } from './DataPanels.jsx';
import InfoTip from '../../../components/ui/InfoTip.jsx';
import { format } from '../../../utils/format.js';
import HrPercent from '../../../components/ui/HrPercent.jsx';
import { CalendarDays, Sigma, Table } from 'lucide-react';
import Icon from '../../../components/ui/Icon.jsx';
import { todayKey } from '../../../domain/calendar.js';

export function DataSection({ records, recentSevenDays, onSession, setTrainingLogs, fcMax = 200 }) {
  const [viewMode, setViewMode] = useState('table');
  const sessionCount = records.filter((record) => !record.isRest).length; // los descansos no son sesiones
  const monthGroups = [...groupBy(records, (record) => record.date.slice(0, 7)).entries()]
    .sort(([monthA], [monthB]) => monthB.localeCompare(monthA));

  return (
    <div className="data-section">
      <section className="panel data-table-panel">
        <div className="panel-header-with-actions">
          <PanelHeading title="Detalle de entrenamientos" description={`${sessionCount} sesiones dentro del periodo y fase seleccionados`} />
          <div className="view-mode-toggle" role="tablist" aria-label="Modo de visualización de entrenamientos">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'table'}
              className={`view-mode-button ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              <Icon icon={Table} /> Tabla detallada
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'calendar'}
              className={`view-mode-button ${viewMode === 'calendar' ? 'active' : ''}`}
              onClick={() => setViewMode('calendar')}
            >
              <Icon icon={CalendarDays} /> Calendario
            </button>
          </div>
        </div>

        {viewMode === 'table' ? (
          <DetailedTrainingTable
            records={records}
            fcMax={fcMax}
            onSession={onSession}
            setTrainingLogs={setTrainingLogs}
          />
        ) : (
          <div className="training-calendar">
            {!monthGroups.length && <p className="empty-chart">No hay sesiones para mostrar.</p>}
            {monthGroups.map(([month, monthRecords]) => (
              <TrainingCalendarMonth
                key={month}
                month={month}
                records={monthRecords}
                allRecords={records}
                onSession={onSession}
              />
            ))}
          </div>
        )}
      </section>

      <section className="panel data-table-panel recent-seven-panel">
        <PanelHeading title="Últimos 7 días" description="Kilómetros, minutos e intensidad (% de la FC máxima) de los siete días más recientes del periodo" />
        <SummaryTable rows={recentSevenDays} firstColumn="Día" fcMax={fcMax} />
      </section>
    </div>
  );
}

function StatusSemaphor({ status, label, onClick }) {
  return (
    <button
      type="button"
      className={`status-semaphor-pill status-${status}`}
      onClick={onClick}
      title={onClick ? `${label} (clic para alternar estado)` : label}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
      aria-label={`Estado: ${label}`}
    >
      <span className={`calendar-status-dot status-${status}`} aria-hidden="true" />
      <span className="status-semaphor-text">{label}</span>
    </button>
  );
}

/** Sesión pendiente de registrar (hoy): se enseña lo previsto, que no entra en ningún total. */
const isPending = (record) => record.completionStatus === 'unreported' && !record.isRest;

/** Cifra de la tabla: la hecha o, si la sesión está pendiente, la prevista, atenuada. */
function PlannedOr({ record, planned, done, unit }) {
  if (isPending(record)) return <span className="muted" title="Previsto en el plan: no cuenta en el total">{formatNumber(planned, 1)}<small className="unit"> {unit}</small></span>;
  return <><b>{formatNumber(done, 1)}</b><small className="unit"> {unit}</small></>;
}

function RpeBadge({ rpe }) {
  if (!rpe) return <span className="muted">—</span>;
  const tone = rpe <= 4 ? 'low' : rpe <= 7 ? 'mid' : 'high';
  return (
    <span className={`rpe-badge rpe-${tone}`} title={`RPE ${rpe}/10 (escala de esfuerzo percibido)`}>
      <b>{rpe}</b><small>/10</small>
    </span>
  );
}

// Cuando la tabla o el calendario no caben y se desplazan en horizontal (móvil, tableta), su marco entra
// en el orden del tabulador para poder moverla con las flechas; si cabe, no añade una parada más (2.4).
function useHorizontalOverflow(mounted) {
  const ref = useRef(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const update = () => setOverflows(element.scrollWidth > element.clientWidth + 1);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [mounted]);
  return [ref, overflows];
}

function DetailedTrainingTable({ records, onSession, setTrainingLogs, fcMax = 200 }) {
  const [scrollRef, overflows] = useHorizontalOverflow(records.length > 0);
  const weekGroups = useMemo(() => {
    const groups = groupBy(records, (r) => r.preparationWeek);
    return [...groups.entries()].sort(([weekA], [weekB]) => Number(weekB) - Number(weekA));
  }, [records]);

  if (!records.length) {
    return <p className="empty-chart">No hay sesiones dentro del periodo y fase seleccionados.</p>;
  }

  return (
    <div
      ref={scrollRef}
      className="table-scroll detailed-training-table-wrap"
      {...(overflows && { tabIndex: 0, role: 'region', 'aria-label': 'Tabla detallada de entrenamientos (se desplaza en horizontal)' })}
    >
      <table className="analytics-table detailed-analytics-table">
        <thead>
          <tr>
            <th style={{ width: '100px' }}>Fecha</th>
            <th style={{ width: '125px' }}>Estado</th>
            <th style={{ width: '135px' }}>Tipo sesión</th>
            <th style={{ width: '80px' }} className="num-col"><span className="unit-heading">km</span></th>
            <th style={{ width: '80px' }} className="num-col">Minutos</th>
            <th style={{ width: '75px' }} className="num-col">RPE <InfoTip term="rpe" /></th>
            <th style={{ width: '85px' }} className="num-col">FC media</th>
            <th style={{ width: '90px' }} className="num-col">% FC máx <InfoTip term="fcMaxPercent" /></th>
            <th>Sensaciones / Notas</th>
          </tr>
        </thead>
        <tbody>
          {weekGroups.map(([weekNum, weekRecords]) => {
            const weekKm = weekRecords.reduce((sum, r) => sum + (Number(r.distance) || 0), 0);
            const weekMin = weekRecords.reduce((sum, r) => sum + (Number(r.minutes) || 0), 0);
            const validRpe = weekRecords.map((r) => Number(r.rpe)).filter((v) => Number.isFinite(v) && v > 0);
            const avgRpe = validRpe.length ? (validRpe.reduce((a, b) => a + b, 0) / validRpe.length) : null;
            const validHr = weekRecords.map((r) => Number(r.averageHr)).filter((v) => Number.isFinite(v) && v > 0);
            const avgHr = validHr.length ? validHr.reduce((a, b) => a + b, 0) / validHr.length : null;
            const completedCount = weekRecords.filter((r) => (r.completionStatus || r.status) === 'completed' || r.status === 'Completado').length;
            const sessionCount = weekRecords.filter((r) => !r.isRest).length;
            const phaseName = weekRecords[0]?.phase || '';
            const weekRange = getWeekDateRange(Number(weekNum));

            return (
              <Fragment key={`week-group-${weekNum}`}>
                <tr className="table-week-header-row">
                  <td colSpan="9">
                    <div className="table-week-header-badge">
                      <strong>Semana {weekNum}</strong>
                      <span className="phase-chip">{phaseName}</span>
                      <span className="week-range-text">· {weekRange}</span>
                      <span className="week-completion-pill">
                        {completedCount} de {sessionCount} completados
                      </span>
                    </div>
                  </td>
                </tr>

                {weekRecords.map((record) => {
                  const compStatus = record.completionStatus || (record.status === 'Completado' ? 'completed' : 'unreported');
                  const statusLabel = compStatus === 'completed'
                    ? 'Completado'
                    : compStatus === 'partial'
                      ? 'A medias'
                      : compStatus === 'missed'
                        ? 'No realizado'
                        : (record.status || 'Planificado');
                  const colorKey = workoutColor(record.type);

                  const toggleStatus = (e) => {
                    if (setTrainingLogs) {
                      e.stopPropagation();
                      const next = compStatus === 'completed' ? 'partial' : compStatus === 'partial' ? 'missed' : 'completed';
                      setTrainingLogs((prev) => ({
                        ...prev,
                        [record.id]: {
                          ...prev[record.id],
                          completionStatus: next,
                        },
                      }));
                    }
                  };

                  return (
                    <tr
                      key={record.id}
                      className="training-record-row"
                      onClick={() => onSession?.(sessionFromRecord(record))}
                      tabIndex={0}
                      role="button"
                      aria-label={`Ver entrenamiento ${record.type} del ${formatDate(record.date)}`}
                    >
                      <td className="date-col">
                        <b>{record.day.slice(0, 3)}</b>
                        <small>{formatDate(record.date)}</small>
                      </td>
                      <td>
                        <StatusSemaphor
                          status={compStatus}
                          label={statusLabel}
                          onClick={setTrainingLogs && !record.isRest ? toggleStatus : undefined}
                        />
                      </td>
                      <td>
                        <span className={`session-type-chip workout-color-${colorKey}`}>
                          {record.type}
                        </span>
                      </td>
                      <td className="num-col">
                        <PlannedOr record={record} planned={record.plannedKm} done={record.distance} unit="km" />
                      </td>
                      <td className="num-col">
                        <PlannedOr record={record} planned={record.plannedMinutes} done={record.minutes} unit="min" />
                      </td>
                      <td className="num-col">
                        <RpeBadge rpe={record.rpe} />
                      </td>
                      <td className="num-col">
                        {record.averageHr ? (
                          <span><b>{record.averageHr}</b><small className="unit"> ppm</small></span>
                        ) : '—'}
                      </td>
                      <td className="num-col">
                        <HrPercent averageHr={record.averageHr} fcMax={fcMax} />
                      </td>
                      <td className="notes-col">
                        <span className="notes-text" title={record.notes}>
                          {record.notes || '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}

                <tr className="table-week-summary-row">
                  <td colSpan="3">
                    <span className="weekly-summary-title"><Icon icon={Sigma} size={14} />Total Semana {weekNum}</span>
                    <small className="weekly-summary-subtitle">Acumulado semanal</small>
                  </td>
                  <td className="num-col">
                    <strong className="summary-val"><span className="num">{formatNumber(weekKm, 1)}</span> km</strong>
                  </td>
                  <td className="num-col">
                    <strong className="summary-val"><span className="num">{weekMin}</span> min</strong>
                  </td>
                  <td className="num-col">
                    {avgRpe ? <small>Media: {format(avgRpe, 1)}</small> : '—'}
                  </td>
                  <td className="num-col">
                    {avgHr ? <small>Media: {format(avgHr, 0)} ppm</small> : '—'}
                  </td>
                  <td className="num-col">
                    <HrPercent averageHr={avgHr} fcMax={fcMax} />
                  </td>
                  <td>
                    <small className="muted">{completedCount}/{sessionCount} sesiones completadas</small>
                  </td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TrainingCalendarMonth({ month, records, allRecords, onSession }) {
  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const recordsByDay = groupBy(records, (record) => Number(record.date.slice(8, 10)));
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  while (cells.length % 7) cells.push(null);
  const monthLabel = capitalize(monthFormatter.format(new Date(`${month}-01T00:00:00Z`)));
  const [scrollRef, overflows] = useHorizontalOverflow(true);
  return (
    <section className="training-calendar-month" aria-label={monthLabel}>
      <div className="training-calendar-month-header">
        <h3>{monthLabel}</h3>
        <div className="training-calendar-status-legend" aria-label="Leyenda de estados de entrenamiento">
          <span><span className="calendar-status-dot status-completed" aria-hidden="true" />Completado</span>
          <span><span className="calendar-status-dot status-partial" aria-hidden="true" />A medias</span>
          <span><span className="calendar-status-dot status-missed" aria-hidden="true" />No realizado</span>
        </div>
      </div>
      <div
        ref={scrollRef}
        className="training-calendar-scroll"
        {...(overflows && { tabIndex: 0, role: 'region', 'aria-label': `Calendario de ${monthLabel} (se desplaza en horizontal)` })}
      >
      <div className="training-calendar-grid">
        {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day) => <b className="training-calendar-weekday" key={day}>{day}</b>)}
        <b className="training-calendar-weekday training-calendar-summary-heading">Semana</b>
        {Array.from({ length: cells.length / 7 }, (_, weekIndex) => {
          const weekCells = cells.slice(weekIndex * 7, weekIndex * 7 + 7);
          const weekStart = new Date(Date.UTC(year, monthNumber - 1, 1 - firstWeekday + weekIndex * 7));
          const weekEnd = new Date(Date.UTC(year, monthNumber - 1, 7 - firstWeekday + weekIndex * 7));
          const weekStartKey = toDateKey(weekStart);
          const weekEndKey = toDateKey(weekEnd);
          const weekRecords = allRecords.filter((record) => record.date >= weekStartKey && record.date <= weekEndKey);
          const kilometers = weekRecords.reduce((sum, record) => sum + record.distance, 0);
          const minutes = weekRecords.reduce((sum, record) => sum + record.minutes, 0);
          return <Fragment key={`${month}-${weekIndex}`}>
            {weekCells.map((day, dayIndex) => {
              const dayRecords = day ? recordsByDay.get(day) || [] : [];
              const isToday = day && `${month}-${String(day).padStart(2, '0')}` === todayKey();
              return <div className={`training-calendar-day${day ? '' : ' outside'}`} key={`${month}-${weekIndex}-${dayIndex}`}>
                {day && <><span className={`training-calendar-date${isToday ? ' is-today' : ''}`} {...(isToday && { 'aria-current': 'date', title: 'Hoy' })}>{day}</span><div className="training-calendar-sessions">
                  {dayRecords.map((record) => {
                    const colorKey = workoutColor(record.type);
                    const compStatus = record.completionStatus || (record.status === 'Completado' ? 'completed' : 'unreported');
                    const statusLabel = compStatus === 'completed'
                      ? 'Completado'
                      : compStatus === 'partial'
                        ? 'A medias'
                        : compStatus === 'missed'
                          ? 'No realizado'
                          : (record.status || 'Planificado');

                    return (
                      <button
                        className={`training-calendar-session workout-color-${colorKey}`}
                        key={record.id}
                        onClick={() => onSession?.(sessionFromRecord(record))}
                        aria-label={`Ver ${record.type}, ${formatDate(record.date)} · ${statusLabel}`}
                      >
                        <div className="training-calendar-session-header">
                          <b>{record.type}</b>
                          {/* Solo indica el estado (que ya dice el nombre accesible de la sesión). Antes alternaba el
                              estado con un clic, pero era un control de 8 px dentro de otro botón; el estado se
                              cambia en la tabla detallada (2.4). */}
                          <span className={`calendar-status-dot status-${compStatus}`} title={statusLabel} aria-hidden="true" />
                        </div>
                        <span className="training-calendar-session-meta">
                          {isPending(record) ? `Plan: ${formatNumber(record.plannedKm, 1)} km` : `${formatNumber(record.distance, 1)} km · ${record.minutes} min`}
                        </span>
                      </button>
                    );
                  })}
                </div></>}
              </div>;
            })}
            <div className="training-calendar-week-summary" key={`${month}-${weekIndex}-summary`} aria-label={weekRecords.length ? `Totales semanales: ${formatNumber(kilometers, 1)} kilómetros y ${minutes} minutos` : 'Totales semanales: sin sesiones en el periodo'}>
              <span>Totales</span>{weekRecords.length ? <><b>{formatNumber(kilometers, 1)} km</b><b>{minutes} min</b></> : <b>—</b>}
            </div>
          </Fragment>;
        })}
      </div>
      </div>
    </section>
  );
}
