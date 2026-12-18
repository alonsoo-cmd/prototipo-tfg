import { useRef, useState } from 'react';
import { Pencil, Plus, Trash2, TriangleAlert } from 'lucide-react';
import Icon from '../../../components/ui/Icon.jsx';
import { useFocusAfter } from '../../../components/ui/keyboard.js';
import { useAnnounce } from '../../../components/ui/Toast.jsx';

export const MAX_COACH_TITLES = 5;
export const MAX_COACH_DESCRIPTION = 500;
const MAX_TITLE_NAME = 80;
const MIN_TITLE_YEAR = 1950;
const emptyTitle = { name: '', year: '' };

const onlyYearDigits = (value) => value.replace(/\D/g, '').slice(0, 4);
const createId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** Mensaje de error del año, o '' si todavía se está escribiendo o es correcto. */
function yearError(year, currentYear) {
  if (year.length < 4) return '';
  const value = Number(year);
  return value < MIN_TITLE_YEAR || value > currentYear ? `El año debe estar entre ${MIN_TITLE_YEAR} y ${currentYear}.` : '';
}

/**
 * Sección del perfil exclusiva del entrenador: descripción de su estilo y títulos (nombre + año).
 * Trabaja sobre un borrador (`value`); los cambios solo se conservan al guardar el perfil.
 */
