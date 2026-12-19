import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { glossary, glossaryKeyFor } from '../../domain/glossary.js';

/**
 * Icono ⓘ con una explicación breve. Se abre al pasar el ratón, con el foco o al pulsarlo
 * (en móvil). Usa posición fija para que no lo recorten tablas ni modales con scroll, y sigue al botón
 * cuando la página o un contenedor se desplazan.
 */
export default function InfoTip({ term, text, label }) {
  const entry = glossary[term];
  const content = text || entry?.text;
  const title = entry?.term || term;
  const [position, setPosition] = useState(null);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const bubbleRef = useRef(null);
  // Alto real de la burbuja (R5): se mide al abrirla; hasta entonces, una estimación.
  const bubbleHeight = useRef(140);
  // Pulsación en curso: si la burbuja ya estaba abierta al empezarla (null con teclado).
  const pressedOpen = useRef(null);
  const id = useId();

  /** Posición de la burbuja junto al botón; null si el botón ya no se ve (ventana o contenedor con scroll). */
  const place = () => {
    const button = buttonRef.current;
    const rect = button?.getBoundingClientRect();
    if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) return null;
    for (let node = button.parentElement; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      const box = node.getBoundingClientRect();
      if (rect.bottom < box.top || rect.top > box.bottom || rect.right < box.left || rect.left > box.right) return null;
    }
    const width = Math.min(260, window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 12);
    // Debajo si cabe; si no, encima si cabe; si no cabe en ninguno, del lado con más sitio y sin salirse
    // de la ventana (8 px de margen).
    const height = bubbleHeight.current;
    const spaceBelow = window.innerHeight - rect.bottom - 8 - 8;
    const spaceAbove = rect.top - 8 - 8;
    const below = height <= spaceBelow || (height > spaceAbove && spaceBelow >= spaceAbove);
    if (below) return { left, width, top: Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - height - 8)) };
    return { left, width, bottom: Math.max(8, Math.min(window.innerHeight - rect.top + 8, window.innerHeight - height - 8)) };
  };
  const open = () => setPosition(place());
  const close = () => setPosition(null);
  const isOpen = Boolean(position);

  // Al abrirse (y al recolocarse) se mide la burbuja; si su alto no era el supuesto, se recoloca antes de
  // pintarse, para que no se salga por abajo ni por arriba.
  useLayoutEffect(() => {
    const height = bubbleRef.current?.offsetHeight;
    if (!height || Math.abs(height - bubbleHeight.current) < 1) return;
    bubbleHeight.current = height;
    setPosition((current) => (current ? place() : current));
  });

  // Al desplazarse la página (p. ej. porque el foco del tabulador la mueve) o cambiar el tamaño, la
  // burbuja se recoloca junto al botón en vez de cerrarse (R5, K28); solo se cierra si el botón sale de
  // la ventana. Sigue cerrándose con Escape, al perder el foco, al salir el ratón y con un clic fuera.
  useEffect(() => {
    if (!isOpen) return undefined;
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setPosition((current) => (current ? place() : current)));
    };
    const outside = (event) => { if (!wrapRef.current?.contains(event.target)) close(); };
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    document.addEventListener('pointerdown', outside, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
      document.removeEventListener('pointerdown', outside, true);
    };
  }, [isOpen]);

  // Al pulsar, el foco puede abrir la burbuja antes del clic de esa misma pulsación, que la cerraba (primer
  // toque con el dedo): el clic alterna según cómo estaba al empezar (R8). Con teclado, según cómo está.
  const onPointerDown = () => { pressedOpen.current = isOpen; };
  const onClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const wasOpen = pressedOpen.current ?? isOpen;
    pressedOpen.current = null;
    if (wasOpen) close(); else open();
  };

  if (!content) return null;
  return <span ref={wrapRef} className="info-tip" onMouseEnter={open} onMouseLeave={close}>
    <button
      ref={buttonRef}
      type="button"
      className="info-tip-button"
      aria-label={label || `Qué es ${title}`}
      aria-expanded={isOpen}
      aria-describedby={position ? id : undefined}
      onFocus={open}
      onBlur={close}
      onPointerDown={onPointerDown}
      onPointerCancel={() => { pressedOpen.current = null; }}
      onClick={onClick}
      onKeyDown={(event) => { pressedOpen.current = null; if (event.key === 'Escape' && position) { event.stopPropagation(); event.nativeEvent.stopImmediatePropagation(); close(); } }}
    >i</button>
    {position && <span ref={bubbleRef} role="tooltip" id={id} className="info-tip-bubble" style={position}>
      <b>{title}</b>{content}
    </span>}
  </span>;
}

/** Etiqueta que añade el ⓘ automáticamente si contiene un término del glosario. */
export function TermLabel({ children }) {
  const key = glossaryKeyFor(children);
  if (!key || typeof children !== 'string') return <>{children}{key && <InfoTip term={key} />}</>;
  // La ⓘ no baja sola a otra línea (R4, D32 y D35): va pegada a la última palabra del rótulo.
  const cut = children.trimEnd().lastIndexOf(' ') + 1;
  return <>{children.slice(0, cut)}<span className="term-label-tail">{children.slice(cut)}<InfoTip term={key} /></span></>;
}
