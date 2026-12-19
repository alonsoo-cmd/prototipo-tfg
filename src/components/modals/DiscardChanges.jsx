import { useEffect, useId, useRef, useState } from 'react';
import { scrollBehavior } from '../ui/keyboard.js';
import './DiscardChanges.css';

/**
 * Aviso de «cambios sin guardar» común al diario, al editor de entrenamiento y a Iniciar preparación (5.3f).
 * `isDirty` es un booleano o una función que se consulta al cerrar (para formularios no controlados).
 * `requestClose` cierra sin preguntar si no hay cambios; con cambios muestra el aviso, y si el aviso
 * ya está abierto (Escape otra vez) vuelve a editar. Al volver, el foco regresa a donde estaba antes
 * del aviso o, si ese elemento ya no existe (el «Cancelar» que lo abrió), al nuevo «Cancelar» (`cancelRef`).
 */
export function useDiscardGuard(isDirty, onClose) {
  const [confirming, setConfirming] = useState(false);
  const returnTo = useRef(null);
  const restoring = useRef(false);
  const cancelRef = useRef(null);

  const keepEditing = () => { restoring.current = true; setConfirming(false); };
  const requestClose = () => {
    if (confirming) keepEditing();
    else if (!(typeof isDirty === 'function' ? isDirty() : isDirty)) onClose();
    else { returnTo.current = document.activeElement; setConfirming(true); }
  };

  useEffect(() => {
    if (confirming || !restoring.current) return;
    restoring.current = false;
    const previous = returnTo.current;
    returnTo.current = null;
    (previous?.isConnected && previous !== document.body ? previous : cancelRef.current)?.focus();
  }, [confirming]);

  return { confirming, requestClose, keepEditing, cancelRef };
}

/** Barra del aviso: ocupa el sitio de las acciones del pie. El foco entra en «Seguir editando». */
export function DiscardBar({ question, onKeep, onDiscard }) {
  const textId = useId();
  const barRef = useRef(null);
  const keepRef = useRef(null);
  // El desplazamiento del propio foco se quedaba en el botón (en Firefox, ni eso): se muestra la barra entera (R8).
  useEffect(() => {
    keepRef.current.focus({ preventScroll: true });
    barRef.current.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() });
  }, []);
  return <div ref={barRef} className="discard-bar" role="alertdialog" aria-labelledby={textId}>
    <span id={textId}>{`Tienes cambios sin guardar. ${question}`}</span>
    <div className="inline-actions">
      <button className="button secondary" type="button" ref={keepRef} onClick={onKeep}>Seguir editando</button>
      <button className="button danger" type="button" onClick={onDiscard}>Descartar cambios</button>
    </div>
  </div>;
}
