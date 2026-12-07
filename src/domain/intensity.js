// Escala continua de intensidad: verde (bajo) → amarillo → rojo (alto).
// La usan el % de la FC máxima (decisión 1.12) y los valores de bienestar (1 mejor – 10 peor).
// Va anclada a los tokens de estado (--ok, --warn, --bad): entre dos anclas el color se calcula
// con color-mix en oklch, así que no hay ningún color literal fuera de tokens.css.

/** Anclas [verde, amarillo, rojo] de cada variante de la escala. */
const SCALES = {
  text: ['--ok-s80', '--warn-s70', '--bad-s70'], // cifra sobre el fondo de la escala o sobre blanco
  background: ['--ok-t20', '--warn-t20', '--bad-t20'], // fondo de la cifra
  solid: ['--ok', '--warn-s90', '--bad-s80'], // borde y marcas
  wellbeing: ['--ok-s90', '--warn-s70', '--bad-s70'], // valores de bienestar
};

// Paradas de la escala: [posición 0-1, tramo (0 verde→amarillo, 1 amarillo→rojo), % del color inicial del tramo].
// Las posiciones 0, 0,2… 1 son el 50, 60… 100 % de la FC máxima; los pesos reproducen el tono de la escala anterior.
const STOPS = [[0, 0, 100], [0.2, 0, 78], [0.4, 0, 0], [0.6, 1, 54], [0.8, 1, 6], [1, 1, 0]];

/** Color de la escala en `position` (0 = verde, 1 = rojo) para la variante indicada. */
export function intensityColor(position, scale = 'text') {
  const [green, yellow, red] = SCALES[scale];
  const x = Math.min(1, Math.max(0, Number(position) || 0));
  let i = 1;
  while (i < STOPS.length - 1 && x > STOPS[i][0]) i += 1;
  const [x0, seg0, w0] = STOPS[i - 1];
  const [x1, seg1, w1] = STOPS[i];
  const start = seg0 === seg1 ? w0 : 100; // al pasar de tramo, el amarillo es el 100 % del segundo
  const weight = Math.round(start + ((x - x0) / (x1 - x0)) * (w1 - start));
  const [from, to] = seg1 === 0 ? [green, yellow] : [yellow, red];
  return `color-mix(in oklch, var(${from}) ${weight}%, var(${to}))`;
}

// Tono (HSL) que tenía cada parada en la escala anterior: sirve para situar en la escala los valores
// que se definían por tono (bienestar: de 120 a 0) sin cambiar su color.
const HUE_STOPS = [135, 100, 52, 32, 8, 0];

/** Posición en la escala (0-1) del tono HSL `hue` de la escala anterior. */
export function positionForHue(hue) {
  if (hue >= HUE_STOPS[0]) return 0;
  for (let i = 1; i < HUE_STOPS.length; i += 1) {
    if (hue >= HUE_STOPS[i]) return (i - 1 + (HUE_STOPS[i - 1] - hue) / (HUE_STOPS[i - 1] - HUE_STOPS[i])) / 5;
  }
  return 1;
}

/** Color de un valor de bienestar (1 mejor – 10 peor; admite decimales en las medias). */
export function wellbeingColor(value) {
  return intensityColor(positionForHue(120 - (value - 1) * (120 / 9)), 'wellbeing');
}
