import { useLayoutEffect, useRef, useState } from 'react';
import { PanelHeading } from './DataPanels.jsx';
import { sessionFromRecord } from './dataStats.js';
import { format } from '../../../utils/format.js';
import { dayDate } from '../../../domain/calendar.js';
import { ArrowUpRight } from 'lucide-react';
import Icon from '../../../components/ui/Icon.jsx';
import { workoutColor } from '../../../data/coachAthletes.js';

// Color de cada grupo de workoutColor (src/data/coachAthletes.js): el mismo que marca la sesión
// en el calendario de Datos y en las plantillas (borde de color, DataPage.css y styles.css).
// Rodaje y Bicicleta comparten color (rodaje aeróbico); la tirada larga y el acondicionamiento
// llevan su propio tono de la familia (5.2a): más oscuro y más claro.
const SESSION_COLOR_TOKENS = {
  easy: '--session-easy',
  bike: '--session-easy',
  long: '--session-long',
  conditioning: '--session-easy-t60',
  threshold: '--session-quality',
  hills: '--session-quality',
  changes: '--session-quality-t90',
  series: '--session-series',
  race: '--session-race',
  gym: '--session-gym',
  test: '--session-test',
  rest: '--session-rest',
  default: '--session-gym-t90',
};

/** Color de un tipo de sesión en las gráficas: el mismo que en el calendario y las plantillas. */
export function sessionChartColor(type) {
  if (!type) return 'var(--ink-t20)';
  return `var(${SESSION_COLOR_TOKENS[workoutColor(type)] || SESSION_COLOR_TOKENS.default})`;
}

/** Muesca de color delante de un nombre (leyenda y burbuja). */
function Swatch({ color }) {
  return <i aria-hidden="true" style={{ background: color }} />;
}

// Las gráficas se dibujan en píxeles de pantalla (5.2a): el SVG mide lo que su marco y el texto
// mide de verdad 12 px. Si los días no caben con barras de 6 px o más, el marco se desplaza en
// horizontal (mismo patrón que la tabla y el calendario de Datos, 2.4) y empieza por el final.
const CHART_HEIGHT = 240;
const MIN_DAY_STEP = 10; // 60 % de 10 px = barras de 6 px
const MIN_LABEL_STEP = 28; // separación mínima entre las fechas del eje X
const TOOLTIP_GAP = 14;

