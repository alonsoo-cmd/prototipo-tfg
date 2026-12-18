import { useEffect, useRef, useState } from 'react';
import DatePicker from '../../../components/ui/DatePicker.jsx';
import { todayKey } from '../../../domain/calendar.js';
import ModalShell from '../../../components/modals/ModalShell.jsx';
import { workoutColor } from '../../../data/coachAthletes.js';
import { templateName } from '../../../domain/workoutTemplate.js';
import TemplateMetrics from '../../../components/workouts/TemplateMetrics.jsx';
import { DiscardBar, useDiscardGuard } from '../../../components/modals/DiscardChanges.jsx';

/** Campos de un formulario como texto, para saber si han cambiado. */
const formSnapshot = (form) => (form ? JSON.stringify([...new FormData(form)]) : '');

export function NewPreparationModal({ athlete, onClose, onCreate }) {
  const [eventDate, setEventDate] = useState('');
  const [noSpecificGoal, setNoSpecificGoal] = useState(false);
  const [preparationName, setPreparationName] = useState('');
  // Con cambios, cerrar pide confirmación, como el diario (5.3f). Los campos no son controlados:
  // se compara lo que el formulario enviaría al cerrar con lo que tenía al abrirse.
  const titleRef = useRef(null);
  const initialSnapshot = useRef(null);
  useEffect(() => { initialSnapshot.current = formSnapshot(titleRef.current?.closest('form')); }, []);
  const { confirming, requestClose, keepEditing, cancelRef } = useDiscardGuard(() => formSnapshot(titleRef.current?.closest('form')) !== initialSnapshot.current, onClose);
  return <ModalShell as="form" wide className="new-preparation-modal" labelledBy="new-preparation-title" onClose={requestClose} onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      onCreate({ athlete, preparationName: data.get('preparationName'), duration: data.get('duration'), objectiveName: data.get('objectiveName'), distance: data.get('distance'), eventDate, noSpecificGoal: data.has('noSpecificGoal') });
    }}>
      <div className="eyebrow">NUEVA PREPARACIÓN</div><h2 ref={titleRef} id="new-preparation-title">{athlete.name}</h2>
      <p className="muted">Este atleta está disponible: no tiene entrenador ni otra preparación activa.</p>
      <div className="workout-editor-grid">
        <label className="field-label">Nombre de preparación<input name="preparationName" required={!noSpecificGoal} disabled={noSpecificGoal} value={noSpecificGoal ? 'Entrenamiento para estar en forma' : preparationName} onChange={(event) => setPreparationName(event.target.value)} placeholder="Ej. Plan de otoño" /></label>
        <label className="field-label">Duración<select name="duration" defaultValue={athlete.duration}><option>8 semanas</option><option>10 semanas</option><option>12 semanas</option><option>16 semanas</option></select></label>
      </div>
      <label className="no-specific-goal-toggle"><input type="checkbox" name="noSpecificGoal" checked={noSpecificGoal} onChange={(event) => setNoSpecificGoal(event.target.checked)} /><span><b>Sin objetivo específico</b><small>Preparación general para entrenar y estar en forma.</small></span></label>
      <fieldset className="workout-editor-grid preparation-goal-fields" disabled={noSpecificGoal}>
        <label className="field-label">Objetivo<input name="objectiveName" required={!noSpecificGoal} placeholder="Ej. Media Maratón Madrid" /></label>
        <label className="field-label">Distancia objetivo<select name="distance" defaultValue={athlete.distance}><option>400 m</option><option>800 m</option><option>1.500 m</option><option>3.000 m</option><option>5 km</option><option>10 km</option><option>Media maratón</option><option>Maratón</option></select></label>
        <label className="field-label">Fecha objetivo<DatePicker name="eventDate" value={eventDate} onChange={setEventDate} min={todayKey()} allowClear placeholder="Opcional" ariaLabel="Elegir fecha objetivo" /></label>
      </fieldset>
      {noSpecificGoal && <p className="no-specific-goal-note">La preparación se creará para estar en forma y no tendrá objetivos ni pruebas asociadas.</p>}
      {confirming ? <DiscardBar question="¿Quieres descartar esta preparación?" onKeep={keepEditing} onDiscard={onClose} /> : <div className="inline-actions"><button ref={cancelRef} className="button secondary" type="button" onClick={requestClose}>Cancelar</button><button className="button primary" type="submit">Iniciar preparación</button></div>}
  </ModalShell>;
}

export function OverviewModal({ title, onClose, children }) {
  // Si la lista no cabe, entra en el tabulador para poder leerla entera con las flechas, AvPág y Fin
  // (como la tabla de Datos, 2.4).
  const listRef = useRef(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const list = listRef.current;
    const observer = new ResizeObserver(() => setOverflows(list.scrollHeight > list.clientHeight + 1));
    observer.observe(list);
    return () => observer.disconnect();
  }, []);
  return <ModalShell wide className="overview-modal" labelledBy="overview-title" onClose={onClose}>
    <h2 id="overview-title">{title}</h2>
    <div ref={listRef} className="overview-list" {...(overflows && { tabIndex: 0, role: 'region', 'aria-labelledby': 'overview-title' })}>{children}</div>
    {/* «Cerrar» al pie, como el resto de modales (R4, D34). */}
    <div className="inline-actions"><button className="button primary" type="button" onClick={onClose}>Cerrar</button></div>
  </ModalShell>;
}

/**
 * Elegir una plantilla para un día con clic (alternativa accesible a arrastrar).
 * Funciona igual con ratón, teclado y pantallas táctiles.
 */
export function TemplatePickerModal({ day, templates, onPick, onClose }) {
  const [typeFilter, setTypeFilter] = useState('all');
  const types = [...new Set(templates.map((template) => template.type))];
  const visible = templates.filter((template) => typeFilter === 'all' || template.type === typeFilter);

  return <ModalShell onClose={onClose} wide labelledBy="template-picker-title">
    <div className="eyebrow">PLANIFICAR · {day.day.toUpperCase()} {day.date} {(day.month || '').toUpperCase()}</div>
    <h2 id="template-picker-title">Usar una plantilla</h2>
    <p className="muted">Elige un entrenamiento predefinido para el {day.day.toLocaleLowerCase('es-ES')}. {day.type ? `Sustituirá a «${templateName(day)}». Podrás deshacerlo.` : ''}</p>
    <label className="field-label template-picker-filter">Tipo<select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
      <option value="all">Todos ({templates.length})</option>
      {types.map((type) => <option key={type} value={type}>{type}</option>)}
    </select></label>
    {visible.length ? <ul className="template-picker-list">
      {visible.map((template) => <li key={template.id}>
        <button type="button" className={`template-picker-option workout-color-${workoutColor(template.type)}`} onClick={() => onPick(template)}>
          <b>{template.type}</b>
          <span>{templateName(template)}</span>
          <TemplateMetrics as="small" template={template} />
        </button>
      </li>)}
    </ul> : <p className="muted">No hay plantillas de este tipo.</p>}
  </ModalShell>;
}
