import { TermLabel } from './InfoTip.jsx';

/** Dato con rótulo. `hero`: la cifra protagonista del bloque (4.7b): `value` es solo la cifra (en mono) y `unit` va aparte. */
export default function Metric({ label, value, unit, hero = false }) {
  return <div className={`metric${hero ? ' is-hero' : ''}`}>
    <small><TermLabel>{label}</TermLabel></small>
    {hero ? <b><span className="num">{value}</span>{unit && <> <span className="unit">{unit}</span></>}</b> : <b>{value}</b>}
  </div>;
}
