import { useEffect, useRef } from 'react';
import Sidebar from '../components/layout/Sidebar.jsx';
import Topbar from '../components/layout/Topbar.jsx';
import { useAppState } from '../state/useAppState.js';
import AppRoutes from './AppRoutes.jsx';
import AppModals from './AppModals.jsx';
import { pageTitle } from './navigation.js';
import Toast, { ToastAnnouncer } from '../components/ui/Toast.jsx';

/** Lleva el foco al título de la página (o al main si no tiene). */
function focusPageHeading(options) {
  const target = document.querySelector('.main-area h1') || document.querySelector('.main-area');
  if (!target) return;
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus(options);
}

/** Shell de la aplicación: layout (menú lateral + barra superior), página activa y modales globales. */
export default function App() {
  const state = useAppState();
  const { role, page, focusRequest, go, changeRole, mobileNavOpen, setMobileNavOpen, activePlan, togglePlan, toast, setToast } = state;
  const menuButtonRef = useRef(null);

  // Al cambiar de página o de rol, la nueva vista empieza arriba.
  useEffect(() => { window.scrollTo(0, 0); }, [page, role]);
  useEffect(() => { document.title = pageTitle(page); }, [page]);
  // Tras navegar (menú, enlaces internos, atrás/adelante) el foco va al título de la página y no a un
  // elemento que ya no existe o que queda oculto. En la carga inicial (0) no se mueve. Corre después de
  // que el menú o el modal que se cierra devuelva el foco a su botón, así que manda este.
  useEffect(() => {
    if (!focusRequest) return;
    window.scrollTo(0, 0); // También al elegir la página en la que ya se está.
    focusPageHeading({ preventScroll: true });
  }, [focusRequest]);

  return <div className="app-shell">
    {/* Primera parada del tabulador. Es un botón: un enlace «#…» chocaría con las rutas del hash. */}
    <button type="button" className="button primary skip-link" inert={mobileNavOpen} onClick={() => focusPageHeading()}>Saltar al contenido</button>
    <Sidebar
      role={role}
      page={page}
      mobileOpen={mobileNavOpen}
      onClose={() => setMobileNavOpen(false)}
      returnFocusRef={menuButtonRef}
      onRoleChange={changeRole}
      activePlan={activePlan}
      onTogglePlan={togglePlan}
      onNavigate={go}
    />
    {mobileNavOpen && <div className="mobile-nav-backdrop" onClick={() => setMobileNavOpen(false)} />}

    <main className="main-area" inert={mobileNavOpen}>
      <Topbar role={role} page={page} onMenuClick={() => setMobileNavOpen((open) => !open)} menuOpen={mobileNavOpen} menuButtonRef={menuButtonRef} />
      <AppRoutes state={state} />
    </main>

    <AppModals state={state} />
    <Toast message={toast} onDone={() => setToast('')} />
    <ToastAnnouncer />
  </div>;
}
