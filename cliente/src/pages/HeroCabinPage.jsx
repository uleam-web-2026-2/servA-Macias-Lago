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
  generateSecureChildCode,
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
  if (!character) return '';
  const list = character.gender === 'girl' ? GIRL_HAIRSTYLES : BOY_HAIRSTYLES;
  return (list.find((h) => h.id === character.hairStyle) || list[0]).label;
}

function hasCreatedCharacter(actor) {
  if (!actor) return false;
  const charName = actor.character && actor.character.name ? actor.character.name.trim() : '';
  return Boolean(actor.hasCharacter || charName);
}

export default function HeroCabinPage({
  appState,
  updateState,
  onLogout,
  onResetProgress,
  onShowBanner,
  onToast
}) {
  const [activeTab, setActiveTab] = useState('misiones');
  const [shopTab, setShopTab] = useState('character');
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [actionNotice, setActionNotice] = useState('');

  const [newChildName, setNewChildName] = useState('');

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
  const isChild = role === 'child';

  const childrenList = Array.isArray(appState.children) ? appState.children : [];
  const activeChild = isParent
    ? childrenList.find((c) => c.id === appState.activeChildId) || childrenList[0] || null
    : isChild
      ? childrenList.find((c) => c.id === appState.activeChildId) || null
      : null;

  const parentSheet = appState.parentPlayer || appState;
  const parentOwnChar = parentSheet.character || appState.character;
  const parentOwnEquipped = parentSheet.equipped || appState.equipped;
  const parentHasOwnChar = hasCreatedCharacter(parentSheet);

  const canManageTasks = isNormal || isParent;
  const showPlayerTabs = isNormal || isChild;

  const viewCharacter = isChild && activeChild ? activeChild.character : appState.character;
  const viewEquipped = isChild && activeChild ? activeChild.equipped : appState.equipped;
  const viewDecor = isChild && activeChild ? activeChild.cabinDecor : appState.cabinDecor;
  const viewOwnedItems = isChild && activeChild ? activeChild.ownedItems : appState.ownedItems;
  const viewXp = isChild && activeChild ? activeChild.xp : isParent && activeChild ? activeChild.xp : appState.xp;
  const viewLevel = isChild && activeChild ? activeChild.level : isParent && activeChild ? activeChild.level : appState.level;
  const viewGold = isChild && activeChild ? activeChild.gold : isParent && activeChild ? activeChild.gold : appState.gold;
  const viewHp = isChild && activeChild ? activeChild.hp : isParent && activeChild ? activeChild.hp : appState.hp;
  const viewMaxHp = isChild && activeChild ? activeChild.maxHp : isParent && activeChild ? activeChild.maxHp : appState.maxHp;
  const viewBossIndex = isChild && activeChild ? activeChild.bossIndex : isParent && activeChild ? activeChild.bossIndex : appState.bossIndex;
  const viewBossHp = isChild && activeChild ? activeChild.bossHp : isParent && activeChild ? activeChild.bossHp : appState.bossHp;

  const viewTasks = isChild
    ? activeChild
      ? activeChild.tasks || []
      : appState.tasks || []
    : isParent
      ? activeChild
        ? activeChild.tasks || []
        : []
      : appState.tasks || [];

  const notifyAction = (msg) => {
    setActionNotice(msg);
    if (typeof onShowBanner === 'function') {
      onShowBanner(msg);
    }
    if (typeof onToast === 'function') {
      onToast(msg.toUpperCase());
    }
    setTimeout(() => {
      setActionNotice((curr) => (curr === msg ? '' : curr));
    }, 2600);
  };

  useEffect(() => {
    if (!showPlayerTabs && activeTab !== 'misiones') {
      setActiveTab('misiones');
    }
  }, [showPlayerTabs, activeTab]);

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

      const boss = WEEKLY_BOSSES[viewBossIndex % WEEKLY_BOSSES.length];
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
  }, [viewBossIndex]);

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
  const boss = WEEKLY_BOSSES[viewBossIndex % WEEKLY_BOSSES.length];
  const hpPct = Math.max(0, Math.min(100, Math.round((viewHp / Math.max(1, viewMaxHp)) * 100)));
  const bossPct = Math.max(0, Math.min(100, Math.round((viewBossHp / boss.maxHp) * 100)));

  const mutateTargetActor = (prev, actorFn) => {
    if (isChild) {
      const targetId = prev.activeChildId;
      const nextChildren = (prev.children || []).map((ch) => {
        if (ch.id !== targetId) return ch;
        const updatedChild = actorFn(ch);
        return { ...ch, ...updatedChild };
      });
      const currentUpdated = nextChildren.find((c) => c.id === targetId) || prev;
      return {
        ...prev,
        children: nextChildren,
        xp: currentUpdated.xp,
        level: currentUpdated.level,
        gold: currentUpdated.gold,
        hp: currentUpdated.hp,
        maxHp: currentUpdated.maxHp,
        bossIndex: currentUpdated.bossIndex,
        bossHp: currentUpdated.bossHp,
        ownedItems: currentUpdated.ownedItems,
        equipped: currentUpdated.equipped,
        cabinDecor: currentUpdated.cabinDecor,
        character: currentUpdated.character,
        tasks: currentUpdated.tasks
      };
    }

    if (isParent) {
      if (!prev.activeChildId) return prev;
      const nextChildren = (prev.children || []).map((ch) => {
        if (ch.id !== prev.activeChildId) return ch;
        const updatedChild = actorFn(ch);
        return { ...ch, ...updatedChild };
      });
      return {
        ...prev,
        children: nextChildren
      };
    }

    const updatedNormal = actorFn(prev);
    return {
      ...prev,
      ...updatedNormal
    };
  };

  const handleAddChild = () => {
    if (!isParent) return;
    const cleanName = newChildName.trim();
    const childIndex = childrenList.length + 1;
    const displayLabel = cleanName || `Hijo/a ${childIndex}`;
    const newChild = {
      id: `child_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: displayLabel,
      inviteCode: generateSecureChildCode(),
      hasCharacter: false,
      xp: 0,
      level: 1,
      gold: 30,
      hp: 100,
      maxHp: 100,
      bossIndex: 0,
      bossHp: 120,
      ownedItems: ['potted_plant'],
      equipped: { head: null, body: null, weapon: null, acc: null },
      cabinDecor: ['potted_plant'],
      character: {
        name: '',
        gender: 'boy',
        hairStyle: 'boy_classic',
        skin: '#ffe5cc',
        hairColor: '#6e4730',
        hairLabel: 'Castaño',
        eyeColor: '#5c3a21',
        eyeLabel: 'Café',
        accessory: 'none'
      },
      tasks: []
    };

    updateState((prev) => ({
      ...prev,
      children: [...(prev.children || []), newChild],
      activeChildId: newChild.id
    }));
    setNewChildName('');
    setEditingTaskId(null);
    notifyAction(`Perfil creado para ${displayLabel}. Al entrar con su código creará su personaje.`);
  };

  const handleRegenerateChildCode = (childId) => {
    if (!isParent) return;
    const nextCode = generateSecureChildCode();
    updateState((prev) => ({
      ...prev,
      children: (prev.children || []).map((ch) =>
        ch.id === childId ? { ...ch, inviteCode: nextCode } : ch
      )
    }));
    notifyAction('Nuevo código generado exitosamente.');
  };

  const handleCopySpecificCode = (code) => {
    if (!code) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    const helper = document.createElement('textarea');
    helper.value = code;
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    document.body.removeChild(helper);
    notifyAction('Código copiado exitosamente.');
  };

  const handleAddTask = () => {
    if (!canManageTasks) {
      onShowBanner('Solo tu padre/madre o tu cuenta de jugador pueden crear o borrar misiones.', true);
      return;
    }
    if (isParent && !activeChild) {
      onShowBanner('Primero agrega o selecciona un hijo/a para asignarle misiones.', true);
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

    updateState((prev) =>
      mutateTargetActor(prev, (actor) => ({
        tasks: [
          ...(actor.tasks || []),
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
      }))
    );
    setNewTitle('');
  };

  const handleToggleTask = (taskId, checked) => {
    if (isParent) {
      onShowBanner('El padre/madre gestiona las misiones; el hijo/a las marca al completarlas.', true);
      return;
    }

    updateState((prev) =>
      mutateTargetActor(prev, (actor) => {
        let nextXp = actor.xp;
        let nextLevel = actor.level;
        let nextGold = actor.gold;
        let nextHp = actor.hp;
        let nextMaxHp = actor.maxHp;
        let nextBossIndex = actor.bossIndex;
        let nextBossHp = actor.bossHp;

        const updatedTasks = (actor.tasks || []).map((raw) => {
          if (raw.id !== taskId) return raw;
          const norm = normalizeTask(raw);
          const diffInfo = DIFFICULTY_REWARDS[norm.difficulty];
          if (!norm.done && checked) {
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
          xp: nextXp,
          level: nextLevel,
          gold: nextGold,
          hp: nextHp,
          maxHp: nextMaxHp,
          bossIndex: nextBossIndex,
          bossHp: nextBossHp,
          tasks: updatedTasks
        };
      })
    );
  };

  const startEditingTask = (rawTask) => {
    if (!canManageTasks) return;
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
    if (!canManageTasks) return;
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      onShowBanner('El nombre de la misión no puede estar vacío.', true);
      return;
    }
    const catKey = TASK_CATEGORIES[editCategory] ? editCategory : 'hogar';
    const diffKey = DIFFICULTY_REWARDS[editDifficulty] ? editDifficulty : 'media';
    const spec = DIFFICULTY_REWARDS[diffKey];
    const extraGold = catKey === 'trabajo' ? 5 : 0;

    updateState((prev) =>
      mutateTargetActor(prev, (actor) => ({
        tasks: (actor.tasks || []).map((t) =>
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
      }))
    );
    setEditingTaskId(null);
  };

  const handleDeleteTask = (taskId) => {
    if (!canManageTasks) return;
    if (editingTaskId === taskId) setEditingTaskId(null);
    updateState((prev) =>
      mutateTargetActor(prev, (actor) => ({
        tasks: (actor.tasks || []).filter((t) => t.id !== taskId)
      }))
    );
  };

  const handleCheckDailyHp = () => {
    if (isParent) {
      onShowBanner('Selecciona una misión o revisa el avance de cada hijo/a desde su perfil.', true);
      return;
    }
    const pending = viewTasks.filter((t) => !t.done);
    if (!pending.length) {
      onShowBanner('¡Todas las misiones están completadas! Tu vida está a salvo.');
      return;
    }
    const loss = pending.reduce((sum, t) => sum + Math.max(5, Math.round(normalizeTask(t).xp * 0.4)), 0);
    updateState((prev) =>
      mutateTargetActor(prev, (actor) => ({
        hp: Math.max(10, actor.hp - loss)
      }))
    );
    onToast(`-${loss} ❤️ VIDA POR PENDIENTES`);
    onShowBanner(`Tenías ${pending.length} misión(es) sin completar y perdiste ${loss} puntos de vida (HP).`, true);
  };

  const handleBuyShopItem = (item) => {
    if (!showPlayerTabs) return;
    if (viewOwnedItems.includes(item.id)) return;
    if (viewGold < item.price) {
      onShowBanner(`No tienes suficientes monedas (${item.price} 🪙 necesarios).`, true);
      return;
    }
    updateState((prev) =>
      mutateTargetActor(prev, (actor) => ({
        gold: actor.gold - item.price,
        ownedItems: [...actor.ownedItems, item.id],
        cabinDecor:
          item.tab === 'cabin' && item.decorKey && !actor.cabinDecor.includes(item.decorKey)
            ? [...actor.cabinDecor, item.decorKey]
            : actor.cabinDecor
      }))
    );
    onToast(`¡COMPRADO: ${item.name.toUpperCase()}!`);
  };

  const handleToggleEquip = (item) => {
    if (!showPlayerTabs) return;
    updateState((prev) =>
      mutateTargetActor(prev, (actor) => {
        if (item.tab === 'character') {
          const current = actor.equipped[item.slot];
          return {
            equipped: {
              ...actor.equipped,
              [item.slot]: current === item.id ? null : item.id
            }
          };
        }
        if (item.tab === 'cabin' && item.decorKey) {
          const active = actor.cabinDecor.includes(item.decorKey);
          return {
            cabinDecor: active
              ? actor.cabinDecor.filter((k) => k !== item.decorKey)
              : [...actor.cabinDecor, item.decorKey]
          };
        }
        return {};
      })
    );
  };

  const handleHealPotion = () => {
    if (!showPlayerTabs) return;
    if (viewGold < 15) {
      onShowBanner('Necesitas 15 monedas para tomar una poción de vida.', true);
      return;
    }
    updateState((prev) =>
      mutateTargetActor(prev, (actor) => ({
        gold: actor.gold - 15,
        hp: Math.min(actor.maxHp, actor.hp + 25)
      }))
    );
    onToast('+25 ❤️ HP CURADO');
  };

  const handleSwitchBoss = () => {
    if (!showPlayerTabs) return;
    const nextIndex = (viewBossIndex + 1) % WEEKLY_BOSSES.length;
    const nextBoss = WEEKLY_BOSSES[nextIndex];
    updateState((prev) =>
      mutateTargetActor(prev, () => ({
        bossIndex: nextIndex,
        bossHp: nextBoss.maxHp
      }))
    );
    onShowBanner(`Nuevo jefe semanal activo: ${nextBoss.name}.`);
  };

  return (
    <div id="roleWorkspacePanel">
      <div className="true-cabin-shell">
        <div className="cabin-header-bar">
          <div>
            <span className="cabin-role-tag">
              {isNormal
                ? '🏡 CABAÑA COZY · JUGADOR'
                : isParent
                  ? '🏡 PANEL FAMILIAR · PADRE DE FAMILIA'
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
                : `Cabaña de ${viewCharacter.name || activeChild?.label || 'Héroe'}`}
            </h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {showPlayerTabs && (
              <button
                type="button"
                onClick={handleCheckDailyHp}
                className="btn-ghost"
                title="Revisa tareas sin completar y aplica daño de vida"
              >
                💔 Revisar día
              </button>
            )}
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
            {actionNotice && (
              <div
                role="status"
                style={{
                  background: '#e6f9ed',
                  color: '#145a32',
                  border: '1.5px solid #2ecc71',
                  borderRadius: '12px',
                  padding: '0.55rem 0.8rem',
                  fontSize: '0.8rem',
                  fontWeight: 900,
                  marginBottom: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem'
                }}
              >
                <span>✓ {actionNotice}</span>
                <button
                  type="button"
                  onClick={() => setActionNotice('')}
                  style={{
                    border: 0,
                    background: 'transparent',
                    color: 'inherit',
                    fontWeight: 900,
                    cursor: 'pointer'
                  }}
                >
                  ✕
                </button>
              </div>
            )}

            {isParent && (
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.9)',
                  borderRadius: '14px',
                  padding: '0.75rem',
                  marginBottom: '0.85rem',
                  border: '1.5px solid rgba(34, 38, 61, 0.14)'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '0.55rem'
                  }}
                >
                  <strong style={{ fontSize: '0.84rem' }}>
                    Hijos vinculados en tu familia ({childrenList.length})
                  </strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <input
                      type="text"
                      value={newChildName}
                      onChange={(e) => setNewChildName(e.target.value)}
                      placeholder="Apodo o nombre inicial..."
                      className="inp"
                      style={{ width: '205px', padding: '0.4rem 0.65rem', fontSize: '0.78rem' }}
                    />
                    <button type="button" onClick={handleAddChild} className="btn-primary-mint">
                      + AGREGAR HIJO/A
                    </button>
                  </div>
                </div>

                {childrenList.length === 0 ? (
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-soft)', fontWeight: 700 }}>
                    Aún no agregaste hijos. Crea un perfil arriba para generar su código único de acceso.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {childrenList.map((ch) => {
                      const selected = activeChild && activeChild.id === ch.id;
                      const cName =
                        (ch.hasCharacter && ch.character && ch.character.name) || ch.label;
                      return (
                        <div
                          key={ch.id}
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.5rem',
                            padding: '0.5rem 0.65rem',
                            borderRadius: '10px',
                            background: selected ? 'rgba(120, 227, 164, 0.22)' : '#f8f9fc',
                            border: selected ? '1.5px solid #2a9d8f' : '1px solid rgba(34,38,61,0.12)'
                          }}
                        >
                          <div>
                            <strong style={{ fontSize: '0.82rem' }}>{cName}</strong>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                color: 'var(--ink-soft)',
                                marginLeft: '0.45rem',
                                fontWeight: 700
                              }}
                            >
                              {`${ch.hasCharacter ? 'Personaje creado' : 'Crea personaje al entrar'} · Niv. ${ch.level} · 🪙 ${ch.gold} · ❤️ ${ch.hp}/${ch.maxHp} · Misiones: ${(ch.tasks || []).length}`}
                            </span>
                            <div
                              style={{
                                fontSize: '0.7rem',
                                color: 'var(--plum)',
                                fontWeight: 800,
                                marginTop: '0.15rem'
                              }}
                            >
                              Código único: <span className="pixel-mini">{ch.inviteCode}</span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTaskId(null);
                                updateState((prev) => ({ ...prev, activeChildId: ch.id }));
                              }}
                              className={selected ? 'btn-primary-mint' : 'btn-ghost'}
                              style={{ padding: '0.3rem 0.55rem', fontSize: '0.72rem' }}
                            >
                              {selected ? 'Gestionando' : 'Gestionar misiones'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopySpecificCode(ch.inviteCode)}
                              className="btn-ghost"
                              style={{ padding: '0.3rem 0.55rem', fontSize: '0.72rem' }}
                            >
                              Copiar código
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRegenerateChildCode(ch.id)}
                              className="btn-ghost"
                              style={{ padding: '0.3rem 0.55rem', fontSize: '0.72rem' }}
                            >
                              Nuevo código
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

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
                {isParent ? (
                  parentHasOwnChar ? (
                    <div>
                      <ChibiAvatarCanvas
                        character={parentOwnChar}
                        equipped={parentOwnEquipped}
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
                        {(parentOwnChar.name || 'PAPÁ / MAMÁ').toUpperCase()}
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
                        {`${parentOwnChar.gender === 'girl' ? 'Niña' : 'Niño'} · ${getHairstyleLabel(parentOwnChar)}`}
                      </div>
                    </div>
                  ) : (
                    <div className="code-banner" style={{ marginTop: 0 }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 900 }}>
                        Tu cuenta de padre no tiene personaje propio creado aún.
                      </div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--ink-soft)', marginTop: '0.2rem' }}>
                        Si entras como Jugador con tu correo podrás crear tu propio personaje.
                      </div>
                    </div>
                  )
                ) : (
                  <div>
                    <ChibiAvatarCanvas
                      character={viewCharacter}
                      equipped={viewEquipped}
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
                      {(viewCharacter.name || activeChild?.label || 'HÉROE').toUpperCase()}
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
                      {`${viewCharacter.gender === 'girl' ? 'Niña' : 'Niño'} · ${getHairstyleLabel(viewCharacter)}`}
                    </div>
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
                  {`HP Jefe: ${viewBossHp}/${boss.maxHp}`}
                </span>
              </div>
            </div>

            <div className="vitals-hud-strip">
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.76rem',
                    fontWeight: 900
                  }}
                >
                  <span>{`Niv. ${viewLevel} · ❤️ HP ${viewHp}/${viewMaxHp}`}</span>
                  <span style={{ color: 'var(--plum)' }}>{`${viewXp}/60 XP · 🪙 ${viewGold}`}</span>
                </div>
                <div className="hp-track" aria-hidden="true">
                  <div className="hp-fill" style={{ width: `${hpPct}%` }} />
                </div>
              </div>

              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--ink-soft)' }}>
                {isNormal
                  ? 'Control total: crea y edita categoría/complejidad, completa misiones para atacar al jefe y decora tu cabaña.'
                  : isParent
                    ? activeChild
                      ? `Gestionando misiones de ${(activeChild.hasCharacter && activeChild.character && activeChild.character.name) || activeChild.label}. Solo tú puedes crear, editar o borrar sus misiones.`
                      : 'Agrega o selecciona un hijo/a para gestionar sus misiones.'
                    : 'Perfil de hijo/a: marca tus misiones para ganar XP, monedas y atacar al jefe. No puedes borrar ni editar misiones.'}
              </div>

              <div className="cabin-decor-strip" style={{ marginTop: 0 }}>
                {viewDecor.map((dk) => {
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
            {canManageTasks && (!isParent || activeChild) && (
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
              {viewTasks.map((rawTask) => {
                const task = normalizeTask(rawTask);
                const diffInfo = DIFFICULTY_REWARDS[task.difficulty];
                const catInfo = TASK_CATEGORIES[task.category];
                const isEditing = canManageTasks && editingTaskId === task.id;

                return (
                  <li key={task.id} className="quest-item">
                    <div className="quest-row-top">
                      <label className="quest-label">
                        <input
                          type="checkbox"
                          checked={Boolean(task.done)}
                          disabled={isParent}
                          onChange={(e) => handleToggleTask(task.id, e.target.checked)}
                          style={{ width: '17px', height: '17px', cursor: isParent ? 'default' : 'pointer' }}
                        />
                        <span className={task.done ? 'quest-done' : ''}>
                          {`${catInfo.icon} ${task.title} · ${catInfo.label} (+${task.xp} XP · +${task.gold} 🪙)`}
                        </span>
                        <span className={`diff-chip ${diffInfo.badgeClass}`}>{diffInfo.label}</span>
                      </label>

                      {canManageTasks && (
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

        {activeTab === 'tienda' && showPlayerTabs && (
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
                {`🪙 ${viewGold}`}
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
                const owned = viewOwnedItems.includes(item.id);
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

        {activeTab === 'inventario' && showPlayerTabs && (
          <div>
            <div className="equip-stage-grid">
              <div className="equip-slots-col">
                <div className="equip-slot-box">
                  <div style={{ fontSize: '0.68rem', color: 'var(--ink-soft)' }}>CABEZA</div>
                  <div>
                    {(() => {
                      const found = SHOP_CATALOG.find((x) => x.id === viewEquipped.head);
                      return found ? `${found.icon} ${found.name}` : 'Sin equipar';
                    })()}
                  </div>
                </div>
                <div className="equip-slot-box">
                  <div style={{ fontSize: '0.68rem', color: 'var(--ink-soft)' }}>CUERPO</div>
                  <div>
                    {(() => {
                      const found = SHOP_CATALOG.find((x) => x.id === viewEquipped.body);
                      return found ? `${found.icon} ${found.name}` : 'Atuendo base';
                    })()}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <ChibiAvatarCanvas
                  character={viewCharacter}
                  equipped={viewEquipped}
                  width={96}
                  height={96}
                  style={{ width: '92px', height: '92px' }}
                />
                <span className="pixel-title" style={{ fontSize: '0.72rem', marginTop: '0.25rem' }}>
                  {(viewCharacter.name || activeChild?.label || 'HÉROE').toUpperCase()}
                </span>
              </div>

              <div className="equip-slots-col">
                <div className="equip-slot-box">
                  <div style={{ fontSize: '0.68rem', color: 'var(--ink-soft)' }}>ARMA / HERRAMIENTA</div>
                  <div>
                    {(() => {
                      const found = SHOP_CATALOG.find((x) => x.id === viewEquipped.weapon);
                      return found ? `${found.icon} ${found.name}` : 'Sin equipar';
                    })()}
                  </div>
                </div>
                <div className="equip-slot-box">
                  <div style={{ fontSize: '0.68rem', color: 'var(--ink-soft)' }}>ACCESORIO</div>
                  <div>
                    {(() => {
                      const found = SHOP_CATALOG.find((x) => x.id === viewEquipped.acc);
                      return found ? `${found.icon} ${found.name}` : 'Sin equipar';
                    })()}
                  </div>
                </div>
              </div>
            </div>

            <strong style={{ fontSize: '0.84rem' }}>Ítems y decoración en tu baúl</strong>
            <div className="shop-grid">
              {viewOwnedItems.map((itemId) => {
                const meta = SHOP_CATALOG.find((x) => x.id === itemId);
                if (!meta) return null;
                const isEquipped = meta.tab === 'character' && viewEquipped[meta.slot] === meta.id;
                const activeDecor = meta.tab === 'cabin' && viewDecor.includes(meta.decorKey);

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

        {activeTab === 'opciones' && showPlayerTabs && (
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
                  {isChild ? (
                    <>
                      Modo: <strong>Hijo/a vinculado</strong>
                      <br />
                    </>
                  ) : (
                    <>
                      Correo: <strong>{appState.email || 'No registrado'}</strong>
                      <br />
                    </>
                  )}
                  Rol actual: <strong>{role}</strong>
                  <br />
                  Personaje: <strong>{viewCharacter.name || activeChild?.label || 'Sin crear'}</strong> · Nivel{' '}
                  <strong>{viewLevel}</strong> · HP{' '}
                  <strong>{`${viewHp}/${viewMaxHp}`}</strong>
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
              {isNormal && (
                <button
                  type="button"
                  onClick={() => {
                    if (typeof onResetProgress === 'function') {
                      onResetProgress();
                    } else {
                      localStorage.removeItem('doublelevel_prototype_v1');
                      window.location.reload();
                    }
                  }}
                  className="btn-danger-sm"
                >
                  Reiniciar progreso
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}