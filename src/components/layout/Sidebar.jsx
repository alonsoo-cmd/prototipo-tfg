import { useEffect, useRef } from 'react';
import { PAGES, ROLE_SUBTITLES, athleteNavigation, coachNavigation } from '../../routes/navigation.js';
import { currentUser } from '../../data/initialState.js';
import { ChevronRight, X } from 'lucide-react';
import Icon from '../ui/Icon.jsx';
import { FOCUSABLE } from '../modals/ModalShell.jsx';

/**
 * Menú lateral. Hasta 1024 px es un panel desplegable (`mobileOpen`): al abrirse recibe el foco, retiene
 * el tabulador, bloquea el scroll del fondo y se cierra con Escape; al cerrarse devuelve el foco al ☰
 * (`returnFocusRef`). Cerrado queda fuera del tabulador (`visibility: hidden` en styles.css).
 */
export default function Sidebar({ role, page, onRoleChange, onNavigate, activePlan = true, onTogglePlan, mobileOpen = false, onClose, returnFocusRef }) {
  const menuRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!mobileOpen) return undefined;
    menuRef.current.querySelector('button').focus({ preventScroll: true });

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // En document: si se pulsa un hueco del menú el foco pasa a body, y Tab debe volver al menú.
    const onKeyDown = (event) => {
      if (event.key === 'Escape') { onCloseRef.current(); return; }
      if (event.key !== 'Tab') return;
      const items = [...menuRef.current.querySelectorAll(FOCUSABLE)].filter((element) => element.offsetParent !== null);
      const active = document.activeElement;
      const outside = !menuRef.current.contains(active);
      if (event.shiftKey && (outside || active === items[0])) { event.preventDefault(); items.at(-1).focus(); }
      else if (!event.shiftKey && (outside || active === items.at(-1))) { event.preventDefault(); items[0].focus(); }
    };
    // Si la ventana crece hasta el menú fijo, el desplegable deja de existir (y el fondo, de estar bloqueado).
    const drawer = window.matchMedia('(max-width: 1024px)');
    const onResize = () => { if (!drawer.matches) onCloseRef.current(); };
    document.addEventListener('keydown', onKeyDown);
    drawer.addEventListener('change', onResize);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      drawer.removeEventListener('change', onResize);
      document.body.style.overflow = previousOverflow;
      // En el menú fijo no hay ☰: el foco va a la entrada activa.
      const target = drawer.matches ? returnFocusRef.current : menuRef.current?.querySelector('[aria-current="page"]');
      target?.focus({ preventScroll: true });
    };
  }, [mobileOpen]);

  const navigate = (nextRole, nextPage) => onRoleChange(nextRole, nextPage);
  const renderItems = (items, itemRole) => items.map((name) => (
    <button
      key={name}
      className={`nav-item ${page === name ? 'active' : ''}`}
      onClick={() => navigate(itemRole, name)}
      aria-current={page === name ? 'page' : undefined}
    >
      <NavContent name={name} />
    </button>
  ));

  return <aside ref={menuRef} id="app-menu" className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
    <div className="brand"><span className="brand-mark">e</span><span>edurance<span className="brand-dot">.</span></span></div>
    <button type="button" className="sidebar-close" onClick={onClose} aria-label="Cerrar menú"><Icon icon={X} size={18} /></button>
    <div className="demo-mode" role="group" aria-labelledby="demo-mode-label">
      <div className="workspace-label" id="demo-mode-label">MODO DEMOSTRACIÓN</div>
      <div className="role-switch">
        <button type="button" aria-pressed={role === 'atleta'} className={role === 'atleta' ? 'selected' : ''} onClick={() => onRoleChange('atleta', 'Dashboard')}>Atleta</button>
        <button type="button" aria-pressed={role === 'grupo'} className={role === 'grupo' ? 'selected' : ''} onClick={() => onRoleChange('grupo', 'Dashboard')}>Grupo</button>
        <button type="button" aria-pressed={role === 'entrenador'} className={role === 'entrenador' ? 'selected' : ''} onClick={() => onRoleChange('entrenador', 'Dashboard')}>Entrenador</button>
      </div>
      {role !== 'grupo' && <label className="demo-plan-toggle">
        <input type="checkbox" checked={!activePlan} onChange={(event) => onTogglePlan(!event.target.checked)} />
        Sin preparación
      </label>}
      <small className="demo-mode-help">Cambia de vista para probar el prototipo. En la versión real dependerá de tu cuenta.</small>
    </div>
    <nav className="sidebar-groups" aria-label="Navegación principal">
      {role === 'entrenador' ? <>
        <section className="sidebar-group">
          <h2 className="nav-label">MI ENTRENAMIENTO</h2>
          {renderItems(activePlan ? athleteNavigation : [...athleteNavigation, 'Find coach'], 'entrenador')}
        </section>
        <section className="sidebar-group">
          <h2 className="nav-label">ENTRENADOR</h2>
          {renderItems(coachNavigation, 'entrenador')}
        </section>
        <section className="sidebar-group profile-navigation">
          <h2 className="nav-label">CUENTA</h2>
          <button className={`nav-item ${page === 'Profile' ? 'active' : ''}`} onClick={() => onNavigate('Profile')} aria-current={page === 'Profile' ? 'page' : undefined}>
            <NavContent name="Profile" />
          </button>
        </section>
      </> : <section className="sidebar-group athlete-only-navigation">
        <h2 className="nav-label">MENÚ</h2>
        {/* «Buscar entrenador» solo existe para quien aún no tiene preparación (y, por tanto, entrenador). */}
        {renderItems(role === 'atleta' && !activePlan ? [...athleteNavigation, 'Find coach'] : athleteNavigation, role)}
        <button className={`nav-item ${page === 'Profile' ? 'active' : ''}`} onClick={() => onNavigate('Profile')} aria-current={page === 'Profile' ? 'page' : undefined}>
          <NavContent name="Profile" />
        </button>
      </section>}
    </nav>
    <div className="side-bottom"><div className="mini-avatar">{currentUser.initials}</div><div><b>{currentUser.name}</b><small>{ROLE_SUBTITLES[role]}</small></div></div>
  </aside>;
}


/** Icono, etiqueta y flecha de una entrada del menú (icono a 18 px y flecha a 14 px; criterio en ui/Icon.jsx). */
function NavContent({ name }) {
  return <>
    <Icon icon={PAGES[name].icon} size={18} className="nav-icon" />
    <span className="nav-text">{PAGES[name].label}</span>
    <Icon icon={ChevronRight} size={14} className="nav-arrow" />
  </>;
}
