export const coachAthletes = [
  { id: 'lucia', fcMax: 194, initials: 'LF', name: 'Lucía Fernández', goal: 'Media maratón · Madrid', eventDate: '6 dic 2026', distance: 'Media maratón', duration: '12 semanas' },
  { id: 'diego', fcMax: 188, initials: 'DM', name: 'Diego Morales', goal: '10K · Valencia', eventDate: '15 nov 2026', distance: '10 km', duration: '10 semanas', demoLogs: { '8-Lunes': { completionStatus: 'missed' } } },
  { id: 'sara', fcMax: 196, initials: 'SR', name: 'Sara Ruiz', goal: '5K · Alcalá', eventDate: '22 nov 2026', distance: '5 km', duration: '8 semanas', demoLogs: { '8-Martes': { completionStatus: 'missed' }, '8-Miércoles': { completionStatus: 'partial' } } },
  { id: 'javier', fcMax: 182, initials: 'JM', name: 'Javier Martín', goal: 'Maratón · Sevilla', eventDate: '21 feb 2027', distance: 'Maratón', duration: '16 semanas', demoLogs: { '8-Lunes': { completionStatus: 'partial' } } },
  { id: 'ana', fcMax: 190, initials: 'AG', name: 'Ana Gómez', goal: 'Media maratón · Málaga', eventDate: '8 mar 2027', distance: 'Media maratón', duration: '12 semanas' },
  { id: 'coach', fcMax: 200, initials: 'AM', name: 'Alex Martín', goal: 'Mi preparación', eventDate: '6 dic 2026', distance: 'Media maratón', duration: '12 semanas', isCoach: true },
];

/**
 * Registros de un atleta para Preparaciones y la asistencia del panel: los del diario
 * más los de ejemplo propios del atleta (`demoLogs`), que mandan en su día. Solo llevan
 * el estado; los km y minutos salen del plan (0 si no se hizo, 55 % si a medias, regla de la 1.4).
 */
export function athleteTrainingLogs(athleteId, trainingLogs = {}) {
  const athlete = coachAthletes.find((item) => item.id === athleteId);
  return athlete?.demoLogs ? { ...trainingLogs, ...athlete.demoLogs } : trainingLogs;
}

export const workoutTypes = [
  'Rodaje', 'Bicicleta', 'Long run / tirada larga', 'Cambios', 'Cuestas',
  'Series largas', 'Series cortas', 'Competición', 'Gimnasio', 'Acondicionamiento físico', 'Test',
  'Core', 'Movilidad', 'Pliometría', 'Descanso',
];

export const gymExercises = [
  'Sentadilla normal', 'Sentadilla búlgara', 'Peso muerto', 'Hip thrust', 'Gemelos',
  'Pecho', 'Bíceps', 'Tríceps', 'Espalda', 'Monster walk', 'Salto a pies juntos',
  'Salto al cajón', 'Plancha normal', 'Plancha lateral izquierda', 'Plancha lateral derecha',
  'Bird dog', 'Bicho muerto', 'Personalizado',
];

export function isCyclingWorkout(type) {
  if (!type) return false;
  const t = String(type).toLowerCase();
  return t.includes('bicicleta') || t.includes('bici') || t.includes('ciclismo');
}

export function workoutColor(type) {
  if (!type) return 'default';
  if (type === 'Descanso') return 'rest';
  if (type === 'Rodaje') return 'easy';
  if (type === 'Bicicleta' || type === 'Rodaje en bicicleta') return 'bike';
  if (type === 'Long run / tirada larga' || type === 'Long run') return 'long';
  if (type === 'Cambios') return 'changes';
  if (type === 'Umbral') return 'threshold';
  if (type === 'Cuestas') return 'hills';
  if (type === 'Series largas' || type === 'Series cortas' || type === 'Series') return 'series';
  if (type === 'Competición') return 'race';
  if (type === 'Gimnasio' || type.startsWith('Gym')) return 'gym';
  if (['Acondicionamiento físico', 'Core', 'Movilidad', 'Pliometría'].includes(type)) return 'conditioning';
  if (type === 'Test') return 'test';

  const t = String(type).toLowerCase();
  if (t.includes('descanso')) return 'rest';
  if (t.includes('bicicleta') || t.includes('bici') || t.includes('ciclismo')) return 'bike';
  if (t.includes('competición') || t.includes('competicion')) return 'race';
  if (t.includes('cuesta')) return 'hills';
  if (t.includes('cambio')) return 'changes';
  if (t.includes('umbral')) return 'threshold';
  if (t.includes('serie')) return 'series';
  if (t.includes('long') || t.includes('tirada')) return 'long';
  if (t.includes('gym') || t.includes('gimnasio') || t.includes('fuerza')) return 'gym';
  if (t.includes('test')) return 'test';
  if (t.includes('core') || t.includes('movilidad') || t.includes('pliometr') || t.includes('acondicionamiento')) return 'conditioning';
  if (t.includes('rodaje')) return 'easy';
  return 'default';
}
