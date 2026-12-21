import { pendingRequest } from '../data/preparationRequest.js';
import Diary from '../pages/athlete/Diary.jsx';
import FindCoach from '../pages/athlete/FindCoach.jsx';
import NoPreparation from '../pages/athlete/NoPreparation.jsx';
import CoachHome from '../pages/coach/CoachHome.jsx';
import PreparationPage from '../pages/coach/PreparationPage.jsx';
import WorkoutsPage from '../pages/coach/WorkoutsPage.jsx';
import DataPage from '../pages/shared/DataPage.jsx';
import Profile from '../pages/shared/Profile.jsx';
import Dashboard from '../pages/shared/Dashboard.jsx';

/** Muestra la página activa (rol y página del estado, sincronizados con location.hash). */
export default function AppRoutes({ state }) {
  const {
    role, page, week, setWeek, go, openSession, setModal, focusAthleteId, setFocusAthleteId, setRequestCoach,
    trainingLogs, setTrainingLogs, groupLogs, plans, setPlan, planWeeks,
    preparations, setPreparations, athletePreparation,
    workoutTemplates, setWorkoutTemplates, athleteProfile,
    coachExperience, setCoachExperience,
    activePlan, startSelfPreparation, requestSent, requestCoach, requestStatus, setRequestStatus,
  } = state;

  // Sin preparación (atleta o entrenador): Inicio y Diario no tienen calendario que mostrar.
  // El entrenador puede, además, preparársela él mismo.
  const withoutPlan = role !== 'grupo' && !activePlan;
  const selfPrepare = role === 'entrenador' ? startSelfPreparation : null;
  if (withoutPlan && (page === 'Dashboard' || page === 'Diary')) {
    return <NoPreparation requestCoach={requestSent ? requestCoach : null} onFindCoach={() => go('Find coach')} onSelfPrepare={selfPrepare} />;
  }

  // Iniciar la preparación de quien la había solicitado responde a su solicitud: deja de estar pendiente (R6).
  const acceptRequestOf = (athleteId) => { if (athleteId === pendingRequest.athleteId) setRequestStatus('Aceptada'); };

  // `key={role}`: al cambiar de rol sin cambiar de página, el borrador de bienestar, las molestias y los
  // modales de la página no pasan al diario del otro rol (R6).
  switch (page) {
    case 'Dashboard':
      return <Dashboard key={role} role={role} weeks={planWeeks} preparation={athletePreparation} fcMax={athleteProfile?.fcMax} onNavigate={go} onSession={openSession} trainingLogs={trainingLogs} setTrainingLogs={setTrainingLogs} />;
    case 'Diary':
      return <Diary key={role} role={role} week={week} setWeek={setWeek} preparation={athletePreparation} onSession={openSession} onPhases={() => setModal('phases')} coachWeeks={planWeeks} trainingLogs={trainingLogs} setTrainingLogs={setTrainingLogs} athleteProfile={athleteProfile} />;
    case 'Data':
      return <DataPage key={role} role={role} withoutPlan={withoutPlan} fcMax={athleteProfile?.fcMax} trainingLogs={trainingLogs} setTrainingLogs={setTrainingLogs} onSession={openSession} coachWeeks={planWeeks} />;
    case 'Profile':
      return <Profile role={role} preparation={athletePreparation} athleteProfile={athleteProfile} coachExperience={coachExperience} onSaveCoachExperience={setCoachExperience} />;
    case 'Find coach':
      // Solo para atletas sin preparación; en cualquier otro caso, la página no existe.
      if (!withoutPlan) return null;
      return <FindCoach onSelfPrepare={selfPrepare} requestCoach={requestSent ? requestCoach : null} onRequest={(coachName) => { setRequestCoach(coachName); setModal('request'); }} />;
    case 'Athletes':
      return <CoachHome hasOwnPlan={activePlan} go={go} openAthlete={(athleteId) => { go('Preparations'); setFocusAthleteId(athleteId); }} openRequest={() => setModal('request-review')} requestStatus={requestStatus} plans={plans} preparations={preparations} ownLogs={trainingLogs} groupLogs={groupLogs} />;
    case 'Preparations':
      return <PreparationPage key={focusAthleteId || 'default'} initialAthleteId={focusAthleteId} hasOwnPlan={activePlan} plans={plans} setPlan={setPlan} preparations={preparations} setPreparations={setPreparations} trainingLogs={trainingLogs} workoutTemplates={workoutTemplates} onProfile={() => go('Profile')} onStart={acceptRequestOf} />;
    case 'Workouts':
      return role === 'entrenador' ? <WorkoutsPage templates={workoutTemplates} setTemplates={setWorkoutTemplates} /> : null;
    default:
      return null;
  }
}
