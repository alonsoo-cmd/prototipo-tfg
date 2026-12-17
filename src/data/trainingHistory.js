import { weekPhase } from './phases.js';
import { coachAthletes, isCyclingWorkout, workoutColor } from './coachAthletes.js';
import { logKey } from '../domain/training.js';
import { DAYS_OF_WEEK, sessionDateKey, todayKey } from '../domain/calendar.js';

// Historial de ejemplo. Sale siempre de un plan por semanas (tipo, km y minutos de cada día): el de
// cada persona (trainingPlans.js), así que lo sigue si este cambia.
//
// Regla para «hoy» (5.2c): el ejemplo tiene registrados los días anteriores a hoy. Hoy está
// planificado, pendiente de registrar, y los días futuros no tienen registro.

// Esfuerzo de ejemplo por grupo de tipos (workoutColor): FC media (ppm, para una FC máxima de 200) y RPE,
// como [mínimo, amplitud].
// Rodaje < tirada < umbral < series < competición. Un test de lactato sube hasta el umbral.
const SAMPLE_FC_MAX = 200;
const effortByGroup = {
  easy: { hr: [138, 7], rpe: [3, 2] },
  long: { hr: [146, 6], rpe: [5, 2] },
  gym: { hr: [136, 6], rpe: [4, 2] },
  threshold: { hr: [158, 6], rpe: [7, 2] },
  series: { hr: [165, 6], rpe: [8, 2] },
  race: { hr: [173, 5], rpe: [9, 1] },
};
const effortGroups = { bike: 'easy', conditioning: 'gym', hills: 'threshold', changes: 'threshold', test: 'threshold' };

const effortGroup = (type) => {
  const group = workoutColor(type);
  return effortByGroup[group] ? group : effortGroups[group] || 'easy';
};

const effortShare = {
  easy: [0.7, 0.22, 0.06, 0.02],
  hard: [0.25, 0.2, 0.42, 0.13],
};

// Notas de ejemplo por grupo de tipos (4 o 5 de cada uno). `strength`: fuerza o acondicionamiento sin carrera.
const sampleNotes = {
  gym: ['Fuerza completa, piernas algo cargadas al rodar', 'Buen tono en el gimnasio y rodaje fácil', 'Sentadilla pesada; el rodaje costó al principio', 'Peso muerto con buena técnica; luego, trote cómodo', 'Gimnasio completo, hombros y glúteos cansados'],
  strength: ['Trabajo completo con buena técnica', 'Algo cargado al acabar, sin molestias', 'Buen tono en todos los ejercicios', 'Core exigente, el último bloque costó', 'Sesión corta pero bien aprovechada'],
  threshold: ['Bloques controlados, pulsaciones estables', 'El último bloque se hizo largo', 'Ritmo de umbral cómodo, buena señal', 'Respiración controlada en todos los bloques', 'Costó coger el ritmo en el primer bloque'],
  hills: ['Subidas fuertes, bajadas muy tranquilas', 'Buena zancada hasta la última cuesta', 'Gemelos cargados al terminar', 'Buena técnica de brazos en las subidas', 'Las dos últimas cuestas, al límite'],
  changes: ['Cambios ágiles y recuperaciones al trote', 'Los últimos cambios costaron', 'Buenas sensaciones al cambiar de ritmo', 'Piernas rápidas desde el primer cambio', 'Algo pesado al empezar, mejor al final'],
  test: ['Escalones bien controlados hasta el final', 'El último escalón se hizo duro', 'Pulsaciones estables en los primeros escalones', 'Test completo, con margen en los escalones medios', 'Piernas frescas, ritmo constante en cada escalón'],
  easy: ['Rodaje suave y regenerativo', 'Piernas sueltas, ritmo conversacional', 'Algo de viento, pero sin forzar', 'Trote cómodo por el parque', 'Algo cansado al salir, mejor al acabar'],
  bike: ['Bici suave para soltar piernas', 'Cadencia cómoda todo el rato', 'Algo de viento, pero sin forzar', 'Pedaleo redondo y pulsaciones bajas', 'Rodillo en casa, sin molestias'],
  series: ['Series intensas con buena técnica', 'Las dos últimas repeticiones costaron', 'Recuperaciones cortas, buen ritmo', 'Ritmos clavados en todas las repeticiones', 'Costó arrancar, pero acabé con fuerza'],
  long: ['Tirada larga con buena asimilación', 'Final progresivo sin problemas', 'Últimos 3 km pesados, hidratación justa', 'Ritmo estable de principio a fin', 'Terreno ondulado, piernas cargadas al acabar'],
  race: ['Salida prudente y buen final', 'Carrera dura, ritmo por encima de lo previsto', 'De menos a más, último tramo fuerte', 'Buenas sensaciones, cerca del objetivo'],
};
const partialNotes = ['Corté antes por molestias en el gemelo', 'Muy cansado: hice la mitad de la sesión', 'Me quedé sin tiempo y recorté el final', 'Mala noche: paré a mitad de sesión', 'Pulsaciones altas, preferí no completarla'];
const missedNotes = ['No pude entrenar por trabajo', 'Resfriado, descanso total', 'Viaje: sin entrenamiento', 'Sobrecarga en el sóleo, preferí parar'];