function useChartFrame(minWidth) {
  const scrollRef = useRef(null);
  const [frameWidth, setFrameWidth] = useState(0);
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return undefined;
    const update = () => setFrameWidth(element.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const width = Math.max(frameWidth, Math.ceil(minWidth));
  const overflows = frameWidth > 0 && width > frameWidth + 1;
  useLayoutEffect(() => {
    if (overflows && scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
  }, [overflows, width]);
  return { scrollRef, frameWidth, width, overflows };
}

/** Índices de las fechas del eje X: contando desde el último día, para que hoy salga siempre. */
function showsDateLabel(index, count, step) {
  return (count - 1 - index) % Math.max(1, Math.ceil(MIN_LABEL_STEP / step)) === 0;
}

/** Posición de la burbuja en px del marco: al lado del día, sin salirse nunca por los bordes. */
function tooltipLeft(x, scroller, frameWidth, tooltipWidth) {
  const visibleX = x - (scroller?.scrollLeft || 0);
  let left = visibleX + TOOLTIP_GAP;
  if (left + tooltipWidth > frameWidth) left = visibleX - TOOLTIP_GAP - tooltipWidth;
  return Math.min(Math.max(0, left), Math.max(0, frameWidth - tooltipWidth));
}

let measureContext;
/** Ancho de un texto a 12 px (DM Sans, seminegrita), para saber si las etiquetas caben. */
function labelWidth(text) {
  measureContext ||= document.createElement('canvas').getContext('2d');
  measureContext.font = '600 12px "DM Sans", system-ui, sans-serif';
  return measureContext.measureText(text).width;
}

const isEventType = (type) => type === 'Competición' || type?.includes('Test');

/** Panel de una gráfica sin nada que dibujar en el periodo y la fase elegidos. */
export function EmptyChart({ title, description }) {
  return (
    <section className="panel chart-card">
      <PanelHeading title={title} description={description} />
      <p className="empty-chart">No hay sesiones registradas en este periodo y fase.</p>
    </section>
  );
}

// Qué pintan las barras de «Carga interna»: el bienestar (WT) o, en Grupo, que no lo registra, el RPE de la sesión.
const INTERNAL_METRICS = {
  wellbeing: { key: 'wellbeingTotal', max: 50, ticks: [0, 0.25, 0.5, 0.75, 1], description: 'Respuesta fisiológica y subjetiva al entrenamiento' },
  rpe: { key: 'rpe', max: 10, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1], description: 'Esfuerzo percibido (RPE, de 0 a 10) de cada sesión. El grupo no registra bienestar, HRV ni FCR.' },
};

export function InternalLoadChart({ data, role, onSession }) {
  const metric = role === 'grupo' ? INTERNAL_METRICS.rpe : INTERNAL_METRICS.wellbeing;
  if (!data.some((day) => day[metric.key] || day.hrv || day.restingHr)) return <EmptyChart title="Carga interna" description={metric.description} />;
  return <InternalLoadPlot data={data} metric={metric} onSession={onSession} />;
}

/** Lo que dice la burbuja de un día, en una frase: es el nombre accesible de su columna (5.3c). */
function dayDescription(day, metric) {
  const sessions = day.records?.length
    ? day.records.map((r) => [r.type || 'Entrenamiento', r.distance ? `${format(r.distance)} km` : '', r.minutes ? `${format(r.minutes)} min` : ''].filter(Boolean).join(', ')).join('; ')
    : 'sin sesión registrada';
  const values = metric.key === 'rpe'
    ? `RPE ${day.rpe ? format(day.rpe) : '—'}, FC media ${day.averageHr ? `${format(Math.round(day.averageHr))} ppm` : '—'}`
    : `WT ${day.wellbeingTotal ? format(Math.round(day.wellbeingTotal)) : '—'}, HRV ${day.hrv ? format(Math.round(day.hrv)) : '—'}, FCR ${day.restingHr ? format(Math.round(day.restingHr)) : '—'}`;
  return `${dayDate(day.date)}: ${sessions}. ${values}`;
}

function InternalLoadPlot({ data, metric, onSession }) {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  // Teclado (5.3c): los días son un grupo con un solo punto de entrada (tabindex itinerante), que
  // empieza en el último día; las flechas, Inicio y Fin mueven por días, la burbuja sale también
  // con el foco e Intro o Espacio abren la sesión, como el clic.
  const [activeIndex, setActiveIndex] = useState(data.length - 1);
  const [focusedIndex, setFocusedIndex] = useState(null);
  const [, setScrollTick] = useState(0);
  const dayRefs = useRef([]);
  const rovingIndex = Math.min(activeIndex, data.length - 1);
  const padding = { top: 26, right: 12, bottom: 28, left: 30 };
  const { scrollRef, frameWidth, width } = useChartFrame(padding.left + padding.right + data.length * MIN_DAY_STEP);
  const height = CHART_HEIGHT;
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const plotBottom = padding.top + plotHeight;

  const dx = plotWidth / Math.max(1, data.length);
  const barWidth = Math.min(28, Math.max(6, dx * 0.6));
  const dotRadius = Math.min(4, Math.max(2.5, dx * 0.3));

  const maxLine = 120;
  const minLine = 30;

  const points = data.map((d, i) => {
    const x = padding.left + i * dx + dx / 2;
    const barValue = d[metric.key] || 0;
    const yBar = plotBottom - (barValue / metric.max) * plotHeight;
    const yHrv = d.hrv ? plotBottom - ((d.hrv - minLine) / (maxLine - minLine)) * plotHeight : null;
    const yFcr = d.restingHr ? plotBottom - ((d.restingHr - minLine) / (maxLine - minLine)) * plotHeight : null;

    let barColor = 'var(--ink-t10)';
    let barType = null;
    if (d.records?.length > 0) {
      const type = d.records.find(r => r.type && r.type !== 'Descanso')?.type || d.records[0]?.type;
      barType = type || null;
      barColor = sessionChartColor(type);
    } else if (barValue) {
      barColor = 'var(--ink-t20)';
    }

    return { ...d, x, barValue, yBar, yHrv, yFcr, barColor, barType };
  });

  const hrvPath = points.filter(p => p.yHrv !== null).map((p, i) => `${i===0?'M':'L'} ${p.x} ${p.yHrv}`).join(' ');
  const fcrPath = points.filter(p => p.yFcr !== null).map((p, i) => `${i===0?'M':'L'} ${p.x} ${p.yFcr}`).join(' ');

  // Borde superior de lo dibujado (líneas HRV/FCR y barras) entre dos x, para rotular por encima sin cruces.
  const topBetween = (left, right) => Math.min(plotBottom, ...points.flatMap((p, i) => {
    const tops = [];
    if (p.barValue && p.x + barWidth / 2 >= left && p.x - barWidth / 2 <= right) tops.push(p.yBar);
    // Los tramos de línea llegan hasta el día anterior y el siguiente.
    const from = points[i - 1]?.x ?? p.x;
    const to = points[i + 1]?.x ?? p.x;
    if (to >= left && from <= right) tops.push(p.yHrv ?? plotBottom, p.yFcr ?? plotBottom);
    return tops;
  }));
  const labelY = (left, right) => Math.max(12, topBetween(left, right) - 10);

  // Test y Competición: muesca del color del tipo rotulado y nombre en tinta suave, por encima de las líneas y las barras.
  // Si alguna etiqueta se monta sobre otra o se sale, todas quedan en muesca y el nombre va en la leyenda y la burbuja.
  const events = points.flatMap((p) => {
    const type = p.records?.find((r) => isEventType(r.type))?.type;
    if (!type) return [];
    const boxWidth = 12 + labelWidth(type);
    const left = p.x - boxWidth / 2;
    const right = p.x + boxWidth / 2;
    return [{ x: p.x, y: labelY(left, right), markY: labelY(p.x - 4, p.x + 4), type, color: sessionChartColor(type), left, right }];
  });
  const labelsFit = events.every((event, i) => event.left >= 0 && event.right <= width && events.slice(0, i).every((other) => (
    event.left > other.right + 6 || event.right < other.left - 6 || Math.abs(event.y - other.y) > 16
  )));

  // Leyenda: un elemento por cada color que sale en las barras o en las muescas, con los tipos que lo usan.
  const legend = [];
  const addToLegend = (color, name) => {
    const entry = legend.find((item) => item.color === color);
    if (!entry) legend.push({ color, names: [name] });
    else if (!entry.names.includes(name)) entry.names.push(name);
  };
  points.forEach((p) => { if (p.barValue) addToLegend(p.barColor, p.barType || 'Sin sesión registrada'); });
  events.forEach((event) => addToLegend(event.color, event.type));

  const openDay = (p) => p.records?.[0] && onSession && onSession(sessionFromRecord(p.records[0]));
  const onDayKeyDown = (event, i) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openDay(points[i]);
      return;
    }
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: points.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = Math.min(points.length - 1, Math.max(0, next));
    setActiveIndex(target);
    dayRefs.current[target]?.focus();
  };

  // La burbuja sigue al ratón y, si no hay ratón encima, al día con el foco de teclado. El ratón cuenta
  // al moverse (no al entrar), para que el desplazamiento que provoca el foco no la robe.
  const shownIndex = hoveredIndex ?? focusedIndex;
  const hoveredDay = shownIndex === null ? null : points[shownIndex];
  const byKeyboard = hoveredIndex === null && focusedIndex !== null;
  const tooltipWidth = 184;

  return (
    <section className="panel chart-card internal-load-chart">
      <PanelHeading title="Carga interna" description={metric.description} />
      <div className="chart-frame">
        {/* Sin región enfocable propia (5.3c): las flechas en los días ya desplazan el marco, así que
            sería una parada más justo antes del grupo de días. La carga externa tampoco (R5). */}
        <div className="chart-scroll" ref={scrollRef} onScroll={() => { setHoveredIndex(null); setScrollTick((tick) => tick + 1); }}>
          {frameWidth > 0 && (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="line-chart">
            {metric.ticks.map(pct => {
               const y = padding.top + plotHeight * pct;
               return <g key={pct}>
                 <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} className="chart-gridline" />
                 <text x={padding.left - 6} y={y} dominantBaseline="middle" textAnchor="end" className="chart-y-label">{Math.round(metric.max - pct * metric.max)}</text>
               </g>
            })}

            {points.map((p, i) => p.barValue ? (
              <rect key={`bar-${i}`} x={p.x - barWidth/2} y={p.yBar} width={barWidth} height={Math.max(0, plotBottom - p.yBar)} fill={p.barColor} rx={Math.min(3, barWidth / 2)} opacity={0.85} />
            ) : null)}

            {hrvPath && <path d={hrvPath} fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round" />}
            {fcrPath && <path d={fcrPath} fill="none" stroke="var(--ink-soft)" strokeWidth="2.5" strokeLinejoin="round" />}

            {points.map((p, i) => p.yHrv !== null && <circle key={`hrv-${i}`} cx={p.x} cy={p.yHrv} r={dotRadius} fill="var(--ink)" stroke="var(--surface)" strokeWidth="1.5" />)}
            {points.map((p, i) => p.yFcr !== null && <circle key={`fcr-${i}`} cx={p.x} cy={p.yFcr} r={dotRadius} fill="var(--ink-soft)" stroke="var(--surface)" strokeWidth="1.5" />)}

            {events.map((event) => (
              <g key={`event-${event.x}`} className="chart-event">
                <circle cx={labelsFit ? event.left + 4 : event.x} cy={(labelsFit ? event.y : event.markY) - 4} r={4} fill={event.color} />
                {labelsFit && <text x={event.left + 12} y={event.y} className="chart-event-label">{event.type}</text>}
              </g>
            ))}

            <g role="group" aria-label="Días de la carga interna: flechas para moverse, Intro para abrir la sesión">
            {points.map((p, i) => (
               <rect key={`interact-${i}`} x={padding.left + i * dx} y={padding.top} width={dx} height={plotHeight} fill="transparent"
                  ref={(element) => { dayRefs.current[i] = element; }}
                  className="chart-day-hit"
                  role="button"
                  tabIndex={i === rovingIndex ? 0 : -1}
                  aria-label={dayDescription(p, metric)}
                  aria-disabled={p.records?.length ? undefined : 'true'}
                  onMouseMove={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onFocus={(event) => { setActiveIndex(i); setFocusedIndex(event.currentTarget.matches(':focus-visible') ? i : null); setHoveredIndex(null); }}
                  onBlur={() => setFocusedIndex(null)}
                  onKeyDown={(event) => onDayKeyDown(event, i)}
                  onClick={() => openDay(p)}
                  style={{ cursor: p.records?.length ? 'pointer' : 'default' }}
               />
            ))}
            </g>

            {points.map((p, i) => showsDateLabel(i, points.length, dx) ? (
               <text key={`x-${i}`} x={p.x} y={height - 8} textAnchor="middle" className="chart-axis-label">{Number(p.date.slice(-2))}</text>
            ) : null)}
          </svg>
          )}
        </div>

        {hoveredDay && (hoveredDay.records?.length > 0 || byKeyboard) && (
          <div className="chart-tooltip" aria-hidden="true" style={{ left: tooltipLeft(hoveredDay.x, scrollRef.current, frameWidth, tooltipWidth), width: tooltipWidth }}>
            <b className="chart-tooltip-date">{dayDate(hoveredDay.date)}</b>
            {hoveredDay.records.map((r, i) => (
              <div key={i} style={{ marginBottom: i < hoveredDay.records.length - 1 ? 8 : 0 }}>
                <strong className="chart-tooltip-type"><Swatch color={sessionChartColor(r.type)} />{r.type || 'Entrenamiento'}</strong>
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--nav-ink-t60)' }}>{r.distance ? `${format(r.distance)} km · ` : ''}{r.minutes ? `${format(r.minutes)} min` : ''}</span>
              </div>
            ))}
            {!hoveredDay.records?.length && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--nav-ink-t60)' }}>Sin sesión registrada</span>}
            {hoveredDay.barValue > 0 && <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--nav-bg-t90)', fontSize: 'var(--text-xs)', color: 'var(--nav-ink)' }}>
              {metric.key === 'rpe' ? <>RPE: <b>{format(hoveredDay.rpe)}</b> · FC media: <b>{hoveredDay.averageHr ? `${format(Math.round(hoveredDay.averageHr))} ppm` : '—'}</b></> : <>WT: <b>{format(Math.round(hoveredDay.wellbeingTotal))}</b> · HRV: <b>{hoveredDay.hrv ? format(Math.round(hoveredDay.hrv)) : '—'}</b> · FCR: <b>{hoveredDay.restingHr ? format(Math.round(hoveredDay.restingHr)) : '—'}</b></>}
            </div>}
            {hoveredDay.records?.length > 0 && <div className="with-icon" style={{ marginTop: 8, color: 'var(--nav-ink)', fontSize: 'var(--text-xs)', fontWeight: 500 }}>{byKeyboard ? 'Intro' : 'Clic'} para ver detalles <Icon icon={ArrowUpRight} size={12} /></div>}
          </div>
        )}
      </div>
      <div className="chart-legend">
        {legend.map(({ color, names }) => <span key={color}><Swatch color={color} />{names.join(' · ')}</span>)}
        {hrvPath && <span><i style={{ background: 'var(--ink)', borderRadius: '50%' }} />HRV</span>}
        {fcrPath && <span><i style={{ background: 'var(--ink-soft)', borderRadius: '50%' }} />FCR</span>}
      </div>
    </section>
  );
}

