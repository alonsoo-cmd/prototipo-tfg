// Asistencia del grupo en el panel del entrenador.
// Una sola fuente para la tabla «Asistencia de la semana» y para la lista de sesiones
// no realizadas de «Requiere acción», para que las dos digan siempre lo mismo.
import { athleteTrainingLogs, coachAthletes } from './coachAthletes.js';
import { createTrainingHistory, demoCompletionStatus } from './trainingHistory.js';
import { DAYS_OF_WEEK, sessionDate, today } from '../domain/calendar.js';

/** Integrantes del grupo: tu propio registro (modo grupo) y los cuatro primeros atletas (sin el entrenador). */
export const attendanceMembers = [
  { id: 'yo', name: 'Tú (modo grupo)' },
  ...coachAthletes.filter((athlete) => !athlete.isCoach).slice(0, 4).map(({ id, name, initials }) => ({ id, name, initials })),
];

/** Días de la semana con sesión planificada (los que salen en la tabla). */
export function plannedDays(week) {
  return week?.days ? week.days.filter((day) => day.type) : [];
}

const statusColor = { completed: 'green', partial: 'yellow', missed: 'red' };

/**
 * Estado de un integrante en un día de la semana: green (completado), yellow (a medias),
 * red (no realizado) o gray (pendiente: el día aún no ha llegado o no hay dato).
 */
export function attendanceStatus(memberId, week, day, trainingLogs = {}) {
  if (sessionDate(week.number, day.day) > today()) return 'gray';
  if (memberId === 'yo') {
    const status = trainingLogs[`${week.number}-${day.day}`]?.completionStatus
      || demoCompletionStatus(week.number, DAYS_OF_WEEK.indexOf(day.day));
    return status === 'completed' ? 'green' : status === 'partial' ? 'yellow' : status === 'missed' ? 'red' : 'gray';
  }
  // Atletas: el mismo historial que muestra Preparaciones para ese atleta.
  const entry = createTrainingHistory(athleteTrainingLogs(memberId, trainingLogs))
    .find((item) => item.id === `${week.number}-${day.day}`);
  return statusColor[entry?.completionStatus] || 'gray';
}

/** Integrantes con alguna sesión no realizada (✕) en la semana, con los días en orden. */
export function missedSessions(week, trainingLogs = {}) {
  const days = plannedDays(week);
  return attendanceMembers
    .map((member) => ({ ...member, days: days.filter((day) => attendanceStatus(member.id, week, day, trainingLogs) === 'red').map((day) => day.day) }))
    .filter((member) => member.days.length > 0);
}
