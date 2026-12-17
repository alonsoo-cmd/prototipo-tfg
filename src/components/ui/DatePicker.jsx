import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import Icon from './Icon.jsx';
import { DAYS_OF_WEEK, todayKey } from '../../domain/calendar.js';

const weekDays = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Teclas de la rejilla: del día con el foco al día de destino.
const gridKeys = {
  ArrowLeft: (date) => addDays(date, -1),
  ArrowRight: (date) => addDays(date, 1),
  ArrowUp: (date) => addDays(date, -7),
  ArrowDown: (date) => addDays(date, 7),
  Home: (date) => addDays(date, -weekdayIndex(date)),
  End: (date) => addDays(date, 6 - weekdayIndex(date)),
  PageUp: (date, shift) => addMonths(date, shift ? -12 : -1),
  PageDown: (date, shift) => addMonths(date, shift ? 12 : 1),
};

/**
 * Selector de fecha con el patrón «Date Picker Dialog» de WAI-ARIA: al abrir, el foco va al día elegido
 * (o a hoy); flechas, Inicio/Fin y RePág/AvPág (con Mayús, un año) mueven el día; Enter o Espacio eligen;
 * Escape cierra sin cambiar; Tab se queda dentro, y al cerrar el foco vuelve al botón.
 * `min` y `max` (ISO «AAAA-MM-DD», opcionales) limitan las fechas que se pueden elegir.
 */
