import { useEffect, useRef, useState } from 'react';

export default function AdminModalAndPanel({
  isOpen,
  onClose,
  onUnlockSuccess,
  onUnlockFail,
  appState,
  onResetTasks,
  onClearStorage,
  onExitAdminPanel
}) {
  const [pass, setPass] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setPass('');
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const handleSubmit = () => {
    const clean = pass;
    setPass('');
    onClose();
    if (clean === 'doubleadmin') {
      onUnlockSuccess();
    } else {
      onUnlockFail();
    }
  };

  if (appState.view === 'admin') {
    return (
      <div id="adminPanel">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem'
          }}
        >
          <h2 className="card-title pixel-title">PANEL DE ADMINISTRACIÓN</h2>
          <button type="button" onClick={onExitAdminPanel} className="btn-ghost">
            Cerrar
          </button>
        </div>
        <p className="card-sub" style={{ marginTop: '0.25rem' }}>
          Estado del prototipo y acciones rápidas de prueba.
        </p>
        <div className="two-col">
          <div
            style={{
              background: 'rgba(255,255,255,0.88)',
              borderRadius: '14px',
              padding: '0.75rem',
              border: '1.5px solid rgba(34,38,61,0.12)'
            }}
          >
            <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--ink-soft)' }}>
              CÓDIGO ÚNICO FAMILIAR
            </div>
            <div className="pixel-title" style={{ fontSize: '0.88rem', marginTop: '0.2rem' }}>
              {appState.familyLinkCode}
            </div>
          </div>
          <div
            style={{
              background: 'rgba(255,255,255,0.88)',
              borderRadius: '14px',
              padding: '0.75rem',
              border: '1.5px solid rgba(34,38,61,0.12)'
            }}
          >
            <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--ink-soft)' }}>
              NOMBRES REGISTRADOS
            </div>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, marginTop: '0.25rem' }}>
              {(appState.takenNames || []).join(', ')}
            </div>
          </div>
        </div>
        <div style={{ marginTop: '0.85rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button type="button" onClick={onResetTasks} className="btn-ghost">
            Restaurar misiones base
          </button>
          <button type="button" onClick={onClearStorage} className="btn-danger-sm">
            Reiniciar datos guardados
          </button>
        </div>
      </div>
    );
  }

  if (!isOpen) return null;

  return (
    <div
      id="adminModal"
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-label="Acceso administrador"
    >
      <div className="modal-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '0.45rem'
          }}
        >
          <span className="pixel-title" style={{ fontSize: '0.84rem' }}>
            ACCESO ADMINISTRADOR
          </span>
          <button
            type="button"
            onClick={() => {
              setPass('');
              onClose();
            }}
            className="btn-ghost"
            style={{ padding: '0.2rem 0.5rem' }}
          >
            ✕
          </button>
        </div>
        <p style={{ margin: '0 0 0.75rem', fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-soft)' }}>
          Introduce la clave de administración para continuar.
        </p>
        <label htmlFor="adminPassInput" className="lbl">
          Clave
        </label>
        <input
          ref={inputRef}
          id="adminPassInput"
          type="password"
          value={pass}
          onChange={(e) => setPass(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSubmit();
          }}
          placeholder="••••••••"
          className="inp"
        />
        <div style={{ marginTop: '0.85rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => {
              setPass('');
              onClose();
            }}
            className="btn-ghost"
          >
            Cancelar
          </button>
          <button type="button" onClick={handleSubmit} className="btn-primary-mint">
            ENTRAR
          </button>
        </div>
      </div>
    </div>
  );
}