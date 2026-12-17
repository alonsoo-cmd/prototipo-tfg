import { PanelHeading } from './DataPanels.jsx';
import { EmptyChart, ExternalLoadChart, InternalLoadChart, sessionChartColor } from './LoadCharts.jsx';
import { intensityColor } from '../../../domain/intensity.js';

export function ChartsSection({ role, weeklyRows, typeBreakdown, zoneTotals, denseTrend, rollingLoad, onSession }) {
  return (
    <div className="data-section charts-section">
      <div className="chart-grid">
        <InternalLoadChart data={denseTrend} role={role} onSession={onSession} />
      </div>
      <div className="chart-grid two-charts">
        <TypeBreakdown data={typeBreakdown} />
        <ZoneBreakdown totals={zoneTotals} />
      </div>
      <div className="chart-grid">
        <ExternalLoadChart data={rollingLoad} />
      </div>
    </div>
  );
}

function TypeBreakdown({ data }) {
  return (
    <section className="panel chart-card">
      <PanelHeading title="Tipos de entrenamiento" description="Porcentaje de sesiones en el periodo seleccionado" />
      <div className="type-breakdown">
        {data.map((item) => (
          <div className="type-row" key={item.name}>
            <div className="type-row-label"><span><i style={{ background: sessionChartColor(item.name) }} />{item.name}</span><b>{item.count} {item.count === 1 ? 'entrenamiento' : 'entrenamientos'} · {item.percent}%</b></div>
            <div className="type-track"><span style={{ width: `${item.percent}%`, background: sessionChartColor(item.name) }} /></div>
          </div>
        ))}
        {!data.length && <p className="empty-chart">No hay sesiones para mostrar.</p>}
      </div>
    </section>
  );
}

function ZoneBreakdown({ totals }) {
  // Escala de intensidad (verde → rojo), la misma que la del % de la FC máxima.
  const colors = [0.1, 0.35, 0.65, 0.9].map((position) => intensityColor(position, 'solid'));
  const labels = ['Zona 1 · Suave', 'Zona 2 · Aeróbica', 'Zona 3 · Umbral', 'Zona 4 · Alta intensidad'];
  const grandTotal = totals.reduce((sum, value) => sum + value, 0);
  const title = 'Tiempo en zonas de entrenamiento';
  const description = 'Distribución estimada a partir del tipo de sesión';
  if (!grandTotal) return <EmptyChart title={title} description={description} />;
  return (
    <section className="panel chart-card">
      <PanelHeading title={title} description={description} />
      <div className="zone-stack" aria-label="Distribución de tiempo por zonas">
        {totals.map((value, index) => <span key={index} style={{ width: `${value / grandTotal * 100}%`, background: colors[index] }} title={`${labels[index]}: ${value} min`} />)}
      </div>
      <div className="zone-legend-head"><span /><span>Tiempo</span><span>Tiempo %</span></div>
      <div className="zone-legend">
        {totals.map((value, index) => {
          const percentage = Math.round((value / grandTotal) * 100);
          return (
            <div key={labels[index]}>
              <span><i style={{ background: colors[index] }} />{labels[index]}</span>
              <b>{value} min</b>
              <strong>{percentage}%</strong>
            </div>
          );
        })}
      </div>
    </section>
  );
}
