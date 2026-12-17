/*
 * Icono de lucide-react con los valores comunes de la aplicación (4.5).
 *
 * Criterio para todos los iconos (lo sigue también la 4.5b en src/pages/):
 * - Importar cada icono por nombre: import { House } from 'lucide-react'. Nunca el paquete entero.
 * - Tamaño: 18 px en el menú lateral, ☰ y cerrar modal; 16 px (por defecto) junto a texto y en
 *   botones pequeños solo de icono (25-30 px: flechas de mes, bare-arrow, cerrar aviso); en
 *   insignias y texto pequeño, el tamaño de la letra (12-14 px). Solo un icono que hace de ilustración (círculo de «Solicitud enviada») es mayor.
 * - Trazo: 1.75 (por defecto); 2 a 14 px o menos, para que no se pierda.
 * - Color: siempre currentColor; el icono hereda el color del texto (el lima del menú activo
 *   también). Nada de colores propios en el icono.
 * - Accesibilidad: con texto al lado, el icono es decorativo (aria-hidden="true", lo pone este
 *   componente). Un botón con solo icono lleva aria-label en el botón. Si el icono es el único
 *   portador de significado fuera de un botón, pasa `label` y se anuncia como imagen.
 * - Alineación: el contenedor usa display: inline-flex; align-items: center; gap. La clase .icon
 *   no encoge (flex: none) y no cambia la altura de la línea.
 * - Un icono = un significado. Users es solo «Atletas»; Bell para notificaciones.
 * - Se quedan como texto: ✓ ½ ✕ de estado de una sesión y la ⓘ del glosario (InfoTip).
 * - Desplegables (<details>/<summary>, selector de fecha): un solo icono, ChevronDown, que gira
 *   180° al abrir (transform en CSS, sin transición con prefers-reduced-motion).
 * - Flecha al final de un enlace o botón, a 16 px: ArrowUpRight para abrir un detalle o modal, ArrowRight
 *   para ir a otra página y ExternalLink para enlaces externos.
 */
export default function Icon({ icon: Glyph, size = 16, strokeWidth, label, className = '', ...rest }) {
  const stroke = strokeWidth ?? (size <= 14 ? 2 : 1.75);
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' };
  return <Glyph size={size} strokeWidth={stroke} color="currentColor" focusable="false" className={`icon ${className}`.trim()} {...a11y} {...rest} />;
}
