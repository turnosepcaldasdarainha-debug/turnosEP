/* ==================== SINCRONIZAÇÃO SUPABASE + REALTIME + RPC SEGURO ==================== */
(function () {
  const SUPABASE_URL = 'https://zauzqdnppzayqwngpaog.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_gX5hkGh8Ny3tnL2FBDJ-XA_sezNpsM7';
  const LOCAL_STATE_KEY = 'turnos_ep_v5_data';
  const POLL_INTERVAL_MS = 60000; // Fallback leve de 60s (Realtime trata das atualizações instantâneas)

  const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyhES5vW4NKia7WdY8czF-CadZiViqZSixm0RKBe46JwwqKgPQoWurJjHHX2GfEov4pUA/exec';
  const DEFAULT_APP_SECRET = 'k9mP2vL8xQ4nR7zT1wY6jH3';

  const db = (typeof window !== 'undefined' && window.supabase)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

  var scriptSyncCfg = {
    execUrl: DEFAULT_APPS_SCRIPT_URL,
    secret: DEFAULT_APP_SECRET,
    autoSync: true,
    lastSyncAt: '',
    pendingPush: false,
    lastKnownUpdatedAt: 0
  };
  window.scriptSyncCfg = scriptSyncCfg;

  let syncTimer = null;
  let pollTimer = null;
  let realtimeChannel = null;
  let realtimeRefreshTimer = null;
  let isSyncing = false;
  let needsAnotherPush = false;
  let lastSyncError = false;
  let lastDeletedQueue = [];

  function updateDriveStatusLed() {
    const led = document.getElementById('driveConnectionLed');
    if (!led) return;
    const online = typeof navigator === 'undefined' ? true : Boolean(navigator.onLine);
    const healthy = Boolean(online && db && !scriptSyncCfg.pendingPush && !lastSyncError);

    if (healthy) {
      led.className = 'w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-emerald-400/40 shrink-0 transition-colors duration-200';
      led.title = 'Supabase ligado (Realtime ativo)';
    } else {
      led.className = 'w-3 h-3 rounded-full bg-rose-500 ring-2 ring-rose-400/40 shrink-0 transition-colors duration-200';
      led.title = !online
        ? 'Offline (sem internet)'
        : (scriptSyncCfg.pendingPush ? 'Alterações locais por enviar para o Supabase' : 'Erro na ligação ao Supabase');
    }
  }

  function showSyncToast(msg) {
    const el = document.getElementById('syncToast') || document.getElementById('toastMessage');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showSyncToast._t);
    showSyncToast._t = setTimeout(() => el.classList.add('hidden'), 3500);
  }

  function updateScriptSyncUI() {
    const badge = document.getElementById('appsScriptBadge');
    const statusTxt = document.getElementById('appsScriptStatusText');
    const lastSyncEl = document.getElementById('appsScriptLastSync');

    if (badge) {
      badge.textContent = db ? 'Supabase OK' : 'Sem lib';
      badge.className = db
        ? 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
        : 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/40';
    }
    if (statusTxt) {
      statusTxt.textContent = isSyncing
        ? 'A comunicar com o Supabase...'
        : (scriptSyncCfg.pendingPush
          ? 'Alterações locais pendentes de envio para o Supabase.'
          : 'Sincronização em tempo real ativa com o Supabase.');
    }
    if (lastSyncEl && scriptSyncCfg.lastSyncAt) {
      lastSyncEl.textContent = `Última sincronização: ${scriptSyncCfg.lastSyncAt}`;
    }
    updateDriveStatusLed();
  }

  function recordDeletedEntity(kind, id) {
    const key = String(id);
    if (kind === 'element') lastDeletedQueue.push({ table: 'elements', pkCol: 'id', key: Number(id) });
    else if (kind === 'schedule') lastDeletedQueue.push({ table: 'schedules', pkCol: 'id', key: Number(id) });
    else if (kind === 'swap') lastDeletedQueue.push({ table: 'swap_rules', pkCol: 'id', key: Number(id) });
    else if (kind === 'manualOverride') lastDeletedQueue.push({ table: 'manual_overrides', pkCol: 'override_key', key });
    else if (kind === 'note') lastDeletedQueue.push({ table: 'notes', pkCol: 'note_key', key });
    else if (kind === 'escaladorNote') lastDeletedQueue.push({ table: 'escalador_notes', pkCol: 'esc_note_key', key });
  }
  window.recordDeletedEntity = recordDeletedEntity;

  function isUserTypingInField() {
    const active = document.activeElement;
    return Boolean(active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.tagName === 'SELECT' ||
      active.isContentEditable
    ));
  }

  /* ==================== FUNÇÕES RPC SEGURAS (AUTENTICAÇÃO NO SERVIDOR) ==================== */
  async function rpcLogin(email, password) {
    if (!db) return { ok: false, error: 'Ligação ao Supabase indisponível.' };
    try {
      const { data, error } = await db.rpc('rpc_login', {
        p_email: String(email || '').trim().toLowerCase(),
        p_password: String(password || '')
      });
      if (error) return { ok: false, error: error.message || 'Erro ao validar login.' };
      return data || { ok: false, error: 'Resposta inválida do servidor.' };
    } catch (e) {
      return { ok: false, error: 'Falha de rede ao contactar o servidor.' };
    }
  }

  async function rpcSetPassword(email, newPassword, currentPassword = null) {
    if (!db) return { ok: false, error: 'Ligação ao Supabase indisponível.' };
    try {
      const { data, error } = await db.rpc('rpc_set_password', {
        p_email: String(email || '').trim().toLowerCase(),
        p_new_password: String(newPassword || ''),
        p_current_password: currentPassword ? String(currentPassword) : null
      });
      if (error) return { ok: false, error: error.message || 'Erro ao guardar palavra-passe.' };
      return data || { ok: false, error: 'Resposta inválida do servidor.' };
    } catch (e) {
      return { ok: false, error: 'Falha de rede ao guardar palavra-passe.' };
    }
  }

  async function rpcAdminSetPassword(targetType, targetId, newPassword = '') {
    if (!db) return { ok: false, error: 'Ligação ao Supabase indisponível.' };
    try {
      const { data, error } = await db.rpc('rpc_admin_set_password', {
        p_target_type: targetType,
        p_target_id: Number(targetId),
        p_new_password: String(newPassword || '')
      });
      if (error) return { ok: false, error: error.message || 'Erro ao atualizar palavra-passe.' };
      return data || { ok: true };
    } catch (e) {
      return { ok: false, error: 'Falha de rede ao atualizar palavra-passe.' };
    }
  }

  /* ==================== REALTIME (ATUALIZAÇÕES INSTANTÂNEAS) ==================== */
  function scheduleRealtimeUIRefresh() {
    clearTimeout(realtimeRefreshTimer);
    realtimeRefreshTimer = setTimeout(() => {
      if (typeof saveState === 'function') saveState(true, true);
      else localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(appState));
      if (typeof updateNotificationsBadge === 'function') updateNotificationsBadge(true);
      if (typeof syncControlsUI === 'function') syncControlsUI();
      if (typeof renderActiveView === 'function') renderActiveView();
    }, 250);
  }

  function handleRealtimeEvent(table, payload) {
    if (isSyncing || scriptSyncCfg.pendingPush || syncTimer !== null) return;
    if (typeof appState !== 'object' || !appState) return;

    const ev = payload.eventType; // INSERT | UPDATE | DELETE
    const row = payload.new || {};
    const oldRow = payload.old || {};

    if (table === 'swap_rules') {
      if (!Array.isArray(appState.swapRules)) appState.swapRules = [];
      if (ev === 'DELETE') {
        const delId = Number(oldRow.id);
        appState.swapRules = appState.swapRules.filter((r) => Number(r.id) !== delId);
      } else if (row.data) {
        const idx = appState.swapRules.findIndex((r) => Number(r.id) === Number(row.id));
        if (idx !== -1) appState.swapRules[idx] = row.data;
        else appState.swapRules.push(row.data);
      }
      scheduleRealtimeUIRefresh();
    } else if (table === 'manual_overrides') {
      if (!appState.manualOverrides) appState.manualOverrides = {};
      if (ev === 'DELETE' && oldRow.override_key) {
        delete appState.manualOverrides[oldRow.override_key];
      } else if (row.override_key) {
        appState.manualOverrides[row.override_key] = Array.isArray(row.items) ? row.items : [];
      }
      scheduleRealtimeUIRefresh();
    } else if (table === 'schedules') {
      if (!Array.isArray(appState.schedules)) appState.schedules = [];
      if (ev === 'DELETE') {
        appState.schedules = appState.schedules.filter((s) => Number(s.id) !== Number(oldRow.id));
      } else if (row.id !== undefined) {
        const mapped = {
          id: Number(row.id),
          elementId: Number(row.element_id),
          startDate: row.start_date,
          endDate: row.end_date,
          startCycleIndex: /^\d+$/.test(String(row.start_cycle_index)) ? Number(row.start_cycle_index) : row.start_cycle_index,
          autoRolling: Boolean(row.auto_rolling)
        };
        const idx = appState.schedules.findIndex((s) => Number(s.id) === mapped.id);
        if (idx !== -1) appState.schedules[idx] = mapped;
        else appState.schedules.push(mapped);
      }
      scheduleRealtimeUIRefresh();
    } else if (table === 'escalador_notes') {
      if (!appState.escaladorNotes) appState.escaladorNotes = {};
      if (ev === 'DELETE' && oldRow.esc_note_key) {
        delete appState.escaladorNotes[oldRow.esc_note_key];
      } else if (row.esc_note_key) {
        appState.escaladorNotes[row.esc_note_key] = row.payload || {};
      }
      scheduleRealtimeUIRefresh();
    } else if (table === 'notes') {
      if (!appState.notes) appState.notes = {};
      if (ev === 'DELETE' && oldRow.note_key) {
        delete appState.notes[oldRow.note_key];
      } else if (row.note_key) {
        appState.notes[row.note_key] = row.note_text || '';
      }
      scheduleRealtimeUIRefresh();
    }
  }

  function startRealtimeSubscription() {
    if (!db || realtimeChannel) return;
    realtimeChannel = db.channel('turnos-ep-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'swap_rules' }, (p) => handleRealtimeEvent('swap_rules', p))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'manual_overrides' }, (p) => handleRealtimeEvent('manual_overrides', p))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'schedules' }, (p) => handleRealtimeEvent('schedules', p))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'escalador_notes' }, (p) => handleRealtimeEvent('escalador_notes', p))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notes' }, (p) => handleRealtimeEvent('notes', p))
      .subscribe();
  }

  /* ==================== LER DO SUPABASE (SEM COLUNA PASSWORD) ==================== */
  async function pullFromAppsScript(silent = false, options = {}) {
    const forceApply = Boolean(options && options.forceApply);
    const isBackgroundPoll = Boolean(options && options.isBackgroundPoll);

    if (!db) {
      if (!silent) showSyncToast('Biblioteca do Supabase não carregada no index.html.');
      return null;
    }
    if (isBackgroundPoll && (document.visibilityState !== 'visible' || isSyncing || scriptSyncCfg.pendingPush || syncTimer !== null || isUserTypingInField())) {
      return null;
    }
    if (isSyncing && !forceApply) return null;

    isSyncing = true;
    updateScriptSyncUI();

    try {
      const [
        resEl,
        resGuests,
        resSch,
        resSwaps,
        resManual,
        resNotes,
        resEscNotes,
        resPrefs,
        resMeta
      ] = await Promise.all([
        db.from('elements').select('id, name, category, scale_num, scale_name, usual_name, srh, email, level, gender'),
        db.from('guests').select('id, name, email, notes, level, host_element_id, preferred_element_id, created_by_level'),
        db.from('schedules').select('*'),
        db.from('swap_rules').select('*'),
        db.from('manual_overrides').select('*'),
        db.from('notes').select('*'),
        db.from('escalador_notes').select('*'),
        db.from('user_prefs').select('*'),
        db.from('app_meta').select('*').eq('key', 'global_state').maybeSingle()
      ]);

      for (const r of [resEl, resGuests, resSch, resSwaps, resManual, resNotes, resEscNotes, resPrefs, resMeta]) {
        if (r.error) throw r.error;
      }

      const elements = (resEl.data || []).map((r) => ({
        id: Number(r.id),
        name: r.name || '',
        category: r.category || 'Guarda',
        scaleNum: r.scale_num || '',
        scaleName: r.scale_name || '',
        usualName: r.usual_name || '',
        srh: r.srh || '',
        email: r.email || '',
        level: r.level || '3',
        password: '', // Nunca exposta no cliente
        gender: r.gender || ''
      }));

      const guests = (resGuests.data || []).map((g) => ({
        id: Number(g.id),
        name: g.name || '',
        email: g.email || '',
        notes: g.notes || '',
        password: '', // Nunca exposta no cliente
        level: g.level || '4',
        hostElementId: g.host_element_id ? Number(g.host_element_id) : null,
        preferredElementId: g.preferred_element_id ? Number(g.preferred_element_id) : null,
        createdByLevel: g.created_by_level || '3'
      }));

      const schedules = (resSch.data || []).map((s) => ({
        id: Number(s.id),
        elementId: Number(s.element_id),
        startDate: s.start_date,
        endDate: s.end_date,
        startCycleIndex: /^\d+$/.test(String(s.start_cycle_index)) ? Number(s.start_cycle_index) : s.start_cycle_index,
        autoRolling: Boolean(s.auto_rolling)
      }));

      const swapRules = (resSwaps.data || []).map((r) => r.data).filter(Boolean);

      const manualOverrides = {};
      (resManual.data || []).forEach((m) => {
        manualOverrides[m.override_key] = Array.isArray(m.items) ? m.items : [];
      });

      const notes = {};
      (resNotes.data || []).forEach((n) => {
        notes[n.note_key] = n.note_text || '';
      });

      const escaladorNotes = {};
      (resEscNotes.data || []).forEach((en) => {
        escaladorNotes[en.esc_note_key] = en.payload || {};
      });

      const userPrefs = {};
      (resPrefs.data || []).forEach((p) => {
        userPrefs[p.pref_key] = p.prefs || {};
      });

      const metaVal = (resMeta.data && resMeta.data.value) || {};

      const remoteState = {
        ...(typeof appState === 'object' && appState ? appState : {}),
        elements,
        guests,
        schedules,
        swapRules,
        manualOverrides,
        notes,
        escaladorNotes,
        userPrefs,
        roleOverrides: Array.isArray(metaVal.roleOverrides) ? metaVal.roleOverrides : [],
        nextElementId: Number(metaVal.nextElementId || (elements.reduce((a, b) => Math.max(a, b.id), 0) + 1)),
        nextGuestId: Number(metaVal.nextGuestId || (guests.reduce((a, b) => Math.max(a, b.id), 0) + 1)),
        shiftSchemaVersion: Number(metaVal.shiftSchemaVersion || 3),
        accessLevelSchemaVersion: Number(metaVal.accessLevelSchemaVersion || 2),
        _updatedAt: Number(metaVal._updatedAt || Date.now())
      };

      const normalized = typeof normalizeAppState === 'function' ? normalizeAppState(remoteState) : remoteState;

      if (typeof appState === 'object' && appState !== null) {
        const prevSig = JSON.stringify({
          e: appState.elements, g: appState.guests, s: appState.schedules,
          w: appState.swapRules, m: appState.manualOverrides, n: appState.notes, en: appState.escaladorNotes, ro: appState.roleOverrides
        });
        const nextSig = JSON.stringify({
          e: normalized.elements, g: normalized.guests, s: normalized.schedules,
          w: normalized.swapRules, m: normalized.manualOverrides, n: normalized.notes, en: normalized.escaladorNotes, ro: normalized.roleOverrides
        });

        const prevSnap = typeof snapshotCalendarDiffState === 'function' ? snapshotCalendarDiffState(appState) : null;
        Object.keys(appState).forEach((k) => { delete appState[k]; });
        Object.assign(appState, normalized);

        if (typeof saveState === 'function') saveState(true, true);
        else localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(appState));

        if (typeof checkLoginOnStartup === 'function' && !currentUser) checkLoginOnStartup(true);

        if (prevSig !== nextSig || forceApply) {
          if (typeof applyRoleRestrictionsUI === 'function' && currentUser) applyRoleRestrictionsUI();
          if (typeof updateNotificationsBadge === 'function') updateNotificationsBadge(true);
          if (typeof maybeAutoOpenNotificationsOnStartup === 'function') maybeAutoOpenNotificationsOnStartup();
          if (typeof syncControlsUI === 'function') syncControlsUI();
          if (typeof applyCalendarUpdateAfterDiff === 'function' && prevSnap) applyCalendarUpdateAfterDiff(prevSnap);
          else if (typeof renderActiveView === 'function') renderActiveView();
        }
      }

      scriptSyncCfg.lastSyncAt = new Date().toLocaleString('pt-PT');
      lastSyncError = false;
      updateDriveStatusLed();
      if (!silent) showSyncToast('Dados carregados do Supabase com sucesso!');
      return normalized;
    } catch (err) {
      lastSyncError = true;
      updateDriveStatusLed();
      if (!silent) showSyncToast(`Erro Supabase (leitura): ${err.message || err}`);
      return null;
    } finally {
      isSyncing = false;
      updateScriptSyncUI();
    }
  }

  /* ==================== GRAVAR NO SUPABASE ==================== */
  async function upsertBatched(table, rows, conflictCol) {
    if (!rows.length) return;
    const SIZE = 100;
    for (let i = 0; i < rows.length; i += SIZE) {
      const { error } = await db.from(table).upsert(rows.slice(i, i + SIZE), { onConflict: conflictCol });
      if (error) throw new Error(`${table}: ${error.message}`);
    }
  }

  async function pushManualOverridesBatchFast(entries) {
    if (!db || !Array.isArray(entries) || entries.length === 0) return false;
    const upsertRows = [];
    const deleteKeys = [];

    entries.forEach((entry) => {
      if (!entry || !entry.key) return;
      const key = String(entry.key);
      if (entry.items === null || entry.items === undefined) {
        deleteKeys.push(key);
        return;
      }
      const [dateIso, elId] = key.split('|');
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateIso) && !Number.isNaN(Number(elId))) {
        upsertRows.push({
          override_key: key,
          date_iso: dateIso,
          element_id: Number(elId),
          items: Array.isArray(entry.items) ? entry.items : []
        });
      }
    });

    if (upsertRows.length === 0 && deleteKeys.length === 0) return true;

    try {
      const ops = [];
      if (upsertRows.length > 0) ops.push(upsertBatched('manual_overrides', upsertRows, 'override_key'));
      if (deleteKeys.length > 0) {
        ops.push(db.from('manual_overrides').delete().in('override_key', deleteKeys).then(({ error }) => {
          if (error) throw new Error(`manual_overrides delete: ${error.message}`);
        }));
      }
      await Promise.all(ops);
      scriptSyncCfg.lastSyncAt = new Date().toLocaleString('pt-PT');
      lastSyncError = false;
      updateDriveStatusLed();
      return true;
    } catch (err) {
      lastSyncError = true;
      scriptSyncCfg.pendingPush = true;
      updateDriveStatusLed();
      scheduleAppsScriptAutoSync();
      return false;
    }
  }

  async function pushManualOverrideFast(overrideKey, items) {
    return pushManualOverridesBatchFast([{ key: overrideKey, items }]);
  }

  async function pushEscaladorNoteFast(escNoteKey, payload) {
    if (!db || !escNoteKey) return false;
    const key = String(escNoteKey);
    try {
      if (!payload) {
        const { error } = await db.from('escalador_notes').delete().eq('esc_note_key', key);
        if (error) throw error;
      } else {
        const parts = key.split('|');
        const dateIso = parts[0];
        const elId = Number(parts[1]);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || Number.isNaN(elId)) return false;
        const { error } = await db.from('escalador_notes').upsert([{
          esc_note_key: key,
          date_iso: dateIso,
          element_id: elId,
          shift_key: parts.slice(2).join('|'),
          payload: payload || {}
        }], { onConflict: 'esc_note_key' });
        if (error) throw error;
      }
      scriptSyncCfg.lastSyncAt = new Date().toLocaleString('pt-PT');
      lastSyncError = false;
      updateDriveStatusLed();
      return true;
    } catch (err) {
      lastSyncError = true;
      scriptSyncCfg.pendingPush = true;
      updateDriveStatusLed();
      scheduleAppsScriptAutoSync();
      return false;
    }
  }

  async function pushUserPrefsFast(prefKey, prefs) {
    if (!db || !prefKey) return false;
    try {
      const { error } = await db.from('user_prefs').upsert([{
        pref_key: String(prefKey),
        prefs: prefs || {}
      }], { onConflict: 'pref_key' });
      if (error) throw error;
      scriptSyncCfg.lastSyncAt = new Date().toLocaleString('pt-PT');
      lastSyncError = false;
      updateDriveStatusLed();
      return true;
    } catch (err) {
      lastSyncError = true;
      updateDriveStatusLed();
      return false;
    }
  }

  async function pushToAppsScript(action = 'saveAll', silent = false) {
    if (!db) return false;
    if (isSyncing) {
      needsAnotherPush = true;
      scriptSyncCfg.pendingPush = true;
      updateScriptSyncUI();
      return false;
    }

    clearTimeout(syncTimer);
    syncTimer = null;
    isSyncing = true;
    needsAnotherPush = false;
    updateScriptSyncUI();

    try {
      const toDelete = [...lastDeletedQueue];
      lastDeletedQueue = [];
      if (toDelete.length > 0) {
        await Promise.all(
          toDelete.map((item) => db.from(item.table).delete().eq(item.pkCol, item.key))
        );
      }

      const s = (typeof appState === 'object' && appState) ? appState : {};

      // Gravar elements SEM tocar na coluna password (protegida no servidor)
      await upsertBatched('elements', (s.elements || []).map((el) => ({
        id: Number(el.id),
        name: String(el.name || ''),
        category: String(el.category || 'Guarda'),
        scale_num: String(el.scaleNum || ''),
        scale_name: String(el.scaleName || ''),
        usual_name: String(el.usualName || ''),
        srh: String(el.srh || ''),
        email: String(el.email || ''),
        level: String(el.level || '3'),
        gender: String(el.gender || '')
      })), 'id');

      const validElIds = new Set((s.elements || []).map((e) => Number(e.id)));

      await Promise.all([
        // Gravar guests SEM tocar na coluna password
        upsertBatched('guests', (s.guests || []).map((g) => ({
          id: Number(g.id),
          name: String(g.name || ''),
          email: String(g.email || ''),
          notes: String(g.notes || ''),
          level: String(g.level || '4'),
          host_element_id: g.hostElementId ? Number(g.hostElementId) : null,
          preferred_element_id: g.preferredElementId ? Number(g.preferredElementId) : null,
          created_by_level: String(g.createdByLevel ?? '3')
        })), 'id'),

        upsertBatched('schedules', (s.schedules || []).filter((sc) => validElIds.has(Number(sc.elementId))).map((sc) => ({
          id: Number(sc.id),
          element_id: Number(sc.elementId),
          start_date: String(sc.startDate),
          end_date: String(sc.endDate),
          start_cycle_index: String(sc.startCycleIndex ?? '0'),
          auto_rolling: Boolean(sc.autoRolling)
        })), 'id'),

        upsertBatched('swap_rules', (s.swapRules || []).filter((r) => r && r.id !== undefined).map((r) => ({
          id: Number(r.id),
          category: String(r.category || 'normal'),
          sub_type: r.subType ? String(r.subType) : null,
          status: String(r.status || 'approved'),
          start_date: String(r.startDate),
          end_date: r.endDate ? String(r.endDate) : null,
          data: r
        })), 'id'),

        upsertBatched('manual_overrides', Object.entries(s.manualOverrides || {}).map(([key, items]) => {
          const [dateIso, elId] = key.split('|');
          return {
            override_key: key,
            date_iso: dateIso,
            element_id: Number(elId),
            items: Array.isArray(items) ? items : []
          };
        }).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date_iso) && !Number.isNaN(r.element_id)), 'override_key'),

        upsertBatched('notes', Object.entries(s.notes || {}).map(([key, text]) => ({
          note_key: key,
          note_text: String(text || '')
        })), 'note_key'),

        upsertBatched('escalador_notes', Object.entries(s.escaladorNotes || {}).map(([key, payload]) => {
          const parts = key.split('|');
          return {
            esc_note_key: key,
            date_iso: parts[0],
            element_id: Number(parts[1]),
            shift_key: parts.slice(2).join('|'),
            payload: payload || {}
          };
        }).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date_iso) && !Number.isNaN(r.element_id)), 'esc_note_key'),

        upsertBatched('user_prefs', Object.entries(s.userPrefs || {}).map(([key, prefs]) => ({
          pref_key: key,
          prefs: prefs || {}
        })), 'pref_key'),

        upsertBatched('app_meta', [{
          key: 'global_state',
          value: {
            nextElementId: Number(s.nextElementId || 1),
            nextGuestId: Number(s.nextGuestId || 1),
            shiftSchemaVersion: Number(s.shiftSchemaVersion || 3),
            accessLevelSchemaVersion: Number(s.accessLevelSchemaVersion || 2),
            roleOverrides: Array.isArray(s.roleOverrides) ? s.roleOverrides : [],
            _updatedAt: Date.now()
          }
        }], 'key')
      ]);

      scriptSyncCfg.lastSyncAt = new Date().toLocaleString('pt-PT');
      scriptSyncCfg.pendingPush = needsAnotherPush;
      lastSyncError = false;
      updateDriveStatusLed();
      if (!silent) showSyncToast('Dados guardados no Supabase!');
      return true;
    } catch (err) {
      scriptSyncCfg.pendingPush = true;
      lastSyncError = true;
      updateDriveStatusLed();
      if (!silent) showSyncToast(`Erro ao gravar no Supabase: ${err.message || err}`);
      return false;
    } finally {
      isSyncing = false;
      updateScriptSyncUI();
      if (needsAnotherPush) {
        needsAnotherPush = false;
        setTimeout(() => pushToAppsScript('saveAll', true), 150);
      }
    }
  }

  /* ==================== EMAIL DE TROCAS ==================== */
  async function sendSwapEmailViaAppsScript(emailPayload, silent = false) {
    if (!emailPayload || !emailPayload.to) return { ok: false, error: 'Destinatário em falta' };
    try {
      const res = await fetch(DEFAULT_APPS_SCRIPT_URL, {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          key: DEFAULT_APP_SECRET,
          secret: DEFAULT_APP_SECRET,
          action: 'sendSwapEmail',
          emailPayload
        })
      });
      const json = await res.json().catch(() => null);
      if (!silent && json && json.ok) showSyncToast('📧 Email enviado!');
      return json || { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  function scheduleAppsScriptAutoSync() {
    scriptSyncCfg.pendingPush = true;
    updateScriptSyncUI();
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      pushToAppsScript('saveAll', true);
    }, 900);
  }

  function flushPendingAppsScriptSync() {
    if (!scriptSyncCfg.pendingPush) return;
    clearTimeout(syncTimer);
    syncTimer = null;
    pushToAppsScript('saveAll', true);
  }

  function startPolling() {
    if (pollTimer !== null) return;
    pollTimer = setInterval(() => {
      pullFromAppsScript(true, { isBackgroundPoll: true });
    }, POLL_INTERVAL_MS);
  }

  window.rpcLogin = rpcLogin;
  window.rpcSetPassword = rpcSetPassword;
  window.rpcAdminSetPassword = rpcAdminSetPassword;
  window.scheduleAppsScriptAutoSync = scheduleAppsScriptAutoSync;
  window.flushPendingAppsScriptSync = flushPendingAppsScriptSync;
  window.pullFromAppsScript = pullFromAppsScript;
  window.pushToAppsScript = pushToAppsScript;
  window.pushManualOverrideFast = pushManualOverrideFast;
  window.pushManualOverridesBatchFast = pushManualOverridesBatchFast;
  window.pushEscaladorNoteFast = pushEscaladorNoteFast;
  window.pushUserPrefsFast = pushUserPrefsFast;
  window.sendSwapEmailViaAppsScript = sendSwapEmailViaAppsScript;
  window.updateScriptSyncUI = updateScriptSyncUI;
  window.openScriptSyncModal = function () {
    updateScriptSyncUI();
    const modal = document.getElementById('scriptSyncModal');
    if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
  };
  window.closeScriptSyncModal = function () {
    const modal = document.getElementById('scriptSyncModal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
  };

  function init() {
    updateScriptSyncUI();
    startRealtimeSubscription();
    startPolling();
    if (db) {
      pullFromAppsScript(true, { forceApply: true }).then(() => {
        if (typeof checkLoginOnStartup === 'function' && !currentUser) checkLoginOnStartup(true);
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
