import { intensityColor } from './intensity.js';

// Porcentaje de la FC máxima: dato informativo de cada actividad.
// % FC máx = FC media de la actividad / FC máxima del perfil del atleta × 100.

/** Zonas clásicas de 5 zonas por % de FC máxima. */
export const hrZones = [
  { id: 'Z1', from: 50, to: 60, label: 'Recuperación' },
  { id: 'Z2', from: 60, to: 70, label: 'Aeróbico suave' },
  { id: 'Z3', from: 70, to: 80, label: 'Aeróbico intenso' },
  { id: 'Z4', from: 80, to: 90, label: 'Umbral' },
  { id: 'Z5', from: 90, to: 101, label: 'Máximo' },
];

/** % de FC máxima redondeado, o null si falta algún dato. */
export function hrPercent(averageHr, fcMax) {
  const avg = Number(averageHr);
  const max = Number(fcMax);
  if (!avg || !max) return null;
  return Math.round((avg / max) * 100);
}

/** Zona correspondiente al porcentaje (por debajo del 50 % se considera muy suave). */
export function hrZone(percent) {
  if (percent === null || percent === undefined) return null;
  if (percent < 50) return { id: 'Z0', label: 'Muy suave' };
  return hrZones.find((zone) => percent >= zone.from && percent < zone.to) || hrZones.at(-1);
}

// Escala continua verde (bajo) → amarillo → rojo (alto), anclada a las zonas: el 50 % es el verde
// y el 100 % el rojo (src/domain/intensity.js, con los tokens de estado).

/** Posición del porcentaje en la escala de intensidad (0 = 50 % o menos, 1 = 100 %). */
export function hrPosition(percent) {
  return Math.min(1, Math.max(0, (percent - 50) / 50));
}

/** Colores de texto, fondo y borde (contraste suficiente sobre su fondo) para el porcentaje. */
export function hrColors(percent) {
  const position = hrPosition(percent);
  return {
    color: intensityColor(position, 'text'),
    background: intensityColor(position, 'background'),
    solid: intensityColor(position, 'solid'),
  };
}
