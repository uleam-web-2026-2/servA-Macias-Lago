import { useEffect, useRef, useState } from 'react';
import {
  BOY_HAIRSTYLES,
  DEFAULT_STATE,
  GIRL_HAIRSTYLES,
  TIME_PALETTES,
  getTimeSlotFromHour
} from '../data/gameData';
import ChibiAvatarCanvas from '../components/ChibiAvatarCanvas';
import HeroCabinPage from './HeroCabinPage';
import AdminModalAndPanel from '../components/AdminModalAndPanel';

function validateEmailFormat(value) {
  const v = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return false;
  const domain = v.split('@')[1];
  if (!domain || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return false;
  const tld = domain.split('.').pop();
  return /^[a-z]{2,12}$/.test(tld);
}

function getHairstylesForGender(gender) {
  return gender === 'girl' ? GIRL_HAIRSTYLES : BOY_HAIRSTYLES;
}

function buildSafeCharacter(rawChar) {
  const baseChar = DEFAULT_STATE.character;
  const c = rawChar && typeof rawChar === 'object' ? rawChar : {};
  const gender = c.gender === 'girl' ? 'girl' : 'boy';
  const list = getHairstylesForGender(gender);
  const validHair = list.some((h) => h.id === c.hairStyle) ? c.hairStyle : list[0].id;

  return {
    ...baseChar,
    ...c,
    name: typeof c.name === 'string' ? c.name : '',
    gender,
    hairStyle: validHair,
    skin: c.skin || baseChar.skin,
    hairColor: c.hairColor || baseChar.hairColor,
    hairLabel: c.hairLabel || baseChar.hairLabel,
    eyeColor: c.eyeColor || baseChar.eyeColor,
    eyeLabel: c.eyeLabel || baseChar.eyeLabel,
    accessory: c.accessory || 'none'
  };
}

function buildSafeEquipped(rawEquipped) {
  const baseEq = DEFAULT_STATE.equipped;
  const eq = rawEquipped && typeof rawEquipped === 'object' ? rawEquipped : {};
  return {
    ...baseEq,
    ...eq
  };
}

export default function LandingPage({
  appState,
  updateState,
  getSavedProfileForEmail,
  findChildByInviteCode,
  onResetProgress,
  banner,
  onShowBanner,
  onHideBanner,
  onToast,
  adminModalOpen,
  onOpenAdminModal,
  onCloseAdminModal,
  onSecretTap,
  onResetTasks,
  onClearStorage,
  onExitAdminPanel
}) {
  const [now, setNow] = useState(() => new Date());

  const [regEmail, setRegEmail] = useState(appState?.email || '');
  const [regPassword, setRegPassword] = useState('');
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [verificationInput, setVerificationInput] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);

  const [loginRoute, setLoginRoute] = useState('player');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [childInviteInput, setChildInviteInput] = useState('');

  const chestRef = useRef(null);
  const ladderRef = useRef(null);
  const healthRef = useRef(null);
  const studyRef = useRef(null);
  const familyRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onKeyDown = (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'a') {
        ev.preventDefault();
        onOpenAdminModal();
      } else if (ev.key === 'Escape' && adminModalOpen) {
        onCloseAdminModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [adminModalOpen, onOpenAdminModal, onCloseAdminModal]);

  const isBoardView = appState?.view === 'board' && Boolean(appState?.activeRole);

  useEffect(() => {
    if (isBoardView) return;
    const paint = (canvas, fn) => {
      if (!canvas) return;
      const g = canvas.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, canvas.width, canvas.height);
      const scale = 4;
      const put = (x, y, w, h, col) => {
        g.fillStyle = col;
        g.fillRect(x * scale, y * scale, w * scale, h * scale);
      };
      fn(put);
    };

    paint(chestRef.current, (p) => {
      p(9, 8, 10, 7, '#8d5524');
      p(9, 7, 10, 2, '#c68642');
      p(13, 9, 2, 3, '#ffd166');
      p(5, 4, 2, 2, '#ffd166');
      p(21, 4, 2, 2, '#a29bfe');
      p(22, 10, 2, 2, '#78e3a4');
    });
    paint(ladderRef.current, (p) => {
      p(6, 13, 5, 3, '#a29bfe');
      p(11, 10, 5, 6, '#6c5ce7');
      p(16, 7, 5, 9, '#4db882');
      p(22, 4, 2, 2, '#ffd166');
    });
    paint(healthRef.current, (p) => {
      p(11, 5, 3, 2, '#ff758f');
      p(15, 5, 3, 2, '#ff758f');
      p(10, 7, 9, 3, '#ff758f');
      p(12, 10, 5, 2, '#ff758f');
      p(14, 12, 1, 2, '#ff758f');
      p(21, 7, 3, 7, '#4ea8de');
    });
    paint(studyRef.current, (p) => {
      p(8, 5, 12, 7, '#72efdd');
      p(9, 6, 10, 5, '#22263d');
      p(11, 8, 5, 1, '#ffd166');
      p(6, 13, 16, 2, '#b07d4f');
    });
    paint(familyRef.current, (p) => {
      p(9, 4, 1, 11, '#d8c5a5');
      p(10, 5, 8, 2, '#78e3a4');
      p(10, 7, 6, 2, '#ffd166');
      p(20, 9, 3, 3, '#ff8fab');
      p(23, 9, 3, 3, '#ff8fab');
      p(20, 12, 6, 2, '#ff8fab');
    });
  }, [isBoardView]);

  const slot = TIME_PALETTES[getTimeSlotFromHour(now.getHours())];
  const formattedTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const safeCharacter = buildSafeCharacter(appState?.character);
  const safeEquipped = buildSafeEquipped(appState?.equipped);

  const updateCharacterField = (patchOrFn) => {
    updateState((prev) => {
      const currentChar = buildSafeCharacter(prev?.character);
      const nextPatch = typeof patchOrFn === 'function' ? patchOrFn(currentChar) : patchOrFn;
      return {
        ...prev,
        character: buildSafeCharacter({
          ...currentChar,
          ...nextPatch
        })
      };
    });
  };

  const handleSendCode = async () => {
    const cleanMail = regEmail.trim();
    if (!validateEmailFormat(cleanMail)) {
      onShowBanner('Ingresa un correo electrónico con formato válido (por ejemplo, usuario@correo.com).', true);
      return;
    }
    if (regPassword.length < 6) {
      onShowBanner('La contraseña debe tener al menos 6 caracteres.', true);
      return;
    }

    setSendingCode(true);
    try {
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanMail })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onShowBanner(data.message || 'No se pudo enviar el código de verificación al correo.', true);
        return;
      }

      updateState((prev) => ({
        ...prev,
        email: cleanMail,
        password: regPassword,
        emailVerified: false
      }));
      setVerificationInput('');
      setVerificationOpen(true);
      onShowBanner(`Código enviado a ${cleanMail}. Revisa tu correo e ingrésalo aquí.`);
    } catch (_err) {
      onShowBanner('No se pudo conectar con el servidor para enviar el código.', true);
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifyCode = async () => {
    const code = verificationInput.trim();
    if (!code) {
      onShowBanner('Ingresa el código de 6 dígitos que llegó a tu correo.', true);
      return;
    }

    setVerifyingCode(true);
    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: appState.email || regEmail.trim(), code })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onShowBanner(data.message || 'El código no coincide o ha expirado.', true);
        return;
      }

      updateState((prev) => ({
        ...prev,
        emailVerified: true,
        regStep: 2
      }));
      onShowBanner('Correo verificado correctamente.');
    } catch (_err) {
      onShowBanner('No se pudo conectar con el servidor para verificar el código.', true);
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleCopyCode = () => {
    const helper = document.createElement('textarea');
    helper.value = appState.familyLinkCode;
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    document.body.removeChild(helper);
    onShowBanner('Código copiado exitosamente.');
    if (typeof onToast === 'function') {
      onToast('CÓDIGO COPIADO EXITOSAMENTE');
    }
  };

  const handleCompleteRegister = () => {
    if (!appState.purpose) {
      onShowBanner('Elige una de las dos opciones de uso para completar el registro.', true);
      return;
    }
    setLoginEmail('');
    setLoginPassword('');
    setChildInviteInput('');
    updateState((prev) => ({ ...prev, view: 'login' }));
    if (appState.purpose === 'parent') {
      onShowBanner(
        'Registro listo. Inicia sesión como Padre de Familia para crear perfiles de tus hijos y generar sus códigos de acceso.'
      );
    } else {
      onShowBanner('Registro listo. Inicia sesión como Jugador para crear tu personaje y empezar.');
    }
  };

  const handleChildCodeLogin = () => {
    const cleanCode = childInviteInput.trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 10) {
      onShowBanner('Ingresa el código largo de acceso que te dio tu padre o madre.', true);
      return;
    }

    const found =
      typeof findChildByInviteCode === 'function' ? findChildByInviteCode(cleanCode) : null;

    if (!found || !found.child) {
      onShowBanner('Código de hijo inválido o no encontrado. Verifica el código con tu padre o madre.', true);
      return;
    }

    onHideBanner();
    const child = found.child;
    const alreadyCreatedByChild = Boolean(child.hasCharacter);

    const freshChildChar = buildSafeCharacter(
      alreadyCreatedByChild
        ? child.character
        : {
            ...child.character,
            name: ''
          }
    );

    updateState((prev) => ({
      ...prev,
      activeRole: 'child',
      activeChildId: child.id,
      childHasCharacter: alreadyCreatedByChild,
      hasCharacter: alreadyCreatedByChild,
      character: freshChildChar,
      xp: child.xp,
      level: child.level,
      gold: child.gold,
      hp: child.hp,
      maxHp: child.maxHp,
      bossIndex: child.bossIndex,
      bossHp: child.bossHp,
      ownedItems: [...(child.ownedItems || [])],
      equipped: buildSafeEquipped(child.equipped),
      cabinDecor: [...(child.cabinDecor || [])],
      tasks: JSON.parse(JSON.stringify(child.tasks || [])),
      view: alreadyCreatedByChild ? 'board' : 'character'
    }));
    setChildInviteInput('');
  };

  const handleLoginSubmit = () => {
    if (loginRoute === 'child') {
      handleChildCodeLogin();
      return;
    }

    const cleanMail = loginEmail.trim();
    const normalizedMail = cleanMail.toLowerCase();
    if (!validateEmailFormat(cleanMail) || loginPassword.length < 6) {
      onShowBanner('Escribe un correo válido y una contraseña de al menos 6 caracteres.', true);
      return;
    }

    const savedProfile =
      typeof getSavedProfileForEmail === 'function'
        ? getSavedProfileForEmail(normalizedMail)
        : null;

    if (savedProfile && savedProfile.password && loginPassword !== savedProfile.password) {
      onShowBanner('La contraseña no coincide con la registrada para este correo.', true);
      return;
    }

    if (
      !savedProfile &&
      appState.email &&
      appState.password &&
      normalizedMail === appState.email.trim().toLowerCase() &&
      loginPassword !== appState.password
    ) {
      onShowBanner('La contraseña no coincide con la registrada para este correo.', true);
      return;
    }

    onHideBanner();

    const baseProfile = savedProfile
      ? {
          ...savedProfile,
          email: cleanMail,
          password: loginPassword || savedProfile.password
        }
      : {
          ...appState,
          email: cleanMail,
          password: loginPassword,
          children: [],
          activeChildId: null,
          parentPlayer: undefined,
          hasCharacter: false,
          character: buildSafeCharacter({
            ...appState.character,
            name: ''
          })
        };

    if (loginRoute === 'parent') {
      updateState({
        ...baseProfile,
        activeRole: 'parent',
        view: 'board'
      });
      return;
    }

    const parentSheet = baseProfile.parentPlayer || baseProfile;
    const charName = (
      parentSheet.character && parentSheet.character.name ? parentSheet.character.name : ''
    ).trim();
    const alreadyHasChar = Boolean(parentSheet.hasCharacter || charName);

    updateState({
      ...baseProfile,
      activeRole: 'normal',
      hasCharacter: alreadyHasChar,
      character: buildSafeCharacter(
        alreadyHasChar
          ? parentSheet.character
          : {
              ...parentSheet.character,
              name: ''
            }
      ),
      xp: parentSheet.xp,
      level: parentSheet.level,
      gold: parentSheet.gold,
      hp: parentSheet.hp,
      maxHp: parentSheet.maxHp,
      bossIndex: parentSheet.bossIndex,
      bossHp: parentSheet.bossHp,
      ownedItems: [...(parentSheet.ownedItems || [])],
      equipped: buildSafeEquipped(parentSheet.equipped),
      cabinDecor: [...(parentSheet.cabinDecor || [])],
      tasks: JSON.parse(JSON.stringify(parentSheet.tasks || [])),
      view: alreadyHasChar ? 'board' : 'character'
    });
  };

  const isNameTaken = (nameCandidate) => {
    const clean = nameCandidate.trim().toLowerCase();
    if (!clean) return false;
    return (appState.takenNames || []).some((n) => n.trim().toLowerCase() === clean);
  };

  const suggestName = (baseText) => {
    const cleanBase = (baseText || 'Héroe').replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ0-9]/g, '') || 'Heroe';
    for (let i = 1; i <= 20; i++) {
      const cand = `${cleanBase}${i}`;
      if (!isNameTaken(cand)) return cand;
    }
    return `${cleanBase}${Math.floor(100 + Math.random() * 899)}`;
  };

  const charNameTrimmed = (safeCharacter.name || '').trim();
  const charNameConflict = charNameTrimmed ? isNameTaken(charNameTrimmed) : false;
  const hairList = getHairstylesForGender(safeCharacter.gender);
  const activeHairObj = hairList.find((h) => h.id === safeCharacter.hairStyle) || hairList[0];

  const handleConfirmCharacter = () => {
    if (!charNameTrimmed) {
      onShowBanner('Escribe un nombre único para tu personaje.', true);
      return;
    }
    if (charNameConflict) {
      onShowBanner(`El nombre "${charNameTrimmed}" ya está ocupado. Elige otro nombre único.`, true);
      return;
    }

    onHideBanner();
    updateState((prev) => {
      const prevTaken = Array.isArray(prev.takenNames) ? prev.takenNames : [];
      const existsInTaken = prevTaken.some(
        (n) => n.toLowerCase() === charNameTrimmed.toLowerCase()
      );
      const nextChar = buildSafeCharacter({
        ...prev.character,
        name: charNameTrimmed
      });

      const nextChildren =
        prev.activeRole === 'child' && prev.activeChildId
          ? (prev.children || []).map((ch) =>
              ch.id === prev.activeChildId
                ? {
                    ...ch,
                    label: charNameTrimmed,
                    hasCharacter: true,
                    character: nextChar
                  }
                : ch
            )
          : prev.children;

      return {
        ...prev,
        hasCharacter: true,
        character: nextChar,
        children: nextChildren,
        takenNames: existsInTaken ? prevTaken : [...prevTaken, charNameTrimmed],
        childHasCharacter: prev.activeRole === 'child' ? true : prev.childHasCharacter,
        view: 'board'
      };
    });
    onToast(`¡HÉROE ${charNameTrimmed.toUpperCase()} LISTO!`);
  };

  const handleLogout = () => {
    onHideBanner();
    setLoginRoute('player');
    setLoginEmail('');
    setLoginPassword('');
    setChildInviteInput('');
    updateState((prev) => ({
      ...prev,
      activeRole: null,
      activeChildId: null,
      view: 'login'
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showAuthTabs = appState.view === 'register' || appState.view === 'login';
  const stepWidth = appState.regStep === 1 ? '33%' : appState.regStep === 2 ? '66%' : '100%';
  const stepLabel =
    appState.regStep === 1
      ? 'Paso 1 de 3'
      : appState.regStep === 2
        ? 'Paso 2 de 3'
        : 'Paso 3 de 3';

  return (
    <>
      <section
        id="topHeroSection"
        className={`top-hero${isBoardView ? ' workspace-fullscreen' : ''}`}
        aria-label="Inicio de DOUBLELEVEL"
      >
        <header className="clock-pill">
          <span className="clock-dot" style={{ background: slot.dot }} />
          <span className="pixel-title" style={{ fontSize: '0.72rem' }}>
            {slot.label}
          </span>
          <span style={{ opacity: 0.4 }}>•</span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formattedTime}</span>
        </header>

        <div>
          {!isBoardView && (
            <div id="freeBrandBlock" className="free-brand-block">
              <h1 className="brand-h1 pixel-title">
                DOUBLE<span className="accent-gold">LEVEL</span>
              </h1>
              <p className="brand-tagline">
                Sube de nivel en el juego y en tu vida real, un día a la vez.
              </p>
            </div>
          )}

          <main className={`entry-card${isBoardView ? ' cabin-mode' : ''}`} id="entryCard">
            {banner && (
              <div
                className={`alert-strip ${banner.isErr ? 'err' : 'ok'}`}
                role="status"
                style={{
                  position: 'sticky',
                  top: '0.4rem',
                  zIndex: 40,
                  marginBottom: '0.65rem',
                  marginTop: 0
                }}
              >
                <span>{banner.text}</span>
                <button
                  type="button"
                  onClick={onHideBanner}
                  style={{
                    border: 0,
                    background: 'transparent',
                    fontWeight: 900,
                    cursor: 'pointer',
                    color: 'inherit'
                  }}
                >
                  ✕
                </button>
              </div>
            )}

            {showAuthTabs && (
              <div className="auth-tabs" role="tablist" aria-label="Cambiar entre registrarse e iniciar sesión">
                <button
                  type="button"
                  onClick={() => {
                    onHideBanner();
                    updateState((prev) => ({ ...prev, view: 'register' }));
                  }}
                  className={`auth-tab-btn${appState.view === 'register' ? ' active' : ''}`}
                  role="tab"
                >
                  Registrarse
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onHideBanner();
                    setLoginEmail('');
                    setLoginPassword('');
                    setChildInviteInput('');
                    updateState((prev) => ({ ...prev, view: 'login' }));
                  }}
                  className={`auth-tab-btn${appState.view === 'login' ? ' active' : ''}`}
                  role="tab"
                >
                  Iniciar sesión
                </button>
              </div>
            )}

            {appState.view === 'register' && (
              <div id="registerPanel">
                <div className="step-meta">
                  <span className="pixel-mini" style={{ fontSize: '0.64rem' }}>
                    {stepLabel}
                  </span>
                </div>
                <div className="step-bar-bg" aria-hidden="true">
                  <div className="step-bar-fill" style={{ width: stepWidth }} />
                </div>

                {appState.regStep === 1 && (
                  <div>
                    <h2 className="card-title pixel-title">VINCULA Y VERIFICA TU CORREO</h2>
                    <p className="card-sub">
                      Escribe un correo electrónico válido y una contraseña para enviarte un código de verificación de 6 dígitos.
                    </p>
                    <div className="two-col">
                      <div>
                        <label htmlFor="regEmailInput" className="lbl">
                          Correo electrónico
                        </label>
                        <input
                          id="regEmailInput"
                          type="email"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="tu.correo@ejemplo.com"
                          className="inp"
                        />
                      </div>
                      <div>
                        <label htmlFor="regPasswordInput" className="lbl">
                          Contraseña
                        </label>
                        <input
                          id="regPasswordInput"
                          type="password"
                          minLength={6}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Mínimo 6 caracteres"
                          className="inp"
                        />
                      </div>
                    </div>
                    <div style={{ marginTop: '0.9rem', display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        disabled={sendingCode}
                        onClick={handleSendCode}
                        className="btn-primary-mint"
                      >
                        {sendingCode ? 'ENVIANDO...' : 'ENVIAR CÓDIGO'}
                      </button>
                    </div>

                    {verificationOpen && (
                      <div className="verify-box">
                        <div style={{ marginBottom: '0.55rem' }}>
                          <span style={{ fontSize: '0.74rem', fontWeight: 700 }}>
                            Enviamos un código de 6 dígitos a <strong>{appState.email}</strong>.
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={verificationInput}
                            onChange={(e) => setVerificationInput(e.target.value)}
                            placeholder="000000"
                            className="inp pixel-title"
                            style={{ width: '148px', textAlign: 'center', letterSpacing: '0.14em' }}
                          />
                          <button
                            type="button"
                            disabled={verifyingCode}
                            onClick={handleVerifyCode}
                            className="btn-primary-mint"
                          >
                            {verifyingCode ? 'VERIFICANDO...' : 'VERIFICAR'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {appState.regStep === 2 && (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        marginBottom: '0.75rem'
                      }}
                    >
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#19693d' }}>
                        ✓ Correo verificado: <span>{appState.email}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => updateState((prev) => ({ ...prev, regStep: 1 }))}
                        className="btn-ghost"
                      >
                        ← Atrás
                      </button>
                    </div>
                    <h2 className="card-title pixel-title">¿CÓMO NOS ENCONTRASTE?</h2>
                    <p className="card-sub">Selecciona cómo llegaste a DOUBLELEVEL para continuar.</p>
                    <div className="two-col">
                      {['Recomendación', 'Redes sociales', 'Búsqueda / Web', 'Otro'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            onHideBanner();
                            updateState((prev) => ({ ...prev, foundFrom: opt }));
                          }}
                          className={`choice-btn${appState.foundFrom === opt ? ' active' : ''}`}
                        >
                          <span>
                            {opt === 'Recomendación'
                              ? '💬'
                              : opt === 'Redes sociales'
                                ? '📱'
                                : opt === 'Búsqueda / Web'
                                  ? '🔎'
                                  : '✨'}
                          </span>
                          <strong>{opt}</strong>
                        </button>
                      ))}
                    </div>
                    <div style={{ marginTop: '0.95rem', display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (!appState.foundFrom) {
                            onShowBanner('Selecciona cómo nos encontraste antes de continuar.', true);
                            return;
                          }
                          updateState((prev) => ({ ...prev, regStep: 3 }));
                        }}
                        className="btn-primary-mint"
                      >
                        CONTINUAR →
                      </button>
                    </div>
                  </div>
                )}

                {appState.regStep === 3 && (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        marginBottom: '0.75rem'
                      }}
                    >
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--plum)' }}>
                        ✓ Origen: <span>{appState.foundFrom}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => updateState((prev) => ({ ...prev, regStep: 2 }))}
                        className="btn-ghost"
                      >
                        ← Atrás
                      </button>
                    </div>

                    <h2 className="card-title pixel-title">¿PARA QUÉ QUIERES USAR DOUBLELEVEL?</h2>
                    <p className="card-sub">Elige una de las dos opciones disponibles:</p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      <button
                        type="button"
                        onClick={() => {
                          onHideBanner();
                          updateState((prev) => ({ ...prev, purpose: 'normal' }));
                        }}
                        className={`choice-btn${appState.purpose === 'normal' ? ' active' : ''}`}
                      >
                        <span style={{ fontSize: '1.2rem' }}>⚡</span>
                        <span>
                          <strong>Persona normal que quiere cumplir sus metas diarias</strong>
                          <br />
                          <small style={{ color: 'var(--ink-soft)', fontWeight: 700 }}>
                            Crea tu personaje y ten control total sobre tus misiones, tienda, inventario y recompensas.
                          </small>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onHideBanner();
                          updateState((prev) => ({ ...prev, purpose: 'parent' }));
                        }}
                        className={`choice-btn${appState.purpose === 'parent' ? ' active' : ''}`}
                      >
                        <span style={{ fontSize: '1.2rem' }}>🏡</span>
                        <span>
                          <strong>Padre de familia</strong>
                          <br />
                          <small style={{ color: 'var(--ink-soft)', fontWeight: 700 }}>
                            Gestiona misiones con dificultad automática y crea perfiles con códigos únicos para cada hijo.
                          </small>
                        </span>
                      </button>
                    </div>

                    {appState.purpose === 'parent' && (
                      <div className="code-banner">
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.6rem'
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                              Identificador familiar base:
                            </div>
                            <div
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                color: 'var(--ink-soft)',
                                marginTop: '0.15rem'
                              }}
                            >
                              Al entrar como Padre de Familia podrás agregar uno o más hijos y generar un código largo único para cada uno.
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <span className="code-pill pixel-title">{appState.familyLinkCode}</span>
                            <button type="button" onClick={handleCopyCode} className="btn-ghost">
                              Copiar
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
                      <button type="button" onClick={handleCompleteRegister} className="btn-primary-mint">
                        COMPLETAR REGISTRO
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {appState.view === 'login' && (
              <div id="loginPanel">
                <h2 className="card-title pixel-title">INICIA SESIÓN</h2>
                <p className="card-sub">Elige cómo quieres entrar hoy:</p>

                <div className="login-route-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
                  <button
                    type="button"
                    onClick={() => {
                      onHideBanner();
                      setLoginRoute('player');
                    }}
                    className={`route-card-btn${loginRoute === 'player' ? ' active' : ''}`}
                  >
                    <span style={{ fontSize: '1.35rem', lineHeight: 1 }}>⚔️</span>
                    <span>
                      <strong style={{ fontSize: '0.86rem', display: 'block' }}>Jugador</strong>
                      <small style={{ color: 'var(--ink-soft)', fontWeight: 700 }}>
                        Tu héroe, tienda, inventario y misiones.
                      </small>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onHideBanner();
                      setLoginRoute('parent');
                    }}
                    className={`route-card-btn${loginRoute === 'parent' ? ' active' : ''}`}
                  >
                    <span style={{ fontSize: '1.35rem', lineHeight: 1 }}>🏡</span>
                    <span>
                      <strong style={{ fontSize: '0.86rem', display: 'block' }}>Padre de Familia</strong>
                      <small style={{ color: 'var(--ink-soft)', fontWeight: 700 }}>
                        Gestiona misiones y perfiles de tus hijos.
                      </small>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onHideBanner();
                      setLoginRoute('child');
                    }}
                    className={`route-card-btn${loginRoute === 'child' ? ' active' : ''}`}
                  >
                    <span style={{ fontSize: '1.35rem', lineHeight: 1 }}>🌱</span>
                    <span>
                      <strong style={{ fontSize: '0.86rem', display: 'block' }}>Acceso Hijo/a</strong>
                      <small style={{ color: 'var(--ink-soft)', fontWeight: 700 }}>
                        Entra con tu código único de hijo.
                      </small>
                    </span>
                  </button>
                </div>

                {loginRoute === 'child' ? (
                  <div style={{ marginBottom: '0.75rem' }}>
                    <label htmlFor="childInviteCodeInput" className="lbl">
                      Código único de hijo/a
                    </label>
                    <input
                      id="childInviteCodeInput"
                      type="text"
                      value={childInviteInput}
                      onChange={(e) => setChildInviteInput(e.target.value)}
                      placeholder="Pega aquí tu código (ej. DL-XXXX-XXXX-XXXX)"
                      className="inp pixel-title"
                      style={{ fontSize: '0.76rem', letterSpacing: '0.06em' }}
                      autoComplete="off"
                    />
                  </div>
                ) : (
                  <div className="two-col" style={{ marginBottom: '0.75rem' }}>
                    <div>
                      <label htmlFor="loginEmailInput" className="lbl">
                        Correo electrónico
                      </label>
                      <input
                        id="loginEmailInput"
                        type="email"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="tu.correo@ejemplo.com"
                        className="inp"
                        autoComplete="off"
                      />
                    </div>
                    <div>
                      <label htmlFor="loginPasswordInput" className="lbl">
                        Contraseña
                      </label>
                      <input
                        id="loginPasswordInput"
                        type="password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className="inp"
                        autoComplete="new-password"
                      />
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.6rem'
                  }}
                >
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-soft)' }}>
                    {loginRoute === 'child'
                      ? 'Solo podrás ver y marcar tus misiones y usar tu perfil de hijo.'
                      : loginRoute === 'player'
                        ? 'Entrarás a tu cuenta de jugador.'
                        : 'Entrarás a tu panel de padre de familia.'}
                  </span>
                  <button type="button" onClick={handleLoginSubmit} className="btn-primary-mint">
                    ENTRAR →
                  </button>
                </div>
              </div>
            )}

            {appState.view === 'character' && (
              <div id="characterPanel">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    marginBottom: '0.75rem'
                  }}
                >
                  <span className="pixel-title" style={{ fontSize: '0.7rem', color: '#19693d' }}>
                    PRIMER PASO AL INGRESAR · CREA TU PERSONAJE
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onHideBanner();
                      updateState((prev) => ({
                        ...prev,
                        view: 'login',
                        activeRole: null,
                        activeChildId: null
                      }));
                    }}
                    className="btn-ghost"
                  >
                    ← Salir
                  </button>
                </div>

                <h2 className="card-title pixel-title">PERSONALIZA TU HÉROE</h2>
                <p className="card-sub">
                  Elige un nombre único, si es niño o niña y sus características.
                </p>

                <div className="creator-layout">
                  <div className="avatar-stage">
                    <ChibiAvatarCanvas
                      character={safeCharacter}
                      equipped={safeEquipped}
                      width={96}
                      height={96}
                      style={{ width: '96px', height: '96px' }}
                    />
                    <div className="pixel-title" style={{ fontSize: '0.78rem', marginTop: '0.45rem' }}>
                      {(safeCharacter.name || 'HÉROE').toUpperCase()}
                    </div>
                    <div
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: 'var(--plum)',
                        marginTop: '0.16rem'
                      }}
                    >
                      {`${safeCharacter.gender === 'girl' ? 'Niña' : 'Niño'} · ${activeHairObj.label}`}
                    </div>
                    <div
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        color: 'var(--ink-soft)',
                        marginTop: '0.14rem'
                      }}
                    >
                      {`${safeCharacter.eyeLabel || 'Café'} · ${
                        safeCharacter.accessory === 'glasses'
                          ? 'Gafas Redondas'
                          : safeCharacter.accessory === 'star_hat'
                            ? 'Gorro Estrellado'
                            : safeCharacter.accessory === 'headband'
                              ? 'Vincha / Lazo'
                              : safeCharacter.accessory === 'scarf'
                                ? 'Bufanda Cozy'
                                : 'Sin accesorios'
                      }`}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div>
                      <label htmlFor="charNameInput" className="lbl">
                        Nombre único del personaje
                      </label>
                      <input
                        id="charNameInput"
                        type="text"
                        maxLength={16}
                        value={safeCharacter.name}
                        onChange={(e) => updateCharacterField({ name: e.target.value })}
                        placeholder="Ej. Ari, Valen, Leo..."
                        className="inp"
                      />
                      {!charNameTrimmed ? (
                        <div className="name-feedback">Escribe un nombre único para tu personaje.</div>
                      ) : charNameConflict ? (
                        <div className="name-feedback err">
                          <span>El nombre &ldquo;{charNameTrimmed}&rdquo; ya está ocupado.</span>
                          <button
                            type="button"
                            onClick={() => updateCharacterField({ name: suggestName(charNameTrimmed) })}
                            className="suggest-chip"
                          >
                            {`Usar "${suggestName(charNameTrimmed)}"`}
                          </button>
                        </div>
                      ) : (
                        <div className="name-feedback ok">{`✓ "${charNameTrimmed}" está disponible.`}</div>
                      )}
                    </div>

                    <div>
                      <span className="lbl">¿Es niño o niña?</span>
                      <div className="two-col" style={{ gap: '0.5rem' }}>
                        <button
                          type="button"
                          onClick={() =>
                            updateCharacterField({
                              gender: 'boy',
                              hairStyle: 'boy_classic'
                            })
                          }
                          className={`choice-btn${safeCharacter.gender === 'boy' ? ' active' : ''}`}
                          style={{ padding: '0.52rem 0.72rem' }}
                        >
                          <span>🧒</span>
                          <strong>Niño</strong>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateCharacterField({
                              gender: 'girl',
                              hairStyle: 'girl_twintails'
                            })
                          }
                          className={`choice-btn${safeCharacter.gender === 'girl' ? ' active' : ''}`}
                          style={{ padding: '0.52rem 0.72rem' }}
                        >
                          <span>👧</span>
                          <strong>Niña</strong>
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="lbl">
                        {safeCharacter.gender === 'girl'
                          ? 'Peinado de niña (4 opciones)'
                          : 'Peinado de niño (4 opciones)'}
                      </span>
                      <div className="hair-picker-grid">
                        {hairList.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => updateCharacterField({ hairStyle: item.id })}
                            className={`hair-option-btn${
                              activeHairObj.id === item.id ? ' active' : ''
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="lbl">Color de piel</span>
                      <div className="swatch-row">
                        {['#ffe5cc', '#f5c6a5', '#d4956a', '#8f5732'].map((skinHex) => (
                          <button
                            key={skinHex}
                            type="button"
                            onClick={() => updateCharacterField({ skin: skinHex })}
                            className={`swatch-btn${safeCharacter.skin === skinHex ? ' active' : ''}`}
                            style={{ background: skinHex }}
                            aria-label={skinHex}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="two-col">
                      <div>
                        <label htmlFor="charHairColorSelect" className="lbl">
                          Color de cabello
                        </label>
                        <select
                          id="charHairColorSelect"
                          value={safeCharacter.hairColor}
                          onChange={(e) => {
                            const opt = e.target.options[e.target.selectedIndex];
                            updateCharacterField({
                              hairColor: e.target.value,
                              hairLabel: opt.dataset.label || opt.text
                            });
                          }}
                          className="sel"
                        >
                          <option value="#6e4730" data-label="Castaño">
                            Castaño
                          </option>
                          <option value="#f3c464" data-label="Rubio miel">
                            Rubio miel
                          </option>
                          <option value="#2b2f48" data-label="Negro suave">
                            Negro suave
                          </option>
                          <option value="#d96b52" data-label="Pelirrojo / cobre">
                            Pelirrojo / cobre
                          </option>
                          <option value="#a393eb" data-label="Celeste / lila pastel">
                            Celeste / lila pastel
                          </option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="charEyeColorSelect" className="lbl">
                          Color de ojos
                        </label>
                        <select
                          id="charEyeColorSelect"
                          value={safeCharacter.eyeColor}
                          onChange={(e) => {
                            const opt = e.target.options[e.target.selectedIndex];
                            updateCharacterField({
                              eyeColor: e.target.value,
                              eyeLabel: opt.dataset.label || opt.text
                            });
                          }}
                          className="sel"
                        >
                          <option value="#5c3a21" data-label="Café">
                            Café
                          </option>
                          <option value="#2a9d8f" data-label="Esmeralda">
                            Esmeralda
                          </option>
                          <option value="#4ea8de" data-label="Azul cielo">
                            Azul cielo
                          </option>
                          <option value="#8b5cf6" data-label="Amatista">
                            Amatista
                          </option>
                          <option value="#e09f3e" data-label="Ámbar">
                            Ámbar
                          </option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="charAccessorySelect" className="lbl">
                        Accesorios
                      </label>
                      <select
                        id="charAccessorySelect"
                        value={safeCharacter.accessory}
                        onChange={(e) => updateCharacterField({ accessory: e.target.value })}
                        className="sel"
                      >
                        <option value="none">Sin accesorios</option>
                        <option value="glasses">Gafas Redondas</option>
                        <option value="star_hat">Gorro Estrellado</option>
                        <option value="headband">Vincha / Lazo</option>
                        <option value="scarf">Bufanda Cozy</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
                      <button type="button" onClick={handleConfirmCharacter} className="btn-primary-mint">
                        GUARDAR PERSONAJE
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {isBoardView && (
              <HeroCabinPage
                appState={appState}
                updateState={updateState}
                onLogout={handleLogout}
                onResetProgress={onResetProgress}
                onShowBanner={onShowBanner}
                onToast={onToast}
              />
            )}

            <AdminModalAndPanel
              isOpen={adminModalOpen}
              onClose={onCloseAdminModal}
              onUnlockSuccess={() => {
                onHideBanner();
                updateState((prev) => ({ ...prev, view: 'admin' }));
              }}
              onUnlockFail={() => onShowBanner('Clave de administrador incorrecta.', true)}
              appState={appState}
              onResetTasks={onResetTasks}
              onClearStorage={onClearStorage}
              onExitAdminPanel={onExitAdminPanel}
            />
          </main>
        </div>

        {!isBoardView && (
          <div className="how-cta-wrap">
            <button
              type="button"
              onClick={() =>
                document.getElementById('earthGuideSection')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="pill-action-btn"
            >
              CÓMO FUNCIONA DOUBLELEVEL
            </button>
          </div>
        )}
      </section>

      {!isBoardView && (
        <section id="earthGuideSection" className="earth-section" aria-label="Cómo funciona DOUBLELEVEL y cómo te ayuda">
          <div className="earth-eyebrow pixel-mini">CÓMO FUNCIONA DOUBLELEVEL</div>
          <h2 className="earth-h2 pixel-title">GAMIFICA TU VIDA</h2>
          <p className="earth-lead">
            DOUBLELEVEL convierte tus metas diarias y hábitos en un juego RPG relajante en pixel art: cumples tus objetivos, ganas XP y avanzas en el juego y en tu vida real.
          </p>

          <div className="earth-cols">
            <div>
              <div className="preview-quest-pill">
                <span>✓ Estudiar o avanzar metas</span>
                <span className="preview-xp-tag pixel-mini">+20 XP</span>
              </div>
              <div className="preview-quest-pill">
                <span>✓ Tomar agua y moverse</span>
                <span className="preview-xp-tag pixel-mini">+10 XP</span>
              </div>
              <div className="preview-quest-pill">
                <span>✓ Ordenar espacio</span>
                <span className="preview-xp-tag pixel-mini">+10 XP</span>
              </div>

              <h3 className="earth-col-title">Registra tus Hábitos y Metas</h3>
              <ul className="earth-bullets">
                <li>Anota metas diarias simples y claras para tu rutina.</li>
                <li>Marca avances sin fricción desde el computador o móvil.</li>
                <li>Adapta la lista a tu ritmo o a las tareas del hogar.</li>
              </ul>
            </div>

            <div>
              <canvas
                ref={chestRef}
                width={112}
                height={72}
                className="pixel-art-icon"
                style={{ width: '112px', height: '72px' }}
              />
              <h3 className="earth-col-title">Sube de Nivel y Gana Recompensas</h3>
              <ul className="earth-bullets">
                <li>Suma experiencia y monedas según la complejidad de cada misión.</li>
                <li>Personaliza tu personaje con nombre único, estilo y rasgos.</li>
                <li>Siente el progreso real tanto en tu nivel como en tu día.</li>
              </ul>
            </div>

            <div>
              <canvas
                ref={ladderRef}
                width={112}
                height={72}
                className="pixel-art-icon"
                style={{ width: '112px', height: '72px' }}
              />
              <h3 className="earth-col-title">Constancia Sin Estrés</h3>
              <ul className="earth-bullets">
                <li>Avanza paso a paso con un ambiente cálido y amigable.</li>
                <li>Sostén la creación de hábitos con seguimiento diario.</li>
                <li>Construye constancia real sin presiones ni saturación.</li>
              </ul>
            </div>
          </div>

          <div className="earth-subhead">
            <h2 className="earth-h2 pixel-title">¿CÓMO TE AYUDA DOUBLELEVEL?</h2>
            <p className="earth-lead">
              Acompaña tus hábitos cotidianos con claridad y calidez en cada etapa.
            </p>
          </div>

          <div className="earth-cols">
            <div>
              <canvas
                ref={healthRef}
                width={112}
                height={76}
                className="pixel-art-icon"
                style={{ width: '112px', height: '76px' }}
              />
              <h3 className="earth-col-title">Salud y Bienestar</h3>
              <ul className="earth-bullets">
                <li>Cuida tu energía, hidratación, descanso y movimiento diario.</li>
                <li>Convierte hábitos saludables en una rutina fácil de sostener.</li>
              </ul>
            </div>

            <div>
              <canvas
                ref={studyRef}
                width={112}
                height={76}
                className="pixel-art-icon"
                style={{ width: '112px', height: '76px' }}
              />
              <h3 className="earth-col-title">Estudio y Trabajo</h3>
              <ul className="earth-bullets">
                <li>Avanza en proyectos, clases o pendientes sin postergarlos.</li>
                <li>Visualiza tu progreso diario mientras cumples tus entregas.</li>
              </ul>
            </div>

            <div>
              <canvas
                ref={familyRef}
                width={112}
                height={76}
                className="pixel-art-icon"
                style={{ width: '112px', height: '76px' }}
              />
              <h3 className="earth-col-title">Metas Diarias y Familia</h3>
              <ul className="earth-bullets">
                <li>Úsalo para tus metas personales o como padre de familia.</li>
                <li>Vincula a tus hijos y gestiona sus misiones con tranquilidad.</li>
              </ul>
            </div>
          </div>

          <div className="earth-return-wrap">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="pill-action-btn"
            >
              ↑ VOLVER ARRIBA
            </button>
          </div>

          <div className="discreet-footer">
            <span>DOUBLELEVEL · PIXEL HABIT RPG</span>
            <button
              type="button"
              onClick={onSecretTap}
              className="micro-admin-trigger"
              aria-label="Acceso"
            />
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={onSecretTap}
        className="corner-hotspot"
        aria-hidden="true"
        tabIndex={-1}
      />
    </>
  );
}