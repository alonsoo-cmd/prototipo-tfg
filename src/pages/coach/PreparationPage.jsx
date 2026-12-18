import { useMemo, useRef, useState } from 'react';
import { isCyclingWorkout, peopleWithPreparation, workoutColor, workoutTypes } from '../../data/coachAthletes.js';
import { athleteDirectory } from '../../data/athleteDirectory.js';
import { athleteHistory, isRecorded } from '../../data/trainingHistory.js';
import WorkoutStatus from '../../components/ui/WorkoutStatus.jsx';
import WeekTimeline, { getWeekStatus } from '../../components/ui/WeekTimeline.jsx';
import { blankWeek, calculatePace, calculateSpeed, copyWeeks, dayDate, formatRecentDateRange, formatShortDate, newPlanWeeks, nextBlankWeek, sumDays } from './preparation/preparationUtils.js';
import { NewPreparationModal, OverviewModal, TemplatePickerModal } from './preparation/PreparationModals.jsx';
import { WorkoutEditor } from '../../components/workouts/WorkoutEditor.jsx';
import { format, formatLongDate } from '../../utils/format.js';
import InfoTip, { TermLabel } from '../../components/ui/InfoTip.jsx';
import Toast, { useAnnounce, useNotice } from '../../components/ui/Toast.jsx';
import DatePicker from '../../components/ui/DatePicker.jsx';
import { CURRENT_WEEK, shortDate, today, todayKey } from '../../domain/calendar.js';
import HrPercent from '../../components/ui/HrPercent.jsx';
import { ArrowRight, ArrowUpRight, CalendarRange, CircleDot, Footprints, Plus } from 'lucide-react';
import Icon from '../../components/ui/Icon.jsx';
import { templateName } from '../../domain/workoutTemplate.js';
import TemplateMetrics from '../../components/workouts/TemplateMetrics.jsx';
import { revealFocused, scrollBehavior, useFocusAfter } from '../../components/ui/keyboard.js';

// En el prototipo, Lucía (primer atleta del entrenador) es la persona de la vista «Atleta»:
// comparten el plan semanal (`plans.lucia`) y también la preparación con sus objetivos.
const SHARED_PREPARATION = { coachAthleteId: 'lucia', ownerId: 'alex' };
const preparationOwnerId = (athleteId) => (athleteId === SHARED_PREPARATION.coachAthleteId ? SHARED_PREPARATION.ownerId : athleteId);

/** Semana con la que se abre un plan: la de hoy o, si el plan acaba antes, la última. */
const openingWeek = (weeks) => Math.min(CURRENT_WEEK, weeks.length);

const objectiveDistances = ['400 m', '800 m', '1.500 m', '3.000 m', '5 km', '10 km', 'Media maratón', 'Maratón'];
const emptyObjective = { name: '', distance: 'Media maratón', eventDate: '' };

