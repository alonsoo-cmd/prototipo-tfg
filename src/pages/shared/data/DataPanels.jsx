import { formatNumber } from './dataStats.js';
import InfoTip from '../../../components/ui/InfoTip.jsx';
import HrPercent from '../../../components/ui/HrPercent.jsx';

export function PanelHeading({ title, description }) {
  return <div className="panel-title data-panel-title"><div><h2>{title}</h2><p>{description}</p></div></div>;
}

export function SummaryTable({ rows, firstColumn, fcMax = 200 }) {
  const totalKm = rows.reduce((s, r) => s + (r.kilometers || 0), 0);
  const totalMin = rows.reduce((s, r) => s + (r.minutes || 0), 0);
  const hrRows = rows.filter((r) => r.averageHr);
  const overallHr = hrRows.length ? hrRows.reduce((s, r) => s + r.averageHr, 0) / hrRows.length : null;

  // Media de los días con WT registrado (la escala empieza en 5: un 0 es «sin dato»).
  const wtRows = rows.filter((r) => r.wellbeingTotal > 0);
  const overallWt = wtRows.length ? wtRows.reduce((s, r) => s + r.wellbeingTotal, 0) / wtRows.length : null;

  return (
    <div className="table-scroll">
      <table className="analytics-table summary-analytics-table">
        <thead><tr><th>{firstColumn}</th><th>Kilómetros</th><th>Minutos</th><th>% FC máx <InfoTip term="fcMaxPercent" /></th><th>WT medio <InfoTip term="wt" /></th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td>{row.label}</td>
              <td><span className="num">{formatNumber(row.kilometers, 1)}</span> km</td>
              <td><span className="num">{row.minutes}</span> min</td>
              <td><HrPercent averageHr={row.averageHr} fcMax={fcMax} /></td>
              <td>{row.wellbeingTotal === null ? '—' : <><span className="num">{formatNumber(row.wellbeingTotal, 1)}</span> / 50</>}</td>
            </tr>
          ))}
          {!rows.length && <EmptyRow columns={5} />}
          {rows.length > 0 && (
            <tr className="summary-consolidated-row">
              <td><b>Total acumulado</b></td>
              <td><b><span className="num">{formatNumber(totalKm, 1)}</span> km</b></td>
              <td><b><span className="num">{totalMin}</span> min</b></td>
              <td><HrPercent averageHr={overallHr} fcMax={fcMax} /></td>
              <td>{overallWt === null ? '—' : <><b><span className="num">{formatNumber(overallWt, 1)}</span></b> / 50</>}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function EmptyRow({ columns }) {
  return <tr><td className="empty-table-cell" colSpan={columns}>No hay sesiones en este periodo y fase.</td></tr>;
}
