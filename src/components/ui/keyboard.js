import { useEffect, useId, useRef, useState } from 'react';

/**
 * Comportamiento del desplazamiento que pide JavaScript (scrollTo, scrollIntoView): suave, salvo con
 * movimiento reducido, que el CSS no cubre en estas llamadas (5.3d).
 */
export const scrollBehavior = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/**
 * onFocus de un contenedor que se desplaza: al llegar con el teclado a algo que solo se ve en parte, lo
 * muestra entero, con el hueco de su scroll-padding para el anillo de foco. Chrome, al tabular, no
 * desplaza lo que ya asoma y el anillo quedaba cortado (5.3d). Con el ratón no hace nada.
 */
export function revealFocused(event) {
  if (!event.target.matches(':focus-visible')) return;
  event.target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: scrollBehavior() });
}

/**
 * Pestañas con el patrón «Tabs» del APG y activación automática (5.3c): solo la pestaña elegida
 * está en el tabulador; las flechas izquierda/derecha (en bucle), Inicio y Fin mueven el foco y
 * eligen a la vez, porque cambiar de panel es inmediato (no carga nada). Todas las pestañas
 * controlan el mismo panel, que cambia de contenido y se nombra con la pestaña elegida.
 */
export function useTabs(values, selected, onSelect) {
  const baseId = useId();
  const tabs = useRef({});
  const tabId = (value) => `${baseId}-tab-${value}`;
  const panelId = `${baseId}-panel`;

  const onKeyDown = (event) => {
    const index = values.indexOf(selected);
    const last = values.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(values[next]);
    tabs.current[values[next]]?.focus();
  };

  const tabProps = (value) => ({
    ref: (element) => { tabs.current[value] = element; },
    type: 'button',
    role: 'tab',
    id: tabId(value),
    'aria-selected': value === selected,
    'aria-controls': panelId,
    tabIndex: value === selected ? 0 : -1,
    onClick: () => onSelect(value),
    onKeyDown,
  });

  const panelProps = () => ({ id: panelId, role: 'tabpanel', 'aria-labelledby': tabId(selected) });

  return { tabProps, panelProps };
}

/**
 * Cuando una tabla o un calendario no caben y se desplazan en horizontal (móvil, tableta), su marco
 * entra en el tabulador para moverlo con las flechas, con `role=region` y nombre; si cabe, no añade
 * una parada más (2.4). Uso: `<div ref={ref} {...scrollRegionProps(overflows, 'Nombre')}>`.
 */
export function useHorizontalOverflow(mounted) {
  const ref = useRef(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const update = () => setOverflows(element.scrollWidth > element.clientWidth + 1);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [mounted]);
  return [ref, overflows];
}

export function scrollRegionProps(overflows, name) {
  return overflows ? { tabIndex: 0, role: 'region', 'aria-label': `${name} (se desplaza en horizontal)` } : {};
}

/**
 * Para controles que desaparecen (o se deshabilitan) al usarlos (5.3e): `focusAfter(() => elemento)`
 * busca el destino cuando React ya ha pintado el cambio y le pasa el foco, así no cae en `body`.
 * Un título sin `tabindex` recibe `-1` (no entra en el tabulador y, por CSS, no lleva recuadro).
 */
export function useFocusAfter() {
  const [request, setRequest] = useState(null);
  useEffect(() => {
    if (!request) return;
    const target = request.find();
    if (target) {
      if (/^H[1-6]$/.test(target.tagName) && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus();
    }
    setRequest(null);
  }, [request]);
  return useRef((find) => setRequest({ find })).current;
}