const EXTERNAL_DESCRIPTION = 'Evolución superpuesta para ver eficiencia (divergencia entre volumen y tiempo)';

export function ExternalLoadChart({ data }) {
  // Sin sesiones en el periodo no se dibuja: los primeros días solo arrastrarían las de antes.
  const hasSessions = data.some((day) => day.records?.some((record) => !record.isRest));
  if (!hasSessions || !data.some((day) => day.rollingDistance || day.rollingMinutes)) return <EmptyChart title="Carga externa acumulada" description={EXTERNAL_DESCRIPTION} />;
  return <ExternalLoadPlot data={data} />;
}

/** Lo que dice la burbuja de un día de la carga externa, en una frase: su nombre accesible (R5). */
function rollingDescription(day) {
  return `${dayDate(day.date)}, últimos 7 días: ${format(day.rollingDistance || 0)} km y ${format(day.rollingMinutes || 0)} min`;
}

function ExternalLoadPlot({ data }) {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  // Teclado (R5), como la carga interna (5.3c): los días son un grupo con un solo punto de entrada que
  // empieza en el último día; las flechas, Inicio y Fin mueven por días y desplazan el marco, y la burbuja
  // sale también con el foco. Cada día se nombra con lo que dice la burbuja.
  const [activeIndex, setActiveIndex] = useState(data.length - 1);
  const [focusedIndex, setFocusedIndex] = useState(null);
  const [, setScrollTick] = useState(0);
  const dayRefs = useRef([]);
  const rovingIndex = Math.min(activeIndex, data.length - 1);
  const padding = { top: 30, right: 38, bottom: 28, left: 34 };
  const { scrollRef, frameWidth, width } = useChartFrame(padding.left + padding.right + data.length * MIN_DAY_STEP);
  const height = CHART_HEIGHT;
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const plotBottom = padding.top + plotHeight;

  const dx = plotWidth / Math.max(1, data.length - 1);
  const dotRadius = Math.min(4, Math.max(2.5, dx * 0.3));

  // Use dynamic max for normalization to overlap lines
  const maxKm = Math.max(1, ...data.map(d => d.rollingDistance || 0));
  const maxMin = Math.max(1, ...data.map(d => d.rollingMinutes || 0));

  const points = data.map((d, i) => {
    const x = padding.left + i * dx;
    // Overlap them in the same area, scaling relative to their own maximums
    const yKm = plotBottom - ((d.rollingDistance || 0) / maxKm) * plotHeight;
    const yMin = plotBottom - ((d.rollingMinutes || 0) / maxMin) * plotHeight;
    return { ...d, x, yKm, yMin };
  });

  const kmPath = points.map((p, i) => `${i===0?'M':'L'} ${p.x} ${p.yKm}`).join(' ');
  const kmAreaPath = points.length ? `${kmPath} L ${points.at(-1).x} ${plotBottom} L ${points[0].x} ${plotBottom} Z` : '';
  const minPath = points.map((p, i) => `${i===0?'M':'L'} ${p.x} ${p.yMin}`).join(' ');

  const onDayKeyDown = (event, i) => {
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: points.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = Math.min(points.length - 1, Math.max(0, next));
    setActiveIndex(target);
    dayRefs.current[target]?.focus();
  };

  // La burbuja sigue al ratón y, si no hay ratón encima, al día con el foco de teclado.
  const shownIndex = hoveredIndex ?? focusedIndex;
  const hoveredDay = shownIndex === null ? null : points[shownIndex];
  const tooltipWidth = 150;

  return (
    <section className="panel chart-card external-load-chart">
      <PanelHeading title="Carga externa acumulada" description={EXTERNAL_DESCRIPTION} />
      <div className="chart-frame">
        {/* Sin región enfocable propia (R5): las flechas en los días ya desplazan el marco, como en la carga interna. */}
        <div className="chart-scroll" ref={scrollRef} onScroll={() => { setHoveredIndex(null); setScrollTick((tick) => tick + 1); }}>
          {frameWidth > 0 && (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="line-chart">
             <defs>
               <linearGradient id="kmGradient" x1="0" y1="0" x2="0" y2="1">
                 <stop offset="0%" stopColor="var(--ink)" stopOpacity="0.25" />
                 <stop offset="100%" stopColor="var(--ink)" stopOpacity="0" />
               </linearGradient>
             </defs>
             {[0, 0.25, 0.5, 0.75, 1].map(pct => {
               const y = padding.top + plotHeight * pct;
               return <g key={pct}>
                 <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} className="chart-gridline" />
                 <text x={padding.left - 6} y={y} dominantBaseline="middle" textAnchor="end" className="chart-y-label chart-y-label-strong">{Math.round(maxKm - pct * maxKm)}</text>
                 <text x={width - padding.right + 6} y={y} dominantBaseline="middle" textAnchor="start" className="chart-y-label">{Math.round(maxMin - pct * maxMin)}</text>
               </g>
             })}

             {/* Unidad de cada eje encima de su escala: km a la izquierda, minutos a la derecha. */}
             <text x={padding.left - 6} y={padding.top - 18} textAnchor="end" className="chart-y-label chart-y-label-strong chart-axis-unit">km</text>
             <text x={width - padding.right + 6} y={padding.top - 18} textAnchor="start" className="chart-y-label chart-axis-unit">min</text>

             {kmAreaPath && <path d={kmAreaPath} fill="url(#kmGradient)" />}

             <path d={kmPath} fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
             <path d={minPath} fill="none" stroke="var(--ink-soft)" strokeWidth="2.5" strokeDasharray="6 6" strokeLinecap="round" strokeLinejoin="round" />

             {points.map((p, i) => <circle key={`km-${i}`} cx={p.x} cy={p.yKm} r={dotRadius} fill="var(--ink)" stroke="var(--surface)" strokeWidth="1.5" />)}

             <g role="group" aria-label="Días de la carga externa acumulada: flechas para moverse">
             {points.map((p, i) => (
               <rect key={`interact-${i}`} x={Math.max(0, p.x - dx/2)} y={padding.top} width={dx} height={plotHeight} fill="transparent"
                  ref={(element) => { dayRefs.current[i] = element; }}
                  className="chart-day-hit"
                  role="img"
                  tabIndex={i === rovingIndex ? 0 : -1}
                  aria-label={rollingDescription(p)}
                  onMouseMove={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onFocus={(event) => {
                    // Con el ratón (clic, sin :focus-visible) la burbuja sigue al ratón; solo el teclado la mueve (R5).
                    const byKeyboard = event.currentTarget.matches(':focus-visible');
                    setActiveIndex(i);
                    setFocusedIndex(byKeyboard ? i : null);
                    if (byKeyboard) setHoveredIndex(null);
                  }}
                  onBlur={() => setFocusedIndex(null)}
                  onKeyDown={(event) => onDayKeyDown(event, i)}
               />
             ))}
             </g>

             {points.map((p, i) => showsDateLabel(i, points.length, dx) ? (
               <text key={`x-${i}`} x={p.x} y={height - 8} textAnchor="middle" className="chart-axis-label">{Number(p.date.slice(-2))}</text>
            ) : null)}
          </svg>
          )}
        </div>

        {hoveredDay && (
          <div className="chart-tooltip" aria-hidden="true" style={{ left: tooltipLeft(hoveredDay.x, scrollRef.current, frameWidth, tooltipWidth), width: tooltipWidth }}>
            <b className="chart-tooltip-date">{dayDate(hoveredDay.date)} · últimos 7 días</b>
            <div style={{ marginBottom: 4 }}><strong>{format(hoveredDay.rollingDistance)}</strong> km</div>
            <div><strong>{format(hoveredDay.rollingMinutes)}</strong> min</div>
          </div>
        )}
      </div>
      <div className="chart-legend">
        <span style={{ display: 'flex', alignItems: 'center' }}>
          <i style={{ background: 'linear-gradient(to bottom, color-mix(in oklab, var(--ink) 50%, transparent), transparent)', borderTop: '3px solid var(--ink)', height: 8, width: 12, marginRight: 6, display: 'inline-block', borderRadius: 0 }} />
          Kilómetros (máx. {format(Math.round(maxKm))})
        </span>
        <span style={{ display: 'flex', alignItems: 'center' }}>
          <i style={{ borderBottom: '2.5px dashed var(--ink-soft)', height: 0, width: 14, marginRight: 6, display: 'inline-block', borderRadius: 0, background: 'transparent' }} />
          Minutos (máx. {format(Math.round(maxMin))})
        </span>
      </div>
    </section>
  );
}
