// Plantillas de entrenamiento (4.8): nombre propio y resumen que no repita el nombre.

/** Tipos que no llevan distancia: en ellos se muestran solo los minutos. */
export const noDistanceTypes = ['Gimnasio', 'Acondicionamiento físico', 'Core', 'Movilidad', 'Pliometría', 'Descanso'];

/** Nombre de la plantilla. Las que no tienen `name` (guardadas antes de la 4.8) usan el tipo. */
export function templateName(template) {
  return template?.name?.trim() || template?.type || 'Entrenamiento';
}

/** ¿Se muestran los km? No en los tipos sin distancia ni cuando la distancia es 0. */
export function showsDistance(template) {
  return !noDistanceTypes.includes(template?.type) && Number(template?.km) > 0;
}

/**
 * Resumen corto distinto del nombre: bloques de series, ejercicios o bloques de acondicionamiento.
 * Si no hay nada de eso, la descripción, salvo que repita el nombre. Si no queda nada, cadena vacía.
 */
export function templateSummary(template) {
  const details = template?.details || {};
  const name = templateName(template).trim().toLowerCase();
  const parts = [];
  // Solo los datos del tipo actual: si se cambió el tipo, los bloques del anterior siguen guardados en `details`.
  const type = template?.type;
  if (['Cambios', 'Cuestas', 'Series largas', 'Series cortas'].includes(type)) (details.groups || []).filter((group) => group.repetitions && group.interval).forEach((group) => {
    // Las series guardan la distancia en metros, sin unidad (campo «Distancia · metros» del editor).
    const unit = type.startsWith('Series') && /^\d+(?:[.,]\d+)?$/.test(String(group.interval).trim()) ? ' m' : '';
    parts.push(`${group.repetitions} × ${group.interval}${unit}${group.target ? ` · ${group.target}` : ''}`);
  });
  if (type === 'Gimnasio') (details.exercises || []).filter((exercise) => exercise.name).forEach((exercise) => {
    parts.push(`${exercise.name}${exercise.sets ? ` ${exercise.sets}` : ''}`);
  });
  if (type === 'Acondicionamiento físico') {
    (details.conditioningBlocks || []).filter((block) => block.exercises || block.volume).forEach((block) => {
      parts.push(`${block.type}${block.exercises ? `: ${block.exercises}` : ''}${block.volume ? ` (${block.volume})` : ''}`);
    });
  }
  // «4 × 8» no se parte en dos líneas.
  if (parts.length) return parts.join(' · ').replace(/ × /g, '\u00a0×\u00a0');
  const description = (template?.desc || template?.blocks || '').trim();
  return description.toLowerCase() === name ? '' : description;
}
