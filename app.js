/* ==========================================================================
   抽屉地图 · Drawer Atlas — Core Application Engine
   ========================================================================== */

(() => {
  const STORAGE_KEY = 'drawer_atlas_state_v1';
  const PREF_KEY = 'drawer_atlas_prefs_v1';
  const DUST_DAYS = 180;
  const DAY_MS = 86400000;

  const {
    CATEGORIES,
    FINISHES,
    ARCHETYPES,
    expandQueryTerms,
    inferCategory,
    createSampleHome,
    createBlankHome
  } = window.DRAWER_ATLAS_DATA;

  let state = loadState();
  let prefs = loadPrefs();

  // Transient UI state
  let activeFilter = 'all';
  let searchQuery = '';
  let locatedItemId = null;
  let locatedDrawerId = null;
  let locateTimer = null;
  let lastDeletedUndo = null; // { item, roomId, furnitureId, drawerId }
  let currentWayfindingPayload = null;
  let selectedArchetypeId = ARCHETYPES[0].id;
  let selectedFinishId = FINISHES[0].id;
  let dragContext = null; // { type: 'item' | 'furniture', id, sourceDrawerId, sourceFurnitureId }

  // DOM References
  const el = {
    searchInput: document.getElementById('radar-search-input'),
    searchClearBtn: document.getElementById('btn-search-clear'),
    resultsPanel: document.getElementById('radar-results-panel'),
    resultsCaption: document.getElementById('radar-results-caption'),
    resultsList: document.getElementById('radar-results-list'),
    filterChips: document.getElementById('quick-filter-chips'),
    inventorySummary: document.getElementById('inventory-summary'),
    patrolStrip: document.getElementById('patrol-strip'),
    roomTabs: document.getElementById('room-tabs'),
    floorplan: document.getElementById('room-floorplan'),
    toastRegion: document.getElementById('toast-region'),
    soundLabel: document.getElementById('sound-icon-label'),
    themeLabel: document.getElementById('theme-icon-label'),
    metaThemeColor: document.getElementById('meta-theme-color')
  };

  /* ------------------------------------------------------------------------
     Persistence & Preferences
     ------------------------------------------------------------------------ */

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.rooms) && parsed.rooms.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to parse saved state, falling back to sample home.', e);
    }
    const sample = createSampleHome();
    saveState(sample);
    return sample;
  }

  function saveState(nextState = state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (e) {
      console.warn('Failed to save state to localStorage.', e);
    }
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (raw) {
        return Object.assign({ theme: 'day', sound: true }, JSON.parse(raw));
      }
    } catch (_) {}
    return { theme: 'day', sound: true };
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  const ICON_SOUND_ON = `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
  const ICON_SOUND_OFF = `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
  const ICON_MOON = `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
  const ICON_SUN = `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`;

  function applyPrefs() {
    const isNight = prefs.theme === 'night';
    document.documentElement.setAttribute('data-theme', isNight ? 'night' : 'day');
    el.themeLabel.innerHTML = isNight ? ICON_SUN : ICON_MOON;
    if (el.metaThemeColor) {
      el.metaThemeColor.setAttribute('content', isNight ? '#1F1C18' : '#F4EFE6');
    }
    window.DRAWER_AUDIO.setEnabled(prefs.sound);
    el.soundLabel.innerHTML = prefs.sound ? ICON_SOUND_ON : ICON_SOUND_OFF;
  }

  /* ------------------------------------------------------------------------
     Data Traversal & Status Helpers
     ------------------------------------------------------------------------ */

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getActiveRoom() {
    let room = state.rooms.find((r) => r.id === state.activeRoomId);
    if (!room) {
      room = state.rooms[0];
      if (room) state.activeRoomId = room.id;
    }
    return room;
  }

  function getAllItemRecords() {
    const records = [];
    for (const room of state.rooms) {
      for (const furniture of room.furnitures || []) {
        for (const drawer of furniture.drawers || []) {
          for (const item of drawer.items || []) {
            records.push({ item, drawer, furniture, room });
          }
        }
      }
    }
    return records;
  }

  function findItemRecord(itemId) {
    return getAllItemRecords().find((rec) => rec.item.id === itemId) || null;
  }

  function isItemDusty(item) {
    if (!item.updatedAt) return false;
    return Date.now() - item.updatedAt > DUST_DAYS * DAY_MS;
  }

  function getItemExpiryStatus(item) {
    if (!item.expiry) return '';
    const now = new Date();
    const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const soonDate = new Date(now.getFullYear(), now.getMonth() + 2, 1);
    const soonYM = `${soonDate.getFullYear()}-${String(soonDate.getMonth() + 1).padStart(2, '0')}`;
    if (item.expiry < curYM) return 'expired';
    if (item.expiry <= soonYM) return 'soon';
    return '';
  }

  function isItemAttention(item) {
    const exp = getItemExpiryStatus(item);
    return item.stock === 'out' || item.stock === 'low' || exp === 'expired' || exp === 'soon';
  }

  function formatRelativeDays(ts) {
    if (!ts) return '刚刚记录';
    const days = Math.max(0, Math.floor((Date.now() - ts) / DAY_MS));
    if (days === 0) return '今天刚清点';
    if (days < 30) return `${days} 天前清点`;
    const months = Math.floor(days / 30);
    return `${months} 个月前清点（共 ${days} 天）`;
  }

  /* ------------------------------------------------------------------------
     Search & Filter Logic
     ------------------------------------------------------------------------ */

  function getFilteredRecords() {
    const all = getAllItemRecords();
    const q = searchQuery.trim();
    const terms = expandQueryTerms(q);

    return all.filter(({ item, drawer, furniture, room }) => {
      if (activeFilter !== 'all') {
        if (activeFilter === 'attention' && !isItemAttention(item)) return false;
        else if (activeFilter === 'dusty' && !isItemDusty(item)) return false;
        else if (
          activeFilter !== 'attention' &&
          activeFilter !== 'dusty' &&
          item.category !== activeFilter
        ) {
          return false;
        }
      }

      if (terms.length === 0) return true;

      const haystack = [
        item.name,
        item.category,
        item.note,
        drawer.name,
        furniture.name,
        room.name
      ]
        .join(' ')
        .toLowerCase();

      return terms.some((t) => haystack.includes(t));
    });
  }

  function locateItem(itemId) {
    const rec = findItemRecord(itemId);
    if (!rec) return;

    state.activeRoomId = rec.room.id;
    rec.drawer.open = true;
    locatedItemId = rec.item.id;
    locatedDrawerId = rec.drawer.id;
    saveState();

    window.DRAWER_AUDIO.playRadarLocate();
    renderAll();

    requestAnimationFrame(() => {
      const targetEl = document.querySelector(`[data-drawer-id="${CSS.escape(rec.drawer.id)}"]`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

    if (locateTimer) clearTimeout(locateTimer);
    locateTimer = setTimeout(() => {
      locatedItemId = null;
      locatedDrawerId = null;
      renderFloorplan();
    }, 4800);
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */

  function renderAll() {
    renderFilterChipsAndStats();
    renderSearchResults();
    renderPatrolStrip();
    renderRoomTabs();
    renderFloorplan();
  }

  function renderFilterChipsAndStats() {
    const all = getAllItemRecords();
    const furnitureCount = state.rooms.reduce((sum, r) => sum + (r.furnitures?.length || 0), 0);
    el.inventorySummary.textContent = `${state.rooms.length} 间房 · ${furnitureCount} 件家具 · ${all.length} 件物品`;

    const attentionCount = all.filter((r) => isItemAttention(r.item)).length;
    const dustyCount = all.filter((r) => isItemDusty(r.item)).length;

    const chips = [
      { id: 'all', label: '全部', count: all.length },
      ...CATEGORIES.map((c) => ({
        id: c.id,
        label: c.label,
        count: all.filter((r) => r.item.category === c.id).length
      })).filter((c) => c.count > 0),
      { id: 'attention', label: '效期与补货', count: attentionCount },
      { id: 'dusty', label: '落灰待清点', count: dustyCount }
    ];

    el.filterChips.innerHTML =
      `<span class="chip-label">雷达快筛：</span>` +
      chips
        .map(
          (ch) => `
        <button
          type="button"
          class="filter-chip ${activeFilter === ch.id ? 'is-active' : ''}"
          data-filter-id="${escapeHtml(ch.id)}"
        >
          <span>${escapeHtml(ch.label)}</span>
          <span class="chip-count">${ch.count}</span>
        </button>`
        )
        .join('');
  }

  function renderSearchResults() {
    const hasQuery = searchQuery.trim().length > 0;
    el.searchClearBtn.hidden = !hasQuery && activeFilter === 'all';

    if (!hasQuery && activeFilter === 'all') {
      el.resultsPanel.hidden = true;
      el.resultsList.innerHTML = '';
      return;
    }

    const hits = getFilteredRecords();
    el.resultsPanel.hidden = false;
    el.resultsCaption.textContent = hasQuery
      ? `搜索「${searchQuery.trim()}」命中 ${hits.length} 件物品（支持近义词联想）`
      : `筛选「${activeFilter === 'attention' ? '效期与补货' : activeFilter === 'dusty' ? '落灰待清点' : activeFilter}」共 ${hits.length} 件物品`;

    if (hits.length === 0) {
      el.resultsList.innerHTML = `
        <div class="empty-drawer-hint" style="grid-column: 1 / -1; padding: 8px 2px;">
          没有找到匹配的物品。要不要点右上角「+ 速记归位」把它记进去？
        </div>`;
      return;
    }

    el.resultsList.innerHTML = hits
      .map(({ item, drawer, furniture, room }) => {
        const expStatus = getItemExpiryStatus(item);
        let badgeHtml = '';
        if (item.stock === 'out') badgeHtml = `<span class="item-flag">需补货</span>`;
        else if (expStatus === 'expired') badgeHtml = `<span class="item-flag">已过期</span>`;
        else if (expStatus === 'soon') badgeHtml = `<span class="item-flag">临期</span>`;
        else if (isItemDusty(item)) badgeHtml = `<span class="item-flag">落灰</span>`;

        return `
        <button type="button" class="radar-hit-card" role="listitem" data-locate-id="${escapeHtml(item.id)}">
          <div class="radar-hit-main">
            <div class="radar-hit-title">
              <span>${escapeHtml(item.name)}</span>
              ${badgeHtml}
            </div>
            <div class="radar-hit-path">
              ${escapeHtml(room.name)} ▸ ${escapeHtml(furniture.name)} ▸ ${escapeHtml(drawer.name)}
              ${item.note ? ` · ${escapeHtml(item.note)}` : ''}
            </div>
          </div>
          <span class="radar-hit-action">脉冲定位</span>
        </button>`;
      })
      .join('');
  }

  function renderPatrolStrip() {
    const all = getAllItemRecords();
    const urgent = all.filter((r) => isItemAttention(r.item));
    const dusty = all.filter((r) => isItemDusty(r.item));

    if (urgent.length === 0 && dusty.length === 0) {
      el.patrolStrip.hidden = true;
      return;
    }

    el.patrolStrip.hidden = false;
    const previewItems = [...urgent.slice(0, 3), ...dusty.slice(0, Math.max(0, 3 - urgent.length))];

    el.patrolStrip.innerHTML = `
      <div class="patrol-items-inline">
        <span class="patrol-badge">收纳巡检</span>
        <span>
          ${urgent.length > 0 ? `<strong>${urgent.length}</strong> 件临期或需补货` : ''}
          ${urgent.length > 0 && dusty.length > 0 ? ' · ' : ''}
          ${dusty.length > 0 ? `<strong>${dusty.length}</strong> 件超半年未动（落灰）` : ''}
        </span>
        ${previewItems
          .map(({ item }) => {
            const exp = getItemExpiryStatus(item);
            const suffix =
              item.stock === 'out'
                ? '需补货'
                : exp === 'expired'
                  ? '已过期'
                  : exp === 'soon'
                    ? '快到期'
                    : item.stock === 'low'
                      ? '见底'
                      : '落灰';
            return `<button type="button" class="patrol-link-btn" data-locate-id="${escapeHtml(item.id)}">${escapeHtml(item.name)} · ${suffix}</button>`;
          })
          .join('')}
      </div>
      <div style="display:flex; gap:6px;">
        ${urgent.length > 0 ? `<button type="button" class="btn btn-quiet" data-quick-filter="attention" style="padding:3px 8px; font-size:0.78rem;">查看全部待补货</button>` : ''}
        ${dusty.length > 0 ? `<button type="button" class="btn btn-quiet" data-quick-filter="dusty" style="padding:3px 8px; font-size:0.78rem;">查看落灰旧物</button>` : ''}
      </div>
    `;
  }

  function renderRoomTabs() {
    const activeRoom = getActiveRoom();
    el.roomTabs.innerHTML =
      state.rooms
        .map((room, idx) => {
          const itemCount = (room.furnitures || []).reduce(
            (sum, f) => sum + (f.drawers || []).reduce((s2, d) => s2 + (d.items?.length || 0), 0),
            0
          );
          const isActive = activeRoom && room.id === activeRoom.id;
          return `
          <button
            type="button"
            role="tab"
            aria-selected="${isActive ? 'true' : 'false'}"
            class="room-tab ${isActive ? 'is-active' : ''}"
            data-room-id="${escapeHtml(room.id)}"
            title="快捷键 ${idx + 1}"
          >
            <span>${escapeHtml(room.name)}</span>
            <span class="room-tab-count">${itemCount}</span>
          </button>`;
        })
        .join('') +
      `<button type="button" class="room-add-btn" id="btn-inline-add-room">+ 新房间</button>`;
  }

  function renderItemTag(item) {
    const isLocated = locatedItemId === item.id;
    const dusty = isItemDusty(item);
    const expStatus = getItemExpiryStatus(item);

    let flag = '';
    if (item.stock === 'out') flag = '需补货';
    else if (expStatus === 'expired') flag = '已过期';
    else if (expStatus === 'soon') flag = '快到期';
    else if (item.stock === 'low') flag = '见底';
    else if (dusty) flag = '落灰';

    return `
      <button
        type="button"
        class="item-tag ${isLocated ? 'is-located' : ''} ${dusty ? 'is-dusty' : ''}"
        data-item-id="${escapeHtml(item.id)}"
        data-cat="${escapeHtml(item.category || '生活备品')}"
        draggable="true"
        title="${escapeHtml(item.name)}${item.note ? ' · ' + escapeHtml(item.note) : ''}（点击查看详情/生成指路卡，拖拽可换抽屉）"
      >
        <span class="item-dot" aria-hidden="true"></span>
        <span>${escapeHtml(item.name)}</span>
        ${flag ? `<span class="item-flag">${flag}</span>` : ''}
      </button>
    `;
  }

  function renderFloorplan() {
    const room = getActiveRoom();
    if (!room) {
      el.floorplan.innerHTML = '';
      return;
    }

    if (!room.furnitures || room.furnitures.length === 0) {
      el.floorplan.innerHTML = `
        <div class="empty-room-card">
          <h3>「${escapeHtml(room.name)}」还是空的</h3>
          <p>像搭积木一样先摆入一件书桌抽屉柜、储物矮柜或医药箱吧</p>
          <button type="button" class="btn btn-primary" id="btn-empty-add-furniture">+ 添置第一件收纳家具</button>
        </div>
      `;
      return;
    }

    el.floorplan.innerHTML = room.furnitures
      .map((fur) => {
        const totalItems = (fur.drawers || []).reduce((s, d) => s + (d.items?.length || 0), 0);
        const isMed = fur.badge === 'med' || fur.finish === 'ivory';

        const drawersHtml = (fur.drawers || [])
          .map((drw) => {
            const items = drw.items || [];
            const isOpen = Boolean(drw.open);
            const isRadarTarget = locatedDrawerId === drw.id;
            const previewNames = items
              .slice(0, 3)
              .map((i) => i.name)
              .join('、');

            return `
            <div
              class="drawer-tier ${isOpen ? 'is-open' : ''} ${isRadarTarget ? 'is-radar-target' : ''}"
              data-drawer-id="${escapeHtml(drw.id)}"
              data-furniture-id="${escapeHtml(fur.id)}"
            >
              <button
                type="button"
                class="drawer-face-btn"
                data-toggle-drawer="${escapeHtml(drw.id)}"
                aria-expanded="${isOpen ? 'true' : 'false'}"
              >
                <span class="drawer-face-left">
                  <span class="drawer-state-caret" aria-hidden="true">▸</span>
                  <span class="drawer-name">${escapeHtml(drw.name)}</span>
                </span>
                <span class="brass-pull" aria-hidden="true"></span>
                <span class="drawer-face-right">
                  ${previewNames ? `<span class="drawer-preview-text">${escapeHtml(previewNames)}</span>` : ''}
                  <span class="drawer-count-badge">${items.length}</span>
                </span>
              </button>

              <div class="drawer-tray">
                <div class="items-cloud">
                  ${
                    items.length > 0
                      ? items.map(renderItemTag).join('')
                      : `<span class="empty-drawer-hint">空抽屉 · 输入名称回车塞入，或从别处把物品拖进来</span>`
                  }
                </div>
                <form class="quick-tuck-form" data-inline-tuck-drawer="${escapeHtml(drw.id)}">
                  <label class="sr-only" for="tuck-${escapeHtml(drw.id)}">往${escapeHtml(drw.name)}塞入物品</label>
                  <input
                    type="text"
                    id="tuck-${escapeHtml(drw.id)}"
                    class="quick-tuck-input"
                    placeholder="${fur.layout === 'grid' ? '+ 塞入物品，回车即存' : '+ 塞入物品（回车即存，逗号可存多件）'}"
                    maxlength="80"
                    autocomplete="off"
                  />
                  <button type="submit" class="quick-tuck-btn">塞入</button>
                </form>
              </div>
            </div>`;
          })
          .join('');

        return `
        <article
          class="furniture-unit"
          data-furniture-card="${escapeHtml(fur.id)}"
          data-finish="${escapeHtml(fur.finish || 'oak')}"
          data-layout="${escapeHtml(fur.layout || 'stack')}"
        >
          <div class="furniture-cornice"></div>
          <header class="furniture-header">
            <div class="furniture-title-group">
              <span class="drag-grip" draggable="true" data-furniture-drag="${escapeHtml(fur.id)}" title="拖拽调整家具位置" aria-label="拖拽手柄">⋮⋮</span>
              ${isMed ? `<span class="med-cross-badge" aria-hidden="true">+</span>` : ''}
              <h2 class="furniture-title">${escapeHtml(fur.name)}</h2>
              <span class="furniture-meta-pill">${totalItems} 件</span>
            </div>
            <div class="furniture-tools">
              <button type="button" class="tool-mini-btn" data-edit-furniture="${escapeHtml(fur.id)}" title="编辑柜体层数与名称">设置</button>
            </div>
          </header>

          <div class="drawers-stack">
            ${drawersHtml}
          </div>

          <div class="furniture-plinth" aria-hidden="true">
            <span class="plinth-foot"></span>
            <span class="plinth-foot"></span>
          </div>
        </article>`;
      })
      .join('');
  }

  /* ------------------------------------------------------------------------
     Toast Notification (with Optional Undo Action)
     ------------------------------------------------------------------------ */

  function showToast(message, actionLabel = '', onAction = null) {
    const pill = document.createElement('div');
    pill.className = 'toast-pill';
    pill.innerHTML = `<span>${escapeHtml(message)}</span>`;

    if (actionLabel && typeof onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText =
        'color: #FFB49A; font-weight: 700; text-decoration: underline; margin-left: 4px;';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => {
        onAction();
        pill.remove();
      });
      pill.appendChild(btn);
    }

    el.toastRegion.appendChild(pill);
    setTimeout(() => {
      if (pill.parentNode) pill.remove();
    }, 4500);
  }

  /* ------------------------------------------------------------------------
     Modal Management
     ------------------------------------------------------------------------ */

  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = false;
    const firstInput = modal.querySelector('input:not([type="hidden"]), select, textarea, button');
    if (firstInput) setTimeout(() => firstInput.focus(), 20);
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.hidden = true;
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach((m) => {
      m.hidden = true;
    });
  }

  function buildAllDrawerOptionsHtml(selectedDrawerId = '') {
    const options = [];
    for (const room of state.rooms) {
      for (const fur of room.furnitures || []) {
        for (const drw of fur.drawers || []) {
          const sel = drw.id === selectedDrawerId ? 'selected' : '';
          options.push(
            `<option value="${escapeHtml(drw.id)}" ${sel}>${escapeHtml(room.name)} ▸ ${escapeHtml(fur.name)} ▸ ${escapeHtml(drw.name)}</option>`
          );
        }
      }
    }
    return options.join('');
  }

  function findDrawerContext(drawerId) {
    for (const room of state.rooms) {
      for (const furniture of room.furnitures || []) {
        for (const drawer of furniture.drawers || []) {
          if (drawer.id === drawerId) return { room, furniture, drawer };
        }
      }
    }
    return null;
  }

  /* ------------------------------------------------------------------------
     Core Mutations: Tuck Item, Edit Item, Furniture, Rooms, Moving Box
     ------------------------------------------------------------------------ */

  function parseAndTuckItems(drawerId, rawInput, sharedNote = '') {
    const ctx = findDrawerContext(drawerId);
    if (!ctx) return 0;

    const segments = rawInput
      .split(/[,，、;；]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (segments.length === 0) return 0;

    ctx.drawer.open = true;
    let lastCreatedId = null;

    segments.forEach((seg) => {
      let name = seg;
      let explicitCat = '';
      const hashMatch = seg.match(/^(.*?)\s*#(\S+)$/);
      if (hashMatch) {
        name = hashMatch[1].trim();
        const tag = hashMatch[2].trim();
        const matchedCat = CATEGORIES.find((c) => c.id.includes(tag) || tag.includes(c.id));
        if (matchedCat) explicitCat = matchedCat.id;
      }
      if (!name) return;

      const newItem = {
        id: uid('itm'),
        name,
        category: explicitCat || inferCategory(name),
        stock: 'ok',
        expiry: '',
        note: sharedNote.trim(),
        updatedAt: Date.now()
      };
      ctx.drawer.items.push(newItem);
      lastCreatedId = newItem.id;
    });

    saveState();
    window.DRAWER_AUDIO.playTuck();
    locatedItemId = lastCreatedId;
    renderAll();

    setTimeout(() => {
      if (locatedItemId === lastCreatedId) {
        locatedItemId = null;
        renderFloorplan();
      }
    }, 2200);

    return segments.length;
  }

  function openItemInspector(itemId) {
    const rec = findItemRecord(itemId);
    if (!rec) return;

    const { item, drawer, furniture, room } = rec;
    document.getElementById('edit-item-id').value = item.id;
    document.getElementById('item-modal-subpath').textContent = `${room.name} ▸ ${furniture.name} ▸ ${drawer.name}`;
    document.getElementById('edit-item-name').value = item.name;

    const catSelect = document.getElementById('edit-item-category');
    catSelect.innerHTML = CATEGORIES.map(
      (c) => `<option value="${escapeHtml(c.id)}" ${c.id === item.category ? 'selected' : ''}>${escapeHtml(c.label)}</option>`
    ).join('');

    document.getElementById('edit-item-stock').value = item.stock || 'ok';
    document.getElementById('edit-item-expiry').value = item.expiry || '';
    document.getElementById('edit-item-note').value = item.note || '';
    document.getElementById('edit-item-destination').innerHTML = buildAllDrawerOptionsHtml(drawer.id);

    const dusty = isItemDusty(item);
    document.getElementById('item-updated-caption').textContent =
      `${formatRelativeDays(item.updatedAt)}${dusty ? ' · 已落灰，建议确认是否还在原位' : ''}`;

    openModal('modal-item-inspector');
  }

  function openWayfindingForItem(itemId) {
    const rec = findItemRecord(itemId);
    if (!rec) return;
    currentWayfindingPayload = rec;

    const canvas = document.getElementById('wayfinding-canvas');
    window.WAYFINDING_CARD.renderToCanvas(canvas, rec);
    document.getElementById('wayfinding-copy-preview').textContent =
      window.WAYFINDING_CARD.buildCopyText(rec);

    closeModal('modal-item-inspector');
    openModal('modal-wayfinding');
  }

  function renderArchetypeAndFinishPickers() {
    const archGrid = document.getElementById('archetype-grid');
    archGrid.innerHTML = ARCHETYPES.map(
      (a) => `
      <button
        type="button"
        class="archetype-option ${a.id === selectedArchetypeId ? 'is-selected' : ''}"
        data-archetype-pick="${escapeHtml(a.id)}"
      >
        <div class="archetype-name">${escapeHtml(a.name)}</div>
        <div class="archetype-desc">${escapeHtml(a.desc)}</div>
      </button>`
    ).join('');

    const finishContainer = document.getElementById('finish-swatches');
    finishContainer.innerHTML = FINISHES.map(
      (f) => `
      <button
        type="button"
        class="finish-swatch ${f.id === selectedFinishId ? 'is-selected' : ''}"
        data-finish-pick="${escapeHtml(f.id)}"
      >
        <span class="swatch-dot" style="background-color:${f.swatch};"></span>
        <span>${escapeHtml(f.label)}</span>
      </button>`
    ).join('');
  }

  function applyArchetypeToForm(archId) {
    const arch = ARCHETYPES.find((a) => a.id === archId) || ARCHETYPES[0];
    selectedArchetypeId = arch.id;
    selectedFinishId = arch.finish;
    document.getElementById('edit-furniture-name').value = arch.name;
    document.getElementById('edit-furniture-layout').value = arch.layout;
    document.getElementById('edit-furniture-drawers').value = arch.drawers.join('\n');
    renderArchetypeAndFinishPickers();
  }

  function openFurnitureModal(furnitureId = '') {
    const room = getActiveRoom();
    if (!room) return;

    const idInput = document.getElementById('edit-furniture-id');
    const delBtn = document.getElementById('btn-delete-furniture');
    const packBtn = document.getElementById('btn-pack-moving-box');
    const archGroup = document.getElementById('archetype-picker-group');

    if (!furnitureId) {
      document.getElementById('furniture-modal-title').textContent = `在「${room.name}」添置收纳家具`;
      idInput.value = '';
      delBtn.hidden = true;
      packBtn.hidden = true;
      archGroup.hidden = false;
      applyArchetypeToForm(ARCHETYPES[0].id);
    } else {
      const fur = (room.furnitures || []).find((f) => f.id === furnitureId);
      if (!fur) return;
      document.getElementById('furniture-modal-title').textContent = `编辑「${fur.name}」`;
      idInput.value = fur.id;
      selectedFinishId = fur.finish || 'oak';
      delBtn.hidden = false;
      packBtn.hidden = fur.finish === 'kraft';
      archGroup.hidden = true;

      document.getElementById('edit-furniture-name').value = fur.name;
      document.getElementById('edit-furniture-layout').value = fur.layout || 'stack';
      document.getElementById('edit-furniture-drawers').value = (fur.drawers || [])
        .map((d) => d.name)
        .join('\n');
      renderArchetypeAndFinishPickers();
    }

    openModal('modal-furniture-editor');
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */

  function bindEvents() {
    // Search Input
    el.searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderSearchResults();
    });

    el.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const hits = getFilteredRecords();
        if (hits.length > 0) {
          e.preventDefault();
          locateItem(hits[0].item.id);
        }
      }
    });

    el.searchClearBtn.addEventListener('click', () => {
      searchQuery = '';
      activeFilter = 'all';
      el.searchInput.value = '';
      renderAll();
    });

    // Delegated clicks across app
    document.addEventListener('click', (e) => {
      // Close modal button or backdrop click
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        closeModal(closeBtn.getAttribute('data-close-modal'));
        return;
      }
      if (e.target.classList.contains('modal-backdrop')) {
        e.target.hidden = true;
        return;
      }

      // Filter chip
      const chip = e.target.closest('[data-filter-id]');
      if (chip) {
        const fid = chip.getAttribute('data-filter-id');
        activeFilter = activeFilter === fid && fid !== 'all' ? 'all' : fid;
        renderAll();
        return;
      }

      // Patrol quick filter link
      const qFilter = e.target.closest('[data-quick-filter]');
      if (qFilter) {
        activeFilter = qFilter.getAttribute('data-quick-filter');
        renderAll();
        return;
      }

      // Radar locate item
      const locateBtn = e.target.closest('[data-locate-id]');
      if (locateBtn) {
        locateItem(locateBtn.getAttribute('data-locate-id'));
        return;
      }

      // Room switch
      const roomTab = e.target.closest('[data-room-id]');
      if (roomTab) {
        state.activeRoomId = roomTab.getAttribute('data-room-id');
        saveState();
        renderRoomTabs();
        renderFloorplan();
        return;
      }

      // Inline add room
      if (e.target.closest('#btn-inline-add-room')) {
        openRoomEditor(true);
        return;
      }

      // Empty room add furniture CTA
      if (e.target.closest('#btn-empty-add-furniture')) {
        openFurnitureModal('');
        return;
      }

      // Toggle drawer open/close
      const drawerBtn = e.target.closest('[data-toggle-drawer]');
      if (drawerBtn) {
        const drawerId = drawerBtn.getAttribute('data-toggle-drawer');
        const ctx = findDrawerContext(drawerId);
        if (ctx) {
          ctx.drawer.open = !ctx.drawer.open;
          saveState();
          window.DRAWER_AUDIO.playDrawerSlide(ctx.drawer.open);
          renderFloorplan();
        }
        return;
      }

      // Open item inspector
      const itemTag = e.target.closest('[data-item-id]');
      if (itemTag) {
        openItemInspector(itemTag.getAttribute('data-item-id'));
        return;
      }

      // Edit furniture button
      const editFurBtn = e.target.closest('[data-edit-furniture]');
      if (editFurBtn) {
        openFurnitureModal(editFurBtn.getAttribute('data-edit-furniture'));
        return;
      }

      // Archetype picker inside furniture modal
      const archBtn = e.target.closest('[data-archetype-pick]');
      if (archBtn) {
        applyArchetypeToForm(archBtn.getAttribute('data-archetype-pick'));
        return;
      }

      // Finish swatch picker
      const finishBtn = e.target.closest('[data-finish-pick]');
      if (finishBtn) {
        selectedFinishId = finishBtn.getAttribute('data-finish-pick');
        renderArchetypeAndFinishPickers();
        return;
      }
    });

    // Inline 3-second Quick Tuck form inside drawers
    el.floorplan.addEventListener('submit', (e) => {
      const form = e.target.closest('[data-inline-tuck-drawer]');
      if (!form) return;
      e.preventDefault();
      const drawerId = form.getAttribute('data-inline-tuck-drawer');
      const input = form.querySelector('input');
      if (!input || !input.value.trim()) return;
      const raw = input.value;
      input.value = '';
      const count = parseAndTuckItems(drawerId, raw);
      if (count > 0) {
        showToast(`已塞入 ${count} 件物品`);
        const refreshedInput = document.getElementById(`tuck-${drawerId}`);
        if (refreshedInput) refreshedInput.focus();
      }
    });

    // Drag & Drop (Items across drawers + Furniture reordering)
    el.floorplan.addEventListener('dragstart', (e) => {
      const itemEl = e.target.closest('[data-item-id]');
      if (itemEl) {
        const itemId = itemEl.getAttribute('data-item-id');
        const rec = findItemRecord(itemId);
        if (!rec) return;
        dragContext = { type: 'item', id: itemId, sourceDrawerId: rec.drawer.id };
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', itemId);
        return;
      }

      const gripEl = e.target.closest('[data-furniture-drag]');
      if (gripEl) {
        const furId = gripEl.getAttribute('data-furniture-drag');
        dragContext = { type: 'furniture', id: furId };
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', furId);
        const card = gripEl.closest('.furniture-unit');
        if (card) card.classList.add('is-dragging');
      }
    });

    el.floorplan.addEventListener('dragover', (e) => {
      if (!dragContext) return;
      if (dragContext.type === 'item') {
        const drawerTier = e.target.closest('[data-drawer-id]');
        if (drawerTier) {
          e.preventDefault();
          drawerTier.classList.add('is-item-drop-hover');
        }
      } else if (dragContext.type === 'furniture') {
        const furCard = e.target.closest('[data-furniture-card]');
        if (furCard && furCard.getAttribute('data-furniture-card') !== dragContext.id) {
          e.preventDefault();
          furCard.classList.add('is-drop-target');
        }
      }
    });

    el.floorplan.addEventListener('dragleave', (e) => {
      const drawerTier = e.target.closest('[data-drawer-id]');
      if (drawerTier) drawerTier.classList.remove('is-item-drop-hover');
      const furCard = e.target.closest('[data-furniture-card]');
      if (furCard) furCard.classList.remove('is-drop-target');
    });

    el.floorplan.addEventListener('drop', (e) => {
      if (!dragContext) return;
      e.preventDefault();

      if (dragContext.type === 'item') {
        const drawerTier = e.target.closest('[data-drawer-id]');
        if (drawerTier) {
          drawerTier.classList.remove('is-item-drop-hover');
          const targetDrawerId = drawerTier.getAttribute('data-drawer-id');
          if (targetDrawerId && targetDrawerId !== dragContext.sourceDrawerId) {
            moveItemToDrawer(dragContext.id, targetDrawerId);
          }
        }
      } else if (dragContext.type === 'furniture') {
        const targetCard = e.target.closest('[data-furniture-card]');
        if (targetCard) {
          targetCard.classList.remove('is-drop-target');
          const targetFurId = targetCard.getAttribute('data-furniture-card');
          reorderFurnitureInActiveRoom(dragContext.id, targetFurId);
        }
      }
      dragContext = null;
    });

    el.floorplan.addEventListener('dragend', () => {
      dragContext = null;
      document
        .querySelectorAll('.is-dragging, .is-drop-target, .is-item-drop-hover')
        .forEach((n) => n.classList.remove('is-dragging', 'is-drop-target', 'is-item-drop-hover'));
    });

    // Header Actions
    document.getElementById('btn-add-furniture').addEventListener('click', () => openFurnitureModal(''));
    document.getElementById('btn-quick-tuck-open').addEventListener('click', openGlobalQuickTuck);
    document.getElementById('btn-archive-open').addEventListener('click', () => openModal('modal-archive'));
    document.getElementById('btn-shortcuts-open').addEventListener('click', () => openModal('modal-shortcuts'));

    document.getElementById('btn-sound-toggle').addEventListener('click', () => {
      prefs.sound = !prefs.sound;
      savePrefs();
      applyPrefs();
      if (prefs.sound) window.DRAWER_AUDIO.playTuck();
      showToast(prefs.sound ? '已开启木作抽屉音效' : '已静音');
    });

    document.getElementById('btn-theme-toggle').addEventListener('click', () => {
      prefs.theme = prefs.theme === 'night' ? 'day' : 'night';
      savePrefs();
      applyPrefs();
    });

    // Batch Expand / Collapse / Room Edit
    document.getElementById('btn-expand-all').addEventListener('click', () => {
      const room = getActiveRoom();
      if (!room) return;
      (room.furnitures || []).forEach((f) => (f.drawers || []).forEach((d) => (d.open = true)));
      saveState();
      window.DRAWER_AUDIO.playDrawerSlide(true);
      renderFloorplan();
    });

    document.getElementById('btn-collapse-all').addEventListener('click', () => {
      const room = getActiveRoom();
      if (!room) return;
      (room.furnitures || []).forEach((f) => (f.drawers || []).forEach((d) => (d.open = false)));
      saveState();
      window.DRAWER_AUDIO.playDrawerSlide(false);
      renderFloorplan();
    });

    document.getElementById('btn-edit-room').addEventListener('click', () => openRoomEditor(false));

    // Item Inspector Submit & Actions
    document.getElementById('form-item-inspector').addEventListener('submit', (e) => {
      e.preventDefault();
      const itemId = document.getElementById('edit-item-id').value;
      const rec = findItemRecord(itemId);
      if (!rec) return;

      rec.item.name = document.getElementById('edit-item-name').value.trim() || rec.item.name;
      rec.item.category = document.getElementById('edit-item-category').value;
      rec.item.stock = document.getElementById('edit-item-stock').value;
      rec.item.expiry = document.getElementById('edit-item-expiry').value;
      rec.item.note = document.getElementById('edit-item-note').value.trim();
      rec.item.updatedAt = Date.now();

      const destDrawerId = document.getElementById('edit-item-destination').value;
      if (destDrawerId && destDrawerId !== rec.drawer.id) {
        moveItemToDrawer(itemId, destDrawerId, false);
      } else {
        saveState();
        renderAll();
      }

      closeModal('modal-item-inspector');
      showToast(`已更新「${rec.item.name}」`);
    });

    document.getElementById('btn-brush-dust').addEventListener('click', () => {
      const itemId = document.getElementById('edit-item-id').value;
      const rec = findItemRecord(itemId);
      if (!rec) return;
      rec.item.updatedAt = Date.now();
      saveState();
      window.DRAWER_AUDIO.playDustBrush();
      document.getElementById('item-updated-caption').textContent = '今天刚清点 · 已拂去落灰';
      renderAll();
      showToast(`已清点确认「${rec.item.name}」仍在原处`);
    });

    document.getElementById('btn-delete-item').addEventListener('click', () => {
      const itemId = document.getElementById('edit-item-id').value;
      const rec = findItemRecord(itemId);
      if (!rec) return;

      const idx = rec.drawer.items.findIndex((i) => i.id === itemId);
      if (idx === -1) return;
      const [removed] = rec.drawer.items.splice(idx, 1);
      lastDeletedUndo = {
        item: removed,
        drawerId: rec.drawer.id
      };
      saveState();
      closeModal('modal-item-inspector');
      renderAll();

      showToast(`已移除「${removed.name}」`, '撤销', () => {
        if (!lastDeletedUndo) return;
        const targetCtx = findDrawerContext(lastDeletedUndo.drawerId);
        if (targetCtx) {
          targetCtx.drawer.items.push(lastDeletedUndo.item);
          targetCtx.drawer.open = true;
          saveState();
          renderAll();
        }
        lastDeletedUndo = null;
      });
    });

    document.getElementById('btn-open-wayfinding').addEventListener('click', () => {
      const itemId = document.getElementById('edit-item-id').value;
      openWayfindingForItem(itemId);
    });

    // Wayfinding Card Copy & PNG Download
    document.getElementById('btn-copy-wayfinding-text').addEventListener('click', async () => {
      if (!currentWayfindingPayload) return;
      const text = window.WAYFINDING_CARD.buildCopyText(currentWayfindingPayload);
      try {
        await navigator.clipboard.writeText(text);
        showToast('已复制文字指路口令，可直接粘贴发送');
      } catch (_) {
        showToast('请长按上方文字框手动复制');
      }
    });

    document.getElementById('btn-download-wayfinding-png').addEventListener('click', () => {
      if (!currentWayfindingPayload) return;
      const canvas = document.getElementById('wayfinding-canvas');
      const link = document.createElement('a');
      const safeName = currentWayfindingPayload.item.name.replace(/[^\w\u4e00-\u9fa5-]+/g, '_');
      link.download = `指路卡-${safeName}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('已下载高清 PNG 指路快照卡');
    });

    // Furniture Editor Form
    document.getElementById('form-furniture-editor').addEventListener('submit', (e) => {
      e.preventDefault();
      const room = getActiveRoom();
      if (!room) return;

      const editId = document.getElementById('edit-furniture-id').value;
      const name = document.getElementById('edit-furniture-name').value.trim() || '收纳柜';
      const layout = document.getElementById('edit-furniture-layout').value;
      const drawerLines = document
        .getElementById('edit-furniture-drawers')
        .value.split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      if (drawerLines.length === 0) drawerLines.push('主抽屉');

      if (!editId) {
        const arch = ARCHETYPES.find((a) => a.id === selectedArchetypeId);
        const newFur = {
          id: uid('fur'),
          name,
          finish: selectedFinishId,
          layout,
          badge: selectedFinishId === 'ivory' ? 'med' : arch?.badge || '',
          drawers: drawerLines.map((dName, idx) => ({
            id: uid('drw'),
            name: dName,
            open: idx < 2,
            items: []
          }))
        };
        room.furnitures.push(newFur);
        showToast(`已在「${room.name}」添置「${name}」`);
      } else {
        const fur = room.furnitures.find((f) => f.id === editId);
        if (!fur) return;
        fur.name = name;
        fur.finish = selectedFinishId;
        fur.layout = layout;
        fur.badge = selectedFinishId === 'ivory' ? 'med' : '';

        const oldDrawers = fur.drawers || [];
        const nextDrawers = drawerLines.map((dName, idx) => {
          if (oldDrawers[idx]) {
            return {
              ...oldDrawers[idx],
              name: dName
            };
          }
          return {
            id: uid('drw'),
            name: dName,
            open: true,
            items: []
          };
        });

        // Never lose items if user reduced drawer count: merge leftover items into last drawer
        if (oldDrawers.length > nextDrawers.length) {
          const lastDrawer = nextDrawers[nextDrawers.length - 1];
          for (let i = nextDrawers.length; i < oldDrawers.length; i++) {
            if (oldDrawers[i].items?.length) {
              lastDrawer.items.push(...oldDrawers[i].items);
              lastDrawer.open = true;
            }
          }
        }
        fur.drawers = nextDrawers;
        showToast(`已保存「${name}」结构`);
      }

      saveState();
      closeModal('modal-furniture-editor');
      renderAll();
    });

    document.getElementById('btn-delete-furniture').addEventListener('click', () => {
      const room = getActiveRoom();
      const editId = document.getElementById('edit-furniture-id').value;
      if (!room || !editId) return;
      const fur = room.furnitures.find((f) => f.id === editId);
      if (!fur) return;
      const itemCount = (fur.drawers || []).reduce((s, d) => s + (d.items?.length || 0), 0);
      if (itemCount > 0) {
        const ok = window.confirm(`「${fur.name}」内还有 ${itemCount} 件物品，确定连同家具一起删除吗？`);
        if (!ok) return;
      }
      room.furnitures = room.furnitures.filter((f) => f.id !== editId);
      saveState();
      closeModal('modal-furniture-editor');
      renderAll();
      showToast(`已移除家具「${fur.name}」`);
    });

    // Pack entire furniture into a Moving Kraft Box
    document.getElementById('btn-pack-moving-box').addEventListener('click', () => {
      const room = getActiveRoom();
      const editId = document.getElementById('edit-furniture-id').value;
      if (!room || !editId) return;
      const fur = room.furnitures.find((f) => f.id === editId);
      if (!fur) return;

      const packedItems = [];
      (fur.drawers || []).forEach((d) => {
        (d.items || []).forEach((item) => {
          const originTag = `原位：${fur.name}·${d.name}`;
          if (!item.note || !item.note.includes('原位：')) {
            item.note = item.note ? `${item.note}（${originTag}）` : originTag;
          }
          packedItems.push(item);
        });
        d.items = [];
      });

      if (packedItems.length === 0) {
        showToast('这件家具里目前没有物品可打包');
        return;
      }

      const existingBoxes = room.furnitures.filter((f) => f.finish === 'kraft').length;
      const boxNo = String(existingBoxes + 1).padStart(2, '0');
      const box = {
        id: uid('fur'),
        name: `搬家纸箱 #${boxNo}（来自${fur.name}）`,
        finish: 'kraft',
        layout: 'stack',
        badge: 'box',
        drawers: [
          {
            id: uid('drw'),
            name: '封箱清单主仓',
            open: true,
            items: packedItems
          }
        ]
      };
      room.furnitures.push(box);
      saveState();
      closeModal('modal-furniture-editor');
      window.DRAWER_AUDIO.playTuck();
      renderAll();
      showToast(`已将 ${packedItems.length} 件物品打包进「${box.name}」并记录原位`);
    });

    // Global Quick Tuck Modal
    document.getElementById('form-quick-tuck').addEventListener('submit', (e) => {
      e.preventDefault();
      const destId = document.getElementById('quick-tuck-dest').value;
      const rawNames = document.getElementById('quick-tuck-names').value;
      const note = document.getElementById('quick-tuck-note').value;
      const count = parseAndTuckItems(destId, rawNames, note);
      if (count > 0) {
        const ctx = findDrawerContext(destId);
        if (ctx) state.activeRoomId = ctx.room.id;
        saveState();
        closeModal('modal-quick-tuck');
        renderAll();
        showToast(`已塞入 ${count} 件物品至「${ctx?.furniture.name} · ${ctx?.drawer.name}」`);
      }
    });

    // Room Management
    document.getElementById('form-room-rename').addEventListener('submit', (e) => {
      e.preventDefault();
      const room = getActiveRoom();
      const nextName = document.getElementById('edit-room-name').value.trim();
      if (!room || !nextName) return;
      room.name = nextName;
      saveState();
      renderAll();
      closeModal('modal-room-editor');
      showToast(`房间已改名为「${nextName}」`);
    });

    document.getElementById('form-room-add').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('new-room-name');
      const name = input.value.trim();
      if (!name) return;
      const newRoom = {
        id: uid('room'),
        name,
        furnitures: [
          {
            id: uid('fur'),
            name: `${name}储物柜`,
            finish: 'oak',
            layout: 'stack',
            badge: '',
            drawers: [
              { id: uid('drw'), name: '上层抽屉', open: true, items: [] },
              { id: uid('drw'), name: '下层抽屉', open: true, items: [] }
            ]
          }
        ]
      };
      state.rooms.push(newRoom);
      state.activeRoomId = newRoom.id;
      input.value = '';
      saveState();
      closeModal('modal-room-editor');
      renderAll();
      showToast(`已新增房间「${name}」`);
    });

    document.getElementById('btn-delete-room').addEventListener('click', () => {
      if (state.rooms.length <= 1) {
        showToast('至少需要保留一间房');
        return;
      }
      const room = getActiveRoom();
      if (!room) return;
      const ok = window.confirm(`确定删除房间「${room.name}」及其中的收纳记录吗？`);
      if (!ok) return;
      state.rooms = state.rooms.filter((r) => r.id !== room.id);
      state.activeRoomId = state.rooms[0].id;
      saveState();
      closeModal('modal-room-editor');
      renderAll();
      showToast(`已删除房间「${room.name}」`);
    });

    // Archive, Export, Import & Print
    document.getElementById('btn-export-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      downloadBlob(blob, `抽屉地图备份-${new Date().toISOString().slice(0, 10)}.json`);
      showToast('已导出 JSON 备份文件');
    });

    const fileInput = document.getElementById('file-import-json');
    document.getElementById('btn-trigger-import').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || !Array.isArray(parsed.rooms) || parsed.rooms.length === 0) {
            throw new Error('无效的抽屉地图备份格式');
          }
          state = parsed;
          state.activeRoomId = state.rooms[0].id;
          saveState();
          closeModal('modal-archive');
          renderAll();
          showToast('成功从备份恢复家庭抽屉地图');
        } catch (err) {
          showToast('导入失败：JSON 文件格式不正确');
        }
        fileInput.value = '';
      };
      reader.readAsText(file);
    });

    document.getElementById('btn-export-markdown').addEventListener('click', () => {
      const lines = [
        `# 抽屉地图 · 全屋物品收纳手账`,
        `> 导出日期：${new Date().toISOString().slice(0, 10)}`,
        ''
      ];
      for (const room of state.rooms) {
        lines.push(`## ${room.name}`);
        for (const fur of room.furnitures || []) {
          lines.push(`### ${fur.name}`);
          for (const drw of fur.drawers || []) {
            const items = drw.items || [];
            if (items.length === 0) {
              lines.push(`- **${drw.name}**：_（空）_`);
            } else {
              const itemTexts = items.map((i) => {
                const extras = [];
                if (i.stock === 'low') extras.push('见底');
                if (i.stock === 'out') extras.push('需补货');
                if (i.expiry) extras.push(`效期 ${i.expiry}`);
                if (i.note) extras.push(i.note);
                return extras.length ? `${i.name}（${extras.join(' · ')}）` : i.name;
              });
              lines.push(`- **${drw.name}**：${itemTexts.join('、')}`);
            }
          }
          lines.push('');
        }
      }
      const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
      downloadBlob(blob, `抽屉地图手账-${new Date().toISOString().slice(0, 10)}.md`);
      showToast('已导出 Markdown 收纳手账');
    });

    document.getElementById('btn-print-checklist').addEventListener('click', () => {
      closeModal('modal-archive');
      setTimeout(() => window.print(), 120);
    });

    document.getElementById('btn-reset-sample').addEventListener('click', () => {
      const ok = window.confirm('载入示例四居室沙盘将覆盖当前本地数据（建议先导出备份），确定继续吗？');
      if (!ok) return;
      state = createSampleHome();
      saveState();
      closeModal('modal-archive');
      renderAll();
      showToast('已载入示例四居室沙盘');
    });

    document.getElementById('btn-reset-blank').addEventListener('click', () => {
      const ok = window.confirm('清空全部示例数据并从一间空白房间开始布置你的家，确定继续吗？');
      if (!ok) return;
      state = createBlankHome();
      saveState();
      closeModal('modal-archive');
      renderAll();
      showToast('已开启空白新家，开始添置你的第一件家具吧');
    });

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName || '';
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        closeAllModals();
        el.searchInput.focus();
        el.searchInput.select();
        return;
      }

      if (e.key === 'Escape') {
        const openModals = Array.from(document.querySelectorAll('.modal-backdrop')).filter((m) => !m.hidden);
        if (openModals.length > 0) {
          closeAllModals();
          return;
        }
        if (searchQuery || activeFilter !== 'all') {
          searchQuery = '';
          activeFilter = 'all';
          el.searchInput.value = '';
          el.searchInput.blur();
          renderAll();
        }
        return;
      }

      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        el.searchInput.focus();
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        if (state.rooms[idx]) {
          state.activeRoomId = state.rooms[idx].id;
          saveState();
          renderRoomTabs();
          renderFloorplan();
        }
      } else if (e.key.toLowerCase() === 'q') {
        e.preventDefault();
        openGlobalQuickTuck();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        openFurnitureModal('');
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        document.getElementById('btn-theme-toggle').click();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        document.getElementById('btn-sound-toggle').click();
      } else if (e.key === '?') {
        e.preventDefault();
        openModal('modal-shortcuts');
      }
    });

    // Cross-tab synchronization
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY) {
        state = loadState();
        renderAll();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Helper Actions
     ------------------------------------------------------------------------ */

  function moveItemToDrawer(itemId, targetDrawerId, notify = true) {
    const rec = findItemRecord(itemId);
    const targetCtx = findDrawerContext(targetDrawerId);
    if (!rec || !targetCtx) return;

    const idx = rec.drawer.items.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const [moved] = rec.drawer.items.splice(idx, 1);
    moved.updatedAt = Date.now();
    targetCtx.drawer.items.push(moved);
    targetCtx.drawer.open = true;

    saveState();
    window.DRAWER_AUDIO.playTuck();
    renderAll();
    if (notify) {
      showToast(`已将「${moved.name}」移至 ${targetCtx.furniture.name} · ${targetCtx.drawer.name}`);
    }
  }

  function reorderFurnitureInActiveRoom(draggedId, targetId) {
    if (!draggedId || !targetId || draggedId === targetId) return;
    const room = getActiveRoom();
    if (!room) return;
    const list = room.furnitures;
    const fromIdx = list.findIndex((f) => f.id === draggedId);
    const toIdx = list.findIndex((f) => f.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    saveState();
    renderFloorplan();
  }

  function openGlobalQuickTuck() {
    const destSelect = document.getElementById('quick-tuck-dest');
    const room = getActiveRoom();
    const defaultDrawerId = room?.furnitures?.[0]?.drawers?.[0]?.id || '';
    const html = buildAllDrawerOptionsHtml(defaultDrawerId);
    if (!html) {
      showToast('请先在房间里添置一件收纳家具');
      openFurnitureModal('');
      return;
    }
    destSelect.innerHTML = html;
    document.getElementById('quick-tuck-names').value = '';
    document.getElementById('quick-tuck-note').value = '';
    openModal('modal-quick-tuck');
  }

  function openRoomEditor(focusAdd = false) {
    const room = getActiveRoom();
    if (room) {
      document.getElementById('edit-room-name').value = room.name;
    }
    openModal('modal-room-editor');
    if (focusAdd) {
      setTimeout(() => document.getElementById('new-room-name').focus(), 30);
    }
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  applyPrefs();
  bindEvents();
  renderAll();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