const statusLabels = { completed: 'Completado', partial: 'A medias', missed: 'No realizado', unreported: 'Planificado' };

const isRestType = (type) => !type || workoutColor(type) === 'rest';

/** Minutos por zona (Z1-Z4) de una sesión: las de calidad reparten más tiempo en zonas altas que las suaves. */
function sessionZones(type, minutes) {
  const intensity = ['threshold', 'series', 'race'].includes(effortGroup(type));
  return (intensity ? effortShare.hard : effortShare.easy).map((share) => Math.round(minutes * share));
}

/**
 * Estado de ejemplo de cada día de una semana del plan: cada semana hay una sesión a medias y, una de
 * cada tres semanas, otra no realizada. Si tocan en un descanso o en una competición, pasan a la siguiente sesión.
 */
function demoWeekStatuses(week, salt) {
  const statuses = week.days.map((day) => (isRestType(day.type) ? 'unreported' : 'completed'));
  const targets = [['partial', (week.number * 3 + 1 + salt) % 7]];
  if (week.number % 3 === 1) targets.push(['missed', (week.number * 5 + 4 + salt) % 7]);
  targets.forEach(([status, target]) => {
    const index = week.days
      .map((_, offset) => (target + offset) % week.days.length)
      .find((candidate) => statuses[candidate] === 'completed' && workoutColor(week.days[candidate].type) !== 'race');
    if (index !== undefined) statuses[index] = status;
  });
  return statuses;
}

/** Parte de la sesión que se hizo según su estado (regla de la 1.4): nada si no se realizó, el 55 % si quedó a medias. */
function completedShare(completionStatus) {
  return { completed: 1, partial: 0.55 }[completionStatus] || 0;
}

/** Variación determinista (misma demo en cada carga) que cambia con la semana y el día: de 0 a `amplitude`. */
function jitter(week, dayIndex, amplitude, salt = 0) {
  return (week * 31 + dayIndex * 17 + salt * 7) % (amplitude + 1);
}

/** RPE y FC media (ppm) de ejemplo de una sesión hecha, según su tipo y la FC máxima. `salt` desfasa la variación. */
function sampleEffort(type, week, dayIndex, salt, fcMax) {
  const { hr, rpe } = effortByGroup[effortGroup(type)];
  return {
    rpe: Math.min(10, rpe[0] + jitter(week + salt, dayIndex, rpe[1] - 1, 3)),
    averageHr: Math.round((hr[0] + jitter(week + salt, dayIndex, hr[1], 5)) * fcMax / SAMPLE_FC_MAX),
  };
}

/** Bienestar, FC en reposo y HRV de ejemplo de un día (también en los de descanso). */
function sampleWellbeing(week, dayIndex) {
  return {
    mood: 2 + ((week + dayIndex) % 4),
    fatigue: 3 + ((week + dayIndex * 2) % 5),
    soreness: 2 + ((week + dayIndex) % 5),
    sleep: 2 + ((week + dayIndex * 3) % 4),
    stress: 2 + ((week * 2 + dayIndex) % 5),
    restingHr: 48 + ((week + dayIndex) % 8),
    hrv: 52 + ((week * 4 + dayIndex * 3) % 24),
  };
}

/** Nota de ejemplo. `salt` cambia el punto de partida y el salto entre días, para que dos personas no lleven la misma serie. */
function sampleNote(day, completionStatus, week, dayIndex, salt = 0) {
  const pick = (pool, index = week + salt + dayIndex * (1 + Math.floor(salt / 3))) => pool[index % pool.length];
  if (completionStatus === 'missed') return pick(missedNotes);
  if (completionStatus === 'partial') return pick(partialNotes);
  const group = workoutColor(day.type);
  if (group === 'race') {
    const note = pick(sampleNotes.race, week + salt);
    return day.desc ? `${oneLine(day.desc)}: ${note.toLocaleLowerCase('es-ES')}` : note;
  }
  const withoutRun = group === 'conditioning' || (group === 'gym' && !/rodaje/i.test(day.type));
  return pick(withoutRun ? sampleNotes.strength : sampleNotes[group] || sampleNotes.easy);
}

