import { ROLE_AREAS, pageLabel } from '../../routes/navigation.js';
import { currentUser } from '../../data/initialState.js';
import { Menu } from 'lucide-react';
import Icon from '../ui/Icon.jsx';

export default function Topbar({ role, page, onMenuClick, menuOpen = false, menuButtonRef }) {
  return <header className="topbar"><button ref={menuButtonRef} className="mobile-menu-button" onClick={onMenuClick} aria-label="Abrir menú" aria-expanded={menuOpen} aria-controls="app-menu"><Icon icon={Menu} size={18} /></button><div className="breadcrumb"><span className="breadcrumb-area">{ROLE_AREAS[role] || ROLE_AREAS.atleta}</span> <span className="breadcrumb-sep">/</span> <b>{pageLabel(page)}</b></div><div className="top-actions"><span className="demo-pill"><i/> Datos de ejemplo</span><div className="top-avatar">{currentUser.initials}</div></div></header>;
}
