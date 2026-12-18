import { phaseForWeek } from '../../../data/phases.js';
import { workoutColor } from '../../../data/coachAthletes.js';
import { easyRunSession, raceSession } from '../../../data/trainingPlans.js';
import { format } from '../../../utils/format.js';
import { DAYS_OF_WEEK, sessionDateKey, sessionDayFields } from '../../../domain/calendar.js';

const daysOfWeek = DAYS_OF_WEEK;

export function blankWeek(number) {
  return {
    number,
    phase: phaseForWeek(number),
    days: daysOfWeek.map((day, index) => {
      return {
      day, ...sessionDayFields(number, index), type: '', tone: 'rest', desc: '', mins: 0, km: 0,
      state: 'Planificado', blocks: '', wt: [38, 35, 41, 36, 42, 39, 40][index],
      zones: [0, 0, 0], warmup: '', cooldown: '', details: {},
      };
    }),
  };
}

/** Semana en blanco que sigue a las del plan. Más allá de la 12 (phases.js solo cubre 12) sigue en la última fase de entrenamiento. */
export function nextBlankWeek(weeks = []) {
  const number = Math.max(0, ...weeks.map((week) => week.number)) + 1;
  return number > 12 ? { ...blankWeek(number), phase: trainingPhase(weeks) } : blankWeek(number);
}

/** Última fase del plan que no es «Competición»: esa solo corresponde a la semana de una carrera. */
const trainingPhase = (weeks) => weeks.findLast((week) => week.phase !== RACE_PHASE)?.phase || weeks.at(-1).phase;
const RACE_PHASE = 'Competición';

/**
 * Plan de una preparación nueva, con `count` semanas justas (R6): las primeras del plan modelo y, si no llega, en blanco.
 * Las competiciones del modelo son de otra persona: su día pasa a un rodaje. La única carrera es la del objetivo
 * (`race`: { name, distance, eventDate }), en su día y con su semana en fase «Competición», si cae dentro del plan.
 */
export function newPlanWeeks(model, count, race = null) {
  const weeks = copyWeeks(model.slice(0, count));
  while (weeks.length < count) weeks.push(nextBlankWeek(weeks));
  const phase = trainingPhase(weeks);
  return weeks.map((week) => {
    const raceDay = race?.eventDate ? week.days.findIndex((_, index) => sessionDateKey(week.number, index) === race.eventDate) : -1;
    const days = week.days.map((day, index) => {
      const fields = { day: day.day, date: day.date, month: day.month };
      if (index === raceDay) return { ...raceSession(race.name, race.distance), ...fields };
      return workoutColor(day.type) === 'race' ? { ...easyRunSession(), ...fields } : day;
    });
    return { ...week, phase: raceDay >= 0 ? RACE_PHASE : week.phase === RACE_PHASE ? phase : week.phase, days };
  });
}

export function copyWeeks(weeks = []) {
  return weeks.map((week) => ({ ...week, days: week.days.map((day) => ({ ...day })) }));
}

export function sumDays(days) {
  return days.reduce((total, day) => ({
    km: total.km + (Number(day.km) || 0), mins: total.mins + (Number(day.mins) || 0),
    wt: total.wt + (Number(day.wt) || 0),
  }), { km: 0, mins: 0, wt: 0 });
}

export function calculatePace(minutes, distance) {
  const totalMinutes = Number(minutes);
  const kilometers = Number(distance);
  if (!totalMinutes || !kilometers) return '';
  const totalSeconds = Math.round((totalMinutes / kilometers) * 60);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

export function calculateSpeed(minutes, distance) {
  const totalMinutes = Number(minutes);
  const kilometers = Number(distance);
  if (!totalMinutes || !kilometers) return '';
  return format(kilometers / (totalMinutes / 60));
}

function dateRange(days) {
  if (!days.length) return '';
  const first = dayDate(days[0]);
  const last = dayDate(days.at(-1));
  return `${first}–${last}`;
}

export function dayDate(day) {
  return `${day.date} ${day.month || ''}`.trim();
}

export function formatRecentDateRange(workouts) {
  if (!workouts.length) return '';
  const oldest = workouts[workouts.length - 1];
  const newest = workouts[0];
  return `${formatShortDate(oldest.date)} – ${formatShortDate(newest.date)} ${newest.date.slice(0, 4)}`;
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length < 3) return dateStr;
  const d = parts[2];
  const m = Number(parts[1]);
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${Number(d)} ${months[m - 1] || 'oct'}`;
}