/**
 * Historial de un plan (`weeks`: coachWeeks), de la semana 1 hasta hoy. Los registros reales de
 * `trainingLogs` (clave «semana-día») mandan sobre el ejemplo en su día, campo a campo: lo que no
 * llevan sale del ejemplo, y lo que se dejó en blanco queda sin dato.
 *
 * - Completado: km y minutos del plan; a medias, el 55 %; no realizado, 0 y sin RPE ni FC (1.4).
 * - Descanso: sin estado, RPE ni FC, pero con el bienestar del día.
 * - Pendiente (`unreported`, hoy sin registrar): 0 km y 0 min hechos; lo previsto va en `plannedKm` y
 *   `plannedMinutes`, así que ninguna suma lo cuenta como hecho.
 *
 * `salt` desfasa la variación de ejemplo (estados, RPE, FC, bienestar y notas), para que dos historiales del
 * mismo plan no salgan iguales, y `fcMax` ajusta la FC a la persona. `demoLogs`: los registros también son de
 * ejemplo (atletas del entrenador), así que su día lleva notas, RPE y bienestar de ejemplo, aunque sea hoy.
 */
export function createTrainingHistory(trainingLogs = {}, weeks = [], { salt = 0, fcMax = SAMPLE_FC_MAX, demoLogs = false } = {}) {
  const today = todayKey();
  return weeks.flatMap((week) => {
    const demoStatuses = demoWeekStatuses(week, salt);
    return week.days.map((day, position) => {
      const dayIndex = DAYS_OF_WEEK.indexOf(day.day);
      const id = logKey(week.number, day.day);
      const date = sessionDateKey(week.number, dayIndex);
      const log = trainingLogs[id] || {};
      const isSampled = date < today || (demoLogs && date === today && Boolean(log.completionStatus));
      const isRest = isRestType(day.type);
      const type = isRest ? 'Descanso' : day.type;
      const completionStatus = isRest ? 'unreported' : log.completionStatus || (isSampled ? demoStatuses[position] : 'unreported');
      const done = completionStatus === 'completed' || completionStatus === 'partial';

      const plannedKm = isRest ? 0 : Number(day.km) || 0;
      const plannedMinutes = isRest ? 0 : Number(day.mins) || 0;
      const share = completedShare(completionStatus);
      const distance = done ? Number(log.distance ?? round(plannedKm * share)) || 0 : 0;
      const minutes = done ? Number(log.minutes ?? Math.round(plannedMinutes * share)) || 0 : 0;

      // Un registro completo del diario de un día sin ejemplo no lleva RPE: no se inventa.
      const effort = done ? sampleEffort(type, week.number, dayIndex, salt, fcMax) : { rpe: null, averageHr: null };
      if (done && !isSampled && log.minutes !== undefined) effort.rpe = null;
      const sampled = isSampled ? sampleWellbeing(week.number + salt, dayIndex) : {};
      const daily = Object.fromEntries(dailyFields.map((key) => [key, Number(log[key] ?? sampled[key]) || null]));
      const wellbeing = wellbeingKeys.map((key) => daily[key]);
      const isCycling = isCyclingWorkout(type);
      const planNote = oneLine(day.desc) || (isRest ? 'Día de descanso' : '');
      const exampleNote = isSampled && !isRest ? sampleNote(day, demoStatuses[position], week.number, dayIndex, salt) : planNote;
      let notes = log.notes ?? log.sensaciones ?? exampleNote;
      if (demoLogs && log.completionStatus) notes = sampleNote(day, completionStatus, week.number, dayIndex, salt);
      else if (log.completionStatus && !isRest) {
        // Estado registrado por el usuario: solo su nota. El diario se abre con la de ejemplo; si cambió el
        // estado sin tocarla, esa nota ya no vale y queda en blanco.
        const isStale = isSampled && log.notes === exampleNote && completionStatus !== demoStatuses[position];
        notes = isStale ? '' : log.notes ?? log.sensaciones ?? '';
      }

      return {
        id,
        preparationWeek: week.number,
        phase: weekPhase(weeks, week.number),
        day: day.day,
        date,
        type,
        description: day.desc || '',
        distance,
        minutes,
        plannedKm,
        plannedMinutes,
        speed: isCycling && done ? log.speed || log.pace || formatSpeed(minutes, distance) : '',
        pace: isCycling ? '' : (done && log.pace) || formatPace(minutes, distance),
        rpe: done ? Number(log.rpe) || effort.rpe : null,
        averageHr: done ? Number(log.averageHr ?? effort.averageHr) || null : null,
        ...daily,
        wellbeingTotal: wellbeing.every(Boolean) ? wellbeing.reduce((sum, value) => sum + value, 0) : null,
        injuries: log.injuries || [],
        notes,
        zones: sessionZones(type, minutes),
        status: isRest ? 'Descanso' : statusLabels[completionStatus],
        completionStatus,
        isRest,
      };
    });
  }).filter((record) => record.date <= today);
}

