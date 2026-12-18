import { useEffect, useRef, useState } from 'react';
import { scrollRegionProps, useHorizontalOverflow } from '../../components/ui/keyboard.js';
import { coachAthletes, peopleWithPreparation } from '../../data/coachAthletes.js';
import { createInjuryAlerts } from '../../data/injuryAlerts.js';
import { CURRENT_WEEK } from '../../domain/calendar.js';
import { attendanceMembers, attendanceStatus, memberDay, missedSessions, plannedDays } from '../../data/groupAttendance.js';
import { pendingRequest } from '../../data/preparationRequest.js';
import { formatLongDate } from '../../utils/format.js';
import { ArrowRight, CalendarRange, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react';
import Icon from '../../components/ui/Icon.jsx';

const attendanceLabels = { green: 'Completado', yellow: 'A medias', red: 'No realizado', gray: 'Pendiente' };
const attendanceGlyphs = { green: '✓', yellow: '½', red: '✕', gray: '—' };

/** «Lunes», «Lunes y Martes», «Lunes, Martes y Viernes». */
function joinDays(days) {
  return days.length < 2 ? days.join('') : `${days.slice(0, -1).join(', ')} y ${days[days.length - 1]}`;
}

export default function CoachHome({hasOwnPlan=true,go,openAthlete,openRequest,requestStatus,plans,preparations=[],ownLogs={},groupLogs={}}){
  const weeks = plans.lucia; // preparación destacada y plan del grupo
  // Cifras calculadas a partir de los datos (antes estaban escritas a mano).
  const athletes = peopleWithPreparation(preparations).filter((athlete) => !athlete.isCoach);
  const members = attendanceMembers(athletes);
  const ownPreparation = hasOwnPlan ? coachAthletes.find((athlete) => athlete.isCoach) : null; // va aparte: no es un atleta
  const preparationsInProgress = athletes.length + (ownPreparation ? 1 : 0);
  const requestPending = requestStatus === 'Pendiente';
  const featured = coachAthletes[0];
  // Molestias del propio diario del entrenador, sobre su plan (R6): las de los roles Atleta y Grupo no llegan aquí.
  const injuryAlerts = ownPreparation ? createInjuryAlerts(plans.coach, ownLogs, ownPreparation.name) : [];
  const [selectedWeek, setSelectedWeek] = useState(CURRENT_WEEK);
  // «Requiere acción» mira siempre la semana de hoy, con la misma lógica que la tabla de asistencia.
  // Solo atletas: tu propio registro («Tú (modo grupo)») no se abre como atleta.
  const missed = missedSessions(members, plans, CURRENT_WEEK, groupLogs).filter((member) => member.id !== 'yo');
  const nothingPending = !requestPending && injuryAlerts.length === 0 && missed.length === 0;
  // Al aceptar o rechazar, el botón «Revisar solicitud» desaparece: el foco pasa al título del bloque.
  const actionTitleRef = useRef(null);
  const previousStatus = useRef(requestStatus);
  useEffect(() => {
    if (previousStatus.current === 'Pendiente' && requestStatus !== 'Pendiente') actionTitleRef.current?.focus();
    previousStatus.current = requestStatus;
  }, [requestStatus]);

  return <div className="content">
    <div className="page-heading">
    <div>
    <h1>Panel de entrenador</h1>
    <p className="coach-summary">
      <span className="num">{athletes.length}</span> {athletes.length === 1 ? 'atleta' : 'atletas'}
      {preparationsInProgress !== athletes.length && <> · <span className="num">{preparationsInProgress}</span> preparaciones en curso{hasOwnPlan ? ', incluida la tuya' : ''}</>}
      {' · '}{requestPending ? <><span className="num">1</span> solicitud pendiente</> : 'sin solicitudes pendientes'}
    </p>
    </div>
    <button className="button primary" onClick={()=>go('Preparations')}>Abrir preparación</button>
    </div>

    <section className="panel coach-action-panel" aria-labelledby="coach-action-title">
      <div className="panel-title"><div><h2 id="coach-action-title" ref={actionTitleRef} tabIndex={-1}>Requiere acción</h2></div></div>
      {nothingPending && <p className="coach-action-empty">Nada pendiente esta semana.</p>}
      {requestPending && <div className="coach-action-row">
        <div className="mini-avatar pink-avatar">{pendingRequest.initials}</div>
        <div className="request-person">
          <b>{pendingRequest.name}</b>
          <small>Solicitud de preparación · {pendingRequest.distance} · {formatLongDate(pendingRequest.eventDate)}</small>
          <small className="coach-action-demo">Estado de ejemplo: {requestStatus}</small>
        </div>
        <button className="button secondary" onClick={openRequest}>Revisar solicitud</button>
      </div>}
      {injuryAlerts.length > 0 && <section className="injury-alert-panel" role="alert">
        <div className="injury-alert-heading"><Icon icon={TriangleAlert} size={20} /><div><b>Alertas de molestias</b><small>{injuryAlerts.length} zona{injuryAlerts.length === 1 ? '' : 's'} requiere{injuryAlerts.length === 1 ? '' : 'n'} atención</small></div></div>
        <div className="injury-alert-list">{injuryAlerts.map((alert) => <article className="injury-alert-item" key={alert.region}>
          <div><b>{alert.regionLabel || alert.region.replaceAll('-', ' ')}</b><span>{alert.athleteName} · semana {alert.week} · {alert.day}</span></div>
          <strong>{alert.level}/10</strong>
          <small>{alert.reasons.join(' · ')}{alert.description ? ` · ${alert.description}` : ''}</small>
        </article>)}</div>
        <button className="text-button with-icon" onClick={()=>openAthlete(ownPreparation.id)}>Revisar preparación <Icon icon={ArrowRight} /></button>
      </section>}
      {missed.map((member) => <div className="coach-action-row" key={member.id}>
        <div className="mini-avatar">{member.initials}</div>
        <div className="request-person">
          <b>{member.name}</b>
          <small>
            <span className="num">{member.days.length}</span> {member.days.length === 1 ? 'sesión no realizada' : 'sesiones no realizadas'} esta semana:{' '}
            <span className="coach-action-days"><span className="attendance-cell red inline" aria-hidden="true">✕</span> {joinDays(member.days)}</span>
          </small>
        </div>
        <button className="button secondary" onClick={()=>openAthlete(member.id)} aria-label={`Ver preparación de ${member.name}`}>Ver preparación</button>
      </div>)}
    </section>

    <section className="active-prep-card">
    <div className="active-prep-icon"><Icon icon={CalendarRange} size={20} /></div>
    <div className="active-prep-info">
    <div className="eyebrow">PREPARACIÓN ACTIVA · SEMANA {CURRENT_WEEK} DE {weeks.length}</div>
    <h2>Media Maratón Madrid</h2>
    <p>{featured.name} · Objetivo: media maratón · {featured.eventDate}</p>
    </div>
    <button className="button secondary with-icon" onClick={()=>openAthlete(featured.id)}>Ver semanas <Icon icon={ArrowRight} /></button>
    </section>
    <div className={`coach-columns${requestPending ? ' single' : ''}`}>
    <section className="panel">
    <div className="panel-title">
    <div>
    <h2>Atletas</h2>
    <p>Personas vinculadas a tus preparaciones</p>
    </div>
    <span className="count-badge">{athletes.length}</span>
    </div>
    <div className="coach-athlete-list">{athletes.map((athlete)=><button className="request-row" key={athlete.id} onClick={()=>openAthlete(athlete.id)}>
      <div className="mini-avatar">{athlete.initials}</div>
      <div className="request-person"><b>{athlete.name}</b><small>Preparación activa · {athlete.goal}{athlete.eventDate && <> · {athlete.eventDate}</>}</small></div>
      <Icon icon={ChevronRight} className="row-chevron" />
    </button>)}</div>
    {ownPreparation && <div className="coach-own-preparation">
      <h3>Tu preparación</h3>
      <div className="coach-athlete-list"><button className="request-row" onClick={()=>openAthlete(ownPreparation.id)}>
        <div className="mini-avatar">{ownPreparation.initials}</div>
        <div className="request-person"><b>{ownPreparation.name}</b><small>Preparación activa · {ownPreparation.distance} · {ownPreparation.eventDate}</small></div>
        <Icon icon={ChevronRight} className="row-chevron" />
      </button></div>
    </div>}
    </section>
    {/* Con la solicitud pendiente arriba, aquí solo queda el historial: aparece cuando ya se ha respondido. */}
    {!requestPending && <section className="panel inbox-panel">
    <div className="panel-title">
    <div>
    <h2>Solicitudes de preparación</h2>
    <p>Historial</p>
    </div>
    </div>
    <div className="request-row">
    <div className="mini-avatar pink-avatar">{pendingRequest.initials}</div>
    <div className="request-person">
    <b>{pendingRequest.name}</b>
    <small>{pendingRequest.distance} · {formatLongDate(pendingRequest.eventDate)} · {pendingRequest.location}</small>
    </div>
    <span className="request-status">{requestStatus}</span>
    </div>
    <small className="demo-caption">Estado de ejemplo: {requestStatus}</small>
    </section>}
    </div>

    <GroupAttendancePanel
      members={members}
      plans={plans}
      groupLogs={groupLogs}
      selectedWeek={selectedWeek}
      setSelectedWeek={setSelectedWeek}
      totalWeeks={weeks.length}
    />
  </div>;
}

function GroupAttendancePanel({ members, plans, groupLogs, selectedWeek, setSelectedWeek, totalWeeks = 12 }) {
  const athleteCount = members.filter((member) => member.id !== 'yo').length;
  const daysWithWorkouts = plannedDays(members, plans, selectedWeek);
  const [scrollRef, overflows] = useHorizontalOverflow(true);

  return (
    <section className="panel" style={{ marginTop: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ margin: 0 }}>Asistencia de la Semana {selectedWeek}</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--ink-soft)' }}>Tus <span className="num">{athleteCount}</span> atletas y tu propio registro en modo Grupo. Bajo cada estado, la sesión del plan de cada persona.</p>
          <p style={{ margin: '4px 0 0', color: 'var(--ink-soft)' }}>✓ Completado · ½ A medias · ✕ No realizado · — Pendiente</p>
        </div>
        {setSelectedWeek && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="button secondary"
              style={{ padding: '6px 12px', minWidth: '36px' }}
              onClick={() => setSelectedWeek((prev) => Math.max(1, prev - 1))}
              disabled={selectedWeek <= 1}
              aria-label="Semana anterior"
            >
              <Icon icon={ChevronLeft} />
            </button>
            <span style={{ fontSize: 'var(--text-base)', fontWeight: '600' }}>Semana {selectedWeek}</span>
            <button
              type="button"
              className="button secondary"
              style={{ padding: '6px 12px', minWidth: '36px' }}
              onClick={() => setSelectedWeek((prev) => Math.min(totalWeeks, prev + 1))}
              disabled={selectedWeek >= totalWeeks}
              aria-label="Semana siguiente"
            >
              <Icon icon={ChevronRight} />
            </button>
          </div>
        )}
      </div>

      <div ref={scrollRef} style={{ overflowX: 'auto', marginTop: '16px' }} {...scrollRegionProps(overflows, `Asistencia de la Semana ${selectedWeek}`)}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '760px' }}>
          <thead>
            <tr>
              <th style={{ padding: '12px 8px', borderBottom: '1px solid var(--line)', width: '120px' }}>Día</th>
              {members.map(m => <th key={m.id} style={{ padding: '12px 8px', borderBottom: '1px solid var(--line)', fontSize: 'var(--text-base)', fontWeight: '600' }}>{m.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {daysWithWorkouts.length === 0 && <tr><td colSpan={members.length + 1} style={{ padding: '16px', textAlign: 'center', color: 'var(--ink-soft)' }}>No hay entrenamientos planificados esta semana.</td></tr>}
            {daysWithWorkouts.map(day => (
              <tr key={day}>
                <td style={{ padding: '12px 8px', borderBottom: '1px solid var(--line)', fontSize: 'var(--text-lg)' }}><b>{day}</b></td>
                {members.map(m => {
                  const status = attendanceStatus(m.id, plans, selectedWeek, day, groupLogs);
                  const type = memberDay(m.id, plans, selectedWeek, day)?.type || 'Sin sesión';
                  const label = status === 'gray' && ['Descanso', 'Sin sesión'].includes(type) ? type : attendanceLabels[status];
                  return (
                    <td key={m.id} style={{ padding: '12px 8px', borderBottom: '1px solid var(--line)' }}>
                      <div className={`attendance-cell ${status}`} role="img" aria-label={`${m.name}, ${day}: ${label}`} title={label}>
                        <span aria-hidden="true">{attendanceGlyphs[status]}</span>
                      </div>
                      <small style={{ color: 'var(--ink-soft)' }}>{type}</small>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
