// Asistencia del grupo en el panel del entrenador.
// Una sola fuente para la tabla «Asistencia de la semana» y para la lista de sesiones
// no realizadas de «Requiere acción», para que las dos digan siempre lo mismo.
import { coachAthletes } from './coachAthletes.js';
import { athleteHistory } from './trainingHistory.js';
import { createGroupHistory } from './groupHistory.js';
import { logKey } from '../domain/training.js';
import { DAYS_OF_WEEK, sessionDate, today } from '../domain/calendar.js';

/** Integrantes del grupo: tu propio registro (modo grupo) y todos los atletas (sin el entrenador), como en la lista de Atletas. */
export const attendanceMembers = [
  { id: 'yo', name: 'Tú (modo grupo)' },
  ...coachAthletes.filter((athlete) => !athlete.isCoach).map(({ id, name, initials }) => ({ id, name, initials })),
];

/** Sesión de un integrante en un día según su plan (`plans`, por id); «Tú» sigue el de Lucía, el del grupo. */
export function memberDay(memberId, plans, weekNumber, dayName) {
  return memberPlan(memberId, plans).find((week) => week.number === weekNumber)?.days.find((day) => day.day === dayName);
}

const memberPlan = (memberId, plans) => plans[memberId === 'yo' ? 'lucia' : memberId] || [];

/** Días de la semana con sesión planificada para alguien (los que salen en la tabla), en orden. */
export function plannedDays(plans, weekNumber) {
  return DAYS_OF_WEEK.filter((day) => attendanceMembers.some((member) => memberDay(member.id, plans, weekNumber, day)?.type));
}

const statusColor = { completed: 'green', partial: 'yellow', missed: 'red' };

/**
 * Estado de un integrante en un día de la semana: green (completado), yellow (a medias),
 * red (no realizado) o gray (pendiente: el día aún no ha llegado o no hay dato).
 */
export function attendanceStatus(memberId, plans, weekNumber, day, trainingLogs = {}) {
  if (sessionDate(weekNumber, day) > today()) return 'gray';
  // Tú: el historial del grupo (Inicio, Diario y Datos en Grupo). Atletas: el mismo que muestra Preparaciones.
  const weeks = memberPlan(memberId, plans).filter((week) => week.number === weekNumber);
  const history = memberId === 'yo'
    ? createGroupHistory(weeks, trainingLogs)
    : athleteHistory(memberId, trainingLogs, weeks);
  const entry = history.find((item) => item.id === logKey(weekNumber, day));
  return statusColor[entry?.completionStatus] || 'gray';
}

/** Integrantes con alguna sesión no realizada (✕) en la semana, con los días en orden. */
export function missedSessions(plans, weekNumber, trainingLogs = {}) {
  const days = plannedDays(plans, weekNumber);
  return attendanceMembers
    .map((member) => ({ ...member, days: days.filter((day) => attendanceStatus(member.id, plans, weekNumber, day, trainingLogs) === 'red') }))
    .filter((member) => member.days.length > 0);
}