export default function DatePicker({ value = '', onChange, name, min = '', max = '', allowClear = false, placeholder = 'Elige una fecha', ariaLabel = 'Elegir fecha' }) {
  const rootRef = useRef(null);
  const popoverRef = useRef(null);
  const triggerRef = useRef(null);
  const focusDayRef = useRef(false);
  const monthId = useId();
  const [open, setOpen] = useState(false);
  const [popoverPosition, setPopoverPosition] = useState({ left: 12, top: 12, width: 286 });
  // Día con el foco (el único de la rejilla en el tabulador); su mes es el que se ve.
  const [focusedDate, setFocusedDate] = useState(() => parseDate(value || todayKey()));
  const selectedDate = parseDate(value);
  const today = parseDate(todayKey());

  const isOutOfRange = (date) => Boolean((min && toIsoDate(date) < min) || (max && toIsoDate(date) > max));
  const clampToRange = (date) => {
    if (min && toIsoDate(date) < min) return parseDate(min);
    if (max && toIsoDate(date) > max) return parseDate(max);
    return date;
  };

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  useLayoutEffect(() => {
    if (!open) return undefined;
    // Sigue al botón si algo se desplaza; solo se cierra si el botón sale de la ventana.
    const place = () => {
      const bounds = triggerRef.current.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > window.innerHeight) { close(); return; }
      // Por debajo de 760 px, 304 px: cada día del calendario cabe en 40 × 40 sin pisar al vecino (2.4).
      const preferredWidth = window.matchMedia('(max-width: 760px)').matches ? 304 : 286;
      const width = Math.min(preferredWidth, window.innerWidth - 24);
      const height = popoverRef.current.offsetHeight;
      const left = Math.max(12, Math.min(bounds.left, window.innerWidth - width - 12));
      const roomBelow = window.innerHeight - bounds.bottom - 8;
      const roomAbove = bounds.top - 8;
      const openAbove = roomBelow < height && roomAbove > roomBelow;
      const top = openAbove
        ? Math.max(12, bounds.top - height - 8)
        : Math.max(12, Math.min(bounds.bottom + 8, window.innerHeight - height - 12));
      setPopoverPosition({ left, top, width });
    };
    const onScroll = (event) => { if (!popoverRef.current?.contains(event.target)) place(); };
    const closeOnOutside = (event) => {
      if (!rootRef.current?.contains(event.target) && !popoverRef.current?.contains(event.target)) setOpen(false);
    };
    // En captura y sin propagar: Escape cierra solo el calendario, no el modal que lo contiene.
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    };
    place();
    document.addEventListener('mousedown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape, true);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  // Al abrir y al moverse con el teclado, el foco va al día; con los botones de mes se queda en el botón.
  useEffect(() => {
    if (!open || !focusDayRef.current) return;
    focusDayRef.current = false;
    popoverRef.current?.querySelector('.date-picker-day[tabindex="0"]')?.focus();
  }, [open, focusedDate]);

  const toggle = () => {
    if (open) { close(); return; }
    focusDayRef.current = true;
    setFocusedDate(clampToRange(selectedDate || today));
    setOpen(true);
  };
  const choose = (nextValue) => {
    onChange?.(nextValue);
    close();
  };
  const onGridKeyDown = (event) => {
    // Enter mantenido pulsado al abrir: no elige el día sin querer.
    if (event.key === 'Enter' && event.repeat) event.preventDefault();
    const move = gridKeys[event.key];
    if (!move || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    focusDayRef.current = true;
    setFocusedDate((current) => clampToRange(move(current, event.shiftKey)));
  };
  // El tabulador da la vuelta dentro del calendario. Sin propagar: la retención de ModalShell no interviene.
  const trapFocus = (event) => {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    event.stopPropagation();
    const items = [...popoverRef.current.querySelectorAll('button:not([disabled])')].filter((button) => button.tabIndex >= 0);
    const index = items.indexOf(document.activeElement);
    const next = event.shiftKey ? (index <= 0 ? items.length - 1 : index - 1) : (index + 1) % items.length;
    items[next].focus();
  };

  const weeks = buildCalendarWeeks(focusedDate);
  const monthLabel = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(focusedDate);
  const monthButton = (offset, label, icon) => {
    const edge = new Date(focusedDate.getFullYear(), focusedDate.getMonth() + (offset < 0 ? 0 : 1), offset < 0 ? 0 : 1);
    const blocked = isOutOfRange(edge);
    // aria-disabled y no disabled: al llegar al límite, el botón no pierde el foco.
    return <button type="button" className="date-picker-month-arrow" onClick={() => !blocked && setFocusedDate(clampToRange(addMonths(focusedDate, offset)))} aria-label={label} aria-disabled={blocked || undefined}><Icon icon={icon} /></button>;
  };

  return <div className="date-picker" ref={rootRef}>
    {name && <input type="hidden" name={name} value={value} />}
    <button ref={triggerRef} type="button" className={`date-picker-trigger ${open ? 'is-open' : ''}`} onClick={toggle} aria-label={selectedDate ? `${ariaLabel}: ${formatFullDate(selectedDate)}` : ariaLabel} aria-haspopup="dialog" aria-expanded={open}>
      <Icon icon={CalendarDays} className="date-picker-icon" />
      <span className={value ? '' : 'date-picker-placeholder'}>{selectedDate ? formatSelectedDate(selectedDate) : placeholder}</span>
      <Icon icon={ChevronDown} className="date-picker-chevron" />
    </button>
    {/* Dentro de un modal se pinta en su caja: lo que queda fuera de un aria-modal no existe para un lector de pantalla. */}
    {open && createPortal(<div ref={popoverRef} className="date-picker-popover" style={popoverPosition} role="dialog" aria-modal="true" aria-label={ariaLabel} tabIndex={-1} onKeyDown={trapFocus}>
      <div className="date-picker-header">
        {monthButton(-1, 'Mes anterior', ChevronLeft)}
        <strong id={monthId} aria-live="polite">{monthLabel}</strong>
        {monthButton(1, 'Mes siguiente', ChevronRight)}
      </div>
      <div className="date-picker-grid" role="grid" aria-labelledby={monthId} onKeyDown={onGridKeyDown}>
        <div className="date-picker-row" role="row">
          {weekDays.map((day, index) => <span className="date-picker-weekday" role="columnheader" aria-label={DAYS_OF_WEEK[index]} key={DAYS_OF_WEEK[index]}>{day}</span>)}
        </div>
        {weeks.map((week) => <div className="date-picker-row" role="row" key={toIsoDate(week[0])}>{week.map((date) => {
          const sameMonth = date.getMonth() === focusedDate.getMonth();
          const isSelected = Boolean(selectedDate && sameDate(date, selectedDate));
          const isToday = sameDate(date, today);
          return <button type="button" role="gridcell" key={toIsoDate(date)} onClick={() => choose(toIsoDate(date))} disabled={isOutOfRange(date)} tabIndex={sameDate(date, focusedDate) ? 0 : -1} className={`date-picker-day ${sameMonth ? '' : 'outside-month'} ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}`} aria-selected={isSelected} aria-current={isToday ? 'date' : undefined} aria-label={formatFullDate(date)}>{date.getDate()}</button>;
        })}</div>)}
      </div>
      <div className="date-picker-footer">
        {allowClear && <button type="button" onClick={() => choose('')}>Limpiar</button>}
        <button type="button" className="date-picker-today" disabled={isOutOfRange(today)} onClick={() => choose(todayKey())}>Hoy</button>
      </div>
    </div>, rootRef.current?.closest('[aria-modal="true"]') || document.body)}
  </div>;
}

function parseDate(value) {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Mismo día de otro mes, o el último si ese mes es más corto (31 oct → 30 nov). */
function addMonths(date, months) {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();
  return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), lastDay));
}

/** 0 = lunes. */
function weekdayIndex(date) {
  return (date.getDay() + 6) % 7;
}

/** Las seis semanas, de lunes a domingo, que cubren el mes de `date`. */
function buildCalendarWeeks(date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const monday = addDays(first, -weekdayIndex(first));
  return Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (_, day) => addDays(monday, week * 7 + day)));
}

function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function sameDate(left, right) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

function formatSelectedDate(date) {
  return new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

/** «viernes, 6 de noviembre de 2026», para los lectores de pantalla. */
function formatFullDate(date) {
  return new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}
