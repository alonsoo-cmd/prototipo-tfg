import { showsDistance } from '../../domain/workoutTemplate.js';
import { format } from '../../utils/format.js';

/**
 * «min · km» de una plantilla con solo la cifra en .num (4.8).
 * Sin km en los tipos sin distancia y sin «0 min»; si no queda nada (Descanso), no pinta nada.
 */
export default function TemplateMetrics({ template, as: Tag = 'span', ...props }) {
  const parts = [];
  if (Number(template.mins) > 0) parts.push(<><span className="num">{format(template.mins)}</span> min</>);
  if (showsDistance(template)) parts.push(<><span className="num">{format(template.km)}</span> km</>);
  if (!parts.length) return null;
  return <Tag {...props}>{parts.map((part, index) => <span key={index}>{index > 0 && ' · '}{part}</span>)}</Tag>;
}

/** ¿Tiene la plantilla alguna cifra que mostrar? */
export function hasTemplateMetrics(template) {
  return Number(template.mins) > 0 || showsDistance(template);
}
