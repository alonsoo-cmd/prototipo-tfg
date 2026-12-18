import { sessions } from './sessions.js';
import { phaseForWeek } from './phases.js';
import { DAYS_OF_WEEK, sessionDayFields } from '../domain/calendar.js';

// Planes de ejemplo (5.2d). Cada persona tiene un plan por semanas desde el lunes 14 sep, con el volumen y
// los tipos de su objetivo. El historial de ejemplo sale de estos planes (trainingHistory.js).

// Sesiones de volumen fijo: calentamiento, trabajo y vuelta a la calma incluidos en los km y minutos.
const fixedSessions = {
  hills8: { type: 'Cuestas', km: 7, mins: 41, desc: '8×200 m en cuesta\nrec. bajando al trote', blocks: '15′ calentamiento · 8×200 m en cuesta, bajando al trote · 8′ vuelta a la calma' },
  hills10: { type: 'Cuestas', km: 8, mins: 47, desc: '10×200 m en cuesta\nrec. bajando al trote', blocks: '15′ calentamiento · 10×200 m en cuesta, bajando al trote · 10′ vuelta a la calma' },
  changes8: { type: 'Cambios', km: 7.2, mins: 36, desc: '8×1 min vivos\nrec. 1′ al trote', blocks: '12′ calentamiento · 8×1 min vivos con 1′ al trote · 8′ vuelta a la calma' },
  changes6: { type: 'Cambios', km: 8.8, mins: 44, desc: '6×2 min vivos\nrec. 2′ al trote', blocks: '12′ calentamiento · 6×2 min vivos con 2′ al trote · 8′ vuelta a la calma' },
  threshold3: { type: 'Umbral', km: 10.2, mins: 48, desc: '3×8 min a umbral\nrec. 2′', blocks: '10′ calentamiento · 3×8 min a ritmo de umbral con 2′ de recuperación · 10′ vuelta a la calma' },
  threshold4: { type: 'Umbral', km: 10.5, mins: 50, desc: '4×6 min a umbral\nrec. 2′', blocks: '10′ calentamiento · 4×6 min a ritmo de umbral con 2′ de recuperación · 10′ vuelta a la calma' },
  threshold2: { type: 'Umbral', km: 11.5, mins: 53, desc: '2×15 min a umbral\nrec. 3′', blocks: '10′ calentamiento · 2×15 min a ritmo de umbral con 3′ de recuperación · 10′ vuelta a la calma' },
  series200: { type: 'Series', km: 7, mins: 38, desc: '12×200 m\nrec. 60″', blocks: 'Calentamiento · 12×200 m rápidos con 60″ de recuperación · vuelta a la calma' },
  series400: { type: 'Series', km: 8.4, mins: 45, desc: '10×400 m\nrec. 75″', blocks: 'Calentamiento · 10×400 m a ritmo vivo con 75″ de recuperación · vuelta a la calma' },
  series800: { type: 'Series', km: 10, mins: 53, desc: '6×800 m\nrec. 2′', blocks: 'Calentamiento · 6×800 m con 2′ de recuperación · vuelta a la calma' },
  series1000: { type: 'Series', km: 10.5, mins: 53, desc: '5×1000 m\nrec. 2′', blocks: 'Calentamiento · 5×1000 m con 2′ de recuperación · vuelta a la calma' },
  series2000: { type: 'Series', km: 12.5, mins: 60, desc: '4×2000 m\nrec. 2′ 30″', blocks: 'Calentamiento · 4×2000 m con 2′ 30″ de recuperación · vuelta a la calma' },
  test: { type: 'Test', km: 9.6, mins: 58, desc: 'Test Lactato', blocks: 'Calentamiento · test de lactato · vuelta a la calma' },
  race5: { type: 'Competición', km: 8, mins: 38, desc: 'Control de 5 km', blocks: '2 km calentamiento · 5 km · 1 km vuelta a la calma' },
  race10: { type: 'Competición', km: 12, mins: 54, desc: 'Control de 10 km\nen ruta', blocks: 'Calentamiento · 10 km en ruta · vuelta a la calma' },
  goal5: { type: 'Competición', km: 8, mins: 38, desc: '5K de Alcalá', blocks: '2 km calentamiento · 5 km · 1 km vuelta a la calma' },
  goal10: { type: 'Competición', km: 12, mins: 52, desc: '10K de Valencia', blocks: 'Calentamiento · 10 km · vuelta a la calma' },
  half: { type: 'Competición', km: 21.1, mins: 89, desc: 'Media Maratón\nde Madrid', blocks: 'Media maratón: salida prudente y ritmo estable' },
  rest: { type: 'Descanso', km: 0, mins: 0, desc: 'Descanso completo', blocks: 'Día de descanso', state: 'Descanso' },
};

// Sesiones de rodaje: se reparten los km que faltan hasta el volumen de la semana, según su peso.
// `pace`: min/km. La tirada larga pesa más (`longShare`) y es la sesión más larga de la semana.
const runSessions = {
  gym: { type: 'Gimnasio + rodaje', pace: 5.3, weight: 1, descs: ['Gimnasio A 3×8', 'Gimnasio B 4×6', 'Plio + Gimnasio A 3×10'] },
  easy: { type: 'Rodaje', pace: 5.25, weight: 1 },
  long: { type: 'Tirada larga', pace: 5.2 },
};

