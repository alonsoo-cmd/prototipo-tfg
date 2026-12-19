import { Component } from 'react';
import { createRoot } from 'react-dom/client';
import { polyfill } from 'mobile-drag-drop';
import 'mobile-drag-drop/default.css';
import App from './routes/App.jsx';
import { focusOnClick } from './components/ui/keyboard.js';
// Fuentes locales (4.2, D5): solo el subconjunto latin y los pesos que usa el CSS.
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/dm-sans/latin-800.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import './styles/tokens.css';
import './styles.css';

// Habilita el soporte táctil para la API HTML5 de Drag & Drop (tablets/móviles)
polyfill({
  dragImageCenterOnTouch: true,
});

// En Safari/iOS es necesario para evitar el scroll de la página al intentar arrastrar
window.addEventListener('touchmove', () => {}, { passive: false });

focusOnClick();

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('Error no controlado capturado por ErrorBoundary:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '40px 20px', maxWidth: '500px', margin: '40px auto', textAlign: 'center', fontFamily: 'var(--font-sans)' }}>
          <h2 style={{ color: 'var(--ink)' }}>Ha ocurrido un error inesperado</h2>
          <p style={{ color: 'var(--ink-soft)', fontSize: 'var(--text-lg)', marginBottom: '20px' }}>{this.state.error?.message || 'Error al renderizar la aplicación.'}</p>
          <button
            type="button"
            className="button primary"
            onClick={() => { this.setState({ hasError: false }); window.location.reload(); }}
          >
            Recargar aplicación
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
