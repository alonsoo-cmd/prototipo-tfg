// Datos de partida del prototipo. No se persisten: se regeneran en cada carga. Los planes por semanas, en trainingPlans.js.

/** Cuenta con la que se usa el prototipo (la misma persona en los tres roles). */
export const currentUser = { name: 'Alex Martín', firstName: 'Alex', initials: 'AM' };

export const initialAthleteProfile = {
  // La FC máxima sirve para calcular el % de FC máxima de cada actividad.
  fcMax: 200,
  // 'male' | 'female' | null (sin especificar).
  sex: null,
  // Umbrales de lactato: ritmo en segundos por km y FC en ppm. LT1 al 76 % de la FC máxima, algo por
  // encima de los rodajes (5:15/km, 138-145 ppm); LT2 al 89 %, entre las series y la VAM.
  lt1: { paceSeconds: 290, hr: 152 },
  lt2: { paceSeconds: 245, hr: 178 },
  // Velocidad aeróbica máxima: se alcanza a la FC máxima.
  vam: { paceSeconds: 215 },
  // Repetición máxima (RM) por ejercicio, en kg.
  maxLifts: [
    { id: 'half-squat', name: 'Media sentadilla', kg: 150 },
    { id: 'bulgarian-split-squat', name: 'Sentadilla búlgara', kg: 95 },
  ],
};

/** Experiencia del entrenador: descripción (máx. 500 caracteres) y hasta 5 títulos (nombre + año). */
export const initialCoachExperience = {
  description: 'Planifico por bloques y ajusto la carga cada semana según el diario y el bienestar de cada atleta. Doy prioridad a la constancia y al trabajo de fuerza para prevenir lesiones.',
  titles: [
    { id: 'title-1', name: 'Grado en Ciencias de la Actividad Física y del Deporte', year: 2020 },
    { id: 'title-2', name: 'Entrenador Nacional de Atletismo', year: 2022 },
  ],
};

export const initialPreparations = [{
  id: 1,
  athleteId: 'alex',
  athleteName: 'Alex Martín',
  name: 'Preparación de otoño',
  duration: '12 semanas',
  coach: 'Elena Santos', // del directorio de entrenadores; Lucía Fernández es atleta de Alex
  objectives: [{ id: 11, name: 'Media Maratón Madrid', distance: 'Media maratón', eventDate: '2026-12-06' }],
}, {
  // «Mi preparación» del entrenador (id de coachAthletes.js): su propio plan y sus objetivos.
  id: 2,
  athleteId: 'coach',
  athleteName: 'Alex Martín',
  name: 'Mi preparación',
  duration: '12 semanas',
  coach: 'Autopreparación',
  objectives: [{ id: 21, name: 'Media Maratón Madrid', distance: 'Media maratón', eventDate: '2026-12-06' }],
}, {
  id: 3, athleteId: 'diego', athleteName: 'Diego Morales', name: 'Preparación 10K', duration: '9 semanas', coach: 'Alex Martín',
  objectives: [{ id: 31, name: '10K de Valencia', distance: '10 km', eventDate: '2026-11-15' }],
}, {
  id: 4, athleteId: 'sara', athleteName: 'Sara Ruiz', name: 'Preparación 5K', duration: '10 semanas', coach: 'Alex Martín',
  objectives: [{ id: 41, name: '5K de Alcalá', distance: '5 km', eventDate: '2026-11-22' }],
}, {
  id: 5, athleteId: 'javier', athleteName: 'Javier Martín', name: 'Preparación de maratón', duration: '23 semanas', coach: 'Alex Martín',
  objectives: [{ id: 51, name: 'Maratón de Sevilla', distance: 'Maratón', eventDate: '2027-02-21' }],
}, {
  id: 6, athleteId: 'ana', athleteName: 'Ana Gómez', name: 'Preparación de primavera', duration: '25 semanas', coach: 'Alex Martín',
  objectives: [{ id: 61, name: 'Media Maratón de Málaga', distance: 'Media maratón', eventDate: '2027-03-07' }],
}];