const wellbeingKeys = ['mood', 'fatigue', 'soreness', 'sleep', 'stress'];
const dailyFields = [...wellbeingKeys, 'restingHr', 'hrv'];

/** Día con algún registro: una sesión con estado o, en descansos y días pendientes, el bienestar. */
export function isRecorded(record) {
  return Boolean(record) && (record.completionStatus !== 'unreported' || record.wellbeingTotal > 0);
}

/**
 * Valores con los que se abre el diario de un día: lo que muestra el historial y, por encima, lo que
 * guardó el usuario. En un día pendiente no da km ni minutos (el diario propone los del plan).
 */
export function journalValues(record, log) {
  if (!isRecorded(record)) return log;
  const done = record.distance > 0 || record.minutes > 0;
  const shown = {
    ...(done && { distance: record.distance, minutes: record.minutes, averageHr: record.averageHr, pace: record.pace === '—' ? null : record.pace, speed: record.speed }),
    ...(record.completionStatus !== 'unreported' && { completionStatus: record.completionStatus, notes: record.notes }),
    ...Object.fromEntries(dailyFields.map((key) => [key, record[key]])),
  };
  return { ...Object.fromEntries(Object.entries(shown).filter(([, value]) => value)), ...log, ...(log && record.notes === '' && { notes: '' }) };
}

/** Sesión del plan con lo que dice el historial de ese día, para Inicio y el detalle: si está pendiente, queda como está. */
export function sessionWithRecord(session, record) {
  if (!record || record.completionStatus === 'unreported') return session;
  return {
    ...session,
    preparationWeek: record.preparationWeek,
    state: record.status,
    tone: record.completionStatus,
    mins: record.minutes,
    km: record.distance,
    averageHr: record.averageHr,
  };
}

/**
 * Historial de una persona en Preparaciones y en la asistencia del panel, a partir de su plan (`weeks`).
 * «Mi preparación» es el de Alex: el mismo que Inicio, Diario y Datos, con sus registros (`ownLogs`). Los
 * atletas solo llevan los suyos (`demoLogs` en coachAthletes.js), con su variación (`salt`) y su FC máxima: lo
 * que Alex guarda en su diario no les afecta. Quien acaba de empezar una preparación no tiene registros.
 */
export function athleteHistory(athleteId, ownLogs = {}, weeks = []) {
  const athlete = coachAthletes.find((item) => item.id === athleteId);
  if (!athlete) return [];
  if (athlete.isCoach) return createTrainingHistory(ownLogs, weeks);
  return createTrainingHistory(athlete.demoLogs, weeks, { demoLogs: true, salt: athlete.salt, fcMax: athlete.fcMax });
}

function oneLine(text = '') {
  return text.replaceAll('\n', ' ');
}

function round(value) {
  return Math.round(value * 10) / 10;
}

function formatPace(minutes, distance) {
  if (!distance || !minutes) return '—';
  const totalSeconds = Math.round((minutes / distance) * 60);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

function formatSpeed(minutes, distance) {
  if (!distance || !minutes) return '—';
  return String(round(distance / (minutes / 60)));
}

/**
 * Resumen de una semana por intensidad, a partir del historial: Baja (Z1 + Z2), Media (Z3) y Alta (Z4).
 * Solo cuenta los días ya registrados (hoy, si está pendiente, queda fuera). Los km de cada sesión se reparten
 * en proporción a sus minutos por zona. Devuelve [baja, media, alta, total] para km, minutos y %.
 */
export function weekIntensitySummary(history, week) {
  const records = history.filter((record) => record.preparationWeek === week && isRecorded(record));
  const kilometers = [0, 0, 0];
  const minutes = [0, 0, 0];
  records.forEach((record) => {
    const [z1 = 0, z2 = 0, z3 = 0] = record.zones || [];
    const low = Math.min(z1 + z2, record.minutes);
    const mid = Math.min(z3, record.minutes - low);
    const bands = [low, mid, record.minutes - low - mid];
    bands.forEach((value, index) => {
      minutes[index] += value;
      if (record.minutes) kilometers[index] += record.distance * value / record.minutes;
    });
    if (!record.minutes) kilometers[0] += record.distance; // km registrados sin minutos: cuentan en el total
  });
  const totalMinutes = minutes.reduce((sum, value) => sum + value, 0);
  // La última banda se calcula como resto para que los porcentajes sumen 100.
  const [lowPercent, midPercent] = minutes.map((value) => (totalMinutes ? Math.round(value / totalMinutes * 100) : 0));
  const percent = [lowPercent, midPercent, totalMinutes ? 100 - lowPercent - midPercent : 0];
  return {
    days: records.length,
    kilometers: [...kilometers, kilometers.reduce((sum, value) => sum + value, 0)],
    minutes: [...minutes, totalMinutes],
    percent: [...percent, totalMinutes ? 100 : 0],
  };
}