const sessionTones = { gym: 'amber', rest: 'rest', test: 'yellow', long: 'navy', race5: 'pink', race10: 'pink', goal5: 'pink', goal10: 'pink', half: 'pink' };
const rpeRanges = { 'Gimnasio + rodaje': [4, 6], Rodaje: [3, 4], 'Tirada larga': [4, 6], Cuestas: [7, 8], Cambios: [6, 8], Umbral: [7, 8], Series: [7, 9], Test: [6, 8], Competición: [8, 10] };

/**
 * Plan de cada objetivo: una fila por semana con los km totales y las siete sesiones, de lunes a domingo.
 * `model` es la semana de `sessions.js`, la de hoy en el plan de media maratón. Las competiciones del plan de
 * media caen en las semanas 5, 8 y 12 (1.4); las demás personas solo tienen un control y su carrera objetivo.
 */
const plans = {
  // Media Maratón de Madrid, domingo de la semana 12 (Alex y Lucía).
  madridHalf: {
    weeks: [
      [36, 'gym hills8 easy rest changes8 rest long'],
      [40, 'gym changes6 easy rest hills10 rest long'],
      [43, 'gym hills10 easy rest threshold3 rest long'],
      [50, 'gym series400 test rest changes6 easy long'],
      [53, 'gym threshold4 easy rest easy race10 long'],
      [55, 'gym series1000 easy rest threshold3 easy long'],
      [58, 'gym series800 easy rest threshold2 easy long'],
      'model',
      [56, 'gym series2000 easy rest threshold2 easy long'],
      [52, 'gym series1000 easy rest threshold4 rest long'],
      [40, 'gym series400 easy rest changes8 easy long'],
      [42, 'easy changes8 easy rest easy rest half'],
    ],
  },
  // 10K de Valencia, domingo de la semana 9 (Diego).
  valencia10k: {
    paceFactor: 0.97,
    phases: [[3, 'BI · Base'], [6, 'BII · Acumulación'], [7, 'BII · Transformación'], [8, 'BIII · Realización'], [9, 'Competición']],
    weeks: [
      [33, 'gym hills8 easy rest changes8 rest long'],
      [36, 'gym series200 easy rest hills10 rest long'],
      [39, 'gym changes6 easy rest threshold3 rest long'],
      [43, 'gym series400 easy rest threshold3 easy long'],
      [42, 'gym changes8 easy rest easy race5 long'],
      [46, 'gym series1000 easy rest threshold4 easy long'],
      [44, 'gym series800 easy rest threshold3 easy long'],
      [36, 'gym series400 easy rest changes8 rest long'],
      [31, 'easy changes8 easy rest easy rest goal10'],
    ],
  },
  // 5K de Alcalá, domingo de la semana 10 (Sara).
  alcala5k: {
    paceFactor: 1.04,
    phases: [[3, 'BI · Base'], [7, 'BII · Acumulación'], [8, 'BII · Transformación'], [9, 'BIII · Realización'], [10, 'Competición']],
    weeks: [
      [27, 'gym hills8 easy rest easy rest long'],
      [30, 'gym changes8 easy rest hills8 rest long'],
      [32, 'gym hills10 easy rest changes8 rest long'],
      [36, 'gym series200 easy rest changes8 easy long'],
      [35, 'gym changes8 easy rest easy race5 long'],
      [37, 'gym series400 easy rest hills10 easy long'],
      [38, 'gym series200 easy rest hills8 easy long'],
      [34, 'gym series400 easy rest series200 rest long'],
      [28, 'gym series200 easy rest easy rest long'],
      [22, 'easy changes8 easy rest rest rest goal5'],
    ],
  },
  // Maratón de Sevilla, domingo de la semana 23 (Javier): 12 semanas planificadas, con la media de Madrid como test.
  sevillaMarathon: {
    phases: [[6, 'BI · Base'], [12, 'BII · Acumulación']],
    longShare: 2.6,
    weeks: [
      [42, 'gym changes8 easy rest easy easy long'],
      [46, 'gym hills8 easy rest easy easy long'],
      [50, 'gym changes6 easy rest easy easy long'],
      [44, 'gym hills10 easy rest easy rest long'],
      [54, 'gym changes8 easy rest easy race10 long'],
      [56, 'gym threshold3 easy rest hills10 easy long'],
      [60, 'gym threshold4 easy rest easy easy long'],
      [62, 'gym series1000 easy rest threshold3 easy long'],
      [50, 'gym changes6 easy rest easy rest long'],
      [64, 'gym series2000 easy rest threshold2 easy long'],
      [66, 'gym threshold2 easy rest series1000 easy long'],
      [48, 'easy changes8 easy rest easy rest half'],
    ],
  },
  // Media maratón de Málaga, domingo de la semana 25 (Ana): 12 semanas planificadas, todas de base y acumulación.
  malagaHalf: {
    paceFactor: 1.06,
    phases: [[6, 'BI · Base'], [12, 'BII · Acumulación']],
    weeks: [
      [26, 'gym easy easy rest changes8 rest long'],
      [29, 'gym hills8 easy rest easy rest long'],
      [32, 'gym changes8 easy rest easy rest long'],
      [28, 'gym easy easy rest hills8 rest long'],
      [34, 'gym changes6 easy rest easy easy long'],
      [36, 'gym hills10 easy rest easy easy long'],
      [39, 'gym changes6 easy rest hills8 easy long'],
      [41, 'gym threshold3 easy rest easy easy long'],
      [34, 'gym changes8 easy rest easy rest long'],
      [43, 'gym series400 easy rest threshold3 easy long'],
      [45, 'gym threshold4 easy rest changes6 easy long'],
      [38, 'gym series400 easy rest easy rest long'],
    ],
  },
};

