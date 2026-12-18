import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import Icon from './Icon.jsx';

// Tiempo mínimo que queda al reanudar, para que el aviso no se vaya en cuanto se sale de él.
const MIN_REMAINING = 2000;

/** Primer destino enfocable de la página cuando quien llama no da uno: su h1. */
function pageHeading() {
  const heading = document.querySelector('.main-area h1');
  if (heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  return heading;
}

/**
 * Aviso breve de confirmación (p. ej. "Guardado"). Desaparece solo tras unos segundos.
 * Con `action` muestra además un botón (p. ej. "Deshacer") y dura 10 s (5.3e; WCAG 2.2.1).
 * El tiempo se para mientras el aviso tiene el foco o el ratón encima, y se reanuda al salir.
 * Si se va con el foco dentro (Deshacer, cerrar u otro aviso que lo sustituye), el foco pasa a
 * `returnFocus()` (o al h1 de la página), nunca a `body`; quien llama puede moverlo después.
 */
export default function Toast({ message, onDone, action = null, duration, returnFocus }) {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const returnFocusRef = useRef(returnFocus);
  returnFocusRef.current = returnFocus;
  const boxRef = useRef(null);
  const hadFocus = useRef(false);
  const remaining = useRef(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const timeout = duration ?? (action ? 10000 : 2800);
  const paused = hovered || focused;

  // Cada aviso nuevo empieza con el tiempo completo (va antes que el temporizador: mismo orden de efectos).
  useEffect(() => { remaining.current = timeout; }, [message, timeout]);
  useEffect(() => {
    if (!message || paused) return undefined;
    const start = Date.now();
    const timer = setTimeout(() => onDoneRef.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(MIN_REMAINING, remaining.current - (Date.now() - start));
    };
  }, [message, timeout, paused]);

  // Al irse el aviso (o desmontarse): si tenía el foco y este ha caído en body, a un sitio lógico.
  const restoreFocus = useRef(() => {
    if (!hadFocus.current) return;
    hadFocus.current = false;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    (returnFocusRef.current?.() || pageHeading())?.focus();
  }).current;
  useEffect(() => {
    if (message) return;
    setHovered(false);
    setFocused(false);
    restoreFocus();
  }, [message, restoreFocus]);
  useEffect(() => restoreFocus, [restoreFocus]);

  if (!message) return null;
  const onBlur = (event) => {
    if (boxRef.current?.contains(event.relatedTarget)) return;
    setFocused(false);
    // Sin destino puede ser un clic fuera o que el aviso se está quitando: solo en el primer caso
    // sigue en la página después y el foco ya no es suyo.
    if (event.relatedTarget) hadFocus.current = false;
    else requestAnimationFrame(() => { if (boxRef.current?.isConnected) hadFocus.current = false; });
  };
  return <div ref={boxRef} className="toast" role="status" aria-live="polite"
    onFocus={() => { hadFocus.current = true; setFocused(true); }} onBlur={onBlur}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
    <span className="toast-icon" aria-hidden="true"><Icon icon={Check} size={14} /></span>
    <span>{message}</span>
    {action && <button type="button" className="toast-action" onClick={() => { action.onClick(); onDoneRef.current(); }}>{action.label}</button>}
    <button type="button" className="toast-close" onClick={() => onDoneRef.current()} aria-label="Cerrar aviso"><Icon icon={X} /></button>
  </div>;
}
