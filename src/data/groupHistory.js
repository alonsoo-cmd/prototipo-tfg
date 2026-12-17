import { createTrainingHistory } from './trainingHistory.js';

// Desfase de la variación de ejemplo del grupo frente al historial individual.
const GROUP_SALT = 3;

/**
 * Historial del modo «grupo»: el mismo que el individual (plan del entrenador de cada semana, `coachWeeks`),
 * con su propia variación de estados, RPE y FC. De los registros solo toma la asistencia (estado de la sesión).
 * El grupo no registra bienestar, HRV ni FC en reposo (null = sin dato, «—» en pantalla), y las notas son
 * la descripción del plan.
 */
export function createGroupHistory(coachWeeks = [], trainingLogs = {}) {
  const attendance = Object.fromEntries(Object.entries(trainingLogs)
    .map(([key, { completionStatus }]) => [key, { completionStatus }]));
  return createTrainingHistory(attendance, coachWeeks, { salt: GROUP_SALT }).map((record) => ({
    ...record,
    mood: null, fatigue: null, soreness: null, sleep: null, stress: null,
    restingHr: null, hrv: null, wellbeingTotal: null,
    notes: record.description || (record.isRest ? 'Día de descanso' : 'Entrenamiento de grupo'),
  }));
}

/** Historial que corresponde al rol: el del grupo en Grupo y el individual en Atleta y Entrenador. */
export function historyForRole(role, trainingLogs = {}, weeks = []) {
  return role === 'grupo' ? createGroupHistory(weeks, trainingLogs) : createTrainingHistory(trainingLogs, weeks);
}
