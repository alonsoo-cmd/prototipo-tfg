import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import Icon from './Icon.jsx';

// Tiempo mínimo que queda al reanudar, para que el aviso no se vaya en cuanto se sale de él.
const MIN_REMAINING = 2000;
const ANNOUNCER_ID = 'toast-announcer';

/**
 * Región viva de los avisos (R5, K31), montada una sola vez en el shell y siempre presente: algunos
 * lectores de pantalla no leen una región `status` que se crea a la vez que su texto. El aviso visible
 * puede así montarse donde haga falta (tras el punto de foco, 5.3e) y su texto se anuncia desde aquí.
 * Va fuera del `main` para que no la alcance el `inert` del menú móvil, y oculta a la vista.
 */
export function ToastAnnouncer() {
  return <div id={ANNOUNCER_ID} className="toast-announcer" role="status" aria-live="polite" aria-atomic="true" />;
}

/**
 * Escribe el texto en la región viva. Se vacía antes para que se lea como nuevo.
 * También para avisos en línea que no son un Toast (p. ej. «Preparación de … iniciada»).
 * `key` distingue cada aviso: dos seguidos con el mismo texto (pegar dos veces la misma semana) se
 * anuncian los dos. Por defecto es el propio texto.
 */
export function useAnnounce(message, key = message) {
  useEffect(() => {
    const region = document.getElementById(ANNOUNCER_ID);
    if (!region || !message) return undefined;
    region.textContent = '';
    const timer = setTimeout(() => { region.textContent = message; }, 100);
    return () => {
      clearTimeout(timer);
      if (region.textContent === message) region.textContent = '';
    };
  }, [message, key]);
}

let noticeSequence = 0;
/**
 * Estado de un aviso con su clave: `setNotice(texto)` crea un aviso nuevo aunque repita el texto
 * anterior, y `setNotice('')` lo quita. Da `{ text, id }`, o null sin aviso.
 */
export function useNotice() {
  const [notice, setNoticeState] = useState(null);
  const setNotice = useCallback((text) => setNoticeState(text ? { text, id: ++noticeSequence } : null), []);
  return [notice, setNotice];
}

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
 * `id` (opcional) distingue un aviso de otro con el mismo texto: se vuelve a anunciar y a contar el tiempo.
 */
export default function Toast({ message, id, onDone, action = null, duration, returnFocus }) {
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

  // Cada aviso nuevo (texto o `id` distintos) empieza con el tiempo completo (va antes que el temporizador:
  // mismo orden de efectos).
  useEffect(() => { remaining.current = timeout; }, [message, id, timeout]);
  useEffect(() => {
    if (!message || paused) return undefined;
    const start = Date.now();
    const timer = setTimeout(() => onDoneRef.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(MIN_REMAINING, remaining.current - (Date.now() - start));
    };
  }, [message, id, timeout, paused]);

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

  useAnnounce(message, id ?? message);

  if (!message) return null;
  const onBlur = (event) => {
    if (boxRef.current?.contains(event.relatedTarget)) return;
    setFocused(false);
    // Sin destino puede ser un clic fuera o que el aviso se está quitando: solo en el primer caso
    // sigue en la página después y el foco ya no es suyo.
    if (event.relatedTarget) hadFocus.current = false;
    else requestAnimationFrame(() => { if (boxRef.current?.isConnected) hadFocus.current = false; });
  };
  // Sin role="status": el texto lo anuncia la región viva común (ToastAnnouncer); esta caja es la que se ve
  // y la que lleva «Deshacer» y «Cerrar aviso» en el orden del tabulador.
  return <div ref={boxRef} className="toast"
    onFocus={() => { hadFocus.current = true; setFocused(true); }} onBlur={onBlur}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
    <span className="toast-icon" aria-hidden="true"><Icon icon={Check} size={14} /></span>
    <span>{message}</span>
    {action && <button type="button" className="toast-action" onClick={() => { action.onClick(); onDoneRef.current(); }}>{action.label}</button>}
    <button type="button" className="toast-close" onClick={() => onDoneRef.current()} aria-label="Cerrar aviso"><Icon icon={X} /></button>
  </div>;
}
