import { useRef, useState } from 'react';
import './styles/doublelevel.css';
import { DEFAULT_STATE, STORAGE_KEY } from './data/gameData';
import SkyWorldCanvas from './components/SkyWorldCanvas';
import LandingPage from './pages/LandingPage';
import ApiPanelHito3 from './components/ApiPanelHito3';

function cloneDefaultState() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefaultState();
    const parsed = JSON.parse(raw);
    const base = cloneDefaultState();
    return {
      ...base,
      ...parsed,
      familyLinkCode: parsed.familyLinkCode || parsed.childLinkCode || base.familyLinkCode,
      character: { ...base.character, ...(parsed.character || {}) },
      equipped: { ...base.equipped, ...(parsed.equipped || {}) },
      ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : [...base.ownedItems],
      cabinDecor: Array.isArray(parsed.cabinDecor) ? parsed.cabinDecor : [...base.cabinDecor],
      takenNames: Array.isArray(parsed.takenNames) ? parsed.takenNames : [...base.takenNames],
      tasks: Array.isArray(parsed.tasks) && parsed.tasks.length ? parsed.tasks : base.tasks
    };
  } catch {
    return cloneDefaultState();
  }
}

export default function App() {
  const [appState, setAppState] = useState(loadSavedState);
  const [banner, setBanner] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [modoApi, setModoApi] = useState(false);

  const refOrigen = new URLSearchParams(window.location.search).get('ref');
  const tapChainRef = useRef(0);
  const tapTimerRef = useRef(null);

  const updateState = (updater) => {
    setAppState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch { /* ignorar */ }
      return next;
    });
  };

  const showBanner = (text, isErr = false) => setBanner({ text, isErr });
  const hideBanner = () => setBanner(null);

  const spawnToast = (text) => {
    if (!appState.showToasts) return;
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((item) => item.id !== id)), 1180);
  };

  const handleSecretTap = () => {
    tapChainRef.current += 1;
    clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => { tapChainRef.current = 0; }, 1500);
    if (tapChainRef.current >= 5) {
      tapChainRef.current = 0;
      setAdminModalOpen(true);
    }
  };

  const isBoardView = appState.view === 'board' && Boolean(appState.activeRole);

  return (
    <>
      <SkyWorldCanvas isBoardActive={isBoardView} />

      <div id="fxToastLayer">
        {toasts.map((t) => (
          <div key={t.id} className="fx-bubble pixel-mini">{t.text}</div>
        ))}
      </div>

      <div style={{ position: 'relative', zIndex: 30, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'rgba(20,24,45,0.85)', color: '#fff' }}>
        {refOrigen && (
          <span>
            Cupón de bienvenida ({refOrigen}): <strong data-cupon="BIENVENIDA10">BIENVENIDA10</strong>
          </span>
        )}
        <button className="btn-primary-mint" onClick={() => setModoApi((v) => !v)}>
          {modoApi ? '🎮 Ver Mundo RPG' : '💎 Tienda de Gemas / Pagos API'}
        </button>
      </div>

      {modoApi ? (
        <ApiPanelHito3 onVolver={() => setModoApi(false)} />
      ) : (
        <LandingPage
          appState={appState}
          updateState={updateState}
          banner={banner}
          onShowBanner={showBanner}
          onHideBanner={hideBanner}
          onToast={spawnToast}
          adminModalOpen={adminModalOpen}
          onOpenAdminModal={() => setAdminModalOpen(true)}
          onCloseAdminModal={() => setAdminModalOpen(false)}
          onSecretTap={handleSecretTap}
          onResetTasks={() => {
            updateState((prev) => ({ ...prev, tasks: cloneDefaultState().tasks }));
            showBanner('Misiones base restauradas.');
          }}
          onClearStorage={() => {
            localStorage.removeItem(STORAGE_KEY);
            window.location.reload();
          }}
          onExitAdminPanel={() => updateState((prev) => ({ ...prev, view: 'register' }))}
        />
      )}
    </>
  );
}