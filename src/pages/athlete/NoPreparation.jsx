import { ArrowRight, CalendarRange, Check } from 'lucide-react';
import Icon from '../../components/ui/Icon.jsx';

/**
 * Inicio y Diario de un atleta o entrenador sin preparación activa.
 * El entrenador puede, además, crear su propia preparación (`onSelfPrepare`).
 * Un atleta solo puede tener un entrenador: si ya ha enviado una solicitud,
 * se muestra como pendiente en lugar de invitarle a buscar otro.
 */
export default function NoPreparation({ requestCoach, onFindCoach, onSelfPrepare = null }) {
  if (requestCoach) {
    return <div className="content">
      <div className="page-heading"><h1>Esperando a {requestCoach}</h1></div>
      <section className="empty-card" aria-label="Solicitud pendiente">
        <div className="empty-graphic"><Icon icon={Check} size={24} /></div>
        <div className="eyebrow">SOLICITUD PENDIENTE</div>
        <p>Cuando acepte tu solicitud, aquí verás tu calendario de entrenamiento y podrás registrar tus sesiones.</p>
        <button className="text-button with-icon" onClick={onFindCoach}>Ver la solicitud enviada <Icon icon={ArrowRight} /></button>
      </section>
    </div>;
  }

  return <div className="content">
    <div className="page-heading"><h1>Empieza una preparación</h1></div>
    <section className="empty-card" aria-label="Sin preparación">
      <div className="empty-graphic"><Icon icon={CalendarRange} size={24} /></div>
      <div className="eyebrow">SIN PREPARACIÓN</div>
      <p>{onSelfPrepare
        ? 'Como entrenador puedes planificarte tú mismo o pedir una preparación a otro entrenador.'
        : 'Encuentra un entrenador y define un objetivo para organizar tu calendario de entrenamiento.'}</p>
      {onSelfPrepare && <button className="button primary large with-icon" onClick={onSelfPrepare}>Crear mi propia preparación <Icon icon={ArrowRight} /></button>}
      <button className={`button ${onSelfPrepare ? 'secondary' : 'primary'} large with-icon`} onClick={onFindCoach}>Buscar entrenador <Icon icon={ArrowRight} /></button>
    </section>
  </div>;
}
