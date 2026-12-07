import { useEffect, useRef, useState } from 'react';
import ChibiAvatarCanvas from '../components/ChibiAvatarCanvas';
import {
  BOY_HAIRSTYLES,
  DIFFICULTY_REWARDS,
  GIRL_HAIRSTYLES,
  SHOP_CATALOG,
  TASK_CATEGORIES,
  TIME_PALETTES,
  WEEKLY_BOSSES,
  getTimeSlotFromHour
} from '../data/gameData';

function normalizeTask(task) {
  const diffKey = DIFFICULTY_REWARDS[task.difficulty] ? task.difficulty : 'media';
  const catKey = TASK_CATEGORIES[task.category] ? task.category : 'hogar';
  const spec = DIFFICULTY_REWARDS[diffKey];
  const extraGold = catKey === 'trabajo' ? 5 : 0;
  return {
    ...task,
    category: catKey,
    difficulty: diffKey,
    xp: spec.xp,
    gold: spec.gold + extraGold
  };
}

function getHairstyleLabel(character) {
  const list = character.gender === 'girl' ? GIRL_HAIRSTYLES : BOY_HAIRSTYLES;
  return (list.find((h) => h.id === character.hairStyle) || list[0]).label;
}

export default function HeroCabinPage({
  appState,
  updateState,
  onLogout,
  onShowBanner,
  onToast
}) {
  const [activeTab, setActiveTab] = useState('misiones');
  const [shopTab, setShopTab] = useState('character');
  const [editingTaskId, setEditingTaskId] = useState(null);

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('autocuidado');
  const [newDifficulty, setNewDifficulty] = useState('media');

  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('hogar');
  const [editDifficulty, setEditDifficulty] = useState('media');

  const windowCanvasRef = useRef(null);
  const bossCanvasRef = useRef(null);
  const merchantCanvasRef = useRef(null);

  const role = appState.activeRole;
  const isParent = role === 'parent';
  const isNormal = role === 'normal';
  const canEditOrDeleteTasks = isNormal || isParent;
  const showPlayerTabs = isNormal || role === 'child';

  useEffect(() => {
    if (!showPlayerTabs && activeTab !== 'misiones') {
      setActiveTab('misiones');
    }
  }, [showPlayerTabs, activeTab]);

  // Dibujar ventana exterior de la cabaña según la hora local
  useEffect(() => {
    const canvas = windowCanvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    let rafId = 0;

    const paintWindow = () => {
      g.imageSmoothingEnabled = false;
      const slot = TIME_PALETTES[getTimeSlotFromHour(new Date().getHours())];
      const wW = canvas.width;
      const wH = canvas.height;
      const bandH = Math.ceil((wH * 0.72) / slot.sky.length);

      for (let i = 0; i < slot.sky.length; i++) {
        g.fillStyle = slot.sky[i];
        g.fillRect(0, i * bandH, wW, bandH + 1);
      }

      g.fillStyle = slot.orbColor;
      g.fillRect(Math.round(wW * slot.orbX) - 7, Math.round(wH * slot.orbY) - 7, 14, 14);

      const groundY = Math.round(wH * 0.72);
      for (let x = 0; x < wW; x += 4) {
        const hh = Math.round(10 + Math.sin(x * 0.05 + 0.7) * 5);
        g.fillStyle = slot.hillFar;
        g.fillRect(x, groundY - hh, 4, hh + 2);
      }
      g.fillStyle = slot.grass;
      g.fillRect(0, groundY, wW, wH - groundY);

      rafId = requestAnimationFrame(paintWindow);
    };

    rafId = requestAnimationFrame(paintWindow);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Dibujar jefe semanal tierno
  useEffect(() => {
    const canvas = bossCanvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    let tick = 0;
    let rafId = 0;

    const paintBoss = () => {
      tick++;
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, canvas.width, canvas.height);

      const boss = WEEKLY_BOSSES[appState.bossIndex % WEEKLY_BOSSES.length];
      const bob = Math.round(Math.sin(tick * 0.07) * 2);
      const px = (x, y, w, h, col) => {
        g.fillStyle = col;
        g.fillRect(x * 4, y * 4, w * 4, h * 4);
      };

      if (boss.id === 'nube_procrastinacion') {
        px(5, 5 + bob, 11, 5, '#e8e4ff');
        px(7, 3 + bob, 7, 3, '#f4f2ff');
        px(7, 7 + bob, 2, 1.5, '#3d346b');
        px(12, 7 + bob, 2, 1.5, '#3d346b');
        px(9.5, 8.5 + bob, 2, 1, '#b56576');
      } else if (boss.id === 'monstruo_cobijas') {
        px(7, 3 + bob, 7, 9, '#d8f3dc');
        px(6, 5 + bob, 9, 6, '#b7e4c7');
        px(8, 6 + bob, 1.5, 1.5, '#2b2d42');
        px(11.5, 6 + bob, 1.5, 1.5, '#2b2d42');
        px(9.5, 8 + bob, 2, 1, '#e07a5f');
      } else {
        px(6, 8 + bob, 9, 4, '#fff8e7');
        px(7, 5.5 + bob, 7, 3, '#f3e5c2');
        px(8, 3.5 + bob, 5, 2.5, '#e6d3a3');
        px(8, 7 + bob, 1.5, 1.5, '#22263d');
        px(11.5, 7 + bob, 1.5, 1.5, '#22263d');
      }

      rafId = requestAnimationFrame(paintBoss);
    };

    rafId = requestAnimationFrame(paintBoss);
    return () => cancelAnimationFrame(rafId);
  }, [appState.bossIndex]);

  // Dibujar a Pippo el Zorrito Mercader cuando está abierta la tienda
  useEffect(() => {
    if (activeTab !== 'tienda') return;
    const canvas = merchantCanvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, canvas.width, canvas.height);

    const px = (x, y, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(x * 4, y * 4, w * 4, h * 4);
    };
    px(3, 2, 2, 3, '#e07a5f');
    px(9, 2, 2, 3, '#e07a5f');
    px(3, 4, 8, 6, '#f28f3b');
    px(5, 7, 4, 3, '#fff8eb');
    px(4.5, 6, 1.3, 1.3, '#22263d');
    px(8.2, 6, 1.3, 1.3, '#22263d');
    px(2, 10, 10, 4, '#8d5524');
  }, [activeTab]);

  const currentSlot = TIME_PALETTES[getTimeSlotFromHour(new Date().getHours())];
  const boss = WEEKLY_BOSSES[appState.bossIndex % WEEKLY_BOSSES.length];
  const hpPct = Math.max(0, Math.min(100, Math.round((appState.hp / Math.max(1, appState.maxHp)) * 100)));
  const bossPct = Math.max(0, Math.min(100, Math.round((appState.bossHp / boss.maxHp) * 100)));

  const handleAddTask = () => {
    if (!canEditOrDeleteTasks) {
      onShowBanner('Tu rol de hijo/a no permite crear misiones.', true);
      return;
    }
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) {
      onShowBanner('Escribe el nombre de la misión antes de añadirla.', true);
      return;
    }
    const catKey = TASK_CATEGORIES[newCategory] ? newCategory : 'hogar';
    const diffKey = DIFFICULTY_REWARDS[newDifficulty] ? newDifficulty : 'media';
    const spec = DIFFICULTY_REWARDS[diffKey];
    const extraGold = catKey === 'trabajo' ? 5 : 0;

    updateState((prev) => ({
      ...prev,
      tasks: [
        ...prev.tasks,
        {
          id: Date.now(),
          title: cleanTitle,
          category: catKey,
          difficulty: diffKey,
          xp: spec.xp,
          gold: spec.gold + extraGold,
          done: false
        }
      ]
    }));
    setNewTitle('');
  };

  const handleToggleTask = (taskId, checked) => {
    updateState((prev) => {
      let nextXp = prev.xp;
      let nextLevel = prev.level;
      let nextGold = prev.gold;
      let nextHp = prev.hp;
      let nextMaxHp = prev.maxHp;
      let nextBossIndex = prev.bossIndex;
      let nextBossHp = prev.bossHp;

      const updatedTasks = prev.tasks.map((raw) => {
        if (raw.id !== taskId) return raw;
        const norm = normalizeTask(raw);
        const diffInfo = DIFFICULTY_REWARDS[norm.difficulty];
        if (!norm.done && checked && prev.activeRole !== 'parent') {
          nextXp += norm.xp;
          nextGold += norm.gold;
          nextHp = Math.min(nextMaxHp, nextHp + 5);
          let leveled = false;
          while (nextXp >= 60) {
            nextXp -= 60;
            nextLevel += 1;
            nextMaxHp += 10;
            nextHp = nextMaxHp;
            leveled = true;
          }
          nextBossHp = Math.max(0, nextBossHp - diffInfo.dmg);
          if (nextBossHp === 0) {
            const currentBoss = WEEKLY_BOSSES[nextBossIndex % WEEKLY_BOSSES.length];
            nextGold += 15;
            nextXp += 20;
            nextBossIndex = (nextBossIndex + 1) % WEEKLY_BOSSES.length;
            nextBossHp = WEEKLY_BOSSES[nextBossIndex].maxHp;
            onToast(`¡${currentBoss.name.toUpperCase()} VENCIDO! +15 🪙`);
          } else {
            onToast(leveled ? `¡SUBISTE A NIVEL ${nextLevel}!` : `+${norm.xp} XP · +${norm.gold} 🪙`);
          }
        }
        return { ...raw, done: checked };
      });

      return {
        ...prev,
        xp: nextXp,
        level: nextLevel,
        gold: nextGold,
        hp: nextHp,
        maxHp: nextMaxHp,
        bossIndex: nextBossIndex,
        bossHp: nextBossHp,
        tasks: updatedTasks
      };
    });
  };

  const startEditingTask = (rawTask) => {
    const norm = normalizeTask(rawTask);
    if (editingTaskId === norm.id) {
      setEditingTaskId(null);
      return;
    }
    setEditingTaskId(norm.id);
    setEditTitle(norm.title);
    setEditCategory(norm.category);
    setEditDifficulty(norm.difficulty);
  };

  const saveEditedTask = (taskId) => {
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      onShowBanner('El nombre de la misión no puede estar vacío.', true);
      return;
    }
    const catKey = TASK_CATEGORIES[editCategory] ? editCategory : 'hogar';
    const diffKey = DIFFICULTY_REWARDS[editDifficulty] ? editDifficulty : 'media';
    const spec = DIFFICULTY_REWARDS[diffKey];
    const extraGold = catKey === 'trabajo' ? 5 : 0;

    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              title: cleanTitle,
              category: catKey,
              difficulty: diffKey,
              xp: spec.xp,
              gold: spec.gold + extraGold
            }
          : t
      )
    }));
    setEditingTaskId(null);
  };

  const handleDeleteTask = (taskId) => {
    if (!canEditOrDeleteTasks) return;
    if (editingTaskId === taskId) setEditingTaskId(null);
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId)
    }));
  };

  const handleCheckDailyHp = () => {
    const pending = appState.tasks.filter((t) => !t.done);
    if (!pending.length) {
      onShowBanner('¡Todas las misiones están completadas! Tu vida está a salvo.');
      return;
    }
    const loss = pending.reduce((sum, t) => sum + Math.max(5, Math.round(normalizeTask(t).xp * 0.4)), 0);
    updateState((prev) => ({
      ...prev,
      hp: Math.max(10, prev.hp - loss)
    }));
    onToast(`-${loss} ❤️ VIDA POR PENDIENTES`);
    onShowBanner(`Tenías ${pending.length} misión(es) sin completar y perdiste ${loss} puntos de vida (HP).`, true);
  };

  const handleBuyShopItem = (item) => {
    if (appState.ownedItems.includes(item.id)) return;
    if (appState.gold < item.price) {
      onShowBanner(`No tienes suficientes monedas (${item.price} 🪙 necesarios).`, true);
      return;
    }
    updateState((prev) => ({
      ...prev,
      gold: prev.gold - item.price,
      ownedItems: [...prev.ownedItems, item.id],
      cabinDecor:
        item.tab === 'cabin' && item.decorKey && !prev.cabinDecor.includes(item.decorKey)
          ? [...prev.cabinDecor, item.decorKey]
          : prev.cabinDecor
    }));
    onToast(`¡COMPRADO: ${item.name.toUpperCase()}!`);
  };

  const handleToggleEquip = (item) => {
    if (item.tab === 'character') {
      const current = appState.equipped[item.slot];
      updateState((prev) => ({
        ...prev,
        equipped: {
          ...prev.equipped,
          [item.slot]: current === item.id ? null : item.id
        }
      }));
    } else if (item.tab === 'cabin' && item.decorKey) {
      const active = appState.cabinDecor.includes(item.decorKey);
      updateState((prev) => ({
        ...prev,
        cabinDecor: active
          ? prev.cabinDecor.filter((k) => k !== item.decorKey)
          : [...prev.cabinDecor, item.decorKey]
      }));
    }
  };

  const handleRegenerateFamilyCode = () => {
    const nextCode = `DL-${Math.floor(1000 + Math.random() * 9000)}`;
    updateState((prev) => ({
      ...prev,
      familyLinkCode: nextCode
    }));
    onShowBanner(`Nuevo código único familiar generado: ${nextCode}`);
  };

  const handleHealPotion = () => {
    if (appState.gold < 15) {
      onShowBanner('Necesitas 15 monedas para tomar una poción de vida.', true);
      return;
    }
    updateState((prev) => ({
      ...prev,
      gold: prev.gold - 15,
      hp: Math.min(prev.maxHp, prev.hp + 25)
    }));
    onToast('+25 ❤️ HP CURADO');
  };

  const handleSwitchBoss = () => {
    const nextIndex = (appState.bossIndex + 1) % WEEKLY_BOSSES.length;
    const nextBoss = WEEKLY_BOSSES[nextIndex];
    updateState((prev) => ({
      ...prev,
      bossIndex: nextIndex,
      bossHp: nextBoss.maxHp
    }));
    onShowBanner(`Nuevo jefe semanal activo: ${nextBoss.name}.`);
  };

  return (
    <div id="roleWorkspacePanel">
      <div className="true-cabin-shell">
        <div className="cabin-header-bar">
          <div>
            <span className="cabin-role-tag">
              {isNormal
                ? '🏡 CABAÑA COZY · JUGADOR NORMAL'
                : isParent
                  ? '🏡 CABAÑA FAMILIAR · PADRE DE FAMILIA'
                  : '🏡 CABAÑA COZY · HIJO/A VINCULADO'}
            </span>
            <h2
              className="card-title pixel-title"
              style={{
                color: '#fff8ea',
                marginTop: '0.32rem',
                textShadow: '0 2px 0 rgba(20, 10, 5, 0.85)'
              }}
            >
              {isParent
                ? `Control familiar (${appState.email})`
                : `Cabaña de ${appState.character.name}`}
            </h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              onClick={handleCheckDailyHp}
              className="btn-ghost"
              title="Revisa tareas sin completar y aplica daño de vida"
            >
              💔 Revisar día
            </button>
            <button type="button" onClick={onLogout} className="btn-ghost">
              Cerrar sesión
            </button>
          </div>
        </div>

        <div className="cabin-architecture">
          <div className="cabin-pitched-roof" aria-hidden="true">
            <div className="cabin-attic-window" />
          </div>

          <div className="cabin-interior-body">
            <div className="cabin-stage-row">
              <div className="cabin-side-window" aria-label="Ventana de la cabaña hacia el exterior">
                <canvas
                  ref={windowCanvasRef}
                  width={160}
                  height={112}
                  style={{ width: '100%', height: '100%', display: 'block', imageRendering: 'pixelated' }}
                />
                <div className="window-mullion-v" />
                <div className="window-mullion-h" />
                <div className="window-sill-badge">
                  <span>🪟</span>
                  <span className="pixel-title" style={{ fontSize: '0.58rem' }}>
                    {currentSlot.label}
                  </span>
                </div>
              </div>

              <div className="cabin-center-hero">
                {!isParent ? (
                  <div>
                    <ChibiAvatarCanvas
                      character={appState.character}
                      equipped={appState.equipped}
                      width={96}
                      height={96}
                      style={{ width: '88px', height: '88px', display: 'block', margin: '0 auto' }}
                    />
                    <div
                      className="pixel-title"
                      style={{
                        fontSize: '0.76rem',
                        color: '#fff8ea',
                        textAlign: 'center',
                        textShadow: '0 2px 0 #2b170d'
                      }}
                    >
                      {appState.character.name.toUpperCase()}
                    </div>
                    <div
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        color: '#ffe8c2',
                        textAlign: 'center',
                        textShadow: '0 1px 2px #2b170d'
                      }}
                    >
                      {`${appState.character.gender === 'girl' ? 'Niña' : 'Niño'} · ${getHairstyleLabel(appState.character)}`}
                    </div>
                  </div>
                ) : (
                  <div className="code-banner" style={{ marginTop: 0 }}>
                    <div style={{ fontSize: '0.76rem', fontWeight: 900 }}>
                      Código único familiar:{' '}
                      <span className="code-pill pixel-title">{appState.familyLinkCode}</span>
                    </div>
                    <div
                      style={{
                        fontSize: '0.71rem',
                        fontWeight: 700,
                        color: 'var(--ink-soft)',
                        marginTop: '0.2rem'
                      }}
                    >
                      Hijo/a:{' '}
                      <strong>
                        {appState.childHasCharacter
                          ? `${appState.character.name} · Niv. ${appState.level} · HP ${appState.hp}/${appState.maxHp} · 🪙 ${appState.gold}`
                          : 'Aún no ha ingresado con el código único para crear su personaje'}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={handleRegenerateFamilyCode}
                      className="btn-ghost"
                      style={{ marginTop: '0.35rem' }}
                    >
                      Nuevo código
                    </button>
                  </div>
                )}
                <div className="cabin-rug-strip" aria-hidden="true" />
              </div>

              <div className="cabin-boss-card" aria-label="Jefe semanal tierno">
                <canvas
                  ref={bossCanvasRef}
                  width={84}
                  height={64}
                  style={{ width: '84px', height: '64px', imageRendering: 'pixelated' }}
                />
                <strong style={{ fontSize: '0.74rem', fontWeight: 900, color: 'var(--ink)' }}>
                  {boss.name}
                </strong>
                <span style={{ fontSize: '0.67rem', fontWeight: 700, color: 'var(--ink-soft)' }}>
                  {boss.hint}
                </span>
                <div className="boss-hp-track">
                  <div className="boss-hp-fill" style={{ width: `${bossPct}%` }} />
                </div>
                <span style={{ fontSize: '0.66rem', fontWeight: 800, color: 'var(--plum)' }}>
                  {`HP Jefe: ${appState.bossHp}/${boss.maxHp}`}
                </span>
              </div>
            </div>

            <div className="vitals-hud-strip">
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 900 }}>
                  <span>{`Niv. ${appState.level} · ❤️ HP ${appState.hp}/${appState.maxHp}`}</span>
                  <span style={{ color: 'var(--plum)' }}>{`${appState.xp}/60 XP · 🪙 ${appState.gold}`}</span>
                </div>
                <div className="hp-track" aria-hidden="true">
                  <div className="hp-fill" style={{ width: `${hpPct}%` }} />
                </div>
              </div>

              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--ink-soft)' }}>
                {isNormal
                  ? 'Control total: crea y edita categoría/complejidad, completa misiones para atacar al jefe y decora tu cabaña.'
                  : isParent
                    ? 'Permisos de padre/madre: crea, edita misión y complejidad (XP y monedas automáticas) o borra misiones.'
                    : `Solo completar misiones (código ${appState.familyLinkCode}): marca tareas para ganar XP, monedas y atacar al jefe.`}
              </div>

              <div className="cabin-decor-strip" style={{ marginTop: 0 }}>
                {appState.cabinDecor.map((dk) => {
                  const found = SHOP_CATALOG.find((x) => x.decorKey === dk);
                  if (!found) return null;
                  return (
                    <span key={dk} className="decor-chip">
                      {`${found.icon} ${found.name}`}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="cabin-tasks-floor">
        <nav className="main-nav-tabs" aria-label="Secciones principales de la cabaña">
          <button
            type="button"
            onClick={() => setActiveTab('misiones')}
            className={`main-nav-tab${activeTab === 'misiones' ? ' active' : ''}`}
          >
            ⚔️ MISIONES
          </button>
          {showPlayerTabs && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('tienda')}
                className={`main-nav-tab${activeTab === 'tienda' ? ' active' : ''}`}
              >
                🛍️ TIENDA
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('inventario')}
                className={`main-nav-tab${activeTab === 'inventario' ? ' active' : ''}`}
              >
                🎒 INVENTARIO
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('opciones')}
                className={`main-nav-tab${activeTab === 'opciones' ? ' active' : ''}`}
              >
                ⚙️ OPCIONES
              </button>
            </>
          )}
        </nav>

        {activeTab === 'misiones' && (
          <div>
            {canEditOrDeleteTasks && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Escribe una misión o meta..."
                  className="inp"
                  style={{ flex: 1, minWidth: '175px' }}
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="sel"
                  style={{ width: 'auto', minWidth: '185px' }}
                  aria-label="Categoría de la misión"
                >
                  {Object.values(TASK_CATEGORIES).map((c) => (
                    <option key={c.id} value={c.id}>
                      {`${c.icon} ${c.label}`}
                    </option>
                  ))}
                </select>
                <select
                  value={newDifficulty}
                  onChange={(e) => setNewDifficulty(e.target.value)}
                  className="sel"
                  style={{ width: 'auto', minWidth: '165px' }}
                  aria-label="Complejidad de la misión"
                >
                  {Object.entries(DIFFICULTY_REWARDS).map(([key, cfg]) => (
                    <option key={key} value={key}>
                      {`${cfg.label} (+${cfg.xp} XP · +${cfg.gold} 🪙)`}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={handleAddTask} className="btn-primary-mint">
                  + AÑADIR
                </button>
              </div>
            )}

            <ul className="quest-list">
              {appState.tasks.map((rawTask) => {
                const task = normalizeTask(rawTask);
                const diffInfo = DIFFICULTY_REWARDS[task.difficulty];
                const catInfo = TASK_CATEGORIES[task.category];
                const isEditing = canEditOrDeleteTasks && editingTaskId === task.id;

                return (
                  <li key={task.id} className="quest-item">
                    <div className="quest-row-top">
                      <label className="quest-label">
                        <input
                          type="checkbox"
                          checked={Boolean(task.done)}
                          onChange={(e) => handleToggleTask(task.id, e.target.checked)}
                          style={{ width: '17px', height: '17px', cursor: 'pointer' }}
                        />
                        <span className={task.done ? 'quest-done' : ''}>
                          {`${catInfo.icon} ${task.title} · ${catInfo.label} (+${task.xp} XP · +${task.gold} 🪙)`}
                        </span>
                        <span className={`diff-chip ${diffInfo.badgeClass}`}>{diffInfo.label}</span>
                      </label>

                      {canEditOrDeleteTasks && (
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            onClick={() => startEditingTask(task)}
                            className="btn-ghost"
                            style={{ padding: '0.32rem 0.58rem', fontSize: '0.73rem' }}
                          >
                            {isEditing ? 'Cerrar' : 'Editar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task.id)}
                            className="btn-danger-sm"
                          >
                            Borrar
                          </button>
                        </div>
                      )}
                    </div>

                    {isEditing && (
                      <div className="inline-edit-box">
                        <div className="two-col" style={{ gap: '0.55rem' }}>
                          <div>
                            <label className="lbl">Misión</label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="inp"
                            />
                          </div>
                          <div>
                            <label className="lbl">Categoría</label>
                            <select
                              value={editCategory}
                              onChange={(e) => setEditCategory(e.target.value)}
                              className="sel"
                            >
                              {Object.values(TASK_CATEGORIES).map((cObj) => (
                                <option key={cObj.id} value={cObj.id}>
                                  {`${cObj.icon} ${cObj.label}`}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="lbl">Complejidad (define XP y monedas)</label>
                            <select
                              value={editDifficulty}
                              onChange={(e) => setEditDifficulty(e.target.value)}
                              className="sel"
                            >
                              {Object.entries(DIFFICULTY_REWARDS).map(([key, cfg]) => (
                                <option key={key} value={key}>
                                  {`${cfg.label} (+${cfg.xp} XP · +${cfg.gold} 🪙)`}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div
                          style={{
                            marginTop: '0.6rem',
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: '0.45rem'
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => setEditingTaskId(null)}
                            className="btn-ghost"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEditedTask(task.id)}
                            className="btn-primary-mint"
                          >
                            GUARDAR
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {activeTab === 'tienda' && (
          <div>
            <div className="shop-merchant-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <canvas
                  ref={merchantCanvasRef}
                  width={56}
                  height={56}
                  style={{ width: '56px', height: '56px', imageRendering: 'pixelated' }}
                />
                <div>
                  <strong style={{ fontSize: '0.88rem' }}>Mostrador de Pippo el Zorrito Mercader</strong>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--ink-soft)' }}>
                    Equipa ropa y accesorios a tu héroe o decora tu cabaña cozy.
                  </div>
                </div>
              </div>
              <span className="code-pill pixel-title" style={{ fontSize: '0.76rem' }}>
                {`🪙 ${appState.gold}`}
              </span>
            </div>

            <div className="subtabs-row">
              <button
                type="button"
                onClick={() => setShopTab('character')}
                className={`subtab-btn${shopTab === 'character' ? ' active' : ''}`}
              >
                [PERSONAJE]
              </button>
              <button
                type="button"
                onClick={() => setShopTab('cabin')}
                className={`subtab-btn${shopTab === 'cabin' ? ' active' : ''}`}
              >
                [CABAÑA]
              </button>
            </div>

            <div className="shop-grid">
              {SHOP_CATALOG.filter((it) => it.tab === shopTab).map((item) => {
                const owned = appState.ownedItems.includes(item.id);
                return (
                  <div key={item.id} className="item-card">
                    <div>
                      <strong style={{ fontSize: '0.84rem' }}>{`${item.icon} ${item.name}`}</strong>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-soft)' }}>
                        {`Precio: ${item.price} 🪙`}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={owned}
                      onClick={() => handleBuyShopItem(item)}
                      className={owned ? 'btn-ghost' : 'btn-primary-mint'}
                    >
                      {owned ? 'Comprado' : 'Comprar'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'inventario' && (
          <div>
            <div className="equip-stage-grid">
              <div className="equip-slots-col">
                <div className="equip-slot-box">
                  <div style={{ fontSize: '0.68rem', color: 'var(--ink-soft)' }}>CABEZA</div>
                  <div>
                    {(() => {
                      const found = SHOP_CATALOG.find((x) => x.id === appState.equipped.head);
                      return found ? `${found.icon} ${found.name}` : 'Sin equipar';
                    })()}
                  </div>
                </div>
                <div className="equip-slot-box">
                  <div style={{ fontSize: '0.68rem', color: 'var(--ink-soft)' }}>CUERPO</div>
                  <div>
                    {(() => {
                      const found = SHOP_CATALOG.find((x) => x.id === appState.equipped.body);
                      return found ? `${found.icon} ${found.name}` : 'Atuendo base';
                    })()}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <ChibiAvatarCanvas
                  character={appState.character}
                  equipped={appState.equipped}
                  width={96}
                  height={96}
                  style={{ width: '92px', height: '92px' }}
                />
                <span className="pixel-title" style={{ fontSize: '0.72rem', marginTop: '0.25rem' }}>
                  {(appState.character.name || 'HÉROE').toUpperCase()}
                </span>
              </div>

              <div className="equip-slots-col">
                <div className="equip-slot-box">
                  <div style={{ fontSize: '0.68rem', color: 'var(--ink-soft)' }}>ARMA / HERRAMIENTA</div>
                  <div>
                    {(() => {
                      const found = SHOP_CATALOG.find((x) => x.id === appState.equipped.weapon);
                      return found ? `${found.icon} ${found.name}` : 'Sin equipar';
                    })()}
                  </div>
                </div>
                <div className="equip-slot-box">
                  <div style={{ fontSize: '0.68rem', color: 'var(--ink-soft)' }}>ACCESORIO</div>
                  <div>
                    {(() => {
                      const found = SHOP_CATALOG.find((x) => x.id === appState.equipped.acc);
                      return found ? `${found.icon} ${found.name}` : 'Sin equipar';
                    })()}
                  </div>
                </div>
              </div>
            </div>

            <strong style={{ fontSize: '0.84rem' }}>Ítems y decoración en tu baúl</strong>
            <div className="shop-grid">
              {appState.ownedItems.map((itemId) => {
                const meta = SHOP_CATALOG.find((x) => x.id === itemId);
                if (!meta) return null;
                const isEquipped = meta.tab === 'character' && appState.equipped[meta.slot] === meta.id;
                const activeDecor = meta.tab === 'cabin' && appState.cabinDecor.includes(meta.decorKey);

                return (
                  <div key={itemId} className="item-card">
                    <div>
                      <strong style={{ fontSize: '0.83rem' }}>{`${meta.icon} ${meta.name}`}</strong>
                      <div style={{ fontSize: '0.71rem', fontWeight: 700, color: 'var(--ink-soft)' }}>
                        {meta.tab === 'character' ? `Ranura: ${meta.slot}` : 'Decoración de cabaña'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleEquip(meta)}
                      className={
                        meta.tab === 'character' && !isEquipped ? 'btn-primary-mint' : 'btn-ghost'
                      }
                    >
                      {meta.tab === 'character'
                        ? isEquipped
                          ? 'DESEQUIPAR'
                          : 'EQUIPAR'
                        : activeDecor
                          ? 'Ocultar en cabaña'
                          : 'Poner en cabaña'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'opciones' && (
          <div>
            <div className="two-col">
              <div
                style={{
                  background: '#ffffff',
                  border: '1.5px solid rgba(34,38,61,0.14)',
                  borderRadius: '14px',
                  padding: '0.8rem'
                }}
              >
                <strong style={{ fontSize: '0.84rem' }}>Perfil y cuenta</strong>
                <div
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: 'var(--ink-soft)',
                    marginTop: '0.35rem',
                    lineHeight: 1.5
                  }}
                >
                  Correo: <strong>{appState.email || 'No registrado'}</strong>
                  <br />
                  Rol actual: <strong>{appState.activeRole}</strong>
                  <br />
                  Personaje: <strong>{appState.character.name || 'Sin crear'}</strong> · Nivel{' '}
                  <strong>{appState.level}</strong> · HP{' '}
                  <strong>{`${appState.hp}/${appState.maxHp}`}</strong>
                </div>
              </div>

              <div
                style={{
                  background: '#ffffff',
                  border: '1.5px solid rgba(34,38,61,0.14)',
                  borderRadius: '14px',
                  padding: '0.8rem'
                }}
              >
                <strong style={{ fontSize: '0.84rem' }}>Ajustes del juego</strong>
                <div style={{ marginTop: '0.45rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(appState.showToasts)}
                      onChange={(e) =>
                        updateState((prev) => ({ ...prev, showToasts: e.target.checked }))
                      }
                    />
                    Mostrar burbujas de XP, daño y vida
                  </label>
                  <button
                    type="button"
                    onClick={handleHealPotion}
                    className="btn-ghost"
                    style={{ alignSelf: 'flex-start' }}
                  >
                    🧪 Tomar poción de vida (+25 HP · 15 🪙)
                  </button>
                </div>
              </div>
            </div>

            <div style={{ marginTop: '0.85rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button type="button" onClick={handleSwitchBoss} className="btn-ghost">
                Cambiar jefe semanal
              </button>
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem('doublelevel_prototype_v1');
                  window.location.reload();
                }}
                className="btn-danger-sm"
              >
                Reiniciar progreso
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}