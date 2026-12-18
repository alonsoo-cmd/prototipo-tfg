import { workoutTypes } from './coachAthletes.js';
import { noDistanceTypes } from '../domain/workoutTemplate.js';

const descriptions = {
  'Rodaje': ['Rodaje cómodo en terreno llano', 'Rodaje progresivo con final controlado', 'Rodaje aeróbico por caminos'],
  'Bicicleta': ['Rodaje suave en bicicleta', 'Sesión de ciclismo aeróbico regenerativo', 'Rodaje en bicicleta a velocidad constante'],
  'Tirada larga': ['Tirada continua a ritmo cómodo', 'Tirada larga con final progresivo', 'Fondo aeróbico estable'],
  'Cambios': ['Cambios de ritmo controlados', 'Fartlek con tramos vivos', 'Alternancia de ritmos en circuito'],
  'Cuestas': ['Repeticiones en cuesta con recuperación bajando', 'Trabajo de fuerza en cuesta', 'Cuestas cortas con técnica cuidada'],
  'Series largas': ['Intervalos largos a ritmo umbral', 'Series largas con recuperación activa', 'Bloques sostenidos de calidad'],
  'Series cortas': ['Repeticiones cortas y rápidas', 'Series cortas con recuperación amplia', 'Velocidad y técnica en pista'],
  'Competición': ['Competición con calentamiento completo', 'Carrera objetivo con estrategia conservadora', 'Control de ritmo de competición'],
  'Gimnasio': ['Fuerza general de tren inferior', 'Sesión de fuerza y estabilidad', 'Fuerza unilateral y trabajo de core'],
  'Acondicionamiento físico': ['Circuito de acondicionamiento general', 'Movilidad, core y estabilidad', 'Trabajo compensatorio y preventivo'],
  'Test': ['Test de campo para revisar zonas', 'Control de umbral y sensaciones', 'Prueba de referencia de temporada'],
  'Core': ['Estabilidad central y control postural', 'Circuito de core', 'Core y movilidad de cadera'],
  'Movilidad': ['Movilidad general y estiramientos dinámicos', 'Rutina de movilidad de tobillo y cadera', 'Descarga y amplitud de movimiento'],
  'Pliometría': ['Saltos de baja intensidad y coordinación', 'Pliometría básica con recuperación completa', 'Reactividad y técnica de salto'],
  'Descanso': ['Descanso completo', 'Día de recuperación', 'Descanso y paseo opcional'],
};

// Ritmo medio de la sesión completa (incluye calentamiento y recuperaciones), en min/km.
// Los km se calculan a partir de los minutos para que el ritmo resultante sea creíble.
const sessionPace = {
  'Rodaje': 5.25,
  'Tirada larga': 5.35,
  'Cambios': 4.9,
  'Cuestas': 5.9,
  'Competición': 4.4,
  'Test': 5,
};
const cyclingSpeed = 26; // km/h

// Series: las largas con repeticiones largas y las cortas con cortas (D39), con los mismos minutos y km que las
// sesiones Series del plan (trainingPlans.js: series1000, series2000, series400 y series200). Los minutos por zona
// suman la duración (calentamiento y vuelta a la calma incluidos). La distancia va en metros, sin unidad, como la
// guarda el editor («Distancia · metros»).
const seriesBlocks = {
  'Series largas': [
    { repetitions: '5', interval: '1000', recovery: '2 min', target: 'RPE 8', rpe: ['7', '8'], zones: [30, 13, 10], km: 10.5 },
    { repetitions: '4', interval: '2000', recovery: '2 min 30 s', target: 'RPE 7', rpe: ['7', '8'], zones: [32, 18, 10], km: 12.5 },
  ],
  'Series cortas': [
    { repetitions: '10', interval: '400', recovery: '75 s', target: 'RPE 8', rpe: ['7', '9'], zones: [28, 7, 10], km: 8.4 },
    { repetitions: '12', interval: '200', recovery: '60 s', target: 'RPE 9', rpe: ['8', '9'], zones: [26, 5, 7], km: 7 },
  ],
};

export function createSampleWorkoutTemplates() {
  return Array.from({ length: 30 }, (_, index) => {
    const type = workoutTypes[index % workoutTypes.length];
    const seed = index + 5;
    const zones = type === 'Tirada larga'
      ? [60 + (seed * 7) % 30, 8 + (seed * 11) % 12, 0]
      : [10 + (seed * 7) % 22, 5 + (seed * 11) % 18, (seed * 13) % 12];
    if (type === 'Descanso') zones.splice(0, 3, 0, 0, 0);
    const series = seriesBlocks[type]?.[Math.floor(index / workoutTypes.length) % 2];
    if (series) zones.splice(0, 3, ...series.zones);
    const mins = zones.reduce((sum, value) => sum + value, 0) || 0;
    const variation = 1 + (((seed * 7) % 9) - 4) / 100; // ±4 % para que no salgan todas iguales
    const km = series
      ? series.km
      : noDistanceTypes.includes(type)
      ? 0
      : type === 'Bicicleta'
        ? Math.round((mins / 60) * cyclingSpeed * variation * 10) / 10
        : Math.round((mins / ((sessionPace[type] || 5.25) * variation)) * 10) / 10;
    // La segunda vuelta de tipos (index ≥ 15) toma otra descripción: antes repetía la misma (R4).
    const description = descriptions[type]?.[(seed + Math.floor(index / workoutTypes.length)) % 3] || `${type}: sesión de ejemplo ${index + 1}`;
    const details = {};
    if (!['Descanso', 'Acondicionamiento físico'].includes(type)) {
      details.rpeMin = String(3 + (seed % 4));
      details.rpeMax = String(5 + (seed % 5));
    }
    if (type === 'Bicicleta') {
      details.speedFrom = '22';
      details.speedTo = '28';
    }
    if (series) {
      [details.rpeMin, details.rpeMax] = series.rpe;
      details.groups = [{ repetitions: series.repetitions, interval: series.interval, guide: 'RPE', target: series.target, recovery: series.recovery, comment: 'Mantener la técnica', withSled: false }];
    } else if (type === 'Cambios' || type === 'Cuestas') {
      details.groups = [{ repetitions: String(4 + seed % 5), interval: '2 min', guide: 'RPE', target: `RPE ${6 + seed % 3}`, recovery: '90 s', comment: 'Mantener la técnica', withSled: false }];
    }
    if (type === 'Gimnasio') details.exercises = [{ name: 'Sentadilla normal', sets: `${3 + seed % 3} × 8`, comment: 'Controlar la ejecución' }];
    if (type === 'Acondicionamiento físico') details.conditioningBlocks = [{ type: 'Core', exercises: 'Plancha y bird dog', volume: '3 × 30 s', comment: 'Sin dolor' }];
    return {
      id: `sample-${String(index + 1).padStart(2, '0')}`,
      day: 'Plantilla', name: description, type, tone: type === 'Descanso' ? 'rest' : 'blue',
      desc: description, blocks: description, mins, km,
      zones, details, shoes: type === 'Series cortas' ? 'Voladoras' : '',
      state: 'Planificado', wt: 0,
    };
  });
}
