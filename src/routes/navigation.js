// Fuente única de las páginas: clave interna → etiqueta visible e icono.
// La usan el menú lateral y la barra superior (migas de pan).
// Iconos de lucide-react (4.5), importados por nombre. Cada página tiene uno propio y no se
// reutiliza para otra cosa (Users es solo «Atletas»). Criterio de tamaño, trazo y aria en
// src/components/ui/Icon.jsx: en el menú van a 18 px.
import { ChartColumn, CircleUserRound, ClipboardList, CalendarRange, House, NotebookPen, UserSearch, Users } from 'lucide-react';

// `slug` es el tramo de la página en la dirección (#/<rol>/<slug>, 2.5): español, sin tildes.
export const PAGES = {
  Dashboard: { label: 'Inicio', icon: House, slug: 'inicio' },
  Diary: { label: 'Diario', icon: NotebookPen, slug: 'diario' },
  Data: { label: 'Datos', icon: ChartColumn, slug: 'datos' },
  Profile: { label: 'Perfil', icon: CircleUserRound, slug: 'perfil' },
  'Find coach': { label: 'Buscar entrenador', icon: UserSearch, slug: 'buscar-entrenador' },
  Athletes: { label: 'Atletas', icon: Users, slug: 'atletas' },
  Preparations: { label: 'Preparaciones', icon: CalendarRange, slug: 'preparaciones' },
  Workouts: { label: 'Entrenamientos', icon: ClipboardList, slug: 'entrenamientos' },
};

export const athleteNavigation = ['Dashboard', 'Diary', 'Data'];
export const coachNavigation = ['Athletes', 'Preparations', 'Workouts'];

export const ROLE_AREAS = {
  atleta: 'Área del atleta',
  grupo: 'Área del grupo',
  entrenador: 'Área del entrenador',
};

export const ROLE_SUBTITLES = {
  atleta: 'Atleta · Madrid',
  grupo: 'Atleta de grupo',
  entrenador: 'Entrenador',
};

export function pageLabel(page) {
  return PAGES[page]?.label || page;
}

// ── Dirección (2.5) ─────────────────────────────────────────
// La página y el rol viven en location.hash como #/<rol>/<página> (p. ej. #/atleta/diario).
// Los roles ya usan su nombre en español (atleta, grupo, entrenador) como clave interna.
export const ROLES = Object.keys(ROLE_AREAS);
export const DEFAULT_ROLE = 'atleta';
export const DEFAULT_PAGE = 'Dashboard';
const BASE_TITLE = 'Edurance — Gestión deportiva';

/**
 * Páginas a las que se puede llegar con un rol y un modo: las mismas que ofrece el menú lateral.
 * «Buscar entrenador» solo existe sin preparación activa (y nunca en el rol de grupo).
 */
export function pagesFor(role, activePlan = true) {
  const own = role !== 'grupo' && !activePlan ? [...athleteNavigation, 'Find coach'] : athleteNavigation;
  return role === 'entrenador' ? [...own, ...coachNavigation, 'Profile'] : [...own, 'Profile'];
}

/**
 * «#/atleta/diario» → { role: 'atleta', page: 'Diary' }; null en cada parte que no se reconoce.
 * Admite mayúsculas y barra final (#/Atleta/Diario/), que luego se reescriben en su forma canónica.
 */
export function parseHash(hash = '') {
  const [roleSlug, pageSlug, ...rest] = hash.toLowerCase().replace(/^#\/?/, '').replace(/\/+$/, '').split('/');
  const role = ROLES.includes(roleSlug) ? roleSlug : null;
  const page = rest.length ? null : Object.keys(PAGES).find((name) => PAGES[name].slug === pageSlug) || null;
  return { role, page };
}

/**
 * Rol y página válidos a partir del hash: rol desconocido → atleta e Inicio;
 * página desconocida o que no existe para ese rol o modo → Inicio de ese rol.
 */
export function resolveRoute(hash, activePlan = true) {
  const { role, page } = parseHash(hash);
  if (!role) return { role: DEFAULT_ROLE, page: DEFAULT_PAGE };
  return { role, page: page && pagesFor(role, activePlan).includes(page) ? page : DEFAULT_PAGE };
}

export function routeHash(role, page) {
  return `#/${role}/${PAGES[page]?.slug || PAGES[DEFAULT_PAGE].slug}`;
}

/** Título de la pestaña: «Diario · Edurance»; Inicio conserva el título general. */
export function pageTitle(page) {
  return page === DEFAULT_PAGE || !PAGES[page] ? BASE_TITLE : `${PAGES[page].label} · Edurance`;
}
