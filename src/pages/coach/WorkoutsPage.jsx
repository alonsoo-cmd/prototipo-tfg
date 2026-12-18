import { useEffect, useRef, useState } from 'react';
import { workoutColor, workoutTypes } from '../../data/coachAthletes.js';
import { WorkoutEditor } from '../../components/workouts/WorkoutEditor.jsx';
import TemplateMetrics, { hasTemplateMetrics } from '../../components/workouts/TemplateMetrics.jsx';
import Toast, { useAnnounce, useNotice } from '../../components/ui/Toast.jsx';
import { templateName, templateSummary } from '../../domain/workoutTemplate.js';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import Icon from '../../components/ui/Icon.jsx';

export default function WorkoutsPage({ templates = [], setTemplates }) {
  const [editing, setEditing] = useState(null);
  // Lo anuncia la región viva común, ya montada (R5, K31); con clave para repetir el mismo texto.
  const [notice, setNotice] = useNotice();
  useAnnounce(notice?.text, notice?.id);
  const [typeFilter, setTypeFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(0);
  const [deleted, setDeleted] = useState(null);
  // Tras eliminar o deshacer, a dónde va el foco: id de una tarjeta o 'heading' (título de la página).
  const [focusTarget, setFocusTarget] = useState(null);
  const headingRef = useRef(null);
  const pageSize = 9;
  const filteredTemplates = templates.filter((template) => typeFilter === 'all' || template.type === typeFilter);
  const pageCount = Math.max(1, Math.ceil(filteredTemplates.length / pageSize));
  const visiblePage = Math.min(currentPage, pageCount - 1);
  const visibleTemplates = filteredTemplates.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize);

  // Corre después de que el modal se desmonte (y devuelva el foco a donde estaba), así que manda este.
  useEffect(() => {
    if (!focusTarget) return;
    const card = focusTarget === 'heading' ? null : document.querySelector(`[data-template-id="${CSS.escape(String(focusTarget))}"]`);
    (card || headingRef.current)?.focus({ preventScroll: !card });
    if (card) card.scrollIntoView({ block: 'nearest' });
    setFocusTarget(null);
  }, [focusTarget]);

  const saveTemplate = (workout) => {
    const saved = { ...workout, day: 'Plantilla', id: editing?.id || Date.now() };
    setTemplates((all) => editing?.id
      ? all.map((item) => item.id === editing.id ? saved : item)
      : [...all, saved]);
    setNotice(editing?.id ? 'Entrenamiento actualizado.' : 'Entrenamiento creado.');
    if (editing?.id) {
      setTypeFilter('all');
      setCurrentPage(Math.floor(Math.max(0, templates.findIndex((item) => item.id === editing.id)) / pageSize));
    } else {
      setTypeFilter('all');
      setCurrentPage(Math.floor(templates.length / pageSize));
    }
    setEditing(null);
  };

  // Borrar no pide confirmación: se puede deshacer desde el aviso durante unos segundos.
  // Se elimina desde el detalle: se cierra el modal y el foco pasa a la tarjeta siguiente (o la anterior, o el título).
  const deleteTemplate = (template) => {
    const index = templates.findIndex((item) => item.id === template.id);
    const filteredIndex = filteredTemplates.findIndex((item) => item.id === template.id);
    const remaining = filteredTemplates.filter((item) => item.id !== template.id);
    const next = remaining[filteredIndex] || remaining[filteredIndex - 1];
    if (visibleTemplates.length === 1 && visiblePage > 0) setCurrentPage((page) => page - 1);
    setTemplates((all) => all.filter((item) => item.id !== template.id));
    setNotice('');
    setEditing(null);
    setDeleted({ template, index });
    setFocusTarget(next ? next.id : 'heading');
  };
  const restoreDeleted = () => {
    if (!deleted) return;
    setTemplates((all) => {
      if (all.some((item) => item.id === deleted.template.id)) return all;
      const next = [...all];
      next.splice(Math.min(deleted.index, next.length), 0, deleted.template);
      return next;
    });
    // Vuelve a su sitio: si con el filtro actual queda en otra página, se muestra esa página.
    const restoredFiltered = filteredTemplates.filter((item) => item.id !== deleted.template.id);
    const matches = typeFilter === 'all' || deleted.template.type === typeFilter;
    if (matches) {
      const before = templates.slice(0, deleted.index).filter((item) => typeFilter === 'all' || item.type === typeFilter).length;
      setCurrentPage(Math.floor(Math.min(before, restoredFiltered.length) / pageSize));
    }
    setFocusTarget(matches ? deleted.template.id : 'heading');
  };

  return <div className="content coach-workouts-page">
    <div className="page-heading">
      <div><h1 ref={headingRef} tabIndex={-1}>Entrenamientos</h1><p>Crea y consulta entrenamientos prefabricados para tus planificaciones.</p></div>
      <button className="button primary with-icon" onClick={() => { setNotice(''); setEditing({ template: blankTemplate(), mode: 'new' }); }}><Icon icon={Plus} />Crear entrenamiento</button>
    </div>
    {notice && <p className="workout-template-notice">{notice.text}</p>}
    <div className="workout-library-toolbar"><label className="field-label">Filtrar por tipo<select value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); setCurrentPage(0); }}><option value="all">Todos los tipos</option>{workoutTypes.map((type) => <option key={type}>{type}</option>)}</select></label><span>{filteredTemplates.length} entrenamiento{filteredTemplates.length === 1 ? '' : 's'}</span></div>

    {templates.length && filteredTemplates.length ? <div className="workout-template-grid">{visibleTemplates.map((template) => {
      const name = templateName(template);
      const summary = templateSummary(template);
      const describedBy = [hasTemplateMetrics(template) && `template-${template.id}-metrics`, summary && `template-${template.id}-summary`].filter(Boolean).join(' ') || undefined;
      return <article className={`workout-template-card workout-color-${workoutColor(template.type)}`} key={template.id}>
        <button className="workout-template-open" type="button" data-template-id={template.id} aria-label={`Ver «${name}» · ${template.type}`} aria-describedby={describedBy} onClick={() => { setNotice(''); setEditing({ id: template.id, template, mode: 'view' }); }}>
          {/* Si el nombre es el propio tipo (plantilla creada sin nombre), el rótulo lo repetiría. */}
          {name.toLowerCase() !== (template.type || '').toLowerCase() && <span className="workout-template-type" aria-hidden="true">{template.type}</span>}
          <strong aria-hidden="true">{name}</strong>
          {summary && <span className="workout-template-description" id={`template-${template.id}-summary`}>{summary}</span>}
          <TemplateMetrics className="workout-template-metrics" id={`template-${template.id}-metrics`} template={template} />
        </button>
      </article>;
    })}</div> : <section className="panel workout-template-empty"><div className="empty-graphic small"><Icon icon={Plus} size={18} /></div><h2>{templates.length ? 'No hay entrenamientos de este tipo' : 'No se ha creado ningún entrenamiento todavía'}</h2><p>{templates.length ? 'Prueba a seleccionar otro tipo de entrenamiento.' : 'Cuando guardes un entrenamiento prefabricado, aparecerá aquí.'}</p></section>}
    {templates.length > 0 && pageCount > 1 && <nav className="workout-template-pagination" aria-label="Páginas de entrenamientos"><button className="button secondary with-icon" type="button" disabled={visiblePage === 0} onClick={() => setCurrentPage((page) => Math.max(0, page - 1))}><Icon icon={ArrowLeft} />Anterior</button><span>Página {visiblePage + 1} de {pageCount}</span><button className="button secondary with-icon" type="button" disabled={visiblePage >= pageCount - 1} onClick={() => setCurrentPage((page) => Math.min(pageCount - 1, page + 1))}>Siguiente <Icon icon={ArrowRight} /></button></nav>}

    <Toast message={deleted ? `«${templateName(deleted.template)}» eliminado` : ''} id={deleted} onDone={() => setDeleted(null)} action={{ label: 'Deshacer', onClick: restoreDeleted }} />
    {editing && <WorkoutEditor key={`${editing.id || 'new'}-${editing.mode}`} day={editing.template} mode={editing.mode === 'view' ? 'template-view' : editing.mode} onClose={() => setEditing(null)} onSave={saveTemplate} onDelete={editing.id ? () => deleteTemplate(editing.template) : undefined} />}
  </div>;
}

function blankTemplate() {
  return { day: 'Plantilla', name: '', date: '', month: '', type: '', tone: 'rest', desc: '', mins: 0, km: 0, state: 'Planificado', blocks: '', wt: 0, zones: [0, 0, 0], warmup: '', cooldown: '', details: {} };
}
