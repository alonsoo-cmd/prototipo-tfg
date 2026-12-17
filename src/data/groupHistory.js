import { logKey } from '../domain/training.js';
import { completedShare, createTrainingHistory, demoCompletionStatus, formatPace, sampleEffort, sessionZones } from './trainingHistory.js';
import { workoutColor } from './coachAthletes.js';
import { DAYS_OF_WEEK, sessionDateKey, todayKey } from '../domain/calendar.js';

const statusLabels = { completed: 'Completado', partial: 'A medias', missed: 'No realizado', unreported: 'Planificado' };

// Esfuerzo de ejemplo (RPE, FC y zonas) de cada grupo de tipos del plan (workoutColor): el del tipo
// equivalente del historial individual. Un test de lactato sube hasta el umbral.
const effortTypes = {
  easy: 'Rodaje', bike: 'Rodaje', long: 'Long run', gym: 'Gym + Rodaje', conditioning: 'Gym + Rodaje',
  threshold: 'Umbral', hills: 'Umbral', changes: 'Umbral', test: 'Umbral', series: 'Series', race: 'Competición',
};

const isRestType = (type) => !type || workoutColor(type) === 'rest';

/**
 * Estado de ejemplo de cada día de una semana del plan: las sesiones a medias y no realizadas de
 * `demoCompletionStatus`. Si tocan en un descanso o en una competición, pasan a la siguiente sesión.
 */
function demoWeekStatuses(week) {
  const statuses = week.days.map((day) => (isRestType(day.type) ? 'unreported' : 'completed'));
  ['partial', 'missed'].forEach((status) => {
    const target = week.days.findIndex((_, index) => demoCompletionStatus(week.number, index) === status);
    if (target < 0) return;
    const index = week.days
      .map((_, offset) => (target + offset) % week.days.length)
      .find((candidate) => statuses[candidate] === 'completed' && workoutColor(week.days[candidate].type) !== 'race');
    if (index !== undefined) statuses[index] = status;
  });
  return statuses;
}

/**
 * Historial del modo «grupo»: sale del plan del entrenador de cada semana (coachWeeks: tipo, km y
 * minutos por día) y de la asistencia marcada en trainingLogs, así que sigue al plan si este cambia.
 * Llega hasta hoy: los días futuros no tienen registro. El descanso no tiene estado, RPE ni FC, y el
 * grupo no registra bienestar, HRV ni FC en reposo (null = sin dato, «—» en pantalla).
 */
export function createGroupHistory(coachWeeks = [], trainingLogs = {}) {
  return coachWeeks.flatMap((week) => {
    const demoStatuses = demoWeekStatuses(week);
    return week.days.map((day, position) => {
      const dayIndex = DAYS_OF_WEEK.indexOf(day.day);
      const isRest = isRestType(day.type);
      const type = isRest ? 'Descanso' : day.type;
      const completionStatus = isRest
        ? 'unreported'
        : trainingLogs[logKey(week.number, day.day)]?.completionStatus || demoStatuses[position];
      const share = completedShare(completionStatus);
      const distance = isRest ? 0 : Math.round((Number(day.km) || 0) * share * 10) / 10;
      const minutes = isRest ? 0 : Math.round((Number(day.mins) || 0) * share);
      const effortType = effortTypes[workoutColor(type)] || 'Rodaje';
      const effort = isRest || completionStatus === 'missed' ? { rpe: null, averageHr: null } : sampleEffort(effortType, week.number, dayIndex);
      return {
        id: logKey(week.number, day.day),
        preparationWeek: week.number,
        phase: week.phase,
        day: day.day,
        date: sessionDateKey(week.number, dayIndex),
        type,
        description: day.desc || '',
        distance,
        minutes,
        pace: formatPace(minutes, distance),
        ...effort,
        restingHr: null, hrv: null, wellbeingTotal: null,
        notes: day.desc || (isRest ? 'Día de descanso' : 'Entrenamiento de grupo'),
        zones: sessionZones(effortType, minutes),
        status: isRest ? 'Descanso' : statusLabels[completionStatus],
        completionStatus,
        isRest,
      };
    });
  }).filter((record) => record.date <= todayKey());
}

/** Historial que corresponde al rol: el del grupo en Grupo y el individual en Atleta y Entrenador. */
export function historyForRole(role, trainingLogs = {}, weeks = []) {
  return role === 'grupo' && weeks.length > 0 ? createGroupHistory(weeks, trainingLogs) : createTrainingHistory(trainingLogs, weeks);
}
