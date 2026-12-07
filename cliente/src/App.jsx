import { useRef, useState } from 'react';
import './styles/doublelevel.css';
import { DEFAULT_STATE, STORAGE_KEY, generateSecureChildCode } from './data/gameData';
import SkyWorldCanvas from './components/SkyWorldCanvas';
import LandingPage from './pages/LandingPage';

const PROFILES_STORAGE_KEY = `${STORAGE_KEY}_profiles`;

function cloneDefaultState() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function createFreshPlayerSheet(source = {}) {
  const base = cloneDefaultState();
  const mergedChar = {
    ...base.character,
    ...(source.character || {})
  };
  const hasChar = Boolean(source.hasCharacter || (mergedChar.name && mergedChar.name.trim()));
  return {
    hasCharacter: hasChar,
    xp: typeof source.xp === 'number' ? source.xp : 0,
    level: typeof source.level === 'number' ? source.level : 1,
    gold: typeof source.gold === 'number' ? source.gold : 30,
    hp: typeof source.hp === 'number' ? source.hp : 100,
    maxHp: typeof source.maxHp === 'number' ? source.maxHp : 100,
    bossIndex: typeof source.bossIndex === 'number' ? source.bossIndex : 0,
    bossHp: typeof source.bossHp === 'number' ? source.bossHp : 120,
    ownedItems: Array.isArray(source.ownedItems) ? [...source.ownedItems] : [...base.ownedItems],
    equipped: {
      ...base.equipped,
      ...(source.equipped || {})
    },
    cabinDecor: Array.isArray(source.cabinDecor) ? [...source.cabinDecor] : [...base.cabinDecor],
    character: mergedChar,
    tasks:
      Array.isArray(source.tasks) && source.tasks.length
        ? JSON.parse(JSON.stringify(source.tasks))
        : JSON.parse(JSON.stringify(base.tasks))
  };
}

