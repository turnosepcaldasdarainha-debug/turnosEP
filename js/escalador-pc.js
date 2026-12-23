/* Turnos EP — v9.14.13 — Modo Todos (PC Escalador) com Notas Privadas do Escalador (Nível 1a),
   envio opcional para "Observações:" da Escala Diária (Escala EP), detalhe de Trocas (clique simples)
   e edição/troca rápida (clique prolongado). */
(function () {
  'use strict';

  const PC_PREF_KEY = 'turnos_ep_pc_escalador_mode_v1'; // 'auto' | 'pc' | 'mobile'
  let pcLayoutPref = loadPcPref();
  let pcYear = new Date().getFullYear();
  let pcMonth = new Date().getMonth();
  let pcFocusDate = null;
  let pcActiveFilter = 'all';
  let pcSearchQuery = '';
  let pcShowStats = false;
  let pcSortMode = 'scale'; // 'scale' | 'shift' | 'alpha'
  let pcSoloElementId = null; // ID do elemento isolado por 2x clique (ou null)

  // Contexto atual do modal de notas do Escalador
  let activeEscNoteElId = null;
  let activeEscNoteDateISO = null;

  // Perfis da app Escala EP (para identificar "Graduado de Serviço")
  const ESCALA_EP_LOCAL_KEY = 'escala_ep_data_v1';
  let escalaEpProfiles = loadEscalaEpProfilesFromLocal();
  let escalaEpProfilesFetchedAt = 0;
  let isFetchingEscalaEpProfiles = false;

  function loadEscalaEpProfilesFromLocal() {
    try {
      const raw = localStorage.getItem(ESCALA_EP_LOCAL_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && parsed.profiles && typeof parsed.profiles === 'object') ? parsed.profiles : {};
    } catch (e) {
      return {};
    }
  }

  function getEscalaEpMainRole(el) {
    if (!el || el.id === undefined || el.id === null) return '';
    const prof = escalaEpProfiles[String(el.id)];
    return (prof && prof.mainRole) ? String(prof.mainRole).trim() : '';
  }

  async function fetchEscalaEpProfilesIfNeeded(force = false) {
    const now = Date.now();
    // Atualiza no máximo de 2 em 2 minutos (a menos que seja forçado)
    if (!force && (isFetchingEscalaEpProfiles || (now - escalaEpProfilesFetchedAt < 120000))) {
      return;
    }
    const cfg = window.scriptSyncCfg;
    if (!cfg || !cfg.execUrl || !cfg.secret) return;

    isFetchingEscalaEpProfiles = true;
    try {
      const res = await fetch(cfg.execUrl, {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          key: cfg.secret,
          secret: cfg.secret,
          action: 'getEscala'
        })
      });
      const text = await res.text();
      const json = JSON.parse(text);
      if (json && json.ok && json.escalaData && json.escalaData.profiles) {
        const prevSig = JSON.stringify(escalaEpProfiles);
        escalaEpProfiles = json.escalaData.profiles;
        escalaEpProfilesFetchedAt = Date.now();
        if (prevSig !== JSON.stringify(escalaEpProfiles) && isEscaladorPcActive()) {
          renderEscaladorPcDashboard();
        }
      }
    } catch (e) {
      // Em modo offline mantém a cache local
    } finally {
      isFetchingEscalaEpProfiles = false;
    }
  }

  const FILTER_LABELS = {
    all: 'Todos os elementos',
    em_servico: 'De Serviço (dia em foco)',
    t0_t3: 'T0 a T3',
    certas_12: 'Trocas Certas 1/2',
    certas_24: 'Trocas Certas 2/4',
    sem_certas: 'Sem Trocas Certas',
    normais: 'Trocas Normais (c/ datas)',
    diurno: 'Com Diurno',
    ausencia: 'Em Ausência (A)',
    folga: 'De Folga (O)',
    ferias: 'Em Férias (F)',
    sem_escala: 'Sem escala atribuída',
    alterados_esc: 'Alterados pelo Escalador (mês)',
    por_validar: 'Por Validar (Escalador)'
  };

  function loadPcPref() {
    try {
      const v = localStorage.getItem(PC_PREF_KEY);
      if (v === 'pc' || v === 'mobile' || v === 'auto') return v;
    } catch (e) {}
    return 'auto';
  }

  function savePcPref(mode) {
    pcLayoutPref = mode;
    try { localStorage.setItem(PC_PREF_KEY, mode); } catch (e) {}
  }

  function canUseEscaladorPcLayout() {
    if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return true;
    if (typeof isLevel1a === 'function' && isLevel1a()) return true;
    if (typeof isLevel1b === 'function' && isLevel1b()) return true;
    if (typeof isAdmin === 'function' && isAdmin()) return true;
    return false;
  }

  function enableEscaladorPcOnStartup() {
    savePcPref('pc');
    if (typeof appState === 'object' && appState) {
      appState.displayMode = 'all';
    }
  }

  function canViewEscaladorNotes() {
    // Notas exclusivas do Escalador (Nível 1a) — mantém também acesso a Nível 1 se necessário
    if (typeof isLevel1a === 'function' && isLevel1a()) return true;
    if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return true;
    return false;
  }

  function ensureEscaladorNotesStore() {
    if (typeof appState !== 'object' || !appState) return {};
    if (!appState.escaladorNotes || typeof appState.escaladorNotes !== 'object') {
      appState.escaladorNotes = {};
    }
    return appState.escaladorNotes;
  }

  function getEscaladorNoteKey(dateISO, elementId, shiftKey) {
    return `${dateISO}|${Number(elementId)}|${shiftKey}`;
  }

  function mapShiftCodeToRelatorioTurno(shiftCode) {
    const c = String(shiftCode || '').trim().toUpperCase();
    if (c === 'T0') return 'T0';
    if (c === 'T1' || c === 'T2' || c === 'DIURNO' || c === 'DIA' || c === 'PAT') return 'T1_T2';
    if (c === 'T3') return 'T3';
    return '';
  }

  function getRelatorioTurnoDisplayLabel(turnoGroup) {
    if (turnoGroup === 'T0') return 'T0';
    if (turnoGroup === 'T1_T2') return 'T1 e T2';
    if (turnoGroup === 'T3') return 'T3';
    return 'Turno do elemento';
  }

  function appendObservacoesText(existingText, newLinesOrText) {
    const base = String(existingText || '').trim();
    const incomingLines = (Array.isArray(newLinesOrText) ? newLinesOrText : String(newLinesOrText || '').split(/\r?\n/))
      .map((l) => String(l || '').trim())
      .filter(Boolean);
    if (incomingLines.length === 0) return base;

    const existingLines = base ? base.split(/\r?\n/).map((l) => l.trim()) : [];
    const existingSet = new Set(existingLines.map((l) => l.toLowerCase()));
    const toAppend = incomingLines.filter((l) => !existingSet.has(l.toLowerCase()));
    if (toAppend.length === 0) return base;
    return base ? `${base}\n${toAppend.join('\n')}` : toAppend.join('\n');
  }

  function getEscaladorNoteEntry(dateISO, elementId, shiftKey) {
    if (!canViewEscaladorNotes()) return null;
    const store = ensureEscaladorNotesStore();
    const raw = store[getEscaladorNoteKey(dateISO, elementId, shiftKey)];
    if (!raw || typeof raw !== 'object') return null;
    const shiftCode = String(raw.shiftCode || '');
    return {
      text: String(raw.text || ''),
      sendToEscalaDiaria: Boolean(raw.sendToEscalaDiaria),
      sendToRelatorioGraduado: Boolean(raw.sendToRelatorioGraduado),
      relatorioTurno: String(raw.relatorioTurno || mapShiftCodeToRelatorioTurno(shiftCode)),
      shiftCode,
      updatedAt: String(raw.updatedAt || ''),
      authorId: raw.authorId ? Number(raw.authorId) : null
    };
  }

  function getEscaladorNotesSummaryForCell(elementId, dateISO) {
    if (!canViewEscaladorNotes()) return { hasAny: false, hasEscalaDiaria: false, hasRelatorioGraduado: false, count: 0 };
    const store = ensureEscaladorNotesStore();
    const prefix = `${dateISO}|${Number(elementId)}|`;
    let count = 0;
    let hasEscalaDiaria = false;
    let hasRelatorioGraduado = false;
    Object.keys(store).forEach((k) => {
      if (!k.startsWith(prefix)) return;
      const entry = store[k];
      if (entry && String(entry.text || '').trim()) {
        count++;
        if (entry.sendToEscalaDiaria) hasEscalaDiaria = true;
        if (entry.sendToRelatorioGraduado) hasRelatorioGraduado = true;
      }
    });
    return { hasAny: count > 0, hasEscalaDiaria, hasRelatorioGraduado, count };
  }

  /**
   * Payload pronto a consumir pela app Escala EP para acrescentar (sem apagar) em "Observações:" da Escala Diária.
   */
  function getEscalaDiariaObservacoesForDate(dateISO) {
    const store = ensureEscaladorNotesStore();
    const prefix = `${dateISO}|`;
    const items = [];

    Object.keys(store).forEach((key) => {
      if (!key.startsWith(prefix)) return;
      const entry = store[key];
      if (!entry || !entry.sendToEscalaDiaria) return;
      const text = String(entry.text || '').trim();
      if (!text) return;

      const parts = key.split('|');
      const elId = Number(parts[1] || 0);
      const shiftKey = parts[2] || '';
      const el = typeof getElementById === 'function' ? getElementById(elId) : null;
      const scaleNum = el && el.scaleNum ? String(el.scaleNum).trim() : '';
      const elementName = el ? (typeof getElementDisplayName === 'function' ? getElementDisplayName(el) : el.name) : `Elemento ${elId}`;
      const shiftCode = entry.shiftCode || shiftKey.split('_')[0] || '';

      items.push({
        dateISO,
        elementId: elId,
        scaleNum,
        elementName,
        shiftKey,
        shiftCode,
        text,
        sendToEscalaDiaria: true,
        appendOnly: true,
        updatedAt: entry.updatedAt || ''
      });
    });

    items.sort((a, b) => {
      const nA = Number(a.scaleNum) || 999999;
      const nB = Number(b.scaleNum) || 999999;
      if (nA !== nB) return nA - nB;
      return a.elementName.localeCompare(b.elementName, 'pt', { sensitivity: 'base' });
    });

    const observacoesTexto = items.map((it) => {
      const nrTag = it.scaleNum ? `[${it.scaleNum}] ` : '';
      const shTag = it.shiftCode ? ` (${it.shiftCode})` : '';
      return `${nrTag}${it.elementName}${shTag}: ${it.text}`;
    }).join('\n');

    return {
      dateISO,
      appendOnly: true,
      generatedAt: new Date().toISOString(),
      observacoesTexto,
      items
    };
  }

  /**
   * Payload pronto a consumir pela app Escala EP para acrescentar (sem apagar) na "Obs." da Pág. 1
   * do Relatório do Graduado de Serviço, separado por turno (T0, T1_T2, T3).
   */
  function getRelatorioGraduadoObservacoesForDate(dateISO, turnoFilter = '') {
    const store = ensureEscaladorNotesStore();
    const prefix = `${dateISO}|`;
    const items = [];
    const byTurno = { T0: [], T1_T2: [], T3: [], OUTRO: [] };

    Object.keys(store).forEach((key) => {
      if (!key.startsWith(prefix)) return;
      const entry = store[key];
      if (!entry || !entry.sendToRelatorioGraduado) return;
      const text = String(entry.text || '').trim();
      if (!text) return;

      const parts = key.split('|');
      const elId = Number(parts[1] || 0);
      const shiftKey = parts[2] || '';
      const el = typeof getElementById === 'function' ? getElementById(elId) : null;
      const scaleNum = el && el.scaleNum ? String(el.scaleNum).trim() : '';
      const elementName = el ? (typeof getElementDisplayName === 'function' ? getElementDisplayName(el) : el.name) : `Elemento ${elId}`;
      const rawShiftCode = String(entry.shiftCode || shiftKey.split('_')[0] || '').toUpperCase();
      const relatorioTurno = String(entry.relatorioTurno || mapShiftCodeToRelatorioTurno(rawShiftCode) || 'OUTRO');

      if (turnoFilter && relatorioTurno !== turnoFilter) return;

      const item = {
        dateISO,
        elementId: elId,
        scaleNum,
        elementName,
        shiftKey,
        shiftCode: rawShiftCode,
        relatorioTurno,
        text,
        sendToRelatorioGraduado: true,
        appendOnly: true,
        updatedAt: entry.updatedAt || ''
      };
      items.push(item);
      if (byTurno[relatorioTurno]) byTurno[relatorioTurno].push(item);
      else byTurno.OUTRO.push(item);
    });

    const sortItems = (arr) => arr.sort((a, b) => {
      const nA = Number(a.scaleNum) || 999999;
      const nB = Number(b.scaleNum) || 999999;
      if (nA !== nB) return nA - nB;
      return a.elementName.localeCompare(b.elementName, 'pt', { sensitivity: 'base' });
    });
    sortItems(items);
    Object.values(byTurno).forEach(sortItems);

    const formatList = (arr) => arr.map((it) => {
      const nrTag = it.scaleNum ? `[${it.scaleNum}] ` : '';
      const shTag = it.shiftCode ? ` (${it.shiftCode})` : '';
      return `${nrTag}${it.elementName}${shTag}: ${it.text}`;
    }).join('\n');

    return {
      dateISO,
      appendOnly: true,
      generatedAt: new Date().toISOString(),
      observacoesTexto: formatList(items),
      byTurnoTexto: {
        T0: formatList(byTurno.T0),
        T1_T2: formatList(byTurno.T1_T2),
        T3: formatList(byTurno.T3),
        OUTRO: formatList(byTurno.OUTRO)
      },
      byTurno,
      items
    };
  }

  function isDesktopViewport() {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 1100;
  }

  function isEscaladorPcActive() {
    if (!canUseEscaladorPcLayout()) return false;
    if (typeof appState === 'undefined' || !appState || appState.displayMode !== 'all') return false;
    if (pcLayoutPref === 'pc') return true;
    if (pcLayoutPref === 'mobile') return false;
    return isDesktopViewport();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function getElementUsualNameUpper(el) {
    if (!el) return '';
    if (typeof getElementDisplayNameUpper === 'function') return getElementDisplayNameUpper(el);
    const raw = (el.usualName && String(el.usualName).trim())
      ? String(el.usualName).trim()
      : getElementDisplayName(el);
    return raw.toUpperCase();
  }

  function getSectorName(el) {
    if (!el) return 'Sem sector';
    const raw = String(el.sector || el.group || el.category || 'Sem sector').trim();
    return raw || 'Sem sector';
  }

  function getSectorTotalBucket(el) {
    const escalaRole = normText(getEscalaEpMainRole(el));
    if (escalaRole.includes('graduado')) {
      return 'Graduado';
    }

    const raw = getSectorName(el);
    const norm = normText(raw);
    if (norm.includes('guarda') || norm.includes('instruendo') || norm === 'g') {
      return 'Guarda Principal/Guarda';
    }
    if (norm.includes('graduado')) return 'Graduado';
    if (norm.includes('chefe')) return 'Chefe';
    return raw;
  }

  function getShiftSortRankForFocus(elId, focusDateISO) {
    const items = typeof getDayItemsForElement === 'function'
      ? getDayItemsForElement(elId, focusDateISO)
      : [];
    if (!items || items.length === 0) return 99;
    const codes = items
      .filter((it) => it && !it.isCededNormalCard)
      .map((it) => String(it.code || '').trim().toUpperCase());
    if (codes.includes('T0')) return 0;
    if (codes.includes('T1')) return 1;
    if (codes.includes('T2')) return 2;
    if (codes.includes('T3')) return 3;
    if (codes.some((c) => c === 'DIURNO' || c === 'DIA')) return 4;
    if (codes.some((c) => c === 'O' || c === 'O +SE' || c === 'FOLGA')) return 5;
    if (codes.some((c) => c === 'F' || c === 'FÉRIAS' || c === 'FERIAS')) return 6;
    if (codes.some((c) => c === 'A' || c === 'AUSÊNCIA' || c === 'AUSENCIA')) return 7;
    return 8;
  }

  function getMonthDates(year, monthIndex) {
    const days = new Date(year, monthIndex + 1, 0).getDate();
    const out = [];
    for (let d = 1; d <= days; d++) {
      out.push(`${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return out;
  }

  function getOrderedAllElements() {
    const list = (appState && Array.isArray(appState.elements)) ? [...appState.elements] : [];
    list.sort((a, b) => {
      if (typeof compareScaleNumbers === 'function') {
        const c = compareScaleNumbers(a, b);
        if (c !== 0) return c;
      }
      return String(a.name || '').localeCompare(String(b.name || ''), 'pt', { sensitivity: 'base' });
    });
    return list;
  }

  function computeEscaladorMetrics(year, monthIndex, focusDateISO) {
    const elements = getOrderedAllElements();
    const monthDates = getMonthDates(year, monthIndex);
    const monthStart = monthDates[0];
    const monthEnd = monthDates[monthDates.length - 1];
    const swapRules = Array.isArray(appState.swapRules) ? appState.swapRules : [];

    const sets = {
      all: new Set(),
      em_servico: new Set(),
      t0_t3: new Set(),
      certas_12: new Set(),
      certas_24: new Set(),
      sem_certas: new Set(),
      normais: new Set(),
      diurno: new Set(),
      ausencia: new Set(),
      folga: new Set(),
      ferias: new Set(),
      sem_escala: new Set(),
      alterados_esc: new Set(),
      por_validar: new Set()
    };

    const normalSwapDatesByEl = new Map();
    const certasTypeByEl = new Map();

    swapRules.forEach((rule) => {
      if (!rule || rule.status === 'rejected') return;
      if (rule.status === 'awaiting_escalador') {
        const inv = rule.category === 'certas'
          ? [Number(rule.elA), Number(rule.elB), Number(rule.elC)].filter((n) => n > 0)
          : [Number(rule.el1), Number(rule.el2)].filter((n) => n > 0);
        inv.forEach((id) => sets.por_validar.add(id));
      }
      if (rule.category === 'certas') {
        if (!rule.startDate || !rule.endDate) return;
        if (rule.endDate < monthStart || rule.startDate > monthEnd) return;
        const ids = [Number(rule.elA), Number(rule.elB), Number(rule.elC)].filter((n) => n > 0);
        const tag = rule.subType === '1_2' ? '1/2' : '2/4';
        ids.forEach((id) => {
          if (rule.subType === '1_2') sets.certas_12.add(id);
          else sets.certas_24.add(id);
          if (!certasTypeByEl.has(id)) certasTypeByEl.set(id, new Set());
          certasTypeByEl.get(id).add(tag);
        });
      } else if (rule.category === 'normal') {
        const sIn = Boolean(rule.startDate && rule.startDate >= monthStart && rule.startDate <= monthEnd);
        const eIn = Boolean(rule.endDate && rule.endDate >= monthStart && rule.endDate <= monthEnd);
        if (!sIn && !eIn) return;
        const ids = [Number(rule.el1), Number(rule.el2)].filter((n) => n > 0);
        ids.forEach((id) => {
          sets.normais.add(id);
          if (!normalSwapDatesByEl.has(id)) normalSwapDatesByEl.set(id, new Set());
          if (sIn) normalSwapDatesByEl.get(id).add(formatDatePT(rule.startDate).slice(0, 5));
          if (eIn) normalSwapDatesByEl.get(id).add(formatDatePT(rule.endDate).slice(0, 5));
        });
      }
    });

    const elStats = new Map();
    const emptySecCounts = () => ({ total: 0, T0: 0, T1: 0, T2: 0, T3: 0, DIURNO: 0, O: 0, F: 0, A: 0, SEM: 0 });
    const sectorTotals = new Map([
      ['Guarda Principal/Guarda', emptySecCounts()],
      ['Graduado', emptySecCounts()],
      ['Chefe', emptySecCounts()]
    ]);

    elements.forEach((el) => {
      const elId = Number(el.id);
      sets.all.add(elId);

      const stat = {
        T0: 0, T1: 0, T2: 0, T3: 0, DIURNO: 0,
        O: 0, F: 0, A: 0, OUTROS: 0, SEM: 0, TROCAS: 0
      };
      let hasAnyShiftInMonth = false;

      monthDates.forEach((dISO) => {
        const items = typeof getDayItemsForElement === 'function'
          ? getDayItemsForElement(elId, dISO)
          : [];
        const mk = `${dISO}|${elId}`;
        const rawMan = appState && appState.manualOverrides ? appState.manualOverrides[mk] : null;
        if (
          (Array.isArray(items) && items.some((it) => it && it.escaladorOverride)) ||
          (Array.isArray(rawMan) && (rawMan.length === 0 || rawMan.some((it) => it && it.escaladorOverride)))
        ) {
          sets.alterados_esc.add(elId);
        }
        if (!items || items.length === 0) {
          stat.SEM++;
          return;
        }
        hasAnyShiftInMonth = true;
        let countedSwapDay = false;
        const effectiveDayItems = items.filter((it) => it && !it.isCededNormalCard);
        const dayHasWorkShift = effectiveDayItems.some((it) => {
          const c = String(it.code || '').trim().toUpperCase();
          return c === 'T0' || c === 'T1' || c === 'T2' || c === 'T3' || c === 'DIURNO' || c === 'DIA';
        });

        items.forEach((it) => {
          if (!it) return;
          if (!countedSwapDay && (it.swapped || it.swapFolga || it.isNormalSwap || it.isCededNormalCard)) {
            stat.TROCAS++;
            countedSwapDay = true;
          }
          // Ignora cartões de turno cedido a outro colega na contabilização de turnos efetuados
          if (it.isCededNormalCard) return;

          const c = String(it.code || '').trim().toUpperCase();
          if (c === 'T0') stat.T0++;
          else if (c === 'T1') stat.T1++;
          else if (c === 'T2') stat.T2++;
          else if (c === 'T3') stat.T3++;
          else if (c === 'DIURNO' || c === 'DIA') stat.DIURNO++;
          else if (c === 'O' || c === 'O +SE' || c === 'FOLGA') {
            if (!dayHasWorkShift) stat.O++;
          }
          else if (c === 'F' || c === 'FÉRIAS' || c === 'FERIAS') stat.F++;
          else if (c === 'A' || c === 'AUSÊNCIA' || c === 'AUSENCIA') stat.A++;
          else stat.OUTROS++;
        });
      });

      elStats.set(elId, stat);
      if (!hasAnyShiftInMonth) sets.sem_escala.add(elId);

      const hasWorkShiftT0toT3 = (stat.T0 + stat.T1 + stat.T2 + stat.T3) > 0;
      if (hasWorkShiftT0toT3) sets.t0_t3.add(elId);
      if (hasWorkShiftT0toT3 && !sets.certas_12.has(elId) && !sets.certas_24.has(elId)) {
        sets.sem_certas.add(elId);
      }

      const focusItems = typeof getDayItemsForElement === 'function'
        ? getDayItemsForElement(elId, focusDateISO)
        : [];
      const effectiveFocusItems = (focusItems || []).filter((it) => it && !it.isCededNormalCard);
      const focusCodes = effectiveFocusItems.map((it) => String(it.code || '').trim().toUpperCase());
      const hasFocusWorkShift = focusCodes.some((c) =>
        c === 'T0' || c === 'T1' || c === 'T2' || c === 'T3' || c === 'DIURNO' || c === 'DIA'
      );
      const hasFocusFolga = !hasFocusWorkShift && focusCodes.some((c) =>
        c === 'O' || c === 'O +SE' || c === 'FOLGA'
      );

      if (hasFocusWorkShift) sets.em_servico.add(elId);
      if (focusCodes.some((c) => c === 'DIURNO' || c === 'DIA')) sets.diurno.add(elId);
      if (focusCodes.some((c) => c === 'A' || c === 'AUSÊNCIA' || c === 'AUSENCIA')) sets.ausencia.add(elId);
      if (hasFocusFolga) sets.folga.add(elId);
      if (focusCodes.some((c) => c === 'F' || c === 'FÉRIAS' || c === 'FERIAS')) sets.ferias.add(elId);

      const sec = getSectorTotalBucket(el);
      if (!sectorTotals.has(sec)) sectorTotals.set(sec, emptySecCounts());
      const stSec = sectorTotals.get(sec);
      stSec.total++;
      if (focusCodes.length === 0) {
        stSec.SEM++;
      } else {
        if (focusCodes.includes('T0')) stSec.T0++;
        if (focusCodes.includes('T1')) stSec.T1++;
        if (focusCodes.includes('T2')) stSec.T2++;
        if (focusCodes.includes('T3')) stSec.T3++;
        if (focusCodes.some((c) => c === 'DIURNO' || c === 'DIA')) stSec.DIURNO++;
        if (hasFocusFolga) stSec.O++;
        if (focusCodes.some((c) => c === 'F' || c === 'FÉRIAS' || c === 'FERIAS')) stSec.F++;
        if (focusCodes.some((c) => c === 'A' || c === 'AUSÊNCIA' || c === 'AUSENCIA')) stSec.A++;
      }
    });

    return {
      elements,
      monthDates,
      sets,
      elStats,
      sectorTotals,
      normalSwapDatesByEl,
      certasTypeByEl
    };
  }

  /* ==================== MODAL DE NOTAS DO ESCALADOR (CLIQUE SIMPLES) ==================== */

  function formatSwapDetailHTML(it, currentEl) {
    const isSwap = Boolean(it && (it.swapped || it.swapFolga || it.isNormalSwap || it.isCededNormalCard || it.pending));
    if (!isSwap) return '';

    const doerObj = it.doerEl || null;
    const ownerObj = it.ownerEl || currentEl || null;
    const doerText = doerObj ? formatElementShortLabel(doerObj) : (it.pending ? 'Por definir / Pendente' : '—');
    const ownerText = ownerObj ? formatElementShortLabel(ownerObj) : '—';
    const noteLine = it.note ? `<div class="text-[10.5px] text-amber-200/90 mt-1">${escapeHtml(it.note)}</div>` : '';
    const tipoBadge = it.pending
      ? '<span class="px-1.5 py-0.5 rounded bg-orange-500/25 text-orange-200 border border-orange-400/40 text-[9.5px] font-extrabold">⏳ Pendente</span>'
      : (it.isNormalSwap || it.isCededNormalCard
        ? '<span class="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 border border-rose-400/40 text-[9.5px] font-extrabold">↻ Troca Normal</span>'
        : '<span class="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 border border-amber-400/40 text-[9.5px] font-extrabold">↻ Troca Certa</span>');

    return `
      <div class="bg-slate-950/85 border border-amber-500/35 rounded-xl px-2.5 py-2 text-[11px] space-y-1">
        <div class="flex items-center justify-between gap-2">
          <span class="font-bold text-amber-300">Informação da Troca</span>
          ${tipoBadge}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-1 text-slate-200">
          <div><span class="text-slate-400">Quem faz o serviço:</span> <strong class="text-emerald-300">${escapeHtml(doerText)}</strong></div>
          <div><span class="text-slate-400">A quem pertence:</span> <strong class="text-sky-300">${escapeHtml(ownerText)}</strong></div>
        </div>
        ${noteLine}
      </div>
    `;
  }

  function openEscaladorCellNoteModal(elId, dateISO) {
    if (!canViewEscaladorNotes()) {
      if (typeof showToast === 'function') showToast('Notas exclusivas do Escalador (Nível 1a).');
      return;
    }
    const modal = document.getElementById('escaladorCellNoteModal');
    const body = document.getElementById('escNoteModalBody');
    const titleEl = document.getElementById('escNoteModalTitle');
    const subEl = document.getElementById('escNoteModalSubtitle');
    if (!modal || !body) return;

    const el = typeof getElementById === 'function' ? getElementById(elId) : null;
    if (!el) return;

    activeEscNoteElId = Number(elId);
    activeEscNoteDateISO = dateISO;

    const dObj = parseDateISO(dateISO);
    const wdName = WEEKDAY_SHORT[(dObj.getDay() + 6) % 7];
    const holidayName = typeof getHolidayName === 'function' ? getHolidayName(dateISO) : null;

    if (titleEl) titleEl.textContent = `${formatElementShortLabel(el)} • ${wdName}, ${formatDatePT(dateISO)}`;
    if (subEl) {
      subEl.textContent = `Notas privadas do Escalador (Nível 1a)${holidayName ? ` • 🎉 ${holidayName}` : ''}`;
    }

    const items = typeof getDayItemsForElement === 'function'
      ? getDayItemsForElement(elId, dateISO)
      : [];

    if (!items || items.length === 0) {
      const shiftKey = 'SEM_0';
      const saved = getEscaladorNoteEntry(dateISO, elId, shiftKey) || { text: '', sendToEscalaDiaria: false, sendToRelatorioGraduado: false };
      body.innerHTML = `
        <div class="bg-slate-800/75 border border-slate-700 rounded-2xl p-3 space-y-2.5 esc-note-shift-card" data-shift-key="${shiftKey}" data-shift-code="SEM" data-relatorio-turno="">
          <div class="text-xs text-slate-300 font-semibold">Sem escala atribuída neste dia.</div>
          <textarea rows="2" placeholder="Nota privada do Escalador..."
            class="esc-note-textarea w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400">${escapeHtml(saved.text)}</textarea>
          <div class="space-y-1.5">
            <label class="flex items-center gap-2 cursor-pointer select-none text-[11px] text-sky-200 bg-sky-950/40 border border-sky-500/30 rounded-xl px-2.5 py-2">
              <input type="checkbox" class="esc-note-send-chk w-4 h-4 rounded accent-sky-400 cursor-pointer shrink-0" ${saved.sendToEscalaDiaria ? 'checked' : ''} />
              <span>Acrescentar nas <strong>"Observações:"</strong> da <strong>Escala Diária</strong> (app Escala EP)</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer select-none text-[11px] text-amber-200 bg-amber-950/35 border border-amber-500/30 rounded-xl px-2.5 py-2">
              <input type="checkbox" class="esc-note-send-rel-chk w-4 h-4 rounded accent-amber-400 cursor-pointer shrink-0" ${saved.sendToRelatorioGraduado ? 'checked' : ''} />
              <span>Acrescentar na <strong>Obs. do Relatório do Graduado de Serviço</strong> (Pág. 1 • dia correspondente)</span>
            </label>
          </div>
        </div>
      `;
    } else {
      body.innerHTML = items.map((it, idx) => {
        const rawCodeUpper = String(it.code || '').toUpperCase();
        const cfg = typeof getShiftConfig === 'function' ? getShiftConfig(it.code) : { code: it.code, bg: '#334155', text: '#fff', hours: '' };
        const shiftKey = `${rawCodeUpper}_${idx}`;
        const relTurno = mapShiftCodeToRelatorioTurno(rawCodeUpper);
        const relTurnoLbl = getRelatorioTurnoDisplayLabel(relTurno);
        const saved = getEscaladorNoteEntry(dateISO, elId, shiftKey) || { text: '', sendToEscalaDiaria: false, sendToRelatorioGraduado: false };
        const swapHtml = formatSwapDetailHTML(it, el);

        return `
          <div class="bg-slate-800/80 border border-slate-700 rounded-2xl p-3 space-y-2.5 esc-note-shift-card" data-shift-key="${escapeHtml(shiftKey)}" data-shift-code="${escapeHtml(rawCodeUpper)}" data-relatorio-turno="${escapeHtml(relTurno)}">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2 min-w-0">
                <span class="inline-flex items-center justify-center font-extrabold rounded-md text-xs px-2.5 py-1 shrink-0"
                  style="background-color:${cfg.bg};color:${cfg.text};">${escapeHtml(cfg.code)}</span>
                <div class="min-w-0">
                  <div class="text-xs font-bold text-white truncate">${escapeHtml(cfg.label || cfg.code)}</div>
                  ${cfg.hours ? `<div class="text-[10px] text-slate-400 truncate">${escapeHtml(cfg.hours)}</div>` : ''}
                </div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                ${saved.sendToEscalaDiaria ? '<span class="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/40 font-bold">📋 Escala</span>' : ''}
                ${saved.sendToRelatorioGraduado ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold">📑 Rel. ${escapeHtml(relTurnoLbl)}</span>` : ''}
              </div>
            </div>

            ${swapHtml}

            <textarea rows="2" placeholder="Nota privada do Escalador para o turno ${escapeHtml(cfg.code)}..."
              class="esc-note-textarea w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400">${escapeHtml(saved.text)}</textarea>

            <div class="space-y-1.5">
              <label class="flex items-center gap-2 cursor-pointer select-none text-[11px] text-sky-200 bg-sky-950/40 border border-sky-500/30 rounded-xl px-2.5 py-2">
                <input type="checkbox" class="esc-note-send-chk w-4 h-4 rounded accent-sky-400 cursor-pointer shrink-0" ${saved.sendToEscalaDiaria ? 'checked' : ''} />
                <span>Acrescentar nas <strong>"Observações:"</strong> da <strong>Escala Diária</strong> (app Escala EP)</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer select-none text-[11px] text-amber-200 bg-amber-950/35 border border-amber-500/30 rounded-xl px-2.5 py-2">
                <input type="checkbox" class="esc-note-send-rel-chk w-4 h-4 rounded accent-amber-400 cursor-pointer shrink-0" ${saved.sendToRelatorioGraduado ? 'checked' : ''} />
                <span>Acrescentar na <strong>Obs. do Relatório do Graduado de Serviço</strong> (Pág. 1 • <strong>${escapeHtml(relTurnoLbl)}</strong>)</span>
              </label>
            </div>
          </div>
        `;
      }).join('');
    }

    // Secção de validação rápida do Escalador dentro do modal da célula (PC Escalador)
    const awaitingCellSwaps = (appState.swapRules || []).filter((r) => {
      if (!r || r.status !== 'awaiting_escalador') return false;
      const involvesEl = r.category === 'certas'
        ? [Number(r.elA), Number(r.elB), Number(r.elC)].includes(Number(elId))
        : (Number(r.el1) === Number(elId) || Number(r.el2) === Number(elId));
      if (!involvesEl) return false;
      if (r.category === 'certas') return dateISO >= r.startDate && dateISO <= r.endDate;
      return r.startDate === dateISO || r.endDate === dateISO;
    });

    if (awaitingCellSwaps.length > 0 && typeof window.escaladorValidateSwap === 'function') {
      const valSection = awaitingCellSwaps.map((r) => {
        const tipo = r.category === 'certas'
          ? (r.subType === '1_2' ? 'Troca Certa 1/2' : `Troca Certa 2/4 (${r.elevador || '16-00'})`)
          : 'Troca Normal';
        const dates = r.endDate && r.endDate !== r.startDate
          ? `${formatDatePT(r.startDate)} a ${formatDatePT(r.endDate)}`
          : formatDatePT(r.startDate);
        return `
          <div class="bg-amber-950/40 border-2 border-amber-500/60 rounded-2xl p-3 space-y-2 mt-2">
            <div class="flex items-center justify-between gap-2">
              <span class="font-extrabold text-amber-300 text-xs">⏳ Validação do Escalador • ${tipo}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/40">${dates}</span>
            </div>
            <textarea data-rule-id="${r.id}" rows="1" placeholder="Motivo / observação (opcional)..."
              class="pc-esc-val-reason w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"></textarea>
            <div class="flex gap-2">
              <button type="button" data-rule-id="${r.id}" class="btn-pc-esc-validate flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs transition">
                ✓ Validar Troca
              </button>
              <button type="button" data-rule-id="${r.id}" class="btn-pc-esc-reject flex-1 py-2 rounded-xl bg-rose-950/90 hover:bg-rose-900 border border-rose-700/60 text-rose-200 font-bold text-xs transition">
                ✕ Recusar Troca
              </button>
            </div>
          </div>
        `;
      }).join('');
      body.insertAdjacentHTML('afterbegin', valSection);

      body.querySelectorAll('.btn-pc-esc-validate').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rId = Number(btn.dataset.ruleId);
          const note = body.querySelector(`.pc-esc-val-reason[data-rule-id="${rId}"]`)?.value || '';
          if (window.escaladorValidateSwap(rId, note)) {
            closeEscaladorCellNoteModal();
            renderEscaladorPcDashboard();
            if (typeof showToast === 'function') showToast('Troca validada! Os elementos foram notificados na app.');
          }
        });
      });

      body.querySelectorAll('.btn-pc-esc-reject').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rId = Number(btn.dataset.ruleId);
          const reason = body.querySelector(`.pc-esc-val-reason[data-rule-id="${rId}"]`)?.value || '';
          if (window.escaladorRejectSwap(rId, reason)) {
            closeEscaladorCellNoteModal();
            renderEscaladorPcDashboard();
            if (typeof showToast === 'function') showToast('Troca recusada e revertida. Os elementos foram notificados na app.');
          }
        });
      });
    }

    modal.classList.remove('hidden');
  }

  function closeEscaladorCellNoteModal() {
    const modal = document.getElementById('escaladorCellNoteModal');
    if (modal) modal.classList.add('hidden');
    activeEscNoteElId = null;
    activeEscNoteDateISO = null;
  }

  function saveEscaladorNotesFromModal() {
    if (!canViewEscaladorNotes() || !activeEscNoteElId || !activeEscNoteDateISO) return;
    const body = document.getElementById('escNoteModalBody');
    if (!body) return;

    const store = ensureEscaladorNotesStore();
    const authorId = typeof getCurrentUserId === 'function' ? getCurrentUserId() : null;
    const nowISO = new Date().toISOString();

    body.querySelectorAll('.esc-note-shift-card').forEach((card) => {
      const shiftKey = card.dataset.shiftKey || '';
      const shiftCode = String(card.dataset.shiftCode || '').toUpperCase();
      const relatorioTurno = String(card.dataset.relatorioTurno || mapShiftCodeToRelatorioTurno(shiftCode));
      const txt = (card.querySelector('.esc-note-textarea')?.value || '').trim();
      const sendChk = Boolean(card.querySelector('.esc-note-send-chk')?.checked);
      const sendRelChk = Boolean(card.querySelector('.esc-note-send-rel-chk')?.checked);
      const key = getEscaladorNoteKey(activeEscNoteDateISO, activeEscNoteElId, shiftKey);

      if (txt) {
        store[key] = {
          text: txt,
          sendToEscalaDiaria: sendChk,
          sendToRelatorioGraduado: sendRelChk,
          relatorioTurno,
          shiftCode,
          appendOnly: true,
          authorId,
          updatedAt: nowISO
        };
      } else {
        delete store[key];
      }
    });

    if (typeof saveState === 'function') saveState();
    if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
    closeEscaladorCellNoteModal();
    renderEscaladorPcDashboard();
    if (typeof showToast === 'function') {
      showToast('Notas do Escalador guardadas (privadas Nível 1a).');
    }
  }

  function bindPcMatrixCellGestures(td) {
    let pressTimer = null;
    let longPressFired = false;
    let startX = 0;
    let startY = 0;

    const clearTimer = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    td.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      longPressFired = false;
      startX = e.clientX;
      startY = e.clientY;
      clearTimer();
      pressTimer = setTimeout(() => {
        longPressFired = true;
        const elId = Number(td.dataset.elId);
        const dateISO = td.dataset.date;
        if (!elId || !dateISO) return;
        if (navigator.vibrate) {
          try { navigator.vibrate(25); } catch (_) {}
        }
        appState.selectedElement = elId;
        if (typeof syncControlsUI === 'function') syncControlsUI();
        if (typeof openQuickShiftEditModal === 'function') {
          openQuickShiftEditModal(dateISO);
        }
      }, 520);
    });

    td.addEventListener('pointermove', (e) => {
      if (!pressTimer) return;
      if (Math.abs(e.clientX - startX) > 10 || Math.abs(e.clientY - startY) > 10) {
        clearTimer();
      }
    });

    td.addEventListener('pointerup', clearTimer);
    td.addEventListener('pointercancel', clearTimer);
    td.addEventListener('pointerleave', clearTimer);
    td.addEventListener('contextmenu', (e) => e.preventDefault());

    td.addEventListener('click', (e) => {
      if (longPressFired) {
        e.preventDefault();
        e.stopPropagation();
        longPressFired = false;
        return;
      }
      const elId = Number(td.dataset.elId);
      const dateISO = td.dataset.date;
      if (!elId || !dateISO) return;
      openEscaladorCellNoteModal(elId, dateISO);
    });
  }

  function renderEscaladorTogglePill() {
    const host = document.getElementById('escaladorPcToggleHost');
    if (!host) return;
    if (!canUseEscaladorPcLayout() || typeof appState === 'undefined' || appState.displayMode !== 'all') {
      host.classList.add('hidden');
      host.innerHTML = '';
      return;
    }
    const activePc = isEscaladorPcActive();
    host.classList.remove('hidden');
    host.innerHTML = `
      <button type="button" id="btnTogglePcMobileLayout"
        class="px-2 py-1 text-[10.5px] font-extrabold rounded-lg border transition shrink-0 ${activePc
          ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
          : 'bg-slate-800 text-sky-300 border-slate-700 hover:text-white'}"
        title="Alternar entre Vista PC Escalador (monitor largo) e Vista Móvel habitual">
        ${activePc ? '🖥️ PC Escalador' : '📱 Vista Móvel'}
      </button>
    `;
    document.getElementById('btnTogglePcMobileLayout')?.addEventListener('click', () => {
      savePcPref(isEscaladorPcActive() ? 'mobile' : 'pc');
      pcFocusDate = null;
      if (typeof renderActiveView === 'function') renderActiveView();
    });
  }

  function buildMonthCsv(metrics) {
    const header = ['Nr Escala', 'Nome', 'Sector/Categoria', 'Trocas Certas', 'Trocas Normais (Datas)', ...metrics.monthDates.map((d) => d.slice(8, 10))];
    const rows = [header.join(';')];
    metrics.elements.forEach((el) => {
      const id = Number(el.id);
      const certas = metrics.certasTypeByEl.has(id) ? Array.from(metrics.certasTypeByEl.get(id)).join('/') : '';
      const normDates = metrics.normalSwapDatesByEl.has(id) ? Array.from(metrics.normalSwapDatesByEl.get(id)).join(', ') : '';
      const dayCells = metrics.monthDates.map((dISO) => {
        const items = typeof getDayItemsForElement === 'function' ? getDayItemsForElement(id, dISO) : [];
        return items.map((it) => {
          const cfg = typeof getShiftConfig === 'function' ? getShiftConfig(it.code) : { code: it.code };
          return cfg.code || it.code;
        }).join('+');
      });
      rows.push([
        String(el.scaleNum || ''),
        String(el.name || '').replace(/;/g, ','),
        getSectorName(el).replace(/;/g, ','),
        certas,
        normDates,
        ...dayCells
      ].join(';'));
    });
    return '\uFEFF' + rows.join('\r\n');
  }

  function renderEscaladorPcDashboard() {
    const container = document.getElementById('escaladorPcView');
    if (!container) return;

    // No PC Escalador, a opção T0-1 permanece sempre desativada
    if (typeof getUserT1Minus1 === 'function' && getUserT1Minus1() && typeof getCurrentUserPrefs === 'function') {
      const prefs = getCurrentUserPrefs();
      prefs.t1Minus1 = false;
      if (typeof saveState === 'function') saveState(false, true);
      if (typeof syncControlsUI === 'function') syncControlsUI();
    }

    // Garante que os perfis da Escala EP estão atualizados em segundo plano
    fetchEscalaEpProfilesIfNeeded();

    if (!pcFocusDate) {
      const seed = (appState && appState.focusedDate && /^\d{4}-\d{2}-\d{2}$/.test(appState.focusedDate))
        ? appState.focusedDate
        : formatDateISO(new Date());
      pcFocusDate = seed;
      const dtSeed = parseDateISO(seed);
      pcYear = dtSeed.getFullYear();
      pcMonth = dtSeed.getMonth();
    }

    const monthDates = getMonthDates(pcYear, pcMonth);
    if (!monthDates.includes(pcFocusDate)) {
      pcFocusDate = monthDates[0];
    }

    const metrics = computeEscaladorMetrics(pcYear, pcMonth, pcFocusDate);
    const todayISO = formatDateISO(new Date());
    const q = normText(pcSearchQuery);

    const visibleElements = metrics.elements.filter((el) => {
      const id = Number(el.id);
      if (pcSoloElementId !== null) {
        return id === Number(pcSoloElementId);
      }
      if (pcActiveFilter !== 'all' && (!metrics.sets[pcActiveFilter] || !metrics.sets[pcActiveFilter].has(id))) {
        return false;
      }
      if (q) {
        const hay = normText(`${el.scaleNum || ''} ${el.name || ''} ${el.usualName || ''} ${el.scaleName || ''} ${getSectorName(el)} ${getEscalaEpMainRole(el)} ${el.srh || ''}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (pcSortMode === 'shift') {
      visibleElements.sort((a, b) => {
        const ra = getShiftSortRankForFocus(Number(a.id), pcFocusDate);
        const rb = getShiftSortRankForFocus(Number(b.id), pcFocusDate);
        if (ra !== rb) return ra - rb;
        if (typeof compareScaleNumbers === 'function') {
          const c = compareScaleNumbers(a, b);
          if (c !== 0) return c;
        }
        return String(a.name || '').localeCompare(String(b.name || ''), 'pt', { sensitivity: 'base' });
      });
    } else if (pcSortMode === 'alpha') {
      visibleElements.sort((a, b) =>
        String(getElementDisplayName(a) || a.name || '').localeCompare(String(getElementDisplayName(b) || b.name || ''), 'pt', { sensitivity: 'base' })
      );
    }

    const cards = [
      { key: 'all', title: 'Todos', count: metrics.sets.all.size, cls: 'border-slate-600 text-white' },
      { key: 'em_servico', title: 'De Serviço (dia)', count: metrics.sets.em_servico.size, cls: 'border-teal-400/70 bg-teal-950/35 text-teal-200' },
      { key: 't0_t3', title: 'T0 a T3', count: metrics.sets.t0_t3.size, cls: 'border-cyan-500/60 text-cyan-300' },
      { key: 'certas_12', title: 'Certas 1/2', count: metrics.sets.certas_12.size, cls: 'border-amber-500/60 text-amber-300' },
      { key: 'certas_24', title: 'Certas 2/4', count: metrics.sets.certas_24.size, cls: 'border-orange-500/60 text-orange-300' },
      { key: 'sem_certas', title: 'Sem Trocas Certas', count: metrics.sets.sem_certas.size, cls: 'border-slate-500/60 text-slate-300' },
      { key: 'normais', title: 'Trocas Normais', count: metrics.sets.normais.size, cls: 'border-rose-500/60 text-rose-300' },
      { key: 'diurno', title: 'Diurno (dia)', count: metrics.sets.diurno.size, cls: 'border-sky-500/60 text-sky-300' },
      { key: 'folga', title: 'Folga O (dia)', count: metrics.sets.folga.size, cls: 'border-emerald-500/60 text-emerald-300' },
      { key: 'ferias', title: 'Férias F (dia)', count: metrics.sets.ferias.size, cls: 'border-amber-400/60 text-amber-200' },
      { key: 'ausencia', title: 'Ausência A (dia)', count: metrics.sets.ausencia.size, cls: 'border-red-500/60 text-red-300' },
      { key: 'sem_escala', title: 'Sem Escala', count: metrics.sets.sem_escala.size, cls: metrics.sets.sem_escala.size > 0 ? 'border-rose-500 bg-rose-950/50 text-rose-200' : 'border-slate-700 text-slate-400' },
      { key: 'alterados_esc', title: 'Alt. Escalador', count: metrics.sets.alterados_esc.size, cls: metrics.sets.alterados_esc.size > 0 ? 'border-amber-400 bg-amber-950/40 text-amber-200' : 'border-slate-700 text-slate-400' }
    ];

    const cardsHtml = cards.map((c) => `
      <button type="button" data-pc-filter="${c.key}"
        class="pc-filter-card px-2 py-1 rounded-lg border text-left transition bg-slate-900/90 hover:bg-slate-800 ${c.cls} ${pcActiveFilter === c.key ? 'ring-2 ring-sky-400 bg-slate-800' : ''}">
        <div class="text-[9px] font-bold uppercase tracking-tight opacity-90 truncate leading-tight">${c.title}</div>
        <div class="text-xs font-extrabold leading-tight mt-0.5">${c.count}</div>
      </button>
    `).join('');

    const dayHeadersHtml = monthDates.map((dISO) => {
      const dt = parseDateISO(dISO);
      const wdIdx = (dt.getDay() + 6) % 7;
      const wd = WEEKDAY_SHORT[wdIdx].slice(0, 1);
      const dNum = dISO.slice(8, 10);
      const isWeekend = wdIdx >= 5;
      const isHoliday = Boolean(typeof getHolidayName === 'function' && getHolidayName(dISO));
      const isToday = dISO === todayISO;
      const isFocus = dISO === pcFocusDate;
      const cls = isFocus
        ? 'bg-sky-500 text-slate-950'
        : (isToday
          ? 'bg-sky-900/80 text-sky-200'
          : (isHoliday
            ? 'bg-rose-950/80 text-rose-300'
            : (isWeekend ? 'bg-slate-800/90 text-amber-300' : 'bg-slate-900 text-slate-300')));
      return `
        <th data-focus-date="${dISO}" class="pc-day-th cursor-pointer border border-slate-700/80 px-1 py-1 text-center text-[10px] font-extrabold min-w-[36px] ${cls}" title="Definir ${formatDatePT(dISO)} como dia em foco">
          <div>${wd}</div>
          <div>${dNum}</div>
        </th>
      `;
    }).join('');

    const rowsHtml = visibleElements.length === 0
      ? `<tr><td colspan="${monthDates.length + 3}" class="text-center py-8 text-slate-400 text-xs">Nenhum elemento encontrado para o filtro selecionado.</td></tr>`
      : visibleElements.map((el) => {
          const id = Number(el.id);
          const certasTag = metrics.certasTypeByEl.has(id)
            ? `<span class="inline-block px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-bold">${Array.from(metrics.certasTypeByEl.get(id)).join('/')}</span>`
            : '';
          const normDates = metrics.normalSwapDatesByEl.has(id)
            ? Array.from(metrics.normalSwapDatesByEl.get(id)).join(', ')
            : '';
          const st = metrics.elStats.get(id) || {};

          const dayCells = monthDates.map((dISO) => {
            const items = typeof getDayItemsForElement === 'function' ? getDayItemsForElement(id, dISO) : [];
            const isFocusCol = dISO === pcFocusDate;
            const noteMeta = getEscaladorNotesSummaryForCell(id, dISO);
            const noteGlyph = noteMeta.hasEscalaDiaria && noteMeta.hasRelatorioGraduado
              ? '📋📑'
              : (noteMeta.hasEscalaDiaria ? '📋' : (noteMeta.hasRelatorioGraduado ? '📑' : '📌'));
            const noteTitle = noteMeta.hasEscalaDiaria && noteMeta.hasRelatorioGraduado
              ? 'Nota para Observações da Escala Diária + Obs. Relatório do Graduado (Pág. 1)'
              : (noteMeta.hasEscalaDiaria
                ? 'Nota para Observações da Escala Diária (Escala EP)'
                : (noteMeta.hasRelatorioGraduado
                  ? 'Nota para Obs. do Relatório do Graduado (Pág. 1)'
                  : 'Nota privada do Escalador'));
            const noteIcon = noteMeta.hasAny
              ? `<span class="ml-0.5 text-[8px]" title="${noteTitle}">${noteGlyph}</span>`
              : '';

            const manualKey = `${dISO}|${id}`;
            const rawManual = appState && appState.manualOverrides ? appState.manualOverrides[manualKey] : null;
            const isEscaladorEdited = Boolean(
              (Array.isArray(items) && items.some((it) => it && it.escaladorOverride)) ||
              (Array.isArray(rawManual) && (rawManual.length === 0 || rawManual.some((it) => it && it.escaladorOverride)))
            );
            const editedDotHtml = isEscaladorEdited
              ? `<span class="pointer-events-none absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 ring-1 ring-slate-950 shadow-xs"></span>`
              : '';
            const editedTooltip = isEscaladorEdited ? ' • Alterado manualmente pelo Escalador' : '';

            if (!items || items.length === 0) {
              return `<td data-el-id="${id}" data-date="${dISO}"
                title="${escapeHtml(formatElementShortLabel(el))} • ${formatDatePT(dISO)} • Sem turno${editedTooltip} • Clique: Notas | Segure: Alterar Turno"
                class="pc-matrix-cell relative cursor-pointer border border-slate-800/90 text-center text-[9px] text-slate-600 hover:bg-slate-800 ${isFocusCol ? 'ring-1 ring-inset ring-sky-500/50 bg-sky-950/20' : ''}">—${noteIcon}${editedDotHtml}</td>`;
            }
            const primary = items[0];
            const cfg = typeof getShiftConfig === 'function' ? getShiftConfig(primary.code) : { code: primary.code, bg: '#334155', text: '#fff' };
            const codesTxt = items.map((it) => {
              const c = typeof getShiftConfig === 'function' ? getShiftConfig(it.code) : { code: it.code };
              return c.code || it.code;
            }).join('+');
            const hasSwap = items.some((it) => it.swapped || it.swapFolga || it.isNormalSwap || it.isCededNormalCard);
            const isPend = items.some((it) => it.pending);
            const swapDot = isPend ? '⏳' : (hasSwap ? '↻' : '');
            return `
              <td data-el-id="${id}" data-date="${dISO}"
                title="${escapeHtml(formatElementShortLabel(el))} • ${formatDatePT(dISO)} • ${escapeHtml(codesTxt)}${swapDot ? ' (Troca)' : ''}${editedTooltip} • Clique: Notas/Trocas | Segure: Alterar Turno"
                class="pc-matrix-cell cursor-pointer border border-slate-800/90 p-0.5 text-center align-middle hover:brightness-110 ${isFocusCol ? 'ring-1 ring-inset ring-sky-400' : ''}">
                <div class="relative rounded text-[10.5px] font-extrabold leading-tight px-1 py-1 truncate ${noteMeta.hasEscalaDiaria ? 'ring-1 ring-sky-300' : ''}"
                  style="background-color:${cfg.bg};color:${cfg.text};">${escapeHtml(codesTxt)}${swapDot ? `<span class="ml-0.5 text-[8px]">${swapDot}</span>` : ''}${noteIcon}${editedDotHtml}</div>
              </td>
            `;
          }).join('');

          const isTopSelected = Boolean(appState && Number(appState.selectedElement) === id);
          return `
            <tr class="hover:bg-slate-900/80">
              <td data-select-el-id="${id}" title="Clique: selecionar ${escapeHtml(formatElementShortLabel(el))} no topo • 2x clique: mostrar apenas este elemento"
                class="pc-sticky-col pc-select-element-cell cursor-pointer border border-slate-700/80 px-2 py-1 text-left align-middle hover:bg-slate-800/95 transition ${isTopSelected ? 'bg-sky-950/80 ring-1 ring-inset ring-sky-400' : 'bg-slate-900'}">
                <div class="flex items-center justify-between gap-1.5">
                  <div class="min-w-0">
                    <div class="text-[11px] font-extrabold text-white truncate flex items-center gap-1">
                      <span class="truncate">${el.scaleNum ? `<span class="text-sky-400 mr-1">${escapeHtml(el.scaleNum)}</span>` : ''}${escapeHtml(getElementUsualNameUpper(el))}</span>
                      <span class="pc-el-selected-badge shrink-0 text-[9px] text-sky-300 ${isTopSelected ? '' : 'hidden'}" title="Selecionado no topo">★</span>
                    </div>
                    <div class="text-[9.5px] text-slate-400 truncate flex items-center gap-1">
                      <span>${escapeHtml(getSectorName(el))}</span>
                      ${certasTag}
                    </div>
                  </div>
                </div>
              </td>
              <td class="border border-slate-700/80 bg-slate-950/70 px-1.5 py-1 text-[9.5px] text-rose-300 font-semibold max-w-[110px] truncate" title="${escapeHtml(normDates || 'Sem trocas normais neste mês')}">
                ${normDates ? escapeHtml(normDates) : '<span class="text-slate-600">—</span>'}
              </td>
              ${dayCells}
              <td class="border border-slate-700/80 bg-slate-950/70 px-1.5 py-1 text-center text-[9.5px] font-mono text-slate-300 whitespace-nowrap">
                T0:${st.T0 || 0} T1:${st.T1 || 0} T2:${st.T2 || 0} T3:${st.T3 || 0}
              </td>
            </tr>
          `;
        }).join('');

    const sectorOrderMap = { 'Guarda Principal/Guarda': 1, 'Graduado': 2, 'Chefe': 3 };
    const sortedSectorEntries = Array.from(metrics.sectorTotals.entries()).sort((a, b) => {
      const oa = sectorOrderMap[a[0]] ?? 99;
      const ob = sectorOrderMap[b[0]] ?? 99;
      if (oa !== ob) return oa - ob;
      return String(a[0]).localeCompare(String(b[0]), 'pt', { sensitivity: 'base' });
    });

    const sectorRowsHtml = sortedSectorEntries.map(([secName, s]) => `
      <tr class="border-t border-slate-800 hover:bg-slate-800/40">
        <td class="px-2.5 py-1.5 font-bold text-white">${escapeHtml(secName)}</td>
        <td class="px-2 py-1.5 text-center font-extrabold text-slate-200">${s.total}</td>
        <td class="px-2 py-1.5 text-center text-rose-200">${s.T0}</td>
        <td class="px-2 py-1.5 text-center text-teal-200">${s.T1}</td>
        <td class="px-2 py-1.5 text-center text-blue-200">${s.T2}</td>
        <td class="px-2 py-1.5 text-center text-amber-200">${s.T3}</td>
        <td class="px-2 py-1.5 text-center text-sky-300">${s.DIURNO}</td>
        <td class="px-2 py-1.5 text-center text-emerald-300">${s.O}</td>
        <td class="px-2 py-1.5 text-center text-amber-300">${s.F}</td>
        <td class="px-2 py-1.5 text-center text-red-300">${s.A}</td>
        <td class="px-2 py-1.5 text-center ${s.SEM > 0 ? 'text-rose-400 font-extrabold' : 'text-slate-500'}">${s.SEM}</td>
      </tr>
    `).join('');

    const statsRowsHtml = pcShowStats ? metrics.elements.map((el) => {
      const s = metrics.elStats.get(Number(el.id)) || {};
      return `
        <tr class="border-t border-slate-800 hover:bg-slate-800/40 text-[11px]">
          <td class="px-2.5 py-1 font-bold text-white whitespace-nowrap">${el.scaleNum ? `[${escapeHtml(el.scaleNum)}] ` : ''}${escapeHtml(getElementDisplayName(el))}</td>
          <td class="px-2 py-1 text-slate-400">${escapeHtml(getSectorName(el))}</td>
          <td class="px-2 py-1 text-center font-mono">${s.T0 || 0}</td>
          <td class="px-2 py-1 text-center font-mono">${s.T1 || 0}</td>
          <td class="px-2 py-1 text-center font-mono">${s.T2 || 0}</td>
          <td class="px-2 py-1 text-center font-mono">${s.T3 || 0}</td>
          <td class="px-2 py-1 text-center font-mono text-sky-300">${s.DIURNO || 0}</td>
          <td class="px-2 py-1 text-center font-mono text-emerald-300">${s.O || 0}</td>
          <td class="px-2 py-1 text-center font-mono text-amber-300">${s.F || 0}</td>
          <td class="px-2 py-1 text-center font-mono text-red-300">${s.A || 0}</td>
          <td class="px-2 py-1 text-center font-mono text-purple-300 font-bold">${s.TROCAS || 0}</td>
        </tr>
      `;
    }).join('') : '';

    const soloElObj = pcSoloElementId !== null && typeof getElementById === 'function'
      ? getElementById(pcSoloElementId)
      : null;

    container.innerHTML = `
      <div class="p-2 space-y-1.5 max-w-[1920px] mx-auto pb-10">
        <div class="bg-slate-900 border border-slate-700 rounded-2xl px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-extrabold whitespace-nowrap">
              🖥️ Vista PC Escalador
            </span>
            <button type="button" id="btnPcPrevMonth" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-white">◀</button>
            <span class="text-xs sm:text-sm font-extrabold text-white min-w-[116px] text-center whitespace-nowrap">${MONTH_NAMES[pcMonth]} ${pcYear}</span>
            <button type="button" id="btnPcNextMonth" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-white">▶</button>
            <span class="text-[11px] text-slate-300 whitespace-nowrap ml-0.5">Dia em foco: <strong class="text-sky-300">${formatDatePT(pcFocusDate)}</strong></span>
            <button type="button" data-pc-filter="por_validar" id="btnPcTopPorValidar"
              class="pc-filter-card ml-1 px-2.5 py-1 rounded-lg border text-xs font-extrabold transition whitespace-nowrap flex items-center gap-1 ${metrics.sets.por_validar.size > 0
                ? 'border-amber-400 bg-amber-500/25 hover:bg-amber-500/35 text-amber-200'
                : 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300'} ${pcActiveFilter === 'por_validar' ? 'ring-2 ring-sky-400' : ''}">
              <span>⏳ Por Validar</span>
              <span class="px-1.5 py-0.2 rounded-full text-[10px] font-black ${metrics.sets.por_validar.size > 0 ? 'bg-amber-400 text-slate-950' : 'bg-slate-700 text-slate-200'}">${metrics.sets.por_validar.size}</span>
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <div class="relative inline-flex items-center">
              <input id="pcEscaladorSearch" type="text" value="${escapeHtml(pcSearchQuery)}" placeholder="🔎 Procurar nome, nr. escala ou sector..."
                class="bg-slate-950 border border-slate-700 rounded-xl pl-2.5 pr-7 py-1 text-xs text-white w-48 xl:w-56 focus:outline-none focus:border-sky-400" />
              <button type="button" id="btnPcClearSearch" title="Limpar pesquisa" aria-label="Limpar pesquisa"
                class="${String(pcSearchQuery || '').trim() ? '' : 'hidden '}absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center text-[11px] font-black transition">
                ✕
              </button>
            </div>
            <button type="button" id="btnPcToggleStats" class="px-2.5 py-1 rounded-xl border text-xs font-bold transition whitespace-nowrap ${pcShowStats ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'}">
              📊 ${pcShowStats ? 'Ocultar Estatística' : 'Ver Estatística'}
            </button>
            <button type="button" id="btnPcExportCsv" class="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition whitespace-nowrap">
              ⬇️ Exportar CSV
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-[repeat(13,minmax(0,1fr))] gap-1.5">
          ${cardsHtml}
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 px-1">
          <div class="flex flex-wrap items-center gap-2">
            <span>Filtro ativo: <strong class="text-sky-300">${soloElObj ? `Apenas: ${escapeHtml(formatElementShortLabel(soloElObj))}` : (FILTER_LABELS[pcActiveFilter] || pcActiveFilter)}</strong> (${visibleElements.length}/${metrics.elements.length} elementos)</span>
            ${soloElObj ? `<button type="button" id="btnPcClearSoloEl" class="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-[10.5px] font-bold transition">✕ Mostrar todos</button>` : ''}
            <label class="inline-flex items-center gap-1.5 text-[10.5px] text-slate-300">
              <span>Ordenar:</span>
              <select id="pcEscaladorSortSelect" class="bg-slate-900 border border-slate-700 rounded-lg px-2 py-0.5 text-[10.5px] font-bold text-white focus:outline-none focus:border-sky-400">
                <option value="scale" ${pcSortMode === 'scale' ? 'selected' : ''}>Nr. Escala</option>
                <option value="shift" ${pcSortMode === 'shift' ? 'selected' : ''}>Ordem de turno (T0, T1, T2, T3, Diurnos)</option>
                <option value="alpha" ${pcSortMode === 'alpha' ? 'selected' : ''}>Alfabética</option>
              </select>
            </label>
          </div>
          <span>Clique: Notas privadas (Nível 1a) &amp; Trocas • Segure: Alterar turno / Troca Normal</span>
        </div>

        <div id="pcMatrixScrollWrap" class="bg-slate-950 border border-slate-700 rounded-2xl overflow-auto max-h-[64vh] shadow-xl">
          <table class="pc-matrix-table border-collapse w-full">
            <thead>
              <tr>
                <th class="pc-sticky-corner border border-slate-700 bg-slate-900 px-2 py-2 text-left text-[11px] font-extrabold text-white min-w-[210px]">
                  Elemento / Sector
                </th>
                <th class="border border-slate-700 bg-slate-900 px-1.5 py-2 text-left text-[10px] font-extrabold text-rose-300 min-w-[95px]">
                  Trocas Norm.
                </th>
                ${dayHeadersHtml}
                <th class="border border-slate-700 bg-slate-900 px-2 py-2 text-center text-[10px] font-extrabold text-slate-300 min-w-[125px]">
                  Resumo Mês
                </th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>

        <div class="bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden">
          <div class="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-sky-300">Totais por Sector — Dia ${formatDatePT(pcFocusDate)}</h3>
            <span class="text-[11px] text-slate-400">${metrics.sectorTotals.size} sector(es)/categoria(s)</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-950 text-slate-400 text-[10.5px] uppercase">
                <tr>
                  <th class="px-2.5 py-1.5">Sector / Categoria</th>
                  <th class="px-2 py-1.5 text-center">Total</th>
                  <th class="px-2 py-1.5 text-center">T0</th>
                  <th class="px-2 py-1.5 text-center">T1</th>
                  <th class="px-2 py-1.5 text-center">T2</th>
                  <th class="px-2 py-1.5 text-center">T3</th>
                  <th class="px-2 py-1.5 text-center">Diurno</th>
                  <th class="px-2 py-1.5 text-center">Folga (O)</th>
                  <th class="px-2 py-1.5 text-center">Férias (F)</th>
                  <th class="px-2 py-1.5 text-center">Ausência (A)</th>
                  <th class="px-2 py-1.5 text-center">Sem Escala</th>
                </tr>
              </thead>
              <tbody>${sectorRowsHtml}</tbody>
            </table>
          </div>
        </div>

        ${pcShowStats ? `
        <div class="bg-slate-900 border border-indigo-500/40 rounded-2xl overflow-hidden">
          <div class="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-indigo-300">Estatística Mensal por Elemento — ${MONTH_NAMES[pcMonth]} ${pcYear}</h3>
          </div>
          <div class="overflow-x-auto max-h-[360px]">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-950 text-slate-400 text-[10.5px] uppercase sticky top-0">
                <tr>
                  <th class="px-2.5 py-1.5">Elemento</th>
                  <th class="px-2 py-1.5">Sector</th>
                  <th class="px-2 py-1.5 text-center">T0</th>
                  <th class="px-2 py-1.5 text-center">T1</th>
                  <th class="px-2 py-1.5 text-center">T2</th>
                  <th class="px-2 py-1.5 text-center">T3</th>
                  <th class="px-2 py-1.5 text-center">Diurno</th>
                  <th class="px-2 py-1.5 text-center">Folga</th>
                  <th class="px-2 py-1.5 text-center">Férias</th>
                  <th class="px-2 py-1.5 text-center">Ausência</th>
                  <th class="px-2 py-1.5 text-center">Dias c/ Troca</th>
                </tr>
              </thead>
              <tbody>${statsRowsHtml}</tbody>
            </table>
          </div>
        </div>
        ` : ''}
      </div>
    `;

    // Bind eventos
    document.getElementById('btnPcPrevMonth')?.addEventListener('click', () => {
      const prev = new Date(pcYear, pcMonth - 1, 1);
      pcYear = prev.getFullYear();
      pcMonth = prev.getMonth();
      pcFocusDate = `${pcYear}-${String(pcMonth + 1).padStart(2, '0')}-01`;
      if (appState) {
        appState.focusedDate = pcFocusDate;
        if (typeof saveState === 'function') saveState(false, true);
      }
      renderEscaladorPcDashboard();
    });
    document.getElementById('btnPcNextMonth')?.addEventListener('click', () => {
      const next = new Date(pcYear, pcMonth + 1, 1);
      pcYear = next.getFullYear();
      pcMonth = next.getMonth();
      pcFocusDate = `${pcYear}-${String(pcMonth + 1).padStart(2, '0')}-01`;
      if (appState) {
        appState.focusedDate = pcFocusDate;
        if (typeof saveState === 'function') saveState(false, true);
      }
      renderEscaladorPcDashboard();
    });
    document.getElementById('btnPcClearSearch')?.addEventListener('click', () => {
      pcSoloElementId = null;
      pcSearchQuery = '';
      renderEscaladorPcDashboard();
      document.getElementById('pcEscaladorSearch')?.focus();
    });
    document.getElementById('pcEscaladorSearch')?.addEventListener('input', (e) => {
      pcSoloElementId = null;
      pcSearchQuery = e.target.value || '';
      renderEscaladorPcDashboard();
      const inp = document.getElementById('pcEscaladorSearch');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });
    document.getElementById('btnPcToggleStats')?.addEventListener('click', () => {
      pcShowStats = !pcShowStats;
      renderEscaladorPcDashboard();
    });
    document.getElementById('btnPcExportCsv')?.addEventListener('click', () => {
      const csv = buildMonthCsv(metrics);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `escalador_turnos_ep_${pcYear}_${String(pcMonth + 1).padStart(2, '0')}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (typeof showToast === 'function') showToast('CSV mensal exportado com sucesso!');
    });

    document.getElementById('pcEscaladorSortSelect')?.addEventListener('change', (e) => {
      pcSortMode = e.target.value || 'scale';
      renderEscaladorPcDashboard();
    });

    container.querySelectorAll('.pc-filter-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        pcSoloElementId = null;
        const picked = btn.dataset.pcFilter || 'all';
        pcActiveFilter = (picked === 'por_validar' && pcActiveFilter === 'por_validar') ? 'all' : picked;
        renderEscaladorPcDashboard();
      });
    });

    document.getElementById('btnPcClearSoloEl')?.addEventListener('click', () => {
      pcSoloElementId = null;
      renderEscaladorPcDashboard();
    });

    container.querySelectorAll('.pc-day-th').forEach((th) => {
      th.addEventListener('click', () => {
        pcFocusDate = th.dataset.focusDate;
        if (appState && pcFocusDate) {
          appState.focusedDate = pcFocusDate;
          if (typeof saveState === 'function') saveState(false, true);
        }
        renderEscaladorPcDashboard();
      });
    });

    container.querySelectorAll('.pc-select-element-cell').forEach((td) => {
      td.addEventListener('click', () => {
        const elId = Number(td.dataset.selectElId);
        if (!elId) return;
        const elObj = typeof getElementById === 'function' ? getElementById(elId) : null;
        if (!elObj) return;

        appState.selectedElement = elId;
        if (typeof saveState === 'function') saveState(false, true);
        if (typeof syncControlsUI === 'function') syncControlsUI();

        container.querySelectorAll('.pc-select-element-cell').forEach((cell) => {
          const isMatch = Number(cell.dataset.selectElId) === elId;
          cell.classList.toggle('bg-sky-950/80', isMatch);
          cell.classList.toggle('bg-slate-900', !isMatch);
          cell.classList.toggle('ring-1', isMatch);
          cell.classList.toggle('ring-inset', isMatch);
          cell.classList.toggle('ring-sky-400', isMatch);
          const badge = cell.querySelector('.pc-el-selected-badge');
          if (badge) badge.classList.toggle('hidden', !isMatch);
        });

        if (typeof showToast === 'function') {
          showToast(`Elemento selecionado no topo: ${formatElementShortLabel(elObj)} (pronto para Trocas / Escala).`);
        }
      });

      td.addEventListener('dblclick', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const elId = Number(td.dataset.selectElId);
        if (!elId) return;
        const elObj = typeof getElementById === 'function' ? getElementById(elId) : null;

        if (Number(pcSoloElementId) === elId) {
          pcSoloElementId = null;
          if (typeof showToast === 'function') showToast('A mostrar todos os elementos.');
        } else {
          pcSoloElementId = elId;
          appState.selectedElement = elId;
          if (typeof saveState === 'function') saveState(false, true);
          if (typeof syncControlsUI === 'function') syncControlsUI();
          if (typeof showToast === 'function' && elObj) {
            showToast(`A mostrar apenas: ${formatElementShortLabel(elObj)} (2x clique para mostrar todos).`);
          }
        }
        renderEscaladorPcDashboard();
      });
    });

    container.querySelectorAll('.pc-matrix-cell').forEach((td) => {
      bindPcMatrixCellGestures(td);
    });

    // Garante que ao abrir o PC Escalador (ou clicar em "Hoje") mostra a parte de cima primeiro
    // e centra horizontalmente a coluna do dia em foco no meio do monitor.
    requestAnimationFrame(() => {
      const outerScroll = document.getElementById('calendarScrollContainer');
      if (outerScroll) {
        outerScroll.scrollTop = 0;
      }
      const matrixWrap = document.getElementById('pcMatrixScrollWrap');
      const focusTh = matrixWrap && matrixWrap.querySelector(`.pc-day-th[data-focus-date="${pcFocusDate}"]`);
      if (matrixWrap && focusTh) {
        const targetScrollLeft = Math.max(
          0,
          focusTh.offsetLeft - (matrixWrap.clientWidth / 2) + (focusTh.offsetWidth / 2)
        );
        matrixWrap.scrollLeft = targetScrollLeft;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnCloseEscNoteModal')?.addEventListener('click', closeEscaladorCellNoteModal);
    document.getElementById('btnCancelEscNote')?.addEventListener('click', closeEscaladorCellNoteModal);
    document.getElementById('btnSaveEscNote')?.addEventListener('click', saveEscaladorNotesFromModal);
    document.getElementById('escaladorCellNoteModal')?.addEventListener('click', (e) => {
      if (e.target && e.target.id === 'escaladorCellNoteModal') closeEscaladorCellNoteModal();
    });
    document.getElementById('btnEscNoteOpenQuickEdit')?.addEventListener('click', () => {
      const elId = activeEscNoteElId;
      const dateISO = activeEscNoteDateISO;
      closeEscaladorCellNoteModal();
      if (elId && dateISO) {
        appState.selectedElement = elId;
        if (typeof syncControlsUI === 'function') syncControlsUI();
        if (typeof openQuickShiftEditModal === 'function') {
          openQuickShiftEditModal(dateISO);
        }
      }
    });
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (canUseEscaladorPcLayout() && typeof appState !== 'undefined' && appState.displayMode === 'all' && pcLayoutPref === 'auto') {
        if (typeof renderActiveView === 'function') renderActiveView();
      }
    }, 180);
  });

  window.canUseEscaladorPcLayout = canUseEscaladorPcLayout;
  window.enableEscaladorPcOnStartup = enableEscaladorPcOnStartup;
  window.isEscaladorPcActive = isEscaladorPcActive;
  window.renderEscaladorTogglePill = renderEscaladorTogglePill;
  window.renderEscaladorPcDashboard = renderEscaladorPcDashboard;
  window.openEscaladorCellNoteModal = openEscaladorCellNoteModal;
  window.getEscalaDiariaObservacoesForDate = getEscalaDiariaObservacoesForDate;
  window.getRelatorioGraduadoObservacoesForDate = getRelatorioGraduadoObservacoesForDate;
  window.mapShiftCodeToRelatorioTurno = mapShiftCodeToRelatorioTurno;
  window.appendObservacoesText = appendObservacoesText;
  window.focusEscaladorPcToday = function () {
    const todayISO = formatDateISO(new Date());
    const dt = parseDateISO(todayISO);
    pcYear = dt.getFullYear();
    pcMonth = dt.getMonth();
    pcFocusDate = todayISO;
    if (typeof appState === 'object' && appState) {
      appState.focusedDate = todayISO;
    }
    if (isEscaladorPcActive()) {
      renderEscaladorPcDashboard();
    }
  };
  window.getEscaladorPcFocusDate = function () {
    return pcFocusDate || `${pcYear}-${String(pcMonth + 1).padStart(2, '0')}-01`;
  };
})();