const planByPerson = { coach: 'madridHalf', lucia: 'madridHalf', diego: 'valencia10k', sara: 'alcala5k', javier: 'sevillaMarathon', ana: 'malagaHalf' };

const round = (value) => Math.round(value * 10) / 10;

function buildWeek(number, row, { phases, paceFactor = 1, longShare = 2.4 }) {
  const phase = phases?.find(([to]) => number <= to)?.[1] || phaseForWeek(number);
  const withDates = (days) => ({ number, phase, days: days.map((day, index) => ({ ...day, day: DAYS_OF_WEEK[index], ...sessionDayFields(number, index) })) });
  if (row === 'model') return withDates(sessions);

  const [weeklyKm, pattern] = row;
  const keys = pattern.split(' ');
  const weight = (key) => (key === 'long' ? longShare : runSessions[key]?.weight || 0);
  const totalWeight = keys.reduce((sum, key) => sum + weight(key), 0);
  const runKm = weeklyKm - keys.reduce((sum, key) => sum + (fixedSessions[key]?.km || 0), 0);
  const kms = keys.map((key) => fixedSessions[key]?.km ?? round(runKm * weight(key) / totalWeight));
  // El redondeo se compensa en el último rodaje (la tirada larga, si la hay): la suma da los km de la semana.
  const last = keys.findLastIndex((key) => runSessions[key]);
  kms[last] = round(kms[last] + weeklyKm - kms.reduce((sum, km) => sum + km, 0));

  return withDates(keys.map((key, index) => {
    const base = fixedSessions[key] || runSessions[key];
    const km = kms[index];
    const mins = base.mins ?? Math.round(km * base.pace * paceFactor);
    const [rpeMin, rpeMax] = rpeRanges[base.type] || [];
    const gym = base.descs?.[number % base.descs.length];
    return {
      type: base.type,
      tone: sessionTones[key] || 'blue',
      desc: base.desc || (gym ? `${gym}\n+ ${mins}′ suaves` : `${mins}′ suaves`),
      blocks: base.blocks || (gym ? `10′ calentamiento · ${gym} · ${mins}′ rodaje suave` : `${mins}′ carrera continua suave`),
      mins, km,
      state: base.state || 'Planificado',
      details: rpeMin ? { rpeMin, rpeMax } : {},
    };
  }));
}

// Km y minutos del día de la carrera objetivo, por distancia (las de Preparaciones), con calentamiento y vuelta a la calma.
const raceLoads = {
  '400 m': [5, 30], '800 m': [5, 30], '1.500 m': [5.5, 32], '3.000 m': [7, 37],
  '5 km': [fixedSessions.goal5.km, fixedSessions.goal5.mins], '10 km': [fixedSessions.goal10.km, fixedSessions.goal10.mins],
  'Media maratón': [fixedSessions.half.km, fixedSessions.half.mins], Maratón: [42.2, 188],
};

/** Sesión de la carrera objetivo de una preparación nueva (R6). */
export function raceSession(name, distance) {
  const [km, mins] = raceLoads[distance] || raceLoads['10 km'];
  const [rpeMin, rpeMax] = rpeRanges.Competición;
  return { type: 'Competición', tone: 'pink', desc: name, blocks: `Calentamiento · ${name} · vuelta a la calma`, mins, km, state: 'Planificado', details: { rpeMin, rpeMax } };
}

/** Rodaje suave que ocupa, en una preparación nueva, el día de una competición del plan modelo (R6). */
export function easyRunSession(mins = 40) {
  const { type, pace } = runSessions.easy;
  const [rpeMin, rpeMax] = rpeRanges[type];
  return { type, tone: 'blue', desc: `${mins}′ suaves`, blocks: `${mins}′ carrera continua suave`, mins, km: round(mins / pace), state: 'Planificado', details: { rpeMin, rpeMax } };
}

const createPlan = (plan) => plan.weeks.map((row, index) => buildWeek(index + 1, row, plan));

/** Planes de partida, uno por persona (id de coachAthletes.js), independientes entre sí. */
export function createInitialPlans() {
  return Object.fromEntries(Object.entries(planByPerson).map(([id, name]) => [id, createPlan(plans[name])]));
}