function normalizeChildProfile(rawChild) {
  const base = cloneDefaultState();
  const c = rawChild && typeof rawChild === 'object' ? rawChild : {};
  const mergedChar = {
    ...base.character,
    ...(c.character || {})
  };
  const hasChar = Boolean(c.hasCharacter);
  const charName = (mergedChar.name || '').trim();

  return {
    id: c.id || `child_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: (c.label || charName || 'Hijo/a').trim(),
    inviteCode: (c.inviteCode || generateSecureChildCode()).trim().toUpperCase(),
    hasCharacter: hasChar,
    xp: typeof c.xp === 'number' ? c.xp : 0,
    level: typeof c.level === 'number' ? c.level : 1,
    gold: typeof c.gold === 'number' ? c.gold : 30,
    hp: typeof c.hp === 'number' ? c.hp : 100,
    maxHp: typeof c.maxHp === 'number' ? c.maxHp : 100,
    bossIndex: typeof c.bossIndex === 'number' ? c.bossIndex : 0,
    bossHp: typeof c.bossHp === 'number' ? c.bossHp : 120,
    ownedItems: Array.isArray(c.ownedItems) ? c.ownedItems : [...base.ownedItems],
    equipped: {
      ...base.equipped,
      ...(c.equipped || {})
    },
    cabinDecor: Array.isArray(c.cabinDecor) ? c.cabinDecor : [...base.cabinDecor],
    character: {
      ...mergedChar,
      name: hasChar ? charName : (mergedChar.name || '')
    },
    tasks: Array.isArray(c.tasks) ? JSON.parse(JSON.stringify(c.tasks)) : []
  };
}

function normalizeStateShape(parsed) {
  const base = cloneDefaultState();
  const data = parsed && typeof parsed === 'object' ? parsed : {};
  const hasEmail = Boolean((data.email || '').trim());

  const parentPlayer = createFreshPlayerSheet(data.parentPlayer || {
    hasCharacter: data.hasCharacter,
    xp: data.xp,
    level: data.level,
    gold: data.gold,
    hp: data.hp,
    maxHp: data.maxHp,
    bossIndex: data.bossIndex,
    bossHp: data.bossHp,
    ownedItems: data.ownedItems,
    equipped: data.equipped,
    cabinDecor: data.cabinDecor,
    character: data.character,
    tasks: data.tasks
  });

  const normalizedChildren = hasEmail && Array.isArray(data.children)
    ? data.children.map((ch) => normalizeChildProfile(ch))
    : [];

  const activeChildId =
    data.activeChildId && normalizedChildren.some((ch) => ch.id === data.activeChildId)
      ? data.activeChildId
      : normalizedChildren[0]?.id || null;

  const activeChild = normalizedChildren.find((ch) => ch.id === activeChildId) || null;
  const isChildActive = data.activeRole === 'child' && Boolean(activeChild);

  const visibleCharacter = isChildActive
    ? activeChild.character
    : data.character
      ? { ...base.character, ...data.character }
      : parentPlayer.character;
  const visibleHasChar = isChildActive ? activeChild.hasCharacter : parentPlayer.hasCharacter;

  return {
    ...base,
    ...data,
    parentPlayer,
    hasCharacter: visibleHasChar,
    familyLinkCode: (data.familyLinkCode || data.childLinkCode || base.familyLinkCode)
      .trim()
      .toUpperCase(),
    children: normalizedChildren,
    activeChildId,
    childHasCharacter: isChildActive ? activeChild.hasCharacter : false,
    character: { ...visibleCharacter },
    xp: isChildActive ? activeChild.xp : parentPlayer.xp,
    level: isChildActive ? activeChild.level : parentPlayer.level,
    gold: isChildActive ? activeChild.gold : parentPlayer.gold,
    hp: isChildActive ? activeChild.hp : parentPlayer.hp,
    maxHp: isChildActive ? activeChild.maxHp : parentPlayer.maxHp,
    bossIndex: isChildActive ? activeChild.bossIndex : parentPlayer.bossIndex,
    bossHp: isChildActive ? activeChild.bossHp : parentPlayer.bossHp,
    ownedItems: isChildActive ? [...activeChild.ownedItems] : [...parentPlayer.ownedItems],
    equipped: isChildActive ? { ...activeChild.equipped } : { ...parentPlayer.equipped },
    cabinDecor: isChildActive ? [...activeChild.cabinDecor] : [...parentPlayer.cabinDecor],
    takenNames: Array.isArray(data.takenNames) ? data.takenNames : [...base.takenNames],
    tasks: isChildActive
      ? JSON.parse(JSON.stringify(activeChild.tasks || []))
      : JSON.parse(JSON.stringify(parentPlayer.tasks || base.tasks))
  };
}

function readProfilesMap() {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_err) {
    return {};
  }
}

function writeProfilesMap(map) {
  try {
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(map));
  } catch (_err) {
    // Ignorar errores de almacenamiento
  }
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefaultState();
    const parsed = JSON.parse(raw);
    return normalizeStateShape(parsed);
  } catch (_err) {
    return cloneDefaultState();
  }
}

export default function App() {
  const [appState, setAppState] = useState(loadSavedState);
  const [banner, setBanner] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const tapChainRef = useRef(0);
  const tapTimerRef = useRef(null);

  const persistState = (nextState) => {
    const normalized = normalizeStateShape(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      const profiles = readProfilesMap();

      if (normalized.activeRole === 'child' && normalized.activeChildId) {
        const currentChild = (normalized.children || []).find(
          (ch) => ch.id === normalized.activeChildId
        );
        if (currentChild) {
          for (const key of Object.keys(profiles)) {
            const prof = normalizeStateShape(profiles[key]);
            const idx = (prof.children || []).findIndex(
              (ch) => ch.id === normalized.activeChildId
            );
            if (idx !== -1) {
              const updatedChildren = [...prof.children];
              updatedChildren[idx] = currentChild;
              profiles[key] = normalizeStateShape({
                ...prof,
                children: updatedChildren
              });
            }
          }
        }
      }

      const cleanEmail = (normalized.email || '').trim().toLowerCase();
      if (cleanEmail) {
        profiles[cleanEmail] = normalized;
      }
      writeProfilesMap(profiles);
    } catch (_err) {
      // Ignorar errores de almacenamiento
    }
    return normalized;
  };

  const updateState = (updater) => {
  setAppState((prev) => {
    const rawNext = typeof updater === 'function' ? updater(prev) : updater;
    if (typeof rawNext !== 'object' || rawNext === null) {
      return rawNext;
    }

    const nextCharacter = rawNext.character
      ? { ...(prev.character || {}), ...rawNext.character }
      : prev.character;

    const merged = {
      ...prev,
      ...rawNext,
      character: nextCharacter
    };

    return persistState(merged);
  });
};

  const getSavedProfileForEmail = (email) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) return null;
    const profiles = readProfilesMap();
    if (!profiles[cleanEmail]) return null;
    return normalizeStateShape(profiles[cleanEmail]);
  };

  const findChildByInviteCode = (inviteCode) => {
    const cleanCode = (inviteCode || '').trim().toUpperCase();
    if (!cleanCode) return null;

    const profiles = readProfilesMap();
    const candidates = Object.values(profiles);
    if (appState && appState.email) {
      candidates.push(appState);
    }

    for (const rawProf of candidates) {
      const prof = normalizeStateShape(rawProf);
      const match = (prof.children || []).find(
        (ch) => (ch.inviteCode || '').trim().toUpperCase() === cleanCode
      );
      if (match) {
        return {
          parentEmail: prof.email,
          child: match
        };
      }
    }
    return null;
  };

  const resetCurrentProgress = () => {
    const cleanEmail = (appState.email || '').trim().toLowerCase();
    const fresh = cloneDefaultState();
    if (cleanEmail) {
      fresh.email = appState.email;
      fresh.password = appState.password || '';
      fresh.emailVerified = Boolean(appState.emailVerified);
      fresh.foundFrom = appState.foundFrom || '';
      fresh.purpose = appState.purpose || '';
      fresh.familyLinkCode = appState.familyLinkCode || fresh.familyLinkCode;
      fresh.children = appState.children || [];
      fresh.activeChildId = appState.activeChildId || null;
      fresh.view = 'character';
      fresh.activeRole = appState.activeRole || 'normal';
    }
    try {
      if (cleanEmail) {
        const profiles = readProfilesMap();
        profiles[cleanEmail] = normalizeStateShape(fresh);
        writeProfilesMap(profiles);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch (_err) {
      // Ignorar errores de almacenamiento
    }
    setAppState(normalizeStateShape(fresh));
  };

  const showBanner = (text, isErr = false) => {
    setBanner({ text, isErr });
  };

  const hideBanner = () => {
    setBanner(null);
  };

  const spawnToast = (text) => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 1800);
  };

  const handleSecretTap = () => {
    tapChainRef.current += 1;
    clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => {
      tapChainRef.current = 0;
    }, 1500);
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
          <div key={t.id} className="fx-bubble pixel-mini">
            {t.text}
          </div>
        ))}
      </div>

      <LandingPage
        appState={appState}
        updateState={updateState}
        getSavedProfileForEmail={getSavedProfileForEmail}
        findChildByInviteCode={findChildByInviteCode}
        onResetProgress={resetCurrentProgress}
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
          try {
            localStorage.removeItem(STORAGE_KEY);
            localStorage.removeItem(PROFILES_STORAGE_KEY);
          } catch (_err) {
            // Ignorar errores de almacenamiento
          }
          window.location.reload();
        }}
        onExitAdminPanel={() => updateState((prev) => ({ ...prev, view: 'register' }))}
      />
    </>
  );
}