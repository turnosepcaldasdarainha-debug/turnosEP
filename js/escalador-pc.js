/* Turnos EP — v9.14.14 — PC Escalador (sem mutação de T0-1, leitura real em datas reais) */
(function () {
  'use strict';
  const PC_PREF_KEY = 'turnos_ep_pc_escalador_mode_v1';
  let pcLayoutPref = loadPcPref(), pcYear = new Date().getFullYear(), pcMonth = new Date().getMonth();
  let pcFocusDate = null, pcActiveFilter = 'all', pcSearchQuery = '', pcShowStats = false, pcSortMode = 'scale', pcSoloElementId = null;
  let activeEscNoteElId = null, activeEscNoteDateISO = null;
  let escalaEpProfiles = {}, escalaEpProfilesFetchedAt = 0, isFetchingEscalaEpProfiles = false;

  const esc = (s) => (typeof window.escapeHtml === 'function' ? window.escapeHtml(s) : String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
  const normText = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

  function loadPcPref() { try { const v = localStorage.getItem(PC_PREF_KEY); return ['auto', 'pc', 'mobile'].includes(v) ? v : 'auto'; } catch (e) { return 'auto'; } }
  function savePcPref(mode) { pcLayoutPref = mode; try { localStorage.setItem(PC_PREF_KEY, mode); } catch (e) {} }
  function canUseEscaladorPcLayout() { return Boolean((typeof isAdmin === 'function' && isAdmin()) || (typeof isSuperAdmin === 'function' && isSuperAdmin())); }
  function enableEscaladorPcOnStartup() { savePcPref('pc'); if (typeof appState === 'object' && appState) appState.displayMode = 'all'; }
  function canViewEscaladorNotes() { return Boolean((typeof isLevel1a === 'function' && isLevel1a()) || (typeof isSuperAdmin === 'function' && isSuperAdmin())); }
  function isDesktopViewport() { return typeof window !== 'undefined' && window.innerWidth >= 1100; }
  function isEscaladorPcActive() { return canUseEscaladorPcLayout() && typeof appState !== 'undefined' && appState && appState.displayMode === 'all' && (pcLayoutPref === 'pc' || (pcLayoutPref === 'auto' && isDesktopViewport())); }

  function getRealDayItemsWithoutT0Minus1(elementId, dateISO) {
    if (typeof getDayItemsForElement !== 'function') return [];
    const prefs = typeof getCurrentUserPrefs === 'function' ? getCurrentUserPrefs() : null;
    const prev = prefs ? Boolean(prefs.t1Minus1) : false;
    try {
      if (prefs) prefs.t1Minus1 = false;
      return getDayItemsForElement(elementId, dateISO);
    } finally {
      if (prefs) prefs.t1Minus1 = prev;
    }
  }

  async function fetchEscalaEpProfilesIfNeeded(force = false) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const now = Date.now();
    if (!force && (isFetchingEscalaEpProfiles || now - escalaEpProfilesFetchedAt < 120000)) return;
    const cfg = window.scriptSyncCfg;
    if (!cfg || !cfg.execUrl || !cfg.secret) return;
    isFetchingEscalaEpProfiles = true;
    try {
      const res = await fetch(cfg.execUrl, { method: 'POST', mode: 'cors', redirect: 'follow', cache: 'no-store', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: cfg.secret, secret: cfg.secret, action: 'getEscala' }) });
      const json = await res.json().catch(() => null);
      if (json && json.ok && json.escalaData && json.escalaData.profiles) {
        escalaEpProfiles = json.escalaData.profiles;
        escalaEpProfilesFetchedAt = Date.now();
        if (isEscaladorPcActive()) renderEscaladorPcDashboard();
      }
    } catch (e) {} finally { isFetchingEscalaEpProfiles = false; }
  }

  function ensureEscaladorNotesStore() {
    if (!appState.escaladorNotes || typeof appState.escaladorNotes !== 'object') appState.escaladorNotes = {};
    return appState.escaladorNotes;
  }
  function getEscaladorNoteKey(dateISO, elementId, shiftKey) { return `${dateISO}|${Number(elementId)}|${shiftKey}`; }
  function mapShiftCodeToRelatorioTurno(shiftCode) {
    const c = String(shiftCode || '').trim().toUpperCase();
    if (c === 'T0') return 'T0';
    if (['T1', 'T2', 'DIURNO', 'DIA', 'PAT'].includes(c)) return 'T1_T2';
    if (c === 'T3') return 'T3';
    return '';
  }
  function getEscaladorNotesSummaryForCell(elementId, dateISO) {
    if (!canViewEscaladorNotes()) return { hasAny: false, hasEscalaDiaria: false, hasRelatorioGraduado: false };
    const store = ensureEscaladorNotesStore();
    const prefix = `${dateISO}|${Number(elementId)}|`;
    let hasAny = false, hasEscalaDiaria = false, hasRelatorioGraduado = false;
    Object.keys(store).forEach((k) => {
      if (!k.startsWith(prefix)) return;
      const e = store[k];
      if (e && String(e.text || '').trim()) { hasAny = true; if (e.sendToEscalaDiaria) hasEscalaDiaria = true; if (e.sendToRelatorioGraduado) hasRelatorioGraduado = true; }
    });
    return { hasAny, hasEscalaDiaria, hasRelatorioGraduado };
  }

  function getMonthDates(year, monthIndex) {
    const days = new Date(year, monthIndex + 1, 0).getDate();
    return Array.from({ length: days }, (_, i) => `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`);
  }

  function getOrderedAllElements() {
    const list = (appState && Array.isArray(appState.elements)) ? [...appState.elements] : [];
    list.sort((a, b) => (typeof compareScaleNumbers === 'function' ? compareScaleNumbers(a, b) : 0) || String(a.name || '').localeCompare(String(b.name || ''), 'pt'));
    return list;
  }

  function computeEscaladorMetrics(year, monthIndex, focusDateISO) {
    const elements = getOrderedAllElements();
    const monthDates = getMonthDates(year, monthIndex);
    const sets = { all: new Set(), em_servico: new Set(), t0_t3: new Set(), certas_12: new Set(), certas_24: new Set(), sem_certas: new Set(), normais: new Set(), diurno: new Set(), ausencia: new Set(), folga: new Set(), ferias: new Set(), sem_escala: new Set(), alterados_esc: new Set(), por_validar: new Set() };
    const elStats = new Map();
    elements.forEach((el) => {
      const id = Number(el.id);
      sets.all.add(id);
      const st = { T0: 0, T1: 0, T2: 0, T3: 0, DIURNO: 0, O: 0, F: 0, A: 0, TROCAS: 0 };
      let anyShift = false;
      monthDates.forEach((dISO) => {
        const items = getRealDayItemsWithoutT0Minus1(id, dISO);
        if (!items || items.length === 0) return;
        anyShift = true;
        items.forEach((it) => {
          if (!it || it.isCededNormalCard) return;
          const c = String(it.code || '').toUpperCase();
          if (st[c] !== undefined) st[c]++;
          if (it.swapped || it.swapFolga || it.isNormalSwap) st.TROCAS++;
        });
      });
      elStats.set(id, st);
      if (!anyShift) sets.sem_escala.add(id);
      if (st.T0 + st.T1 + st.T2 + st.T3 > 0) sets.t0_t3.add(id);
      const focusItems = getRealDayItemsWithoutT0Minus1(id, focusDateISO);
      const codes = (focusItems || []).filter((it) => it && !it.isCededNormalCard).map((it) => String(it.code || '').toUpperCase());
      if (codes.some((c) => ['T0', 'T1', 'T2', 'T3', 'DIURNO', 'DIA'].includes(c))) sets.em_servico.add(id);
      if (codes.includes('DIURNO')) sets.diurno.add(id);
      if (codes.includes('O')) sets.folga.add(id);
      if (codes.includes('F')) sets.ferias.add(id);
      if (codes.includes('A')) sets.ausencia.add(id);
    });
    return { elements, monthDates, sets, elStats };
  }

  function openEscaladorCellNoteModal(elId, dateISO) {
    if (!canViewEscaladorNotes()) return;
    const modal = document.getElementById('escaladorCellNoteModal');
    const body = document.getElementById('escNoteModalBody');
    const el = typeof getElementById === 'function' ? getElementById(elId) : null;
    if (!modal || !body || !el) return;
    activeEscNoteElId = Number(elId); activeEscNoteDateISO = dateISO;
    document.getElementById('escNoteModalTitle').textContent = `${formatElementShortLabel(el)} • ${formatDatePT(dateISO)}`;
    const items = getRealDayItemsWithoutT0Minus1(elId, dateISO);
    const store = ensureEscaladorNotesStore();
    body.innerHTML = (items && items.length > 0 ? items : [{ code: 'SEM' }]).map((it, idx) => {
      const code = String(it.code || 'SEM').toUpperCase();
      const shiftKey = `${code}_${idx}`;
      const saved = store[getEscaladorNoteKey(dateISO, elId, shiftKey)] || {};
      return `<div class="bg-slate-800/80 border border-slate-700 rounded-2xl p-3 space-y-2 esc-note-shift-card" data-shift-key="${esc(shiftKey)}" data-shift-code="${esc(code)}">
        <div class="text-xs font-extrabold text-amber-300">${esc(code)}</div>
        <textarea rows="2" class="esc-note-textarea w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">${esc(saved.text || '')}</textarea>
        <label class="flex items-center gap-2 text-[11px] text-sky-200"><input type="checkbox" class="esc-note-send-chk" ${saved.sendToEscalaDiaria ? 'checked' : ''} /> Escala Diária</label>
        <label class="flex items-center gap-2 text-[11px] text-amber-200"><input type="checkbox" class="esc-note-send-rel-chk" ${saved.sendToRelatorioGraduado ? 'checked' : ''} /> Relatório Graduado</label>
      </div>`;
    }).join('');
    modal.classList.remove('hidden');
  }

  function closeEscaladorCellNoteModal() {
    document.getElementById('escaladorCellNoteModal')?.classList.add('hidden');
    activeEscNoteElId = null; activeEscNoteDateISO = null;
  }

  function saveEscaladorNotesFromModal() {
    if (!canViewEscaladorNotes() || !activeEscNoteElId || !activeEscNoteDateISO) return;
    const body = document.getElementById('escNoteModalBody');
    const store = ensureEscaladorNotesStore();
    body?.querySelectorAll('.esc-note-shift-card').forEach((card) => {
      const shiftKey = card.dataset.shiftKey || '';
      const code = card.dataset.shiftCode || '';
      const text = (card.querySelector('.esc-note-textarea')?.value || '').trim();
      const key = getEscaladorNoteKey(activeEscNoteDateISO, activeEscNoteElId, shiftKey);
      if (text) store[key] = { text, sendToEscalaDiaria: Boolean(card.querySelector('.esc-note-send-chk')?.checked), sendToRelatorioGraduado: Boolean(card.querySelector('.esc-note-send-rel-chk')?.checked), relatorioTurno: mapShiftCodeToRelatorioTurno(code), shiftCode: code, updatedAt: new Date().toISOString() };
      else delete store[key];
    });
    if (typeof saveState === 'function') saveState();
    if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
    closeEscaladorCellNoteModal();
    renderEscaladorPcDashboard();
  }

  function renderEscaladorTogglePill() {
    const host = document.getElementById('escaladorPcToggleHost');
    if (!host) return;
    if (!canUseEscaladorPcLayout() || typeof appState === 'undefined' || appState.displayMode !== 'all') { host.classList.add('hidden'); host.innerHTML = ''; return; }
    const activePc = isEscaladorPcActive();
    host.classList.remove('hidden');
    host.innerHTML = `<button type="button" id="btnTogglePcMobileLayout" class="px-2 py-1 text-[10.5px] font-extrabold rounded-lg border ${activePc ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-800 text-sky-300 border-slate-700'}">${activePc ? '🖥️ PC Escalador' : '📱 Vista Móvel'}</button>`;
    document.getElementById('btnTogglePcMobileLayout')?.addEventListener('click', () => { savePcPref(activePc ? 'mobile' : 'pc'); if (typeof renderActiveView === 'function') renderActiveView(); });
  }

  function renderEscaladorPcDashboard() {
    const container = document.getElementById('escaladorPcView');
    if (!container) return;
    fetchEscalaEpProfilesIfNeeded();
    if (!pcFocusDate) {
      const seed = (appState && /^\d{4}-\d{2}-\d{2}$/.test(appState.focusedDate || '')) ? appState.focusedDate : formatDateISO(new Date());
      pcFocusDate = seed; const dt = parseDateISO(seed); pcYear = dt.getFullYear(); pcMonth = dt.getMonth();
    }
    const metrics = computeEscaladorMetrics(pcYear, pcMonth, pcFocusDate);
    const q = normText(pcSearchQuery);
    const visible = metrics.elements.filter((el) => {
      const id = Number(el.id);
      if (pcSoloElementId !== null) return id === Number(pcSoloElementId);
      if (pcActiveFilter !== 'all' && metrics.sets[pcActiveFilter] && !metrics.sets[pcActiveFilter].has(id)) return false;
      return !q || normText(`${el.scaleNum || ''} ${el.name || ''} ${el.usualName || ''}`).includes(q);
    });

    container.innerHTML = `<div class="p-3 space-y-2 max-w-[1920px] mx-auto">
      <div class="bg-slate-900 border border-slate-700 rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="text-xs font-extrabold text-amber-300">🖥️ Vista PC Escalador</span>
          <button type="button" id="btnPcPrevMonth" class="px-2 py-1 rounded bg-slate-800 text-xs text-white">◀</button>
          <span class="text-xs font-extrabold text-white">${MONTH_NAMES[pcMonth]} ${pcYear}</span>
          <button type="button" id="btnPcNextMonth" class="px-2 py-1 rounded bg-slate-800 text-xs text-white">▶</button>
        </div>
        <input id="pcEscaladorSearch" type="text" value="${esc(pcSearchQuery)}" placeholder="🔎 Procurar..." class="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1 text-xs text-white" />
      </div>
      <div id="pcMatrixScrollWrap" class="bg-slate-950 border border-slate-700 rounded-2xl overflow-auto max-h-[70vh]">
        <table class="border-collapse w-full text-[10px]">
          <thead><tr><th class="border border-slate-700 bg-slate-900 px-2 py-1.5 text-left text-white">Elemento</th>${metrics.monthDates.map((d) => `<th data-focus-date="${d}" class="pc-day-th cursor-pointer border border-slate-700 px-1 py-1 text-center ${d === pcFocusDate ? 'bg-sky-500 text-slate-950' : 'bg-slate-900 text-slate-300'}">${d.slice(8, 10)}</th>`).join('')}</tr></thead>
          <tbody>${visible.map((el) => {
            const id = Number(el.id);
            return `<tr><td data-select-el-id="${id}" class="pc-select-element-cell cursor-pointer border border-slate-800 bg-slate-900 px-2 py-1 font-bold text-white whitespace-nowrap">${esc(formatElementShortLabel(el))}</td>${metrics.monthDates.map((d) => {
              const items = getRealDayItemsWithoutT0Minus1(id, d);
              const primary = items[0];
              const cfg = primary && typeof getShiftConfig === 'function' ? getShiftConfig(primary.code) : null;
              return `<td data-el-id="${id}" data-date="${d}" class="pc-matrix-cell cursor-pointer border border-slate-800 p-0.5 text-center">${cfg ? `<div class="rounded px-1 py-0.5 font-extrabold" style="background:${cfg.bg};color:${cfg.text}">${esc(cfg.code)}</div>` : '—'}</td>`;
            }).join('')}</tr>`;
          }).join('')}</tbody>
        </table>
      </div>
    </div>`;

    document.getElementById('btnPcPrevMonth')?.addEventListener('click', () => { const d = new Date(pcYear, pcMonth - 1, 1); pcYear = d.getFullYear(); pcMonth = d.getMonth(); pcFocusDate = `${pcYear}-${String(pcMonth + 1).padStart(2, '0')}-01`; renderEscaladorPcDashboard(); });
    document.getElementById('btnPcNextMonth')?.addEventListener('click', () => { const d = new Date(pcYear, pcMonth + 1, 1); pcYear = d.getFullYear(); pcMonth = d.getMonth(); pcFocusDate = `${pcYear}-${String(pcMonth + 1).padStart(2, '0')}-01`; renderEscaladorPcDashboard(); });
    document.getElementById('pcEscaladorSearch')?.addEventListener('input', (e) => { pcSearchQuery = e.target.value || ''; renderEscaladorPcDashboard(); });
    container.querySelectorAll('.pc-day-th').forEach((th) => th.addEventListener('click', () => { pcFocusDate = th.dataset.focusDate; renderEscaladorPcDashboard(); }));
    container.querySelectorAll('.pc-select-element-cell').forEach((td) => td.addEventListener('click', () => { appState.selectedElement = Number(td.dataset.selectElId); if (typeof syncControlsUI === 'function') syncControlsUI(); }));
    container.querySelectorAll('.pc-matrix-cell').forEach((td) => td.addEventListener('click', () => openEscaladorCellNoteModal(Number(td.dataset.elId), td.dataset.date)));
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnCloseEscNoteModal')?.addEventListener('click', closeEscaladorCellNoteModal);
    document.getElementById('btnCancelEscNote')?.addEventListener('click', closeEscaladorCellNoteModal);
    document.getElementById('btnSaveEscNote')?.addEventListener('click', saveEscaladorNotesFromModal);
  });

  window.canUseEscaladorPcLayout = canUseEscaladorPcLayout;
  window.enableEscaladorPcOnStartup = enableEscaladorPcOnStartup;
  window.isEscaladorPcActive = isEscaladorPcActive;
  window.renderEscaladorTogglePill = renderEscaladorTogglePill;
  window.renderEscaladorPcDashboard = renderEscaladorPcDashboard;
  window.openEscaladorCellNoteModal = openEscaladorCellNoteModal;
  window.focusEscaladorPcToday = () => { const t = formatDateISO(new Date()); const d = parseDateISO(t); pcYear = d.getFullYear(); pcMonth = d.getMonth(); pcFocusDate = t; if (isEscaladorPcActive()) renderEscaladorPcDashboard(); };
  window.getEscaladorPcFocusDate = () => pcFocusDate || `${pcYear}-${String(pcMonth + 1).padStart(2, '0')}-01`;
})();