export default function CoachExperienceSection({ value, onChange, unsaved = false }) {
  const [newTitle, setNewTitle] = useState(emptyTitle);
  const [editing, setEditing] = useState(null);
  // Los controles que desaparecen al usarlos (5.3e) dejan el foco en el «Editar» del título, en el
  // «Editar» vecino al eliminar o en el campo para añadir otro.
  const focusAfter = useFocusAfter();
  const newNameRef = useRef(null);
  const editButton = (id) => document.querySelector(`[data-title-edit="${CSS.escape(String(id))}"]`);
  const addField = () => (newNameRef.current && !newNameRef.current.disabled ? newNameRef.current : null);
  const currentYear = new Date().getFullYear();
  const { description, titles } = value;
  const limitReached = titles.length >= MAX_COACH_TITLES;
  // El aviso de límite se anuncia desde la región viva común (R5, K31) al llegar a él, no si ya lo estaba al abrir.
  const limitAtMount = useRef(limitReached);
  if (!limitReached) limitAtMount.current = false;
  useAnnounce(limitReached && !limitAtMount.current ? `Has alcanzado el máximo de ${MAX_COACH_TITLES} títulos. Elimina uno para poder añadir otro.` : '');
  const isValid = (title) => Boolean(title.name.trim()) && title.year.length === 4 && !yearError(title.year, currentYear);
  const addError = yearError(newTitle.year, currentYear);
  const editError = editing ? yearError(editing.year, currentYear) : '';

  const addTitle = () => {
    if (limitReached || !isValid(newTitle)) return;
    const id = createId();
    onChange({ ...value, titles: [...titles, { id, name: newTitle.name.trim(), year: Number(newTitle.year) }] });
    setNewTitle(emptyTitle);
    focusAfter(() => addField() || editButton(id)); // al llegar al máximo, el campo se deshabilita
  };
  const acceptEdit = () => {
    if (!editing || !isValid(editing)) return;
    onChange({ ...value, titles: titles.map((title) => (title.id === editing.id ? { ...title, name: editing.name.trim(), year: Number(editing.year) } : title)) });
    stopEditing();
  };
  const stopEditing = () => {
    const { id } = editing;
    setEditing(null);
    focusAfter(() => editButton(id));
  };
  const removeTitle = (id) => {
    const index = titles.findIndex((title) => title.id === id);
    const neighbour = titles[index + 1] || titles[index - 1];
    onChange({ ...value, titles: titles.filter((title) => title.id !== id) });
    if (editing?.id === id) setEditing(null);
    focusAfter(() => (neighbour && editButton(neighbour.id)) || addField() || document.getElementById('coach-experience-title'));
  };
  // El perfil entero es un <form>: Intro en estos campos añade o confirma el título en vez de guardar la página.
  const onKeys = (onEnter, onEscape) => (event) => {
    if (event.key === 'Enter') { event.preventDefault(); onEnter(); }
    else if (event.key === 'Escape' && onEscape) { event.preventDefault(); onEscape(); }
  };

  return <section className="panel profile-coach-panel" aria-labelledby="coach-experience-title">
    <div className="panel-title">
      <div><h2 id="coach-experience-title">Experiencia como entrenador</h2></div>
      {unsaved && <span className="unsaved-tag">Cambios sin guardar</span>}
    </div>

    <div className="coach-experience-grid">
      <div className="coach-experience-block">
        <div className="coach-experience-head">
          <label htmlFor="coach-style">Estilo de entrenamiento</label>
          <span id="coach-style-counter" className={`limit-badge ${description.length >= MAX_COACH_DESCRIPTION ? 'is-full' : ''}`} aria-label={`${description.length} de ${MAX_COACH_DESCRIPTION} caracteres`}>{description.length}/{MAX_COACH_DESCRIPTION}</span>
        </div>
        <textarea
          id="coach-style"
          className="coach-style-input"
          rows="6"
          maxLength={MAX_COACH_DESCRIPTION}
          aria-describedby="coach-style-counter"
          value={description}
          onChange={(event) => onChange({ ...value, description: event.target.value.slice(0, MAX_COACH_DESCRIPTION) })}
          placeholder="Describe cómo planificas y con qué tipo de atletas trabajas"
        />
      </div>

      <div className="coach-experience-block" role="group" aria-labelledby="coach-titles-label">
        <div className="coach-experience-head">
          <span id="coach-titles-label">Títulos</span>
          <span className={`limit-badge ${limitReached ? 'is-full' : ''}`} aria-label={`${titles.length} de ${MAX_COACH_TITLES} títulos`}>{titles.length}/{MAX_COACH_TITLES}</span>
        </div>
        {titles.length ? <ul className="coach-title-list">{titles.map((title) => (editing?.id === title.id
          ? <li className="coach-title is-editing" key={title.id}>
            <input autoFocus aria-label="Nombre del título" maxLength={MAX_TITLE_NAME} value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} onKeyDown={onKeys(acceptEdit, stopEditing)} />
            <input className="coach-title-year-input" aria-label="Año del título" inputMode="numeric" value={editing.year} onChange={(event) => setEditing({ ...editing, year: onlyYearDigits(event.target.value) })} onKeyDown={onKeys(acceptEdit, stopEditing)} />
            <div className="coach-title-actions">
              <button type="button" className="button primary" disabled={!isValid(editing)} onClick={acceptEdit}>Aceptar</button>
              <button type="button" className="ghost-action" onClick={stopEditing}>Cancelar</button>
            </div>
            {editError && <p className="coach-title-error" role="alert">{editError}</p>}
          </li>
          : <li className="coach-title" key={title.id}>
            <span className="coach-title-year">{title.year}</span>
            <strong className="coach-title-name">{title.name}</strong>
            <div className="coach-title-actions">
              <button type="button" className="ghost-action" data-title-edit={title.id} aria-label={`Editar título ${title.name}`} onClick={() => setEditing({ id: title.id, name: title.name, year: String(title.year) })}><Icon icon={Pencil} size={14} />Editar</button>
              <button type="button" className="ghost-action is-danger" aria-label={`Eliminar título ${title.name}`} onClick={() => removeTitle(title.id)}><Icon icon={Trash2} size={14} />Eliminar</button>
            </div>
          </li>))}</ul> : <p className="coach-titles-empty">Todavía no has añadido ningún título.</p>}

        <div className={`coach-title-add ${limitReached ? 'is-disabled' : ''}`}>
          <label className="field-label">Nombre del título<input ref={newNameRef} maxLength={MAX_TITLE_NAME} disabled={limitReached} value={newTitle.name} onChange={(event) => setNewTitle({ ...newTitle, name: event.target.value })} onKeyDown={onKeys(addTitle)} placeholder="Ej. Entrenador Nacional de Atletismo" /></label>
          <label className="field-label">Año<input inputMode="numeric" disabled={limitReached} value={newTitle.year} onChange={(event) => setNewTitle({ ...newTitle, year: onlyYearDigits(event.target.value) })} onKeyDown={onKeys(addTitle)} placeholder={String(currentYear)} /></label>
          <button type="button" className="button with-icon" disabled={limitReached || !isValid(newTitle)} onClick={addTitle}><Icon icon={Plus} />Añadir título</button>
        </div>
        {addError && !limitReached && <p className="coach-title-error" role="alert">{addError}</p>}
        {limitReached && <p className="coach-titles-limit"><Icon icon={TriangleAlert} />Has alcanzado el máximo de {MAX_COACH_TITLES} títulos. Elimina uno para poder añadir otro.</p>}
      </div>
    </div>
  </section>;
}
