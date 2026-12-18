import { useEffect, useState } from 'react';
import { sessions } from '../data/sessions.js';
import { createSampleWorkoutTemplates } from '../data/workoutTemplates.js';
import { createInitialPlans } from '../data/trainingPlans.js';
import { initialAthleteProfile, initialCoachExperience, initialPreparations } from '../data/initialState.js';
import { CURRENT_WEEK } from '../domain/calendar.js';
import { DEFAULT_PAGE, ROLES, resolveRoute, routeHash } from '../routes/navigation.js';

const CURRENT_ATHLETE_ID = 'alex';

/**
 * Estado global de la aplicación (en memoria, salvo rol y página, que van en la dirección).
 * Agrupa los datos de dominio compartidos entre atleta y entrenador,
 * la navegación y los flujos simulados (solicitud de preparación, actividad).
 */

/**
 * Escribe #/<rol>/<página> en la dirección: con una entrada nueva del historial o, con `replace`,
 * sustituyendo la actual. Si ya es la misma no hace nada (sin entradas duplicadas ni bucles).
 * pushState y replaceState no disparan popstate ni hashchange.
 */
function writeHash(role, page, replace = false) {
  const hash = routeHash(role, page);
  if (window.location.hash === hash) return;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', hash);
}
export function useAppState() {
  // ── Dominio ──────────────────────────────────────────────
  // Diario de cada rol (R6): registros por «semana-día» (entrenamiento, bienestar y molestias). Cada rol lee y
  // escribe solo los suyos; `trainingLogs` y `setTrainingLogs` son siempre los del rol activo.
  const [logsByRole, setLogsByRole] = useState(() => Object.fromEntries(ROLES.map((name) => [name, {}])));
  // Un plan por persona (id de coachAthletes.js), independientes entre sí: el de Lucía es el de Atleta y Grupo,
  // y `coach`, el propio del entrenador («Mi preparación» y sus Inicio, Diario y Datos).
  const [plans, setPlans] = useState(createInitialPlans);
  const setPlan = (athleteId, next) => setPlans((all) => ({ ...all, [athleteId]: typeof next === 'function' ? next(all[athleteId]) : next }));
  const [preparations, setPreparations] = useState(initialPreparations);
  const [workoutTemplates, setWorkoutTemplates] = useState(createSampleWorkoutTemplates);
  const [athleteProfile, setAthleteProfile] = useState(initialAthleteProfile);
  const [coachExperience, setCoachExperience] = useState(initialCoachExperience);

  // ── Navegación ───────────────────────────────────────────
  // Rol y página salen del hash al cargar (2.5); al cargar siempre hay preparación activa.
  const [route, setRoute] = useState(() => resolveRoute(window.location.hash));
  const { role, page } = route;
  const trainingLogs = logsByRole[role];
  const setTrainingLogs = (next) => setLogsByRole((all) => ({ ...all, [role]: typeof next === 'function' ? next(all[role]) : next }));
  // Cada incremento pide a App que lleve el foco al título de la página: al navegar (menú, enlaces internos,
  // atrás/adelante, dirección editada) o cuando el control que se usó ya no puede recibirlo.
  const [focusRequest, setFocusRequest] = useState(0);
  const focusPage = () => setFocusRequest((count) => count + 1);
  const [week, setWeek] = useState(CURRENT_WEEK);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // Atleta que se abre al entrar en Preparaciones (p. ej. al pulsarlo en el panel de Atletas).
  const [focusAthleteId, setFocusAthleteId] = useState(null);

  // ── Modales globales ─────────────────────────────────────
  const [modal, setModal] = useState(null);
  const [activeSession, setActiveSession] = useState(sessions[0]);

  // ── Diario ───────────────────────────────────────────────
  const [activePlan, setActivePlan] = useState(true);

  // ── Aviso breve global (p. ej. al guardar el diario desde el detalle de sesión)
  const [toast, setToast] = useState('');

  // ── Solicitud de preparación (simulada) ──────────────────
  const [requestDate, setRequestDate] = useState('2026-12-06');
  const [requestSent, setRequestSent] = useState(false);
  // Entrenador al que se ha enviado la solicitud (un atleta solo puede tener uno).
  const [requestCoach, setRequestCoach] = useState(null);
  // true si la preparación activa se la ha creado el propio entrenador.
  const [selfPrepared, setSelfPrepared] = useState(false);
  const [requestStatus, setRequestStatus] = useState('Pendiente');

  // Toda navegación pasa por aquí: estado, dirección (entrada nueva salvo `replace`),
  // fuera modal, atleta enfocado y menú móvil, y el foco al título de la página.
  const navigate = (nextRole, nextPage, { replace = false } = {}) => {
    setRoute((current) => (current.role === nextRole && current.page === nextPage ? current : { role: nextRole, page: nextPage }));
    writeHash(nextRole, nextPage, replace);
    setModal(null);
    setFocusAthleteId(null);
    setMobileNavOpen(false);
    focusPage();
  };
  const go = (nextPage) => navigate(role, nextPage);
  const changeRole = (nextRole, nextPage) => navigate(nextRole, nextPage);

  // Al cargar, deja la dirección en su forma canónica (hash vacío o no válido → página por defecto)
  // sin entrada nueva. El scroll lo controla la app (arriba en cada cambio), no el navegador.
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    writeHash(route.role, route.page, true);
  }, []); // Solo al montar.

  // Atrás, adelante o hash escrito a mano: el estado se lee del hash. Si no es válido para el rol
  // o el modo actual se corrige con replace. Un modal abierto se cierra con la página que deja.
  useEffect(() => {
    const onHistory = () => {
      const next = resolveRoute(window.location.hash, activePlan);
      writeHash(next.role, next.page, true);
      setRoute((current) => (current.role === next.role && current.page === next.page ? current : next));
      setModal(null);
      setFocusAthleteId(null);
      setMobileNavOpen(false);
      focusPage();
    };
    window.addEventListener('popstate', onHistory);
    window.addEventListener('hashchange', onHistory);
    return () => {
      window.removeEventListener('popstate', onHistory);
      window.removeEventListener('hashchange', onHistory);
    };
  }, [activePlan]);
  // Modo demostración: atleta con o sin preparación activa.
  const togglePlan = (hasPlan) => {
    setActivePlan(hasPlan);
    setSelfPrepared(false);
    setModal(null);
    if (hasPlan) {
      // Con preparación ya tiene entrenador: la búsqueda y la solicitud dejan de tener sentido.
      setRequestSent(false);
      setRequestCoach(null);
      if (page === 'Find coach') navigate(role, DEFAULT_PAGE, { replace: true });
    }
  };
  // La sesión lleva su semana para que «Registrar» guarde el diario en la clave correcta.
  // El entrenador sin preparación puede preparársela él mismo: se crea y se abre en Preparaciones.
  const startSelfPreparation = () => {
    setActivePlan(true);
    setSelfPrepared(true);
    setRequestSent(false);
    setRequestCoach(null);
    navigate(role, 'Preparations');
    setFocusAthleteId('coach');
    setToast('Tu preparación está creada: planifica tus semanas');
  };
  const openSession = (session, weekNumber) => {
    setActiveSession({ ...session, week: weekNumber ?? session.preparationWeek ?? week });
    setModal('session');
  };
  const closeModal = () => setModal(null);

  // Preparación activa de Alex (como entrenador, «Mi preparación»): ninguna en el modo «Sin preparación»;
  // «Autopreparación» si se la creó él.
  const storedPreparation = preparations.find((item) => item.athleteId === (role === 'entrenador' ? 'coach' : CURRENT_ATHLETE_ID)) || null;
  const athletePreparation = !activePlan || !storedPreparation
    ? null
    : selfPrepared ? { ...storedPreparation, coach: 'Autopreparación' } : storedPreparation;

  return {
    trainingLogs, setTrainingLogs,
    groupLogs: logsByRole.grupo, // asistencia propia en modo Grupo, para el panel de Atletas
    plans, setPlan,
    planWeeks: role === 'entrenador' ? plans.coach : plans.lucia, // plan que sigue el rol activo
    preparations, setPreparations,
    workoutTemplates, setWorkoutTemplates,
    athleteProfile, setAthleteProfile,
    coachExperience, setCoachExperience,
    athletePreparation,
    role, page, focusRequest, focusPage, week, setWeek, mobileNavOpen, setMobileNavOpen,
    go, changeRole,
    modal, setModal, closeModal, activeSession, openSession,
    activePlan, setActivePlan, togglePlan, startSelfPreparation, requestCoach, setRequestCoach,
    toast, setToast,
    focusAthleteId, setFocusAthleteId,
    requestDate, setRequestDate, requestSent, setRequestSent, requestStatus, setRequestStatus,
  };
}