export default function PreparationPage({ initialAthleteId = null, hasOwnPlan = true, plans, setPlan, preparations = [], setPreparations = () => {}, trainingLogs = {}, workoutTemplates = [], onProfile, onStart = () => {} }) {
  // Las iniciadas aquí salen de `preparations` (estado global): siguen en la lista al volver a la página (R6).
  const people = peopleWithPreparation(preparations);
  const [showOwnPlan] = useState(hasOwnPlan);
  const athleteList = people.filter((item) => !item.isCoach || showOwnPlan);
  const [athlete, setAthlete] = useState(() => people.find((item) => item.id === initialAthleteId) || people[0]);
  const [selectedWeek, setSelectedWeek] = useState(() => openingWeek(plans[athlete.id]));
  const [editingDay, setEditingDay] = useState(null);
  const [showAllDays, setShowAllDays] = useState(false);
  const [showAllWeeks, setShowAllWeeks] = useState(false);
  // Con clave (R5): copiar dos veces el mismo día se anuncia dos veces.
  const [notice, setNotice] = useNotice();
  useAnnounce(notice?.text, notice?.id);
  const [startingAthlete, setStartingAthlete] = useState(null);
  const [dropTarget, setDropTarget] = useState('');
  const [templateTypeFilter, setTemplateTypeFilter] = useState('all');
  const [clipboard, setClipboard] = useState(null);
  const [templatePickerDay, setTemplatePickerDay] = useState(null);
  // Aviso de cambios en el plan: { message, week, day }. Va en el DOM junto al día cambiado (o tras las
  // acciones de la semana) para que «Deshacer» quede a pocos Tab del foco; se ve igual, fijo abajo (5.3e).
  const [toast, setToast] = useState(null);
  const [history, setHistory] = useState([]);
  const [newObjective, setNewObjective] = useState(emptyObjective);
  const [objectiveToast, setObjectiveToast] = useState(null);
  const skipDayClick = useRef(false);
  const focusAfter = useFocusAfter();
  const weekActionsRef = useRef(null);
  const objectiveNameRef = useRef(null);

  // Cada persona tiene su plan en el estado global, así que lo editado se conserva al salir. «Mi preparación»
  // (`coach`) es el mismo que Inicio, Diario y Datos del entrenador.
  const planWeeks = plans[athlete.id];
  const plannedWeeks = Number.parseInt(athlete.duration, 10) || planWeeks.length;
  const planComplete = planWeeks.length >= plannedWeeks;
  // FC máxima del atleta seleccionado (para el % de FC máxima de sus sesiones).
  const athleteFcMax = athlete.fcMax || 200;
  const current = planWeeks.find((week) => week.number === selectedWeek) || planWeeks.at(-1) || blankWeek(1);
  
  const setPlanWeeks = (updater) => {
    setHistory((prev) => [...prev, copyWeeks(planWeeks)].slice(-20));
    setPlan(athlete.id, updater);
  };

  const undo = () => {
    if (!history.length) return;
    const previous = history.at(-1);
    setHistory((prev) => prev.slice(0, -1));
    setPlan(athlete.id, previous);
    setNotice('Cambios revertidos.');
  };

  const copyCurrentWeek = () => {
    setClipboard({ type: 'week', days: copyWeeks([current])[0].days });
    setNotice(`Semana ${current.number} copiada al portapapeles.`);
  };

  const pasteWeek = () => {
    if (!clipboard || clipboard.type !== 'week') return;
    setPlanWeeks((all) => all.map((week) => week.number === current.number ? {
      ...week,
      days: week.days.map((targetDay, index) => {
        const copiedDay = clipboard.days[index];
        return { ...copiedDay, day: targetDay.day, date: targetDay.date, month: targetDay.month };
      })
    } : week));
    setToast({ message: `Semana pegada en la semana ${current.number}`, week: current.number });
  };

  const copyDay = (day, event) => {
    event.stopPropagation();
    setClipboard({ type: 'day', day: { ...day } });
    setNotice(`${day.day} copiado al portapapeles.`);
  };

  const pasteDay = (targetDay, event) => {
    event.stopPropagation();
    if (!clipboard || clipboard.type !== 'day') return;
    const updatedDay = {
      ...clipboard.day,
      day: targetDay.day,
      date: targetDay.date,
      month: targetDay.month
    };
    saveDay(updatedDay);
    setNotice('');
    setToast({ message: `${clipboard.day.day} pegado en ${targetDay.day}`, week: current.number, day: targetDay.day });
  };
  const totals = useMemo(() => sumDays(current.days), [current.days]);
  // Historial de la persona elegida: el mismo que usa la asistencia del panel de Atletas.
  const recordedHistory = useMemo(() => athleteHistory(athlete.id, trainingLogs, planWeeks), [athlete, trainingLogs, planWeeks]);
  // Estado de cada día ya pasado según el historial del atleta (el mismo que la tabla de asistencia).
  const historyStatus = useMemo(() => Object.fromEntries(recordedHistory
    .filter((item) => item.completionStatus !== 'unreported')
    .map((item) => [item.id, item.completionStatus])), [recordedHistory]);
  const completedHistory = useMemo(() => {
    return recordedHistory.filter((item) => ['completed', 'partial', 'missed'].includes(item.completionStatus));
  }, [recordedHistory]);
  // Últimos 7 días naturales hasta hoy (incluido), no las 7 últimas sesiones.
  const last7Range = useMemo(() => {
    const start = today();
    start.setUTCDate(start.getUTCDate() - 6);
    return { from: start.toISOString().slice(0, 10), to: todayKey() };
  }, []);
  const last7Workouts = useMemo(() => {
    return completedHistory.filter((item) => item.date >= last7Range.from && item.date <= last7Range.to).reverse();
  }, [completedHistory, last7Range]);
  const last7Totals = useMemo(() => {
    if (!last7Workouts.length) {
      return { km: 0, mins: 0, completed: 0, partial: 0, missed: 0, avgWt: null, avgHr: null, avgPace: '' };
    }
    const km = last7Workouts.reduce((sum, w) => sum + (Number(w.distance) || 0), 0);
    const mins = last7Workouts.reduce((sum, w) => sum + (Number(w.minutes) || 0), 0);
    const completed = last7Workouts.filter((w) => w.completionStatus === 'completed').length;
    const partial = last7Workouts.filter((w) => w.completionStatus === 'partial').length;
    const missed = last7Workouts.filter((w) => w.completionStatus === 'missed').length;
    // Las medias ignoran los valores vacíos (p. ej. sesiones no realizadas, sin FC).
    const average = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
    // El bienestar, de todos los días registrados (también los descansos), como en Diario y Datos.
    const avgWt = average(recordedHistory
      .filter((item) => isRecorded(item) && item.date >= last7Range.from && item.date <= last7Range.to)
      .map((item) => Number(item.wellbeingTotal)).filter((value) => value > 0));
    const avgHr = average(last7Workouts.map((w) => Number(w.averageHr)).filter((value) => value > 0));
    const avgPace = calculatePace(mins, km);
    return { km, mins, completed, partial, missed, avgWt, avgHr, avgPace };
  }, [last7Workouts, recordedHistory, last7Range]);
  const preparationOwner = preparationOwnerId(athlete.id);
  const athletePreparation = preparations.find((item) => item.athleteId === preparationOwner) || null;
  const athleteObjectives = athletePreparation?.objectives || [];
  const preparationTitle = athletePreparation?.name || athlete.goal.split(' · ')[1] || athlete.goal;
  const visibleWorkoutTemplates = workoutTemplates.filter((template) => templateTypeFilter === 'all' || template.type === templateTypeFilter);
  const assignedAthleteIds = new Set(athleteList.map((item) => item.id));
  const availableAthletes = athleteDirectory.filter((item) => !assignedAthleteIds.has(item.id)
    && !item.currentCoachId
    && !item.activePreparation
    && !preparations.some((preparation) => preparation.athleteId === item.id));
  const createWeek = () => {
    if (planComplete) return;
    const newWeek = nextBlankWeek(planWeeks);
    setPlanWeeks((all) => [...all, newWeek]);
    setSelectedWeek(newWeek.number);
    setNotice(`Semana ${newWeek.number} creada en blanco.`);
    // Con la última, los botones de crear desaparecen o se deshabilitan: el foco va a esa semana en la tira.
    if (newWeek.number >= plannedWeeks) focusAfter(() => document.querySelector('.coach-preparation-page .week-timeline-card.selected'));
  };
  const saveDay = (updatedDay) => {
    setPlanWeeks((all) => all.map((week) => week.number !== current.number ? week : {
      ...week,
      days: week.days.map((day) => day.day === updatedDay.day ? updatedDay : day),
    }));
    setEditingDay(null);
    setNotice(`${updatedDay.day}: entrenamiento guardado.`);
  };
  const placeTemplate = (day, event) => {
    event.preventDefault();
    event.stopPropagation();
    const templateId = event.dataTransfer.getData('application/x-edurance-template');
    const template = workoutTemplates.find((item) => String(item.id) === templateId);
    setDropTarget('');
    if (!template) return;
    skipDayClick.current = true;
    window.setTimeout(() => { skipDayClick.current = false; }, 500);
    saveDay({ ...template, day: day.day, date: day.date, month: day.month });
    setNotice('');
    setToast({ message: `${day.day}: plantilla «${templateName(template)}» aplicada`, week: current.number, day: day.day });
  };
  const chooseAthlete = (next) => {
    setAthlete(next);
    setHistory([]); // «Deshacer» es de la persona elegida: no puede aplicar a otra su plan
    setSelectedWeek(openingWeek(plans[next.id]));
    setNotice('');
    setNewObjective(emptyObjective);
  };
  // Los objetivos los gestiona el entrenador; el atleta solo los consulta en su perfil.
  const addObjective = (event) => {
    event.preventDefault();
    const name = newObjective.name.trim();
    if (!name) return;
    const objective = { ...newObjective, name, id: Date.now() };
    setPreparations((all) => (all.some((item) => item.athleteId === preparationOwner)
      ? all.map((item) => (item.athleteId === preparationOwner ? { ...item, objectives: [...item.objectives, objective] } : item))
      : [...all, { id: Date.now() + 1, athleteId: preparationOwner, athleteName: athlete.name, name: preparationTitle, duration: athlete.duration, coach: 'Alex Martín', objectives: [objective] }]));
    setNewObjective(emptyObjective);
    objectiveNameRef.current?.focus(); // «Añadir objetivo» se deshabilita al vaciarse el nombre
    setToast(null);
    setObjectiveToast({ message: `Objetivo «${name}» añadido a ${athlete.name}` });
  };
  const removeObjective = (objective) => {
    const owner = preparationOwner;
    const position = athleteObjectives.findIndex((entry) => entry.id === objective.id);
    setPreparations((all) => all.map((item) => (item.athleteId === owner ? { ...item, objectives: item.objectives.filter((entry) => entry.id !== objective.id) } : item)));
    setToast(null);
    // El foco pasa al «Quitar» siguiente (o al anterior, o al título del bloque); el aviso con
    // «Deshacer» va justo después de la lista, a pocos Tab.
    const neighbour = athleteObjectives[position + 1] || athleteObjectives[position - 1];
    focusAfter(() => (neighbour && document.querySelector(`[data-objective-id="${neighbour.id}"]`)) || document.getElementById('coach-objectives-title'));
    setObjectiveToast({
      message: `Objetivo «${objective.name}» quitado`,
      undo: () => {
        setPreparations((all) => all.map((item) => {
          if (item.athleteId !== owner || item.objectives.some((entry) => entry.id === objective.id)) return item;
          const objectives = [...item.objectives];
          objectives.splice(position, 0, objective);
          return { ...item, objectives };
        }));
        focusAfter(() => document.querySelector(`[data-objective-id="${objective.id}"]`));
      },
    });
  };
  const startPreparation = ({ athlete: candidate, preparationName, duration, objectiveName, distance, eventDate, noSpecificGoal }) => {
    const stillAvailable = !athleteList.some((item) => item.id === candidate.id)
      && !candidate.currentCoachId
      && !candidate.activePreparation
      && !preparations.some((preparation) => preparation.athleteId === candidate.id);
    if (!stillAvailable) {
      setNotice('Este atleta ya está asignado o tiene una preparación activa. Elige otro atleta.');
      setStartingAthlete(null);
      return;
    }
    const newAthlete = { ...candidate, goal: noSpecificGoal ? 'Sin objetivo específico' : objectiveName, eventDate: !noSpecificGoal && eventDate ? shortDate(eventDate) : '', distance: noSpecificGoal ? 'Sin objetivo específico' : distance, duration };
    const preparation = {
      id: Date.now(), athlete: newAthlete, athleteId: candidate.id, athleteName: candidate.name,
      name: noSpecificGoal ? 'Entrenamiento para estar en forma' : preparationName, duration, coach: 'Alex Martín',
      objectives: noSpecificGoal ? [] : [{ id: Date.now() + 1, name: objectiveName, distance, eventDate }],
    };
    setPreparations((all) => [...all, preparation]);
    onStart(candidate.id);
    const weeks = newPlanWeeks(plans.lucia, Number.parseInt(duration, 10), preparation.objectives[0]);
    setPlan(candidate.id, weeks);
    setAthlete(newAthlete);
    setHistory([]);
    setSelectedWeek(openingWeek(weeks));
    setStartingAthlete(null);
    setNotice(`Preparación de ${candidate.name} iniciada.`);
    // Su «Iniciar preparación» desaparece de la lista: el foco va al título de la preparación nueva (R5).
    focusAfter(() => document.getElementById('active-preparation-title'));
  };

  // Tras deshacer desde el aviso, o si se va con el foco dentro, el foco queda en las acciones de la semana.
  const weekActionFocus = () => {
    const [undoButton, copyButton] = weekActionsRef.current?.querySelectorAll('button') || [];
    return undoButton && !undoButton.disabled ? undoButton : copyButton;
  };
  const toastSlot = toast?.day && toast.week === current.number ? toast.day : 'week';
  // Va dentro de la celda del día, que es zona de soltar: soltar un bloque sobre el aviso no debe aplicarlo
  // al día (sin preventDefault, el aviso tampoco acepta la suelta).
  const stopDrag = (event) => event.stopPropagation();
  const planToast = <div className="toast-slot" onDragOver={stopDrag} onDrop={stopDrag}><Toast message={toast?.message || ''} id={toast} onDone={() => setToast(null)} action={{ label: 'Deshacer', onClick: undo }} returnFocus={weekActionFocus} /></div>;

  return <div className="content coach-preparation-page">
    <div className="page-heading">
      <div><h1>Preparaciones</h1><p>Una persona solo puede tener una preparación activa. Para iniciar otra, elige un atleta sin preparación.</p></div>
      <button className="button secondary with-icon" onClick={() => {
        // El foco va con el desplazamiento: al título del bloque (sin recuadro), no se queda arriba.
        document.getElementById('available-athletes')?.scrollIntoView({ behavior: scrollBehavior() });
        document.getElementById('available-athletes-title')?.focus({ preventScroll: true });
      }}><Icon icon={Plus} />Buscar atletas</button>
    </div>

    <section className="panel coach-athlete-picker">
      <div className="panel-title"><div><h2>Atletas y preparación propia</h2><p>{Math.min(athleteList.filter((item) => !item.isCoach).length, 30)} de 30 plazas para atletas</p></div></div>
      <div className="coach-athlete-strip" onFocus={revealFocused}>{athleteList.map((item) => <button key={item.id} className={`coach-athlete-chip ${athlete.id === item.id ? 'selected' : ''}`} onClick={() => chooseAthlete(item)}>
        <span className="mini-avatar">{item.initials}</span><span><b>{item.isCoach ? 'Mi preparación' : item.name}</b><small>{item.isCoach ? `${item.name} · entrenador` : item.goal} · {item.isCoach ? 'Preparación propia' : preparations.some((preparation) => preparation.athleteId === preparationOwnerId(item.id)) ? 'Con preparación activa' : 'A tu cargo'}</small></span>
      </button>)}</div>
    </section>

    <div className="active-prep-card">
      <div className="active-prep-icon"><Icon icon={CalendarRange} size={20} /></div><div className="active-prep-info"><div className="eyebrow">PREPARACIÓN ACTIVA · {planWeeks.length < plannedWeeks ? `${planWeeks.length} DE ${plannedWeeks} SEMANAS PLANIFICADAS` : `${planWeeks.length} SEMANAS`} · {athleteObjectives.length} {athleteObjectives.length === 1 ? 'OBJETIVO' : 'OBJETIVOS'}</div><h2 id="active-preparation-title" tabIndex={-1}>{preparationTitle}</h2><p>{athlete.name} · {athletePreparation?.duration || athlete.duration} · {athleteObjectives.map((item) => item.name).join(' · ') || 'Sin objetivos asociados'}</p></div>
      <button className="button secondary with-icon" onClick={onProfile}>Perfil <Icon icon={ArrowRight} /></button>
    </div>

    <section className="panel coach-objectives-panel" aria-labelledby="coach-objectives-title">
      <div className="panel-title"><div><h2 id="coach-objectives-title">Objetivos de la preparación</h2><p>{athlete.name} · {athleteObjectives.length} {athleteObjectives.length === 1 ? 'objetivo' : 'objetivos'}</p></div></div>
      {athleteObjectives.length ? <ul className="coach-objective-list">{athleteObjectives.map((objective) => <li className="coach-objective" key={objective.id}>
        <div><strong>{objective.name}</strong><small>{objective.distance}{objective.eventDate ? ` · ${formatLongDate(objective.eventDate)}` : ''}</small></div>
        <button className="remove-pill" type="button" data-objective-id={objective.id} aria-label={`Quitar objetivo ${objective.name}`} onClick={() => removeObjective(objective)}>Quitar</button>
      </li>)}</ul> : <p className="coach-objective-empty">Esta preparación todavía no tiene objetivos.</p>}
      <Toast message={objectiveToast?.message || ''} id={objectiveToast} onDone={() => setObjectiveToast(null)} action={objectiveToast?.undo ? { label: 'Deshacer', onClick: objectiveToast.undo } : null} returnFocus={() => document.getElementById('coach-objectives-title')} />
      <form className="coach-objective-form" onSubmit={addObjective}>
        <label className="field-label">Nombre del objetivo<input ref={objectiveNameRef} value={newObjective.name} onChange={(event) => setNewObjective((draft) => ({ ...draft, name: event.target.value }))} placeholder="Ej. 10K de otoño" /></label>
        <label className="field-label">Distancia<select value={newObjective.distance} onChange={(event) => setNewObjective((draft) => ({ ...draft, distance: event.target.value }))}>{objectiveDistances.map((distance) => <option key={distance}>{distance}</option>)}</select></label>
        <label className="field-label">Fecha objetivo<DatePicker value={newObjective.eventDate} onChange={(eventDate) => setNewObjective((draft) => ({ ...draft, eventDate }))} min={todayKey()} allowClear placeholder="Opcional" ariaLabel="Elegir fecha objetivo" /></label>
        <button className="button secondary with-icon" type="submit" disabled={!newObjective.name.trim()}><Icon icon={Plus} />Añadir objetivo</button>
      </form>
    </section>

    <section className="panel coach-practical-section">
      <div className="schedule-heading">
        <div>
          <h2>Resumen de los últimos 7 días de entrenamientos <span className="subtle-dates">{formatRecentDateRange([{ date: last7Range.to }, { date: last7Range.from }])}</span></h2>
          <p>Entrenamientos realizados y registros de {athlete.name} en los últimos 7 días.</p>
        </div>
        <button className="text-button with-icon" type="button" onClick={() => setShowAllDays(true)}>Ver todos los entrenamientos <Icon icon={ArrowUpRight} /></button>
      </div>

      <div className="coach-total-strip weekly-totals" style={{ margin: '14px 0 16px', padding: '12px 14px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--line)' }}>
        <Stat label="Kilómetros (7d)" value={<><Num>{format(last7Totals.km)}</Num> <span className="unit">km</span></>} hero />
        <Stat label="Tiempo total" value={<><Num>{last7Totals.mins}</Num> min</>} />
        <Stat label="Completados" value={<><Num>{last7Totals.completed}</Num> de <Num>{last7Workouts.length}</Num></>} />
        <Stat label="Ritmo medio" value={last7Totals.avgPace ? <><Num>{last7Totals.avgPace}</Num> min/km</> : '—'} />
        <Stat label="FC media" value={last7Totals.avgHr ? <><Num>{Math.round(last7Totals.avgHr)}</Num> ppm</> : '—'} />
        <Stat label="% FC máx medio" value={<HrPercent averageHr={last7Totals.avgHr} fcMax={athleteFcMax} />} />
        <Stat label="Bienestar (WT)" value={last7Totals.avgWt ? <><Num>{format(last7Totals.avgWt)}</Num> / 50</> : '—'} />
      </div>

      {last7Workouts.length ? <div className="practical-log-list">{last7Workouts.map((item) => {
        const isCompleted = item.completionStatus === 'completed';
        const isPartial = item.completionStatus === 'partial';
        return (
          <article className="practical-log-entry" key={item.id}>
            <header className="practical-log-header">
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                <b>{item.day}</b>
                <span>{formatShortDate(item.date)}</span>
                <small style={{ color: 'var(--ink-soft)', fontSize: 'var(--text-sm)' }}>Semana {item.preparationWeek}</small>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: '5px',
                  padding: '2px 8px', borderRadius: '10px', fontSize: 'var(--text-sm)', fontWeight: '600',
                  background: isCompleted ? 'var(--ok-t20)' : isPartial ? 'var(--warn-t30)' : 'var(--bad-t10)',
                  color: isCompleted ? 'var(--ok-s70)' : isPartial ? 'var(--warn-s60)' : 'var(--bad-s80)'
                }}>
                  <span style={{
                    width: '6px', height: '6px', borderRadius: '50%',
                    background: isCompleted ? 'var(--ok)' : isPartial ? 'var(--warn)' : 'var(--bad)'
                  }} />
                  {item.status}
                </span>
                <span style={{ fontSize: 'var(--text-md)', fontWeight: '700', color: 'var(--ink)' }}>{item.type}</span>
              </div>
            </header>
            <div className="practical-log-activity">
              <LogValue label="Distancia" value={item.distance ? format(item.distance) : ''} unit="km" />
              <LogValue label="Duración" value={item.minutes} unit="min" />
              <div className="practical-log-value"><small><TermLabel>% FC máx</TermLabel></small><b><HrPercent averageHr={item.averageHr} fcMax={athleteFcMax} /></b></div>
              {isCyclingWorkout(item.type) ? (
                <LogValue label="Velocidad media" value={item.speed || calculateSpeed(item.minutes, item.distance)} unit="km/h" />
              ) : (
                <LogValue label="Ritmo medio" value={item.pace} unit="min/km" />
              )}
              <LogValue label="FC media" value={item.averageHr} unit="ppm" />
              <LogValue label="Esfuerzo" prefix="RPE " value={item.rpe ? `${item.rpe}/10` : ''} />
            </div>
            <div className="practical-log-wellbeing">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <b>Bienestar · 1 mejor – 10 peor <InfoTip term="wt" /></b>
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: '700', color: 'var(--ink)' }}>WT {item.wellbeingTotal ?? '—'}/50</span>
              </div>
              <div>
                <LogValue label="Fatiga" value={item.fatigue} />
                <LogValue label="Irritabilidad" value={item.mood} />
                <LogValue label="Agujetas" value={item.soreness} />
                <LogValue label="Mal descanso" value={item.sleep} />
                <LogValue label="Estrés" value={item.stress} />
              </div>
            </div>
            {item.injuries?.length > 0 && <div className="practical-log-injuries">
              <b>Molestias registradas</b>
              {item.injuries.map((injury) => <p key={injury.region}><strong>{injury.regionLabel || injury.region.replaceAll('-', ' ')} · {injury.level}/10</strong>{injury.description && <span>{injury.description}</span>}</p>)}
            </div>}
            {item.notes && <p className="practical-log-notes"><b>Sensaciones:</b> <span>{item.notes}</span></p>}
          </article>
        );
      })}</div> : <p className="practical-empty-state">El atleta todavía no ha registrado entrenamientos en los últimos 7 días.</p>}
    </section>

    <section className="panel schedule-editor coach-theory-section">
      <div className="schedule-heading"><div><h2>Plan semanal</h2><p>{[athlete.distance, athlete.eventDate, planWeeks.length < plannedWeeks ? `${planWeeks.length} de ${plannedWeeks} semanas planificadas` : athlete.duration].filter(Boolean).join(' · ')}</p></div><div className="schedule-actions"><button className="button secondary with-icon" onClick={() => setShowAllWeeks(true)}>Semana {current.number} · ver todas <Icon icon={ArrowUpRight} /></button><button className="button primary with-icon" onClick={createWeek} disabled={planComplete}><Icon icon={Plus} />Nueva semana</button></div></div>
      <WeekTimeline
        weeks={planWeeks}
        selectedWeek={selectedWeek}
        onSelectWeek={setSelectedWeek}
        currentWeek={CURRENT_WEEK}
      />
      <div className="selected-week-heading"><div><div className="eyebrow">SEMANA {current.number} · {current.phase.toUpperCase()}</div><h3>Semana {current.number} · planificación</h3></div><div className="week-actions" ref={weekActionsRef} style={{ display: 'flex', gap: '8px' }}><button className="button secondary" type="button" onClick={undo} disabled={history.length === 0}>Deshacer</button><button className="button secondary" type="button" onClick={copyCurrentWeek}>Copiar semana</button><button className="button primary" type="button" onClick={pasteWeek} disabled={!clipboard}>Pegar semana</button></div></div>
      {toastSlot === 'week' && planToast}
      {workoutTemplates.length > 0 ? <section className="workout-template-library">
        <div className="workout-template-library-heading"><div><b>Entrenamientos predefinidos</b><span>Pulsa «Usar plantilla…» en un día o arrastra un bloque sobre él.</span></div><label>Tipo<select value={templateTypeFilter} onChange={(event) => setTemplateTypeFilter(event.target.value)}><option value="all">Todos</option>{workoutTypes.map((type) => <option key={type}>{type}</option>)}</select></label><span>{visibleWorkoutTemplates.length} disponibles</span></div>
        {/* Paleta solo para arrastrar con ratón (5.3e): fuera del tabulador; con teclado, «Usar plantilla…» en cada día
            elige entre las mismas plantillas. El marco tampoco es parada (Chrome enfoca un desplazable sin hijos enfocables). */}
        {visibleWorkoutTemplates.length ? <div className="workout-template-blocks" tabIndex={-1}>{visibleWorkoutTemplates.map((template) => <div draggable key={template.id} className={`workout-template-block workout-color-${workoutColor(template.type)}`} onDragStart={(event) => { event.dataTransfer.setData('application/x-edurance-template', String(template.id)); event.dataTransfer.effectAllowed = 'copy'; }} onDragEnd={() => setDropTarget('')}>
          <b>{template.type}</b><span title={templateName(template)}>{templateName(template)}</span><TemplateMetrics as="small" template={template} />
        </div>)}</div> : <p className="workout-template-filter-empty">No hay entrenamientos predefinidos de este tipo.</p>}
      </section> : <section className="workout-template-library workout-template-library-empty"><b>Entrenamientos predefinidos</b><span>No hay entrenamientos guardados. Puedes seguir planificando cada día manualmente.</span></section>}
      <div className="coach-week-grid" onFocus={revealFocused}>{current.days.map((day) => <div
        key={day.day}
        className={`coach-day-cell ${dropTarget === day.day ? 'drop-target' : ''}`}
        onDragOver={(event) => { event.preventDefault(); setDropTarget(day.day); }}
        onDragLeave={() => setDropTarget((currentTarget) => currentTarget === day.day ? '' : currentTarget)}
        onDrop={(event) => placeTemplate(day, event)}
      >
        <button type="button" className={`coach-workout-card ${day.type ? `workout-color-${workoutColor(day.type)}` : 'empty'}`} aria-label={`${day.day}: ${day.type || 'sin entrenamiento'}. Editar`} onClick={() => { if (skipDayClick.current) return; setEditingDay({ day, mode: 'edit' }); }}>
        <span className="coach-workout-day">{day.day}<small>{dayDate(day)}</small></span>{day.type ? <b>{day.type}</b> : <b className="with-icon"><Icon icon={Plus} size={14} />Añadir entrenamiento</b>}<span className="coach-workout-description">{day.desc || day.blocks || (day.type ? 'Sin descripción' : 'Día en blanco')}</span>{day.shoes && <span className="coach-workout-description with-icon"><Icon icon={Footprints} size={12} label="Zapatillas" />{day.shoes}</span>}<span className="coach-workout-metrics">{day.type === 'Descanso' ? '—' : `${day.mins || 0} min · ${format(day.km)} km`}</span><WorkoutStatus status={historyStatus[`${current.number}-${day.day}`] || null} className="coach-workout-status" />
        </button>
        <div className="coach-day-actions">
          {workoutTemplates.length > 0 && <button type="button" className="coach-day-action primary" onClick={() => setTemplatePickerDay(day)} aria-label={`Usar plantilla para el ${day.day}`}>Usar plantilla…</button>}
          <button type="button" className="coach-day-action" onClick={(event) => copyDay(day, event)} aria-label={`Copiar ${day.day}`}>Copiar</button>
          {clipboard?.type === 'day' && <button type="button" className="coach-day-action" onClick={(event) => pasteDay(day, event)} aria-label={`Pegar en ${day.day}`}>Pegar</button>}
        </div>
        {toastSlot === day.day && planToast}
      </div>)}</div>
      <div className="coach-total-strip weekly-totals"><Stat label={`Km · semana ${current.number}`} value={<><Num>{format(totals.km)}</Num> <span className="unit">km</span></>} hero /><Stat label="Minutos" value={<><Num>{totals.mins}</Num> min</>} /><button className="text-button with-icon" onClick={() => setShowAllWeeks(true)}>Ver semanas y fases <Icon icon={ArrowUpRight} /></button></div>
    </section>

    <section className="panel new-week-section"><div><h2>Nueva semana</h2><p>{planComplete ? `El plan ya tiene sus ${plannedWeeks} semanas.` : `La semana ${planWeeks.length + 1} se abrirá con los siete días en blanco para planificar desde cero.`}</p></div>{!planComplete && <button className="button primary with-icon" onClick={createWeek}><Icon icon={Plus} />Crear semana {planWeeks.length + 1}</button>}</section>
    <section className="panel available-athletes-panel" id="available-athletes">
      <div className="panel-title"><div><h2 id="available-athletes-title" tabIndex={-1}>Atletas disponibles</h2><p>Solo aparecen atletas que no están asignados a otro entrenador y no tienen una preparación activa.</p></div><span className="count-badge">{availableAthletes.length}</span></div>
      {availableAthletes.length ? <div className="available-athlete-list">{availableAthletes.map((candidate) => <article className="available-athlete-row" key={candidate.id}>
        <span className="mini-avatar">{candidate.initials}</span>
        <span className="available-athlete-info"><b>{candidate.name}</b><small>{candidate.goal} · Sin entrenador ni preparación activa</small></span>
        <button className="button primary" type="button" onClick={() => setStartingAthlete(candidate)}>Iniciar preparación</button>
      </article>)}</div> : <p className="practical-empty-state">No hay atletas disponibles que cumplan estos requisitos.</p>}
    </section>
    {/* Sin role="status": lo anuncia la región viva común de los avisos, que ya está montada (R5, K31). */}
    {notice && <p className="coach-save-notice">{notice.text}</p>}

    {templatePickerDay && <TemplatePickerModal
      day={templatePickerDay}
      templates={workoutTemplates}
      onClose={() => setTemplatePickerDay(null)}
      onPick={(template) => {
        saveDay({ ...template, day: templatePickerDay.day, date: templatePickerDay.date, month: templatePickerDay.month });
        setNotice('');
        setToast({ message: `${templatePickerDay.day}: plantilla «${templateName(template)}» aplicada`, week: current.number, day: templatePickerDay.day });
        setTemplatePickerDay(null);
      }}
    />}
    {editingDay && <WorkoutEditor key={`${athlete.id}-${current.number}-${editingDay.day.day}-${editingDay.mode}`} day={editingDay.day} mode={editingDay.mode} onClose={() => setEditingDay(null)} onSave={saveDay} />}
    {startingAthlete && <NewPreparationModal athlete={startingAthlete} onClose={() => setStartingAthlete(null)} onCreate={startPreparation} />}
    {showAllDays && <OverviewModal title={`Todos los entrenamientos · ${athlete.name}`} onClose={() => setShowAllDays(false)}>
      {completedHistory.slice().reverse().map((day) => <div className="overview-row" key={day.id}>
        <b>Semana {day.preparationWeek} · {day.day} ({formatShortDate(day.date)}) · {day.type}</b>
        <span>{withUnit(day.distance && format(day.distance), 'km')} · {withUnit(day.minutes, 'min')} · {isCyclingWorkout(day.type) ? `Velocidad ${withUnit(day.speed || calculateSpeed(day.minutes, day.distance), 'km/h')}` : `Ritmo ${withUnit(day.pace, 'min/km')}`} · FC {withUnit(day.averageHr, 'ppm')} · {day.status}</span>
        <span>Fatiga {day.fatigue || '—'} · Irritabilidad {day.mood || '—'} · Agujetas {day.soreness || '—'} · Mal descanso {day.sleep || '—'} · Estrés {day.stress || '—'} · WT {day.wellbeingTotal || '—'}/50</span>
        {day.notes && <span style={{ color: 'var(--ink-soft)', fontStyle: 'italic' }}>“{day.notes}”</span>}
      </div>)}
      {!completedHistory.length && <p className="practical-empty-state">El atleta todavía no ha registrado entrenamientos.</p>}
    </OverviewModal>}
    {showAllWeeks && <OverviewModal title={`Semanas · ${athlete.name}`} onClose={() => setShowAllWeeks(false)}>{planWeeks.map((week) => {
      const status = getWeekStatus(week.number);
      const sum = sumDays(week.days);
      // Columnas fijas (R4, D34): la píldora de estado ya no se mueve con el largo de la fase.
      return <button className="overview-row overview-week-row" key={week.number} onClick={() => { setSelectedWeek(week.number); setShowAllWeeks(false); }}>
        <b>Semana {week.number} · {week.phase}</b>
        <span className={`week-timeline-badge with-icon ${status}`}>
          {status === 'past' && '✓ Realizada'}
          {status === 'current' && <><Icon icon={CircleDot} size={12} /> Actual</>}
          {status === 'future' && 'Planificada'}
        </span>
        <span>{format(sum.km)} km · {sum.mins} min</span>
        <span>{week.days.filter((day) => day.type && day.type !== 'Descanso').length} entrenamientos</span>
      </button>;
    })}</OverviewModal>}
  </div>;
}

/** Cifra de una tira de totales. `hero`: la protagonista de la tira (4.7b): los km. */
function Stat({ label, value, hero = false }) { return <div className={`coach-total${hero ? ' is-hero' : ''}`}><small><TermLabel>{label}</TermLabel></small><b>{value}</b></div>; }

function LogValue({ label, value, unit = '', prefix = '' }) {
  // Sin dato, «—» sin unidad (R4, D32): un no realizado trae el ritmo como «—» y decía «— min/km».
  const hasValue = value && value !== '—';
  return <div className="practical-log-value"><small><TermLabel>{label}</TermLabel></small><b>{hasValue ? <>{prefix}<Num>{value}</Num>{unit ? ` ${unit}` : ''}</> : '—'}</b></div>;
}

/** Cifra con su unidad, o «—» sin unidad si no hay dato (R4, D32). */
const withUnit = (value, unit) => (value && value !== '—' ? `${value} ${unit}` : '—');

/** Cifra en JetBrains Mono (4.2): el texto y las unidades que la rodean siguen en sans. */
function Num({ children }) { return <span className="num">{children}</span>; }
