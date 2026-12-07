// Fuente única de las páginas: clave interna → etiqueta visible e icono.
// La usan el menú lateral y la barra superior (migas de pan).
// Iconos de lucide-react (4.5), importados por nombre. Cada página tiene uno propio y no se
// reutiliza para otra cosa (Users es solo «Atletas»). Criterio de tamaño, trazo y aria en
// src/components/ui/Icon.jsx: en el menú van a 18 px.
import { ChartColumn, CircleUserRound, ClipboardList, CalendarRange, House, NotebookPen, UserSearch, Users } from 'lucide-react';

export const PAGES = {
  Dashboard: { label: 'Inicio', icon: House },
  Diary: { label: 'Diario', icon: NotebookPen },
  Data: { label: 'Datos', icon: ChartColumn },
  Profile: { label: 'Perfil', icon: CircleUserRound },
  'Find coach': { label: 'Buscar entrenador', icon: UserSearch },
  Athletes: { label: 'Atletas', icon: Users },
  Preparations: { label: 'Preparaciones', icon: CalendarRange },
  Workouts: { label: 'Entrenamientos', icon: ClipboardList },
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
