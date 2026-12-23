/* ==================== SINCRONIZAÇÃO SUPABASE (v3.6.0 — fila segura e offline guard) ==================== */
(function () {
  const SUPABASE_URL = 'https://zauzqdnppzayqwngpaog.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_gX5hkGh8Ny3tnL2FBDJ-XA_sezNpsM7';
  const LOCAL_STATE_KEY = 'turnos_ep_v5_data';
  const POLL_INTERVAL_MS = 10000;
  const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyhES5vW4NKia7WdY8czF-CadZiViqZSixm0RKBe46JwwqKgPQoWurJjHHX2GfEov4pUA/exec';
  const DEFAULT_APP_SECRET = 'k9mP2vL8xQ4nR7zT1wY6jH3';

  const db = (typeof window !== 'undefined' && window.supabase)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

  var scriptSyncCfg = { execUrl: DEFAULT_APPS_SCRIPT_URL, secret: DEFAULT_APP_SECRET, autoSync: true, lastSyncAt: '', pendingPush: false, lastKnownUpdatedAt: 0 };
  window.scriptSyncCfg = scriptSyncCfg;

  let syncTimer = null, pollTimer = null, isSyncing = false, lastSyncError = false;
  let lastDeletedQueue = [];

  function isOnline() { return typeof navigator === 'undefined' ? true : Boolean(navigator.onLine); }

  function updateDriveStatusLed() {
    const led = document.getElementById('driveConnectionLed');
    if (!led) return;
    const healthy = Boolean(isOnline() && db && !scriptSyncCfg.pendingPush && !lastSyncError);
    led.className = healthy
      ? 'w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-emerald-400/40 shrink-0 transition-colors duration-200'
      : 'w-3 h-3 rounded-full bg-rose-500 ring-2 ring-rose-400/40 shrink-0 transition-colors duration-200';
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
      badge.className = db ? 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/40';
    }
    if (statusTxt) statusTxt.textContent = isSyncing ? 'A comunicar com o Supabase...' : (scriptSyncCfg.pendingPush ? 'Alterações locais pendentes de envio.' : 'Sincronização ativa com o Supabase.');
    if (lastSyncEl && scriptSyncCfg.lastSyncAt) lastSyncEl.textContent = `Última sincronização: ${scriptSyncCfg.lastSyncAt}`;
    updateDriveStatusLed();
  }

  function recordDeletedEntity(kind, id) {
    const key = String(id);
    const map = { element: ['elements', 'id', Number(id)], schedule: ['schedules', 'id', Number(id)], swap: ['swap_rules', 'id', Number(id)], manualOverride: ['manual_overrides', 'override_key', key], note: ['notes', 'note_key', key], escaladorNote: ['escalador_notes', 'esc_note_key', key] };
    if (!map[kind]) return;
    const [table, pkCol, pkVal] = map[kind];
    if (!lastDeletedQueue.some((x) => x.table === table && String(x.key) === String(pkVal))) {
      lastDeletedQueue.push({ table, pkCol, key: pkVal });
    }
  }
  window.recordDeletedEntity = recordDeletedEntity;

  function isUserTypingInField() {
    const active = document.activeElement;
    return Boolean(active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable));
  }

  async function pullFromAppsScript(silent = false, options = {}) {
    const forceApply = Boolean(options && options.forceApply);
    const isBackgroundPoll = Boolean(options && options.isBackgroundPoll);
    if (!db || !isOnline()) return null;
    if (isBackgroundPoll && (document.visibilityState !== 'visible' || isSyncing || scriptSyncCfg.pendingPush || syncTimer !== null || isUserTypingInField())) return null;
    if (isSyncing && !forceApply) return null;

    isSyncing = true;
    updateScriptSyncUI();
    try {
      const queries = [
        db.from('elements').select('*'),
        db.from('guests').select('*'),
        db.from('schedules').select('*'),
        db.from('swap_rules').select('*'),
        db.from('manual_overrides').select('*'),
        db.from('notes').select('*'),
        db.from('escalador_notes').select('*'),
        db.from('user_prefs').select('*'),
        db.from('app_meta').select('*').eq('key', 'global_state').maybeSingle()
      ];
      const settled = await Promise.allSettled(queries);
      const val = (i) => (settled[i].status === 'fulfilled' && !settled[i].value.error ? settled[i].value.data : null);
      if (settled.every((s) => s.status === 'rejected' || (s.value && s.value.error))) {
        throw new Error('Falha em todas as tabelas do Supabase');
      }

      const elements = (val(0) || []).map((r) => ({ id: Number(r.id), name: r.name || '', category: r.category || 'Guarda', scaleNum: r.scale_num || '', scaleName: r.scale_name || '', usualName: r.usual_name || '', srh: r.srh || '', email: r.email || '', level: r.level || '3', password: r.password || '' }));
      const guests = (val(1) || []).map((g) => ({ id: Number(g.id), name: g.name || '', email: g.email || '', notes: g.notes || '', password: g.password || '', level: g.level || '4', hostElementId: g.host_element_id ? Number(g.host_element_id) : null, preferredElementId: g.preferred_element_id ? Number(g.preferred_element_id) : null, createdByLevel: g.created_by_level || '3' }));
      const schedules = (val(2) || []).map((s) => ({ id: Number(s.id), elementId: Number(s.element_id), startDate: s.start_date, endDate: s.end_date, startCycleIndex: /^\d+$/.test(String(s.start_cycle_index)) ? Number(s.start_cycle_index) : s.start_cycle_index, autoRolling: Boolean(s.auto_rolling) }));
      const swapRules = (val(3) || []).map((r) => r.data).filter(Boolean);
      const manualOverrides = {}; (val(4) || []).forEach((m) => { manualOverrides[m.override_key] = Array.isArray(m.items) ? m.items : []; });
      const notes = {}; (val(5) || []).forEach((n) => { notes[n.note_key] = n.note_text || ''; });
      const escaladorNotes = {}; (val(6) || []).forEach((en) => { escaladorNotes[en.esc_note_key] = en.payload || {}; });
      const userPrefs = {}; (val(7) || []).forEach((p) => { userPrefs[p.pref_key] = p.prefs || {}; });
      const metaVal = (val(8) && val(8).value) || {};
      const userPermissions = (metaVal.userPermissions && typeof metaVal.userPermissions === 'object') ? metaVal.userPermissions : {};

      const remoteState = { ...(typeof appState === 'object' && appState ? appState : {}), elements, guests, schedules, swapRules, manualOverrides, notes, escaladorNotes, userPrefs, userPermissions, _updatedAt: Number(metaVal._updatedAt || Date.now()) };
      const normalized = typeof normalizeAppState === 'function' ? normalizeAppState(remoteState) : remoteState;

      if (typeof appState === 'object' && appState !== null) {
        const prevSnap = typeof snapshotCalendarDiffState === 'function' ? snapshotCalendarDiffState(appState) : null;
        Object.keys(appState).forEach((k) => { delete appState[k]; });
        Object.assign(appState, normalized);
        if (typeof saveState === 'function') saveState(true, true);
        else localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(appState));
        if (typeof checkLoginOnStartup === 'function' && !window.currentUser) checkLoginOnStartup(true);
        if (typeof applyRoleRestrictionsUI === 'function' && window.currentUser) applyRoleRestrictionsUI();
        if (typeof updateNotificationsBadge === 'function') updateNotificationsBadge(true);
        if (typeof syncControlsUI === 'function') syncControlsUI();
        if (typeof applyCalendarUpdateAfterDiff === 'function' && prevSnap) applyCalendarUpdateAfterDiff(prevSnap);
        else if (typeof renderActiveView === 'function') renderActiveView();
      }

      scriptSyncCfg.lastSyncAt = new Date().toLocaleString('pt-PT');
      lastSyncError = false;
      updateDriveStatusLed();
      if (!silent) showSyncToast('Dados carregados do Supabase!');
      return normalized;
    } catch (err) {
      lastSyncError = true;
      updateDriveStatusLed();
      if (!silent) showSyncToast(`Erro Supabase: ${err.message || err}`);
      return null;
    } finally {
      isSyncing = false;
      updateScriptSyncUI();
    }
  }

  async function upsertBatched(table, rows, conflictCol) {
    if (!rows.length) return;
    const SIZE = 100;
    for (let i = 0; i < rows.length; i += SIZE) {
      const { error } = await db.from(table).upsert(rows.slice(i, i + SIZE), { onConflict: conflictCol });
      if (error) throw new Error(`${table}: ${error.message}`);
    }
  }

  async function pushToAppsScript(action = 'saveAll', silent = false) {
    if (!db || !isOnline() || isSyncing) return false;
    clearTimeout(syncTimer); syncTimer = null;
    isSyncing = true; updateScriptSyncUI();

    const snapshotDeletes = [...lastDeletedQueue];
    try {
      const remainingDeletes = [];
      for (const item of snapshotDeletes) {
        const { error: delErr } = await db.from(item.table).delete().eq(item.pkCol, item.key);
        if (delErr) remainingDeletes.push(item);
      }
      if (remainingDeletes.length > 0) throw new Error(`Falha ao apagar ${remainingDeletes.length} registo(s)`);
      lastDeletedQueue = [];

      const s = (typeof appState === 'object' && appState) ? appState : {};
      await upsertBatched('elements', (s.elements || []).map((el) => ({ id: Number(el.id), name: String(el.name || ''), category: String(el.category || 'Guarda'), scale_num: String(el.scaleNum || ''), scale_name: String(el.scaleName || ''), usual_name: String(el.usualName || ''), srh: String(el.srh || ''), email: String(el.email || ''), level: String(el.level || '3'), password: String(el.password || '') })), 'id');
      await upsertBatched('guests', (s.guests || []).map((g) => ({ id: Number(g.id), name: String(g.name || ''), email: String(g.email || ''), notes: String(g.notes || ''), password: String(g.password || ''), level: String(g.level || '4'), host_element_id: g.hostElementId ? Number(g.hostElementId) : null, preferred_element_id: g.preferredElementId ? Number(g.preferredElementId) : null, created_by_level: String(g.createdByLevel ?? '3') })), 'id');
      const validElIds = new Set((s.elements || []).map((e) => Number(e.id)));
      await upsertBatched('schedules', (s.schedules || []).filter((sc) => validElIds.has(Number(sc.elementId))).map((sc) => ({ id: Number(sc.id), element_id: Number(sc.elementId), start_date: String(sc.startDate), end_date: String(sc.endDate), start_cycle_index: String(sc.startCycleIndex ?? '0'), auto_rolling: Boolean(sc.autoRolling) })), 'id');
      await upsertBatched('swap_rules', (s.swapRules || []).filter((r) => r && r.id !== undefined).map((r) => ({ id: Number(r.id), category: String(r.category || 'normal'), sub_type: r.subType ? String(r.subType) : null, status: String(r.status || 'approved'), start_date: String(r.startDate), end_date: r.endDate ? String(r.endDate) : null, data: r })), 'id');
      await upsertBatched('manual_overrides', Object.entries(s.manualOverrides || {}).map(([key, items]) => { const [dateIso, elId] = key.split('|'); return { override_key: key, date_iso: dateIso, element_id: Number(elId), items: Array.isArray(items) ? items : [] }; }).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date_iso) && !Number.isNaN(r.element_id)), 'override_key');
      await upsertBatched('notes', Object.entries(s.notes || {}).map(([key, text]) => ({ note_key: key, note_text: String(text || '') })), 'note_key');
      await upsertBatched('escalador_notes', Object.entries(s.escaladorNotes || {}).map(([key, payload]) => { const parts = key.split('|'); return { esc_note_key: key, date_iso: parts[0], element_id: Number(parts[1]), shift_key: parts.slice(2).join('|'), payload: payload || {} }; }).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date_iso) && !Number.isNaN(r.element_id)), 'esc_note_key');
      await upsertBatched('user_prefs', Object.entries(s.userPrefs || {}).map(([key, prefs]) => ({ pref_key: key, prefs: prefs || {} })), 'pref_key');
      await upsertBatched('app_meta', [{ key: 'global_state', value: { nextElementId: Number(s.nextElementId || 1), nextGuestId: Number(s.nextGuestId || 1), shiftSchemaVersion: 3, accessLevelSchemaVersion: 2, userPermissions: s.userPermissions || {}, _updatedAt: Date.now() } }], 'key');

      scriptSyncCfg.lastSyncAt = new Date().toLocaleString('pt-PT');
      scriptSyncCfg.pendingPush = false;
      lastSyncError = false;
      updateDriveStatusLed();
      if (!silent) showSyncToast('Dados guardados no Supabase!');
      return true;
    } catch (err) {
      lastDeletedQueue = [...snapshotDeletes, ...lastDeletedQueue.filter((x) => !snapshotDeletes.some((d) => d.table === x.table && String(d.key) === String(x.key)))];
      scriptSyncCfg.pendingPush = true;
      lastSyncError = true;
      updateDriveStatusLed();
      if (!silent) showSyncToast(`Erro ao gravar: ${err.message || err}`);
      return false;
    } finally {
      isSyncing = false;
      updateScriptSyncUI();
    }
  }

  async function sendSwapEmailViaAppsScript(emailPayload, silent = false) {
    if (!emailPayload || !emailPayload.to || !isOnline()) return { ok: false, error: 'Offline ou destinatário em falta' };
    try {
      const res = await fetch(DEFAULT_APPS_SCRIPT_URL, { method: 'POST', mode: 'cors', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: DEFAULT_APP_SECRET, secret: DEFAULT_APP_SECRET, action: 'sendSwapEmail', emailPayload }) });
      const json = await res.json().catch(() => null);
      if (!silent && json && json.ok) showSyncToast('📧 Email enviado!');
      return json || { ok: true };
    } catch (e) { return { ok: false, error: String(e) }; }
  }

  function scheduleAppsScriptAutoSync() {
    scriptSyncCfg.pendingPush = true;
    updateScriptSyncUI();
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { syncTimer = null; pushToAppsScript('saveAll', true); }, 900);
  }
  function flushPendingAppsScriptSync() {
    if (!scriptSyncCfg.pendingPush) return;
    clearTimeout(syncTimer); syncTimer = null;
    pushToAppsScript('saveAll', true);
  }
  function startPolling() {
    if (pollTimer !== null) return;
    pollTimer = setInterval(() => { pullFromAppsScript(true, { isBackgroundPoll: true }); }, POLL_INTERVAL_MS);
  }

  window.scheduleAppsScriptAutoSync = scheduleAppsScriptAutoSync;
  window.flushPendingAppsScriptSync = flushPendingAppsScriptSync;
  window.pullFromAppsScript = pullFromAppsScript;
  window.pushToAppsScript = pushToAppsScript;
  window.sendSwapEmailViaAppsScript = sendSwapEmailViaAppsScript;
  window.updateScriptSyncUI = updateScriptSyncUI;
  window.openScriptSyncModal = () => { updateScriptSyncUI(); const m = document.getElementById('scriptSyncModal'); if (m) { m.classList.remove('hidden'); m.classList.add('flex'); } };
  window.closeScriptSyncModal = () => { const m = document.getElementById('scriptSyncModal'); if (m) { m.classList.add('hidden'); m.classList.remove('flex'); } };

  function init() {
    updateScriptSyncUI();
    startPolling();
    window.addEventListener('online', () => { updateDriveStatusLed(); if (scriptSyncCfg.pendingPush) flushPendingAppsScriptSync(); else pullFromAppsScript(true); });
    window.addEventListener('offline', updateDriveStatusLed);
    if (db) {
      pullFromAppsScript(true, { forceApply: true }).then(() => {
        if (typeof checkLoginOnStartup === 'function' && !window.currentUser) checkLoginOnStartup(true);
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
