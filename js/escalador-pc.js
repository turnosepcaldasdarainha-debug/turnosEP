/* Turnos EP — v9.15.4 — Modo Todos (PC Escalador — Borrão Escala)
   Layout inspirado em "Borrão escala" (dias 1..30/31 à esquerda,
   colunas agrupadas na horizontal) com personalização de aparência individual. */
(function () {
  'use strict';

  const PC_PREF_KEY = 'turnos_ep_pc_escalador_mode_v1'; // 'auto' | 'pc' | 'mobile'

  let pcLayoutPref = loadPcPref();
  let pcYear = new Date().getFullYear();
  let pcMonth = new Date().getMonth();
  let pcFocusDate = null;
  let pcInitializedForSession = false;
  let pcActiveFilter = 'all';
  let pcSearchQuery = '';
  let pcShowStats = false;
  let pcSoloElementId = null;

  let activeEscNoteElId = null;
  let activeEscNoteDateISO = null;

  const ESCALA_EP_LOCAL_KEY = 'escala_ep_data_v1';
  let escalaEpProfiles = loadEscalaEpProfilesFromLocal();
  let escalaEpProfilesFetchedAt = 0;
  let isFetchingEscalaEpProfiles = false;

  const BORRAO_GROUPS = [
    { key: 'grad', label: 'Graduados', cols: ['T0', 'T1', 'T2', 'T3'], accent: 'text-indigo-300 border-indigo-500/40' },
    { key: 'elem', label: 'Elementos', cols: ['T0', 'T1', 'T2', 'T3'], accent: 'text-cyan-300 border-cyan-500/40' },
    { key: 'chefe_ala', label: 'Chefe de Ala', cols: ['CHEFE_ALA'], accent: 'text-violet-300 border-violet-500/40' },
    { key: 'diurno_sex', label: 'Diurno', cols: ['DIURNO_M', 'DIURNO_F'], accent: 'text-teal-300 border-teal-500/40' },
    { key: 'chefia', label: 'Chefia', cols: ['CHEFIA_CH', 'CHEFIA_ADJ'], accent: 'text-amber-300 border-amber-500/40' },
    { key: 'folgas', label: 'Folgas', cols: ['FOLGAS'], accent: 'text-emerald-300 border-emerald-500/40' },
    { key: 'ferias', label: 'Férias', cols: ['FERIAS'], accent: 'text-orange-300 border-orange-500/40' },
    { key: 'ausencias', label: 'Ausências', cols: ['AUSENCIAS'], accent: 'text-rose-300 border-rose-500/40' }
  ];

  const BORRAO_COL_META = {
    T0: { label: 'T0', title: 'Turno 0 (00-08)' },
    T1: { label: 'T1', title: 'Turno 1 (08-16)' },
    T2: { label: 'T2', title: 'Turno 2 (08-19)' },
    T3: { label: 'T3', title: 'Turno 3 (16-00)' },
    CHEFE_ALA: { label: 'Ch. Ala', title: 'Chefe de Ala' },
    DIURNO_M: { label: 'Masc.', title: 'Diurno — Masculinos' },
    DIURNO_F: { label: 'Fem.', title: 'Diurno — Femininos' },
    CHEFIA_CH: { label: 'Chefe', title: 'Chefia — Chefe' },
    CHEFIA_ADJ: { label: 'Adjunto', title: 'Chefia — Adjunto' },
    FOLGAS: { label: 'O / AS / DC / GF / GT', title: 'Folgas (O, O +SE, AS, DC, GF, GT)' },
    FERIAS: { label: 'F', title: 'Férias (F)' },
    AUSENCIAS: { label: 'A', title: 'Ausências (A)' }
  };

  // Cores muito suaves (ao de leve) para distinguir trios de Graduados em Trocas Certas
  const GRAD_CERTAS_PALETTE = [
    { bg: 'rgba(99, 102, 241, 0.18)', border: 'rgba(129, 140, 248, 0.45)' },
    { bg: 'rgba(16, 185, 129, 0.16)', border: 'rgba(52, 211, 153, 0.42)' },
    { bg: 'rgba(245, 158, 11, 0.16)', border: 'rgba(251, 191, 36, 0.42)' },
    { bg: 'rgba(217, 70, 239, 0.16)', border: 'rgba(232, 121, 249, 0.42)' },
    { bg: 'rgba(6, 182, 212, 0.16)', border: 'rgba(34, 211, 238, 0.42)' },
    { bg: 'rgba(244, 63, 94, 0.16)', border: 'rgba(251, 113, 133, 0.42)' }
  ];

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

  /* ==================== PERSONALIZAÇÃO DE APARÊNCIA (PC ESCALADOR) ==================== */
  const PC_THEME_PRESETS = {
    escala_ep_limpo: {
      name: 'Escala EP (Limpo)', desc: 'Visual limpo e nítido igual à app Escala EP', isLight: true,
      bg: '#f1f5f9', surface: '#ffffff', headerBg: '#e2e8f0', subheadBg: '#f8fafc',
      border: '#cbd5e1', groupSep: '#64748b', text: '#0f172a', muted: '#334155',
      chipBg: '#ffffff', chipBorder: '#cbd5e1', chipText: '#0f172a',
      weekendBg: '#fef9c3', focusBg: '#dbeafe', topHeaderBg: '#f8fafc',
      holidayHeaderBg: '#fecdd3', weekendHeaderBg: '#fde68a'
    },
    noite_tatica: {
      name: 'Noite Tática', desc: 'Escuro original • ideal para pouca luz', isLight: false,
      bg: '#020617', surface: '#0f172a', headerBg: '#0f172a', subheadBg: '#020617',
      border: '#334155', groupSep: '#94a3b8', text: '#f8fafc',
      chipBg: '#1e293b', chipBorder: '#334155', chipText: '#f1f5f9',
      weekendBg: '#1e293b', focusBg: '#0369a1', topHeaderBg: '#0f172a',
      holidayHeaderBg: '#881337', weekendHeaderBg: '#334155'
    },
    papel_borrao: {
      name: 'Papel de Borrão', desc: 'Claro limpo • estilo folha de Excel', isLight: true,
      bg: '#f8fafc', surface: '#ffffff', headerBg: '#e2e8f0', subheadBg: '#f1f5f9',
      border: '#cbd5e1', groupSep: '#64748b', text: '#0f172a',
      chipBg: '#f1f5f9', chipBorder: '#cbd5e1', chipText: '#0f172a',
      weekendBg: '#fef3c7', focusBg: '#bae6fd', topHeaderBg: '#e2e8f0',
      holidayHeaderBg: '#fecdd3', weekendHeaderBg: '#fde68a'
    },
    ardosia_suave: {
      name: 'Ardósia Suave', desc: 'Escuro médio • contraste mais descansado', isLight: false,
      bg: '#1e293b', surface: '#273549', headerBg: '#334155', subheadBg: '#1e293b',
      border: '#475569', groupSep: '#94a3b8', text: '#f1f5f9',
      chipBg: '#334155', chipBorder: '#475569', chipText: '#f8fafc',
      weekendBg: '#334155', focusBg: '#0284c7', topHeaderBg: '#334155',
      holidayHeaderBg: '#9f1239', weekendHeaderBg: '#475569'
    },
    azul_institucional: {
      name: 'Azul Institucional', desc: 'Paleta oficial Turnos EP (azul-marinho e ciano)', isLight: false,
      bg: '#08101c', surface: '#0d1a2c', headerBg: '#13253d', subheadBg: '#091322',
      border: '#1e3a5f', groupSep: '#38bdf8', text: '#f8fafc',
      chipBg: '#152b47', chipBorder: '#23446d', chipText: '#e0f2fe',
      weekendBg: '#10233b', focusBg: '#0284c7', topHeaderBg: '#13253d',
      holidayHeaderBg: '#881337', weekendHeaderBg: '#1e3a5f'
    },
    alto_contraste: {
      name: 'Alto Contraste', desc: 'Branco limpo com grelha nítida e letra sem desfoque', isLight: true,
      bg: '#ffffff', surface: '#ffffff', headerBg: '#e2e8f0', subheadBg: '#f8fafc',
      border: '#cbd5e1', groupSep: '#475569', text: '#1e293b', muted: '#475569',
      chipBg: '#f8fafc', chipBorder: '#94a3b8', chipText: '#0f172a',
      weekendBg: '#fef3c7', focusBg: '#bae6fd', topHeaderBg: '#e2e8f0',
      holidayHeaderBg: '#fda4af', weekendHeaderBg: '#fcd34d'
    },
    brisa_oceanica: {
      name: 'Brisa Oceânica', desc: 'Tons claros azul-gelo com letras em azul-marinho', isLight: true,
      bg: '#f0f7ff', surface: '#ffffff', headerBg: '#dbeafe', subheadBg: '#eff6ff',
      border: '#bfdbfe', groupSep: '#3b82f6', text: '#1e3a5f', muted: '#3b6291',
      chipBg: '#eff6ff', chipBorder: '#93c5fd', chipText: '#1e40af',
      weekendBg: '#fef3c7', focusBg: '#93c5fd', topHeaderBg: '#dbeafe',
      holidayHeaderBg: '#fecdd3', weekendHeaderBg: '#fde68a'
    }
  };

  const PC_GROUP_TINTS = {
    grad: { dark: 'rgba(99,102,241,0.22)', light: 'rgba(99,102,241,0.14)', bar: '#6366f1' },
    elem: { dark: 'rgba(6,182,212,0.18)', light: 'rgba(6,182,212,0.13)', bar: '#06b6d4' },
    chefe_ala: { dark: 'rgba(139,92,246,0.22)', light: 'rgba(139,92,246,0.14)', bar: '#8b5cf6' },
    diurno_sex: { dark: 'rgba(20,184,166,0.20)', light: 'rgba(20,184,166,0.14)', bar: '#14b8a6' },
    chefia: { dark: 'rgba(245,158,11,0.22)', light: 'rgba(245,158,11,0.16)', bar: '#f59e0b' },
    folgas: { dark: 'rgba(16,185,129,0.20)', light: 'rgba(16,185,129,0.14)', bar: '#10b981' },
    ferias: { dark: 'rgba(249,115,22,0.22)', light: 'rgba(249,115,22,0.16)', bar: '#f97316' },
    ausencias: { dark: 'rgba(244,63,94,0.22)', light: 'rgba(244,63,94,0.15)', bar: '#f43f5e' }
  };

  const PC_COL_BAR_COLORS = {
    T0: '#ef4444', T1: '#14b8a6', T2: '#3b82f6', T3: '#eab308',
    CHEFE_ALA: '#8b5cf6', DIURNO_M: '#0ea5e9', DIURNO_F: '#ec4899',
    CHEFIA_CH: '#f59e0b', CHEFIA_ADJ: '#fbbf24',
    FOLGAS: '#22c55e', FERIAS: '#f97316', AUSENCIAS: '#dc2626'
  };

  function getDefaultPcTheme() {
    return {
      preset: 'noite_tatica', chipStyle: 'neutral', density: 'normal',
      bg: PC_THEME_PRESETS.noite_tatica.bg, headerBg: PC_THEME_PRESETS.noite_tatica.headerBg,
      weekendBg: PC_THEME_PRESETS.noite_tatica.weekendBg, focusBg: PC_THEME_PRESETS.noite_tatica.focusBg,
      topHeaderBg: PC_THEME_PRESETS.noite_tatica.topHeaderBg, textColor: '',
      holidayHeaderBg: PC_THEME_PRESETS.noite_tatica.holidayHeaderBg,
      weekendHeaderBg: PC_THEME_PRESETS.noite_tatica.weekendHeaderBg,
      vSepWidth: 'medium',
      vSepColor: PC_THEME_PRESETS.noite_tatica.groupSep,
      hSepWidth: 'thin',
      hSepColor: PC_THEME_PRESETS.noite_tatica.groupSep
    };
  }

  function getPcThemeConfig() {
    const def = getDefaultPcTheme();
    if (typeof getCurrentUserPrefs !== 'function') return def;
    const prefs = getCurrentUserPrefs();
    if (!prefs.pcTheme || typeof prefs.pcTheme !== 'object') return def;
    return { ...def, ...prefs.pcTheme };
  }

  function savePcThemeConfig(nextTheme) {
    if (typeof getCurrentUserPrefs !== 'function') return;
    const prefs = getCurrentUserPrefs();
    prefs.pcTheme = { ...getDefaultPcTheme(), ...nextTheme };
    if (typeof saveState === 'function') saveState(true);
    if (typeof window.pushUserPrefsFast === 'function' && typeof getUserPrefKey === 'function') {
      window.pushUserPrefsFast(getUserPrefKey(), prefs);
    }
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '').replace('#', '').trim();
    if (clean.length !== 6) return hex;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function applyPcThemeToContainer(container) {
    if (!container) return;
    const cfg = getPcThemeConfig();
    const base = PC_THEME_PRESETS[cfg.preset] || PC_THEME_PRESETS.noite_tatica;
    const isLight = typeof isHexColorLight === 'function' ? isHexColorLight(cfg.bg || base.bg) : Boolean(base.isLight);
    container.classList.toggle('pc-theme-light', isLight);
    container.classList.remove('pc-density-compact', 'pc-density-normal', 'pc-density-comfortable');
    container.classList.add(`pc-density-${cfg.density || 'normal'}`);
    container.style.setProperty('--pc-bg', cfg.bg || base.bg);
    container.style.setProperty('--pc-surface', isLight ? '#ffffff' : base.surface);
    container.style.setProperty('--pc-header-bg', cfg.headerBg || base.headerBg);
    container.style.setProperty('--pc-subhead-bg', isLight ? '#f1f5f9' : base.subheadBg);
    container.style.setProperty('--pc-border', base.border);
    container.style.setProperty('--pc-group-sep', base.groupSep);
    const vSepWidthMap = { thin: '2px', medium: '3px', thick: '5px' };
    const hSepWidthMap = { thin: '1px', medium: '2px', thick: '4px' };
    container.style.setProperty('--pc-vsep-width', vSepWidthMap[cfg.vSepWidth] || '3px');
    container.style.setProperty('--pc-vsep-color', (cfg.vSepColor && String(cfg.vSepColor).trim()) || base.groupSep || '#94a3b8');
    container.style.setProperty('--pc-hsep-width', hSepWidthMap[cfg.hSepWidth] || '1px');
    container.style.setProperty('--pc-hsep-color', (cfg.hSepColor && String(cfg.hSepColor).trim()) || base.groupSep || '#94a3b8');
    const resolvedText = (cfg.textColor && String(cfg.textColor).trim())
      ? cfg.textColor
      : (isLight ? (base.isLight ? base.text : '#0f172a') : (!base.isLight ? base.text : '#f8fafc'));
    const resolvedChipText = (cfg.textColor && String(cfg.textColor).trim())
      ? cfg.textColor
      : (isLight ? (base.isLight ? base.chipText : '#0f172a') : (!base.isLight ? base.chipText : '#f1f5f9'));
    container.style.setProperty('--pc-text', resolvedText);
    container.style.setProperty('--pc-muted', base.muted || (isLight ? '#334155' : '#94a3b8'));
    container.style.setProperty('--pc-chip-bg', isLight ? (base.isLight ? base.chipBg : '#ffffff') : base.chipBg);
    container.style.setProperty('--pc-chip-border', isLight ? (base.isLight ? base.chipBorder : '#94a3b8') : base.chipBorder);
    container.style.setProperty('--pc-chip-text', resolvedChipText);
    container.style.setProperty('--pc-weekend-bg', hexToRgba(cfg.weekendBg || base.weekendBg, isLight ? 0.55 : 0.42));
    container.style.setProperty('--pc-focus-bg', hexToRgba(cfg.focusBg || base.focusBg, isLight ? 0.45 : 0.22));
    const holHdrBg = cfg.holidayHeaderBg || base.holidayHeaderBg || '#881337';
    const wkndHdrBg = cfg.weekendHeaderBg || base.weekendHeaderBg || '#334155';
    const focHdrBg = cfg.focusBg || base.focusBg || '#0369a1';
    const contrastFor = (hex) => (typeof isHexColorLight === 'function' && isHexColorLight(hex) ? '#0f172a' : '#ffffff');
    container.style.setProperty('--pc-holiday-header-bg', holHdrBg);
    container.style.setProperty('--pc-holiday-header-text', contrastFor(holHdrBg));
    container.style.setProperty('--pc-weekend-header-bg', wkndHdrBg);
    container.style.setProperty('--pc-weekend-header-text', contrastFor(wkndHdrBg));
    container.style.setProperty('--pc-focus-header-bg', focHdrBg);
    container.style.setProperty('--pc-focus-header-text', contrastFor(focHdrBg));
    applyTopHeaderPcTheme(cfg, base);
  }

  function applyTopHeaderPcTheme(cfg, base) {
    const hdr = document.getElementById('appMainHeader');
    if (!hdr) return;
    const topBg = cfg.topHeaderBg || base.topHeaderBg || '#0f172a';
    const isTopLight = typeof isHexColorLight === 'function' ? isHexColorLight(topBg) : false;
    hdr.style.backgroundColor = topBg;
    hdr.style.borderColor = isTopLight ? '#94a3b8' : '#334155';
    hdr.classList.toggle('pc-top-header-light', isTopLight);
    hdr.querySelectorAll('select, button:not(#btnHeaderToday):not(#btnOpenNotifications)').forEach((el) => {
      if (isTopLight) {
        el.style.backgroundColor = 'rgba(255,255,255,0.88)';
        el.style.color = base.text || '#0f172a';
        el.style.borderColor = '#64748b';
      } else {
        el.style.backgroundColor = '';
        el.style.color = '';
        el.style.borderColor = '';
      }
    });
  }

  function clearTopHeaderPcTheme() {
    const hdr = document.getElementById('appMainHeader');
    if (!hdr) return;
    hdr.style.backgroundColor = '';
    hdr.style.borderColor = '';
    hdr.classList.remove('pc-top-header-light');
    hdr.querySelectorAll('select, button').forEach((el) => {
      el.style.backgroundColor = '';
      el.style.color = '';
      el.style.borderColor = '';
    });
  }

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
    if (!force && (isFetchingEscalaEpProfiles || (now - escalaEpProfilesFetchedAt < 60000))) return;
    if (typeof window === 'undefined' || !window.supabase) return;

    isFetchingEscalaEpProfiles = true;
    try {
      const sb = window.supabase.createClient(
        'https://zauzqdnppzayqwngpaog.supabase.co',
        'sb_publishable_gX5hkGh8Ny3tnL2FBDJ-XA_sezNpsM7'
      );
      const { data, error } = await sb.from('escala_profiles').select('element_id, main_role, restricted');
      if (error) throw error;

      const nextProfiles = {};
      (data || []).forEach((p) => {
        nextProfiles[String(p.element_id)] = {
          mainRole: p.main_role || 'Guarda (Geral)',
          restricted: Array.isArray(p.restricted) ? p.restricted : []
        };
      });

      const prevSig = JSON.stringify(escalaEpProfiles);
      escalaEpProfiles = nextProfiles;
      escalaEpProfilesFetchedAt = Date.now();
      if (prevSig !== JSON.stringify(escalaEpProfiles) && isEscaladorPcActive()) {
        renderEscaladorPcDashboard();
      }
    } catch (e) {} finally {
      isFetchingEscalaEpProfiles = false;
    }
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
    if (typeof appState === 'object' && appState) appState.displayMode = 'all';
  }

  function canViewEscaladorNotes() {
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
    if (!incomingLines.length) return base;
    const existingLines = base ? base.split(/\r?\n/).map((l) => l.trim()) : [];
    const existingSet = new Set(existingLines.map((l) => l.toLowerCase()));
    const toAppend = incomingLines.filter((l) => !existingSet.has(l.toLowerCase()));
    if (!toAppend.length) return base;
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
      items.push({ dateISO, elementId: elId, scaleNum, elementName, shiftKey, shiftCode, text, sendToEscalaDiaria: true, appendOnly: true, updatedAt: entry.updatedAt || '' });
    });
    items.sort((a, b) => (Number(a.scaleNum) || 999999) - (Number(b.scaleNum) || 999999) || a.elementName.localeCompare(b.elementName, 'pt'));
    const observacoesTexto = items.map((it) => `${it.scaleNum ? `[${it.scaleNum}] ` : ''}${it.elementName}${it.shiftCode ? ` (${it.shiftCode})` : ''}: ${it.text}`).join('\n');
    return { dateISO, appendOnly: true, generatedAt: new Date().toISOString(), observacoesTexto, items };
  }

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
      const item = { dateISO, elementId: elId, scaleNum, elementName, shiftKey, shiftCode: rawShiftCode, relatorioTurno, text, sendToRelatorioGraduado: true, appendOnly: true, updatedAt: entry.updatedAt || '' };
      items.push(item);
      (byTurno[relatorioTurno] || byTurno.OUTRO).push(item);
    });
    const sortFn = (a, b) => (Number(a.scaleNum) || 999999) - (Number(b.scaleNum) || 999999) || a.elementName.localeCompare(b.elementName, 'pt');
    items.sort(sortFn);
    Object.values(byTurno).forEach((arr) => arr.sort(sortFn));
    const fmt = (arr) => arr.map((it) => `${it.scaleNum ? `[${it.scaleNum}] ` : ''}${it.elementName}${it.shiftCode ? ` (${it.shiftCode})` : ''}: ${it.text}`).join('\n');
    return {
      dateISO, appendOnly: true, generatedAt: new Date().toISOString(),
      observacoesTexto: fmt(items),
      byTurnoTexto: { T0: fmt(byTurno.T0), T1_T2: fmt(byTurno.T1_T2), T3: fmt(byTurno.T3), OUTRO: fmt(byTurno.OUTRO) },
      byTurno, items
    };
  }

  function isDesktopViewport() {
    return typeof window !== 'undefined' && window.innerWidth >= 1100;
  }

  function isEscaladorPcActive() {
    if (!canUseEscaladorPcLayout()) return false;
    if (typeof appState === 'undefined' || !appState || appState.displayMode !== 'all') return false;
    if (pcLayoutPref === 'pc') return true;
    if (pcLayoutPref === 'mobile') return false;
    return isDesktopViewport();
  }

  function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function normText(str) {
    return String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  }

  function getElementUsualNameUpper(el) {
    if (!el) return '';
    if (typeof getElementDisplayNameUpper === 'function') return getElementDisplayNameUpper(el);
    return String((el.usualName && el.usualName.trim()) || getElementDisplayName(el) || '').toUpperCase();
  }

  function getSectorName(el) {
    return String((el && (el.sector || el.group || el.category)) || 'Sem sector').trim() || 'Sem sector';
  }

  function isChefiaCategory(el) {
    const cat = normText(el && el.category ? el.category : '');
    return cat === 'chefe' || cat === 'chefe principal' || cat === 'comissario';
  }

  const TEMP_ROLE_LABELS = {
    graduado: 'Graduado de Serviço',
    chefe_ala: 'Chefe de Ala',
    chefe: 'Chefia — Chefe',
    adjunto: 'Chefia — Adjunto',
    elemento: 'Elemento (Guarda)'
  };

  function ensureRoleOverridesStore() {
    if (typeof appState !== 'object' || !appState) return [];
    if (!Array.isArray(appState.roleOverrides)) appState.roleOverrides = [];
    return appState.roleOverrides;
  }

  function getActiveRoleOverrideForDate(elId, dateISO) {
    if (!elId || !dateISO) return null;
    const list = ensureRoleOverridesStore();
    const idNum = Number(elId);
    for (let i = list.length - 1; i >= 0; i--) {
      const r = list[i];
      if (!r || Number(r.elementId) !== idNum) continue;
      if (r.startDate && r.endDate && dateISO >= r.startDate && dateISO <= r.endDate) {
        return r;
      }
    }
    return null;
  }

  function getElementRoleBucket(el, dateISO = '') {
    // 1. Prioridade máxima: Função Temporária ativa na data
    if (el && dateISO) {
      const ov = getActiveRoleOverrideForDate(el.id, dateISO);
      if (ov && ov.role) return String(ov.role);
    }

    // 2. Prioridade seguinte: Função Principal definida na Escala EP (sobrepõe-se à categoria)
    const escalaMain = normText(getEscalaEpMainRole(el));
    if (escalaMain) {
      if (escalaMain.includes('graduado')) return 'graduado';
      if (escalaMain.includes('chefe de ala') || escalaMain.includes('chefe ala')) return 'chefe_ala';
      if (escalaMain.includes('adjunto')) return 'adjunto';
      if (escalaMain === 'chefia' || escalaMain.includes('chefe')) return 'chefe';
      return 'elemento';
    }

    // 3. Fallback (apenas se não tiver Função Principal definida na Escala EP)
    const fallbackRole = normText(`${el && el.role ? el.role : ''} ${el && el.category ? el.category : ''}`);
    if (fallbackRole.includes('chefe de ala') || fallbackRole.includes('chefe ala')) return 'chefe_ala';
    if (fallbackRole.includes('adjunto')) return 'adjunto';
    if (fallbackRole.includes('graduado')) return 'graduado';
    if (isChefiaCategory(el) || fallbackRole.includes('comissario')) return 'chefe';
    return 'elemento';
  }

  function getElementGenderBucket(el) {
    const raw = normText((el && (el.gender || el.sex || el.sexo || el.genero)) || '');
    if (raw === 'f' || raw.startsWith('fem')) return 'F';
    if (raw === 'm' || raw.startsWith('masc')) return 'M';
    return '';
  }

  function getSectorTotalBucket(el, dateISO = '') {
    const bucket = getElementRoleBucket(el, dateISO);
    if (bucket === 'graduado') return 'Graduado';
    if (bucket === 'chefe' || bucket === 'adjunto') return 'Chefe';
    const raw = getSectorName(el);
    const n = normText(raw);
    if (n.includes('guarda') || n.includes('instruendo') || n === 'g') return 'Guarda Principal/Guarda';
    return raw;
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

  function isWorkingDayPT(dateISO) {
    if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return false;
    const dt = parseDateISO(dateISO);
    const dow = dt.getDay();
    if (dow === 0 || dow === 6) return false;
    if (typeof getHolidayName === 'function' && getHolidayName(dateISO)) return false;
    return true;
  }

  function isFeriasCode(code) {
    const c = String(code || '').trim().toUpperCase();
    return c === 'F' || c === 'FÉRIAS' || c === 'FERIAS';
  }

  function isServiceShiftCode(code) {
    const c = String(code || '').trim().toUpperCase();
    return ['T0', 'T1', 'T2', 'T3', 'DIURNO', 'DIA'].includes(c);
  }

  function getFeriasPresentationMapForMonth(elements, monthDates) {
    const map = new Map();
    if (!Array.isArray(elements) || !Array.isArray(monthDates) || monthDates.length === 0) return map;
    const monthSet = new Set(monthDates);
    const scanStart = addDaysISO(monthDates[0], -45);
    const scanEnd = addDaysISO(monthDates[monthDates.length - 1], 14);
    const totalSpan = diffDays(scanStart, scanEnd);

    const getDayCodes = (elId, dISO) => {
      const items = typeof getDayItemsForElement === 'function' ? getDayItemsForElement(elId, dISO) : [];
      if (!Array.isArray(items) || items.length === 0) return [];
      return items
        .filter((it) => it && !it.isCededNormalCard)
        .map((it) => String(it.code || '').trim().toUpperCase())
        .filter(Boolean);
    };

    elements.forEach((el) => {
      const elId = Number(el.id);
      if (!elId) return;
      let inFerias = false;
      let lastFeriasISO = '';
      for (let off = 0; off <= totalSpan; off++) {
        const dISO = addDaysISO(scanStart, off);
        const codes = getDayCodes(elId, dISO);
        const hasF = codes.some(isFeriasCode);
        const serviceCode = codes.find(isServiceShiftCode) || '';
        if (hasF) {
          inFerias = true;
          lastFeriasISO = dISO;
          continue;
        }
        if (inFerias) {
          if (isWorkingDayPT(dISO) && serviceCode) {
            if (monthSet.has(dISO)) {
              const items = typeof getDayItemsForElement === 'function' ? getDayItemsForElement(elId, dISO) : [];
              const idx = Math.max(0, items.findIndex((it) => isServiceShiftCode(it && it.code)));
              map.set(`${dISO}|${elId}`, { shiftCode: serviceCode, shiftKey: `${serviceCode}_${idx}`, feriasEndISO: lastFeriasISO });
            }
            inFerias = false;
            lastFeriasISO = '';
          } else if (isWorkingDayPT(dISO) && !serviceCode) {
            inFerias = false;
            lastFeriasISO = '';
          }
        }
      }
    });
    return map;
  }

  function computeEscaladorMetrics(year, monthIndex, focusDateISO) {
    const elements = getOrderedAllElements();
    const monthDates = getMonthDates(year, monthIndex);
    const monthStart = monthDates[0];
    const monthEnd = monthDates[monthDates.length - 1];
    const swapRules = Array.isArray(appState.swapRules) ? appState.swapRules : [];

    const sets = {
      all: new Set(), em_servico: new Set(), t0_t3: new Set(), certas_12: new Set(),
      certas_24: new Set(), sem_certas: new Set(), normais: new Set(), diurno: new Set(),
      ausencia: new Set(), folga: new Set(), ferias: new Set(), sem_escala: new Set(),
      alterados_esc: new Set(), por_validar: new Set()
    };

    const normalSwapDatesByEl = new Map();
    const certasTypeByEl = new Map();
    const gradCertasColorByDateAndEl = new Map();
    const gradTrioColorIndex = new Map();
    const elementsByIdMap = new Map(elements.map((el) => [Number(el.id), el]));

    swapRules.forEach((rule) => {
      if (!rule || rule.status === 'rejected') return;
      if (rule.status === 'awaiting_escalador') {
        const inv = rule.category === 'certas'
          ? [Number(rule.elA), Number(rule.elB), Number(rule.elC)].filter((n) => n > 0)
          : [Number(rule.el1), Number(rule.el2)].filter((n) => n > 0);
        inv.forEach((id) => sets.por_validar.add(id));
      }
      if (rule.category === 'certas' && rule.startDate && rule.endDate && rule.endDate >= monthStart && rule.startDate <= monthEnd) {
        const tag = rule.subType === '1_2' ? '1/2' : '2/4';
        const trioIds = [Number(rule.elA), Number(rule.elB), Number(rule.elC)].filter((n) => n > 0);
        trioIds.forEach((id) => {
          if (rule.subType === '1_2') sets.certas_12.add(id);
          else sets.certas_24.add(id);
          if (!certasTypeByEl.has(id)) certasTypeByEl.set(id, new Set());
          certasTypeByEl.get(id).add(tag);
        });
        const trioKey = [...trioIds].sort((a, b) => a - b).join('-');
        monthDates.forEach((dISO) => {
          if (dISO < rule.startDate || dISO > rule.endDate) return;
          const gradIdsOnDay = trioIds.filter((id) => {
            const elObj = elementsByIdMap.get(id);
            return elObj && getElementRoleBucket(elObj, dISO) === 'graduado';
          });
          if (gradIdsOnDay.length > 0) {
            if (!gradTrioColorIndex.has(trioKey)) {
              gradTrioColorIndex.set(trioKey, gradTrioColorIndex.size % GRAD_CERTAS_PALETTE.length);
            }
            const colorIdx = gradTrioColorIndex.get(trioKey);
            gradIdsOnDay.forEach((gid) => {
              gradCertasColorByDateAndEl.set(`${dISO}|${gid}`, colorIdx);
            });
          }
        });
      } else if (rule.category === 'normal') {
        const sIn = Boolean(rule.startDate && rule.startDate >= monthStart && rule.startDate <= monthEnd);
        const eIn = Boolean(rule.endDate && rule.endDate >= monthStart && rule.endDate <= monthEnd);
        if (!sIn && !eIn) return;
        [Number(rule.el1), Number(rule.el2)].filter((n) => n > 0).forEach((id) => {
          sets.normais.add(id);
          if (!normalSwapDatesByEl.has(id)) normalSwapDatesByEl.set(id, new Set());
          if (sIn) normalSwapDatesByEl.get(id).add(formatDatePT(rule.startDate).slice(0, 5));
          if (eIn) normalSwapDatesByEl.get(id).add(formatDatePT(rule.endDate).slice(0, 5));
        });
      }
    });

    const elStats = new Map();
    const emptySec = () => ({ total: 0, T0: 0, T1: 0, T2: 0, T3: 0, DIURNO: 0, O: 0, F: 0, A: 0, SEM: 0 });
    const sectorTotals = new Map([
      ['Guarda Principal/Guarda', emptySec()],
      ['Graduado', emptySec()],
      ['Chefe', emptySec()]
    ]);

    const borraoByDate = new Map();
    monthDates.forEach((dISO) => {
      borraoByDate.set(dISO, {
        T0: [], T1: [], T2: [], T3: [],
        CHEFE_ALA: [],
        DIURNO_M: [], DIURNO_F: [],
        CHEFIA_CH: [], CHEFIA_ADJ: [],
        FOLGAS: [], FERIAS: [], AUSENCIAS: []
      });
    });

    const feriasPresentations = getFeriasPresentationMapForMonth(elements, monthDates);

    elements.forEach((el) => {
      const elId = Number(el.id);
      sets.all.add(elId);
      const roleBucket = getElementRoleBucket(el);
      const genderBucket = getElementGenderBucket(el);

      const stat = { T0: 0, T1: 0, T2: 0, T3: 0, DIURNO: 0, O: 0, F: 0, A: 0, OUTROS: 0, SEM: 0, TROCAS: 0 };
      let hasAnyShiftInMonth = false;

      monthDates.forEach((dISO) => {
        const items = typeof getDayItemsForElement === 'function' ? getDayItemsForElement(elId, dISO) : [];
        const mk = `${dISO}|${elId}`;
        const rawMan = appState && appState.manualOverrides ? appState.manualOverrides[mk] : null;
        const isEscEdited = Boolean(
          (Array.isArray(items) && items.some((it) => it && it.escaladorOverride)) ||
          (Array.isArray(rawMan) && (rawMan.length === 0 || rawMan.some((it) => it && it.escaladorOverride)))
        );
        if (isEscEdited) sets.alterados_esc.add(elId);

        if (!items || items.length === 0) {
          stat.SEM++;
          return;
        }
        hasAnyShiftInMonth = true;
        let countedSwapDay = false;
        const effective = items.filter((it) => it && !it.isCededNormalCard);
        const codes = effective.map((it) => String(it.code || '').trim().toUpperCase());
        const hasWork = codes.some((c) => c === 'T0' || c === 'T1' || c === 'T2' || c === 'T3' || c === 'DIURNO' || c === 'DIA');
        const folgaSpecialCodes = Array.from(new Set(codes.filter((c) => ['AS', 'DC', 'GF', 'GT'].includes(c))));
        const hasPlainFolga = !hasWork && codes.some((c) => c === 'O' || c === 'O +SE' || c === 'FOLGA');
        const hasFolga = hasPlainFolga || folgaSpecialCodes.length > 0;
        const hasFerias = codes.some((c) => c === 'F' || c === 'FÉRIAS' || c === 'FERIAS');
        const hasAusencia = codes.some((c) => ['A', 'AUSÊNCIA', 'AUSENCIA'].includes(c));
        const hasPat = codes.includes('PAT');
        const hasSwap = items.some((it) => it.swapped || it.swapFolga || it.isNormalSwap || it.isCededNormalCard);
        const isPend = items.some((it) => it.pending);
        const noteMeta = getEscaladorNotesSummaryForCell(elId, dISO);

        items.forEach((it) => {
          if (!it) return;
          if (!countedSwapDay && (it.swapped || it.swapFolga || it.isNormalSwap || it.isCededNormalCard)) {
            stat.TROCAS++;
            countedSwapDay = true;
          }
          if (it.isCededNormalCard) return;
          const c = String(it.code || '').trim().toUpperCase();
          if (c === 'T0') stat.T0++;
          else if (c === 'T1') stat.T1++;
          else if (c === 'T2') stat.T2++;
          else if (c === 'T3') stat.T3++;
          else if (c === 'DIURNO' || c === 'DIA') stat.DIURNO++;
          else if ((c === 'O' || c === 'O +SE' || c === 'FOLGA') && !hasWork) stat.O++;
          else if (c === 'F' || c === 'FÉRIAS' || c === 'FERIAS') stat.F++;
          else if (c === 'A' || c === 'AUSÊNCIA' || c === 'AUSENCIA') stat.A++;
          else stat.OUTROS++;
        });

        const dayRoleBucket = getElementRoleBucket(el, dISO);
        const tempRoleOv = getActiveRoleOverrideForDate(elId, dISO);
        const dayBucket = borraoByDate.get(dISO);
        const feriasPres = (typeof feriasPresentations !== 'undefined' && feriasPresentations) ? (feriasPresentations.get(`${dISO}|${elId}`) || null) : null;
        const entry = { el, hasSwap, isPend, isEscEdited, noteMeta, feriasPres, roleBucket: dayRoleBucket, isTempRole: Boolean(tempRoleOv), tempRoleNote: tempRoleOv ? (tempRoleOv.note || '') : '' };
        ['T0', 'T1', 'T2', 'T3'].forEach((tCode) => {
          if (codes.includes(tCode)) dayBucket[tCode].push(entry);
        });
        if (hasWork && dayRoleBucket === 'chefe_ala') {
          dayBucket.CHEFE_ALA.push(entry);
        }
        const isRegularDiurno = codes.some((c) => c === 'DIURNO' || c === 'DIA');
        if ((isRegularDiurno || hasPat) && dayRoleBucket !== 'chefe' && dayRoleBucket !== 'adjunto') {
          const diurnoEntry = hasPat ? { ...entry, diurnoTag: 'PAT' } : entry;
          if (genderBucket === 'M') dayBucket.DIURNO_M.push(diurnoEntry);
          if (genderBucket === 'F') dayBucket.DIURNO_F.push(diurnoEntry);
        }
        if (hasWork && dayRoleBucket === 'chefe') dayBucket.CHEFIA_CH.push(entry);
        if (hasWork && dayRoleBucket === 'adjunto') dayBucket.CHEFIA_ADJ.push(entry);
        if (hasFolga) {
          const folgaTag = folgaSpecialCodes.length > 0
            ? folgaSpecialCodes.join('/')
            : (codes.includes('O +SE') ? 'O +SE' : '');
          dayBucket.FOLGAS.push(folgaTag ? { ...entry, folgaTag } : entry);
        }
        if (hasFerias) dayBucket.FERIAS.push(entry);
        if (hasAusencia) dayBucket.AUSENCIAS.push(entry);
      });

      elStats.set(elId, stat);
      if (!hasAnyShiftInMonth) sets.sem_escala.add(elId);

      const hasWorkT0toT3 = (stat.T0 + stat.T1 + stat.T2 + stat.T3) > 0;
      if (hasWorkT0toT3) sets.t0_t3.add(elId);
      if (hasWorkT0toT3 && !sets.certas_12.has(elId) && !sets.certas_24.has(elId)) sets.sem_certas.add(elId);

      const focusItems = typeof getDayItemsForElement === 'function' ? getDayItemsForElement(elId, focusDateISO) : [];
      const effFocus = (focusItems || []).filter((it) => it && !it.isCededNormalCard);
      const focusCodes = effFocus.map((it) => String(it.code || '').trim().toUpperCase());
      const hasFocusWork = focusCodes.some((c) => ['T0', 'T1', 'T2', 'T3', 'DIURNO', 'DIA'].includes(c));
      const hasFocusFolga = !hasFocusWork && focusCodes.some((c) => ['O', 'O +SE', 'FOLGA'].includes(c));

      if (hasFocusWork) sets.em_servico.add(elId);
      if (focusCodes.some((c) => c === 'DIURNO' || c === 'DIA')) sets.diurno.add(elId);
      if (focusCodes.some((c) => ['A', 'AUSÊNCIA', 'AUSENCIA'].includes(c))) sets.ausencia.add(elId);
      if (hasFocusFolga) sets.folga.add(elId);
      if (focusCodes.some((c) => ['F', 'FÉRIAS', 'FERIAS'].includes(c))) sets.ferias.add(elId);

      const sec = getSectorTotalBucket(el, focusDateISO);
      if (!sectorTotals.has(sec)) sectorTotals.set(sec, emptySec());
      const stSec = sectorTotals.get(sec);
      stSec.total++;
      if (!focusCodes.length) stSec.SEM++;
      else {
        if (focusCodes.includes('T0')) stSec.T0++;
        if (focusCodes.includes('T1')) stSec.T1++;
        if (focusCodes.includes('T2')) stSec.T2++;
        if (focusCodes.includes('T3')) stSec.T3++;
        if (focusCodes.some((c) => c === 'DIURNO' || c === 'DIA')) stSec.DIURNO++;
        if (hasFocusFolga) stSec.O++;
        if (focusCodes.some((c) => ['F', 'FÉRIAS', 'FERIAS'].includes(c))) stSec.F++;
        if (focusCodes.some((c) => ['A', 'AUSÊNCIA', 'AUSENCIA'].includes(c))) stSec.A++;
      }
    });

    return { elements, monthDates, sets, elStats, sectorTotals, normalSwapDatesByEl, certasTypeByEl, borraoByDate, gradCertasColorByDateAndEl, feriasPresentations };
  }

  /* ==================== MODAL DE NOTAS DO ESCALADOR ==================== */

  function formatSwapDetailHTML(it, currentEl) {
    if (!it || !(it.swapped || it.swapFolga || it.isNormalSwap || it.isCededNormalCard || it.pending)) return '';
    const doerText = it.doerEl ? formatElementShortLabel(it.doerEl) : (it.pending ? 'Por definir / Pendente' : '—');
    const ownerText = (it.ownerEl || currentEl) ? formatElementShortLabel(it.ownerEl || currentEl) : '—';
    const tipoBadge = it.pending
      ? '<span class="px-1.5 py-0.5 rounded bg-orange-500/25 text-orange-200 border border-orange-400/40 text-[9.5px] font-extrabold">⏳ Pendente</span>'
      : (it.isNormalSwap || it.isCededNormalCard
        ? '<span class="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 border border-rose-400/40 text-[9.5px] font-extrabold">↻ Troca Normal</span>'
        : '<span class="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 border border-amber-400/40 text-[9.5px] font-extrabold">↻ Troca Certa</span>');
    return `
      <div class="bg-slate-950/85 border border-amber-500/35 rounded-xl px-2.5 py-2 text-[11px] space-y-1">
        <div class="flex items-center justify-between gap-2"><span class="font-bold text-amber-300">Informação da Troca</span>${tipoBadge}</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-1 text-slate-200">
          <div><span class="text-slate-400">Quem faz:</span> <strong class="text-emerald-300">${escapeHtml(doerText)}</strong></div>
          <div><span class="text-slate-400">A quem pertence:</span> <strong class="text-sky-300">${escapeHtml(ownerText)}</strong></div>
        </div>
        ${it.note ? `<div class="text-[10.5px] text-amber-200/90 mt-1">${escapeHtml(it.note)}</div>` : ''}
      </div>`;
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
    const el = typeof getElementById === 'function' ? getElementById(elId) : null;
    if (!modal || !body || !el) return;

    activeEscNoteElId = Number(elId);
    activeEscNoteDateISO = dateISO;
    const dObj = parseDateISO(dateISO);
    const wdName = WEEKDAY_SHORT[(dObj.getDay() + 6) % 7];
    const holidayName = typeof getHolidayName === 'function' ? getHolidayName(dateISO) : null;

    if (titleEl) titleEl.textContent = `${formatElementShortLabel(el)} • ${wdName}, ${formatDatePT(dateISO)}`;
    if (subEl) subEl.textContent = `Notas privadas do Escalador (Nível 1a)${holidayName ? ` • 🎉 ${holidayName}` : ''}`;

    const items = typeof getDayItemsForElement === 'function' ? getDayItemsForElement(elId, dateISO) : [];
    const renderCard = (shiftKey, rawCodeUpper, cfg, saved, swapHtml, emptyMsg) => `
      <div class="bg-slate-800/80 border border-slate-700 rounded-2xl p-3 space-y-2.5 esc-note-shift-card" data-shift-key="${escapeHtml(shiftKey)}" data-shift-code="${escapeHtml(rawCodeUpper)}" data-relatorio-turno="${escapeHtml(mapShiftCodeToRelatorioTurno(rawCodeUpper))}">
        ${emptyMsg ? `<div class="text-xs text-slate-300 font-semibold">${emptyMsg}</div>` : `
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2 min-w-0">
              <span class="inline-flex items-center justify-center font-extrabold rounded-md text-xs px-2.5 py-1 shrink-0" style="background-color:${cfg.bg};color:${cfg.text};">${escapeHtml(cfg.code)}</span>
              <div class="min-w-0">
                <div class="text-xs font-bold text-white truncate">${escapeHtml(cfg.label || cfg.code)}</div>
                ${cfg.hours ? `<div class="text-[10px] text-slate-400 truncate">${escapeHtml(cfg.hours)}</div>` : ''}
              </div>
            </div>
          </div>`}
        ${swapHtml || ''}
        <textarea rows="2" placeholder="Nota privada do Escalador..." class="esc-note-textarea w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400">${escapeHtml(saved.text)}</textarea>
        <div class="space-y-1.5">
          <label class="flex items-center gap-2 cursor-pointer select-none text-[11px] text-sky-200 bg-sky-950/40 border border-sky-500/30 rounded-xl px-2.5 py-2">
            <input type="checkbox" class="esc-note-send-chk w-4 h-4 rounded accent-sky-400 shrink-0" ${saved.sendToEscalaDiaria ? 'checked' : ''} />
            <span>Acrescentar nas <strong>"Observações:"</strong> da <strong>Escala Diária</strong></span>
          </label>
          <label class="flex items-center gap-2 cursor-pointer select-none text-[11px] text-amber-200 bg-amber-950/35 border border-amber-500/30 rounded-xl px-2.5 py-2">
            <input type="checkbox" class="esc-note-send-rel-chk w-4 h-4 rounded accent-amber-400 shrink-0" ${saved.sendToRelatorioGraduado ? 'checked' : ''} />
            <span>Acrescentar na <strong>Obs. do Relatório do Graduado de Serviço</strong> (Pág. 1)</span>
          </label>
        </div>
      </div>`;

    if (!items.length) {
      const saved = getEscaladorNoteEntry(dateISO, elId, 'SEM_0') || { text: '', sendToEscalaDiaria: false, sendToRelatorioGraduado: false };
      body.innerHTML = renderCard('SEM_0', 'SEM', {}, saved, '', 'Sem escala atribuída neste dia.');
    } else {
      body.innerHTML = items.map((it, idx) => {
        const rawCodeUpper = String(it.code || '').toUpperCase();
        const cfg = typeof getShiftConfig === 'function' ? getShiftConfig(it.code) : { code: it.code, bg: '#334155', text: '#fff' };
        const shiftKey = `${rawCodeUpper}_${idx}`;
        let saved = getEscaladorNoteEntry(dateISO, elId, shiftKey) || { text: '', sendToEscalaDiaria: false, sendToRelatorioGraduado: false };
        if (isServiceShiftCode(rawCodeUpper)) {
          const presMap = getFeriasPresentationMapForMonth([el], [dateISO]);
          if (presMap.has(`${dateISO}|${elId}`)) {
            saved = { ...saved, text: appendObservacoesText(saved.text, 'Apresentação de Férias'), sendToEscalaDiaria: true, sendToRelatorioGraduado: true };
          }
        }
        return renderCard(shiftKey, rawCodeUpper, cfg, saved, formatSwapDetailHTML(it, el), '');
      }).join('');
    }

    const awaitingCellSwaps = (appState.swapRules || []).filter((r) => {
      if (!r || r.status !== 'awaiting_escalador') return false;
      const inv = r.category === 'certas' ? [Number(r.elA), Number(r.elB), Number(r.elC)] : [Number(r.el1), Number(r.el2)];
      if (!inv.includes(Number(elId))) return false;
      return r.category === 'certas' ? (dateISO >= r.startDate && dateISO <= r.endDate) : (r.startDate === dateISO || r.endDate === dateISO);
    });

    if (awaitingCellSwaps.length && typeof window.escaladorValidateSwap === 'function') {
      const valHtml = awaitingCellSwaps.map((r) => `
        <div class="bg-amber-950/40 border-2 border-amber-500/60 rounded-2xl p-3 space-y-2 mt-2">
          <div class="text-xs font-extrabold text-amber-300">⏳ Validação do Escalador • ${r.category === 'certas' ? 'Troca Certa' : 'Troca Normal'}</div>
          <textarea data-rule-id="${r.id}" rows="1" placeholder="Motivo / observação (opcional)..." class="pc-esc-val-reason w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"></textarea>
          <div class="flex gap-2">
            <button type="button" data-rule-id="${r.id}" class="btn-pc-esc-validate flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs">✓ Validar</button>
            <button type="button" data-rule-id="${r.id}" class="btn-pc-esc-reject flex-1 py-2 rounded-xl bg-rose-950 hover:bg-rose-900 border border-rose-700/60 text-rose-200 font-bold text-xs">✕ Recusar</button>
          </div>
        </div>`).join('');
      body.insertAdjacentHTML('afterbegin', valHtml);
      body.querySelectorAll('.btn-pc-esc-validate').forEach((btn) => btn.addEventListener('click', () => {
        const rId = Number(btn.dataset.ruleId);
        const note = body.querySelector(`.pc-esc-val-reason[data-rule-id="${rId}"]`)?.value || '';
        if (window.escaladorValidateSwap(rId, note)) { closeEscaladorCellNoteModal(); renderEscaladorPcDashboard(); }
      }));
      body.querySelectorAll('.btn-pc-esc-reject').forEach((btn) => btn.addEventListener('click', () => {
        const rId = Number(btn.dataset.ruleId);
        const reason = body.querySelector(`.pc-esc-val-reason[data-rule-id="${rId}"]`)?.value || '';
        if (window.escaladorRejectSwap(rId, reason)) { closeEscaladorCellNoteModal(); renderEscaladorPcDashboard(); }
      }));
    }

    const approvedCellSwaps = (typeof isEscaladorOrSuperAdmin === 'function' && isEscaladorOrSuperAdmin())
      ? (appState.swapRules || []).filter((r) => {
          if (!r || (r.status || 'approved') !== 'approved') return false;
          const inv = r.category === 'certas' ? [Number(r.elA), Number(r.elB), Number(r.elC)] : [Number(r.el1), Number(r.el2)];
          if (!inv.includes(Number(elId))) return false;
          return r.category === 'certas' ? (dateISO >= r.startDate && dateISO <= r.endDate) : (r.startDate === dateISO || r.endDate === dateISO);
        })
      : [];

    if (approvedCellSwaps.length && typeof window.escaladorRevertSwapAuthorization === 'function') {
      const revHtml = approvedCellSwaps.map((r) => `
        <div class="bg-emerald-950/35 border border-emerald-500/50 rounded-2xl p-3 space-y-2 mt-2">
          <div class="text-xs font-extrabold text-emerald-300">✅ Troca Autorizada • ${r.category === 'certas' ? 'Troca Certa' : 'Troca Normal'}</div>
          <textarea data-rule-id="${r.id}" rows="1" placeholder="Motivo da reversão (opcional)..." class="pc-esc-rev-reason w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"></textarea>
          <button type="button" data-rule-id="${r.id}" class="btn-pc-esc-revert w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs">↩️ Reverter Autorização (Voltar a Pendente)</button>
        </div>`).join('');
      body.insertAdjacentHTML('afterbegin', revHtml);
      body.querySelectorAll('.btn-pc-esc-revert').forEach((btn) => btn.addEventListener('click', () => {
        const rId = Number(btn.dataset.ruleId);
        const reason = body.querySelector(`.pc-esc-rev-reason[data-rule-id="${rId}"]`)?.value || '';
        if (window.escaladorRevertSwapAuthorization(rId, reason)) {
          closeEscaladorCellNoteModal();
          renderEscaladorPcDashboard();
          if (typeof showToast === 'function') showToast('Autorização revertida! A troca ficou novamente pendente.');
        }
      }));
    }

    modal.classList.remove('hidden');
  }

  function closeEscaladorCellNoteModal() {
    document.getElementById('escaladorCellNoteModal')?.classList.add('hidden');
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

    const changedNotes = [];
    body.querySelectorAll('.esc-note-shift-card').forEach((card) => {
      const shiftKey = card.dataset.shiftKey || '';
      const shiftCode = String(card.dataset.shiftCode || '').toUpperCase();
      const relatorioTurno = String(card.dataset.relatorioTurno || mapShiftCodeToRelatorioTurno(shiftCode));
      const txt = (card.querySelector('.esc-note-textarea')?.value || '').trim();
      const sendChk = Boolean(card.querySelector('.esc-note-send-chk')?.checked);
      const sendRelChk = Boolean(card.querySelector('.esc-note-send-rel-chk')?.checked);
      const key = getEscaladorNoteKey(activeEscNoteDateISO, activeEscNoteElId, shiftKey);
      if (txt) {
        const entryObj = { text: txt, sendToEscalaDiaria: sendChk, sendToRelatorioGraduado: sendRelChk, relatorioTurno, shiftCode, appendOnly: true, authorId, updatedAt: nowISO };
        store[key] = entryObj;
        changedNotes.push({ key, payload: entryObj });
      } else {
        delete store[key];
        changedNotes.push({ key, payload: null });
      }
    });

    if (typeof window.pushEscaladorNoteFast === 'function' && typeof canUserAutoSyncToDrive === 'function' && canUserAutoSyncToDrive()) {
      if (typeof saveState === 'function') saveState(true);
      changedNotes.forEach((n) => window.pushEscaladorNoteFast(n.key, n.payload));
    } else {
      if (typeof saveState === 'function') saveState();
      if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
    }
    closeEscaladorCellNoteModal();
    renderEscaladorPcDashboard();
    if (typeof showToast === 'function') showToast('Notas do Escalador guardadas (privadas Nível 1a).');
  }

  function bindCellGestures(el, getPayload) {
    let pressTimer = null;
    let longPressFired = false;
    let startX = 0;
    let startY = 0;
    const clear = () => { if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; } };

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      longPressFired = false;
      startX = e.clientX;
      startY = e.clientY;
      clear();
      pressTimer = setTimeout(() => {
        longPressFired = true;
        const { elId, dateISO } = getPayload();
        if (!elId || !dateISO) return;
        pcFocusDate = dateISO;
        const dtPicked = parseDateISO(dateISO);
        pcYear = dtPicked.getFullYear();
        pcMonth = dtPicked.getMonth();
        if (typeof appState === 'object' && appState) {
          appState.selectedElement = Number(elId);
          appState.focusedDate = dateISO;
          if (typeof saveState === 'function') saveState(false, true);
        }
        if (typeof syncControlsUI === 'function') syncControlsUI();
        if (typeof openQuickShiftEditModal === 'function') openQuickShiftEditModal(dateISO);
      }, 520);
    });
    el.addEventListener('pointermove', (e) => {
      if (pressTimer && (Math.abs(e.clientX - startX) > 10 || Math.abs(e.clientY - startY) > 10)) clear();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => el.addEventListener(ev, clear));
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (longPressFired || e.pointerType === 'touch') return;
      const { elId, dateISO } = getPayload();
      if (!elId) return;
      if (typeof appState === 'object' && appState) {
        appState.selectedElement = Number(elId);
        if (dateISO) {
          pcFocusDate = dateISO;
          appState.focusedDate = dateISO;
        }
        if (typeof saveState === 'function') saveState(false, true);
      }
      if (typeof syncControlsUI === 'function') syncControlsUI();
      const wrap = document.getElementById('pcMatrixScrollWrap');
      if (wrap) {
        wrap.querySelectorAll('.pc-borrao-chip').forEach((chipBtn) => {
          const isMatch = Number(chipBtn.dataset.elId) === Number(elId);
          chipBtn.classList.toggle('pc-chip-selected', isMatch);
          chipBtn.classList.toggle('bg-sky-500/30', isMatch);
          chipBtn.classList.toggle('text-sky-100', isMatch);
          chipBtn.classList.toggle('ring-1', isMatch);
          chipBtn.classList.toggle('ring-sky-300', isMatch);
          chipBtn.classList.toggle('border', !isMatch);
          if (isMatch) {
            chipBtn.style.backgroundColor = '';
            chipBtn.style.borderColor = '';
          } else {
            chipBtn.style.backgroundColor = chipBtn.dataset.chipBg || chipBtn.dataset.gradBg || '';
            chipBtn.style.borderColor = chipBtn.dataset.chipBorder || chipBtn.dataset.gradBorder || '';
          }
        });
      }
      const elObj = typeof getElementById === 'function' ? getElementById(elId) : null;
      if (elObj && typeof showToast === 'function') {
        showToast(`Elemento selecionado no topo: ${formatElementShortLabel(elObj)}`);
      }
    });
    el.addEventListener('click', (e) => {
      if (longPressFired) { e.preventDefault(); e.stopPropagation(); longPressFired = false; return; }
      const { elId, dateISO } = getPayload();
      if (!elId || !dateISO) return;
      pcFocusDate = dateISO;
      const dtPicked = parseDateISO(dateISO);
      pcYear = dtPicked.getFullYear();
      pcMonth = dtPicked.getMonth();
      if (typeof appState === 'object' && appState) {
        appState.selectedElement = Number(elId);
        appState.focusedDate = dateISO;
        if (typeof saveState === 'function') saveState(false, true);
      }
      if (typeof syncControlsUI === 'function') syncControlsUI();
      const wrap = document.getElementById('pcMatrixScrollWrap');
      if (wrap) {
        wrap.querySelectorAll('.pc-borrao-chip').forEach((chipBtn) => {
          const isMatch = Number(chipBtn.dataset.elId) === Number(elId);
          chipBtn.classList.toggle('pc-chip-selected', isMatch);
          chipBtn.classList.toggle('bg-sky-500/30', isMatch);
          chipBtn.classList.toggle('text-sky-100', isMatch);
          chipBtn.classList.toggle('ring-1', isMatch);
          chipBtn.classList.toggle('ring-sky-300', isMatch);
          chipBtn.classList.toggle('border', !isMatch);
          if (isMatch) {
            chipBtn.style.backgroundColor = '';
            chipBtn.style.borderColor = '';
          } else {
            chipBtn.style.backgroundColor = chipBtn.dataset.chipBg || chipBtn.dataset.gradBg || '';
            chipBtn.style.borderColor = chipBtn.dataset.chipBorder || chipBtn.dataset.gradBorder || '';
          }
        });
      }
      openEscaladorCellNoteModal(elId, dateISO);
    });
  }

  function renderEscaladorTogglePill() {
    const host = document.getElementById('escaladorPcToggleHost');
    if (!host) return;
    if (!canUseEscaladorPcLayout() || typeof appState === 'undefined' || appState.displayMode !== 'all') {
      clearTopHeaderPcTheme();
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
          : 'bg-slate-800 text-sky-300 border-slate-700 hover:text-white'}">
        ${activePc ? '🖥️ PC Escalador' : '📱 Vista Móvel'}
      </button>`;
    document.getElementById('btnTogglePcMobileLayout')?.addEventListener('click', () => {
      savePcPref(activePc ? 'mobile' : 'pc');
      pcFocusDate = null;
      if (typeof syncControlsUI === 'function') syncControlsUI();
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
        return items.map((it) => (typeof getShiftConfig === 'function' ? getShiftConfig(it.code).code : it.code)).join('+');
      });
      rows.push([String(el.scaleNum || ''), String(el.name || '').replace(/;/g, ','), getSectorName(el).replace(/;/g, ','), certas, normDates, ...dayCells].join(';'));
    });
    return '\uFEFF' + rows.join('\r\n');
  }

  function scrollBorrãoRowToTop(dateISO, behavior = 'auto') {
    if (!dateISO) return;
    const applyScroll = () => {
      const wrap = document.getElementById('pcMatrixScrollWrap');
      if (!wrap) return;
      const thead = wrap.querySelector('thead');
      const row = wrap.querySelector(`tbody tr[data-row-date="${dateISO}"]`);
      if (!row) return;
      const headerHeight = thead ? thead.getBoundingClientRect().height : 0;
      const wrapRect = wrap.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();
      const targetTop = Math.max(0, wrap.scrollTop + (rowRect.top - wrapRect.top) - headerHeight);
      if (behavior === 'smooth' && typeof wrap.scrollTo === 'function') {
        wrap.scrollTo({ top: targetTop, behavior: 'smooth' });
      } else {
        wrap.scrollTop = targetTop;
      }
    };
    requestAnimationFrame(() => {
      applyScroll();
      setTimeout(applyScroll, 40);
    });
  }

  function renderBorrãoMatrixHTML(metrics, focusDateISO, todayISO, q) {
    const MAX_ROWS_PER_CELL = 4;
    const pcTheme = getPcThemeConfig();
    const pcIsLight = typeof isHexColorLight === 'function'
      ? isHexColorLight(pcTheme.bg)
      : Boolean((PC_THEME_PRESETS[pcTheme.preset] || {}).isLight);

    const filterPool = (rawPool, groupKey) => {
      let pool = Array.isArray(rawPool) ? rawPool : [];
      if (groupKey === 'grad') pool = pool.filter((x) => (x.roleBucket || getElementRoleBucket(x.el)) === 'graduado');
      if (groupKey === 'elem') pool = pool.filter((x) => ['elemento', 'chefe', 'adjunto'].includes(x.roleBucket || getElementRoleBucket(x.el)));
      if (pcSoloElementId !== null) pool = pool.filter((x) => Number(x.el.id) === Number(pcSoloElementId));
      if (pcActiveFilter !== 'all' && metrics.sets[pcActiveFilter]) {
        pool = pool.filter((x) => metrics.sets[pcActiveFilter].has(Number(x.el.id)));
      }
      if (q) {
        pool = pool.filter((x) => normText(`${x.el.scaleNum || ''} ${x.el.name || ''} ${x.el.usualName || ''} ${x.el.scaleName || ''} ${getSectorName(x.el)}`).includes(q));
      }
      return pool;
    };

    const orderedDates = metrics.monthDates;

    const poolsByDateAndCol = new Map();
    const colChunkCounts = new Map();

    BORRAO_GROUPS.forEach((g) => {
      g.cols.forEach((colKey) => {
        const key = `${g.key}::${colKey}`;
        let maxChunks = 1;
        orderedDates.forEach((dISO) => {
          const dayData = metrics.borraoByDate.get(dISO) || {};
          const filtered = filterPool(dayData[colKey], g.key);
          poolsByDateAndCol.set(`${dISO}::${key}`, filtered);
          const chunks = Math.max(1, Math.ceil(filtered.length / MAX_ROWS_PER_CELL));
          if (chunks > maxChunks) maxChunks = chunks;
        });
        colChunkCounts.set(key, maxChunks);
      });
    });

    const expandedCols = [];
    const groupThs = BORRAO_GROUPS.map((g, gIdx) => {
      let groupSpan = 0;
      let firstColInGroup = true;
      g.cols.forEach((colKey) => {
        const key = `${g.key}::${colKey}`;
        const chunks = colChunkCounts.get(key) || 1;
        groupSpan += chunks;
        for (let c = 0; c < chunks; c++) {
          expandedCols.push({
            groupKey: g.key,
            colKey,
            chunkIdx: c,
            chunksTotal: chunks,
            isGroupStart: firstColInGroup
          });
          firstColInGroup = false;
        }
      });
      const sepCls = gIdx >= 0 ? 'pc-borrao-group-start' : '';
      return `
        <th colspan="${groupSpan}" class="border border-slate-700 bg-slate-900 px-2 py-1.5 text-center text-[10.5px] font-extrabold uppercase tracking-wide ${sepCls} ${g.accent}">
          ${escapeHtml(g.label)}
        </th>`;
    }).join('');

    const colThs = expandedCols.map(({ colKey, chunkIdx, chunksTotal, isGroupStart }) => {
      const meta = BORRAO_COL_META[colKey] || { label: colKey, title: colKey };
      const suffix = chunksTotal > 1 ? ` +${chunkIdx + 1}` : '';
      const sepCls = isGroupStart ? 'pc-borrao-group-start' : '';
      return `
        <th title="${escapeHtml(`${meta.title}${suffix}`)}"
          class="border border-slate-700/90 bg-slate-950 px-1.5 py-1 text-center text-[10px] font-extrabold text-slate-200 min-w-[96px] ${sepCls}">
          ${escapeHtml(`${meta.label}${suffix}`)}
        </th>`;
    }).join('');

    const bodyRows = orderedDates.map((dISO) => {
      const dt = parseDateISO(dISO);
      const wdIdx = (dt.getDay() + 6) % 7;
      const dNum = dISO.slice(8, 10);
      const isWeekend = wdIdx >= 5;
      const holiday = typeof getHolidayName === 'function' ? getHolidayName(dISO) : null;
      const isToday = dISO === todayISO;
      const isFocus = dISO === focusDateISO;
      const dayCls = isFocus
        ? 'bg-sky-500 text-slate-950 ring-2 ring-inset ring-white'
        : (isToday
          ? 'bg-sky-900/90 text-sky-100'
          : (holiday
            ? 'bg-rose-950/90 text-rose-200'
            : (isWeekend ? 'bg-slate-800 text-amber-300' : 'bg-slate-900 text-slate-100')));

      const tds = expandedCols.map(({ groupKey, colKey, chunkIdx, isGroupStart }) => {
        const pool = poolsByDateAndCol.get(`${dISO}::${groupKey}::${colKey}`) || [];
        const slice = pool.slice(chunkIdx * MAX_ROWS_PER_CELL, (chunkIdx + 1) * MAX_ROWS_PER_CELL);
        const sepCls = isGroupStart ? 'pc-borrao-group-start' : '';

        const chips = slice.map((x) => {
          const isSelected = Boolean(appState && Number(appState.selectedElement) === Number(x.el.id));
          const hasAutoPres = Boolean(x.feriasPres);
          const noteGlyph = (x.noteMeta.hasEscalaDiaria || hasAutoPres) ? '📋' : ((x.noteMeta.hasRelatorioGraduado || hasAutoPres) ? '📑' : (x.noteMeta.hasAny ? '📌' : ''));
          const swapGlyph = x.isPend ? '⏳' : (x.hasSwap ? '↻' : '');
          const chipRole = x.roleBucket || getElementRoleBucket(x.el, dISO);
          const isNamedRole = groupKey === 'chefe_ala' || ['graduado', 'chefe', 'adjunto', 'chefe_ala'].includes(chipRole);
          const baseShortLbl = isNamedRole
            ? (x.el.scaleName && String(x.el.scaleName).trim()
                ? String(x.el.scaleName).trim().toUpperCase()
                : getElementUsualNameUpper(x.el))
            : (x.el.scaleNum && String(x.el.scaleNum).trim()
                ? String(x.el.scaleNum).trim()
                : '—');
          let shortLbl = (colKey === 'FOLGAS' && x.folgaTag)
            ? `${baseShortLbl} - ${x.folgaTag}`
            : ((colKey === 'DIURNO_M' || colKey === 'DIURNO_F') && x.diurnoTag)
              ? `${baseShortLbl} - ${x.diurnoTag}`
              : baseShortLbl;
          if (x.feriasPres && isServiceShiftCode(colKey)) shortLbl = `${shortLbl} Apr.Férias`;
          const gradColorIdx = groupKey === 'grad' && metrics.gradCertasColorByDateAndEl
            ? metrics.gradCertasColorByDateAndEl.get(`${dISO}|${x.el.id}`)
            : undefined;
          const gradPalette = gradColorIdx !== undefined ? GRAD_CERTAS_PALETTE[gradColorIdx] : null;
          const chipBgVal = gradPalette
            ? gradPalette.bg
            : (pcTheme.chipStyle === 'group' && PC_GROUP_TINTS[groupKey]
              ? (pcIsLight ? PC_GROUP_TINTS[groupKey].light : PC_GROUP_TINTS[groupKey].dark)
              : '');
          const chipBorderVal = gradPalette ? gradPalette.border : '';
          const chipDataAttrs =
            (gradPalette ? `data-grad-bg="${gradPalette.bg}" data-grad-border="${gradPalette.border}" ` : '') +
            (chipBgVal ? `data-chip-bg="${chipBgVal}" ` : '') +
            (chipBorderVal ? `data-chip-border="${chipBorderVal}" ` : '');
          const extraStyles = [];
          if (!isSelected) {
            if (chipBgVal) extraStyles.push(`background-color:${chipBgVal}`);
            if (chipBorderVal) extraStyles.push(`border-color:${chipBorderVal}`);
            if (pcTheme.chipStyle === 'bar' && PC_COL_BAR_COLORS[colKey]) {
              extraStyles.push(`border-left:3px solid ${PC_COL_BAR_COLORS[colKey]}`);
            }
          }
          const chipStyleAttr = extraStyles.length ? `style="${extraStyles.join(';')};"` : '';
          const escGlyph = x.isEscEdited ? '<span title="Turno alterado (avulso) pelo Escalador">✏️</span>' : '';
          return `
            <button type="button" data-el-id="${x.el.id}" data-date="${dISO}" ${chipDataAttrs}${chipStyleAttr}
              class="pc-borrao-chip w-full text-left px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center justify-between gap-1 truncate transition
              ${isSelected ? 'pc-chip-selected bg-sky-500/30 text-sky-100 ring-1 ring-sky-300' : 'border'}
              ${x.isEscEdited ? 'pc-chip-esc-edited' : ''}"
              title="${escapeHtml(formatElementShortLabel(x.el))} • ${formatDatePT(dISO)}${x.isEscEdited ? ' • ✏️ Alteração avulsa do Escalador' : ''}${x.isTempRole ? ` • Função Temporária: ${escapeHtml(TEMP_ROLE_LABELS[chipRole] || chipRole)}${x.tempRoleNote ? ` (${escapeHtml(x.tempRoleNote)})` : ''}` : ''} • Clique: Notas | Botão Dir.: Selecionar no Topo | Segure: Alterar Turno">
              <span class="truncate">${escapeHtml(shortLbl)}</span>
              <span class="shrink-0 text-[9px]">${escGlyph}${x.isTempRole ? '🔄' : ''}${swapGlyph}${noteGlyph}</span>
            </button>`;
        }).join('');

        return `
          <td class="border border-slate-800/90 p-1 align-top ${sepCls} ${isFocus ? 'bg-sky-950/25' : ''}">
            <div class="flex flex-col gap-0.5 min-h-[24px]">${chips || '<span class="text-[9px] text-slate-700 text-center">—</span>'}</div>
          </td>`;
      }).join('');

      const focusSpecialBadge = isFocus
        ? (holiday && isWeekend
          ? '<span class="ml-1 px-1 py-[1px] rounded bg-black/30 text-[8px] font-black uppercase tracking-tight">🎉 FER•FDS</span>'
          : (holiday
            ? '<span class="ml-1 px-1 py-[1px] rounded bg-black/30 text-[8px] font-black uppercase tracking-tight">🎉 FER</span>'
            : (isWeekend
              ? '<span class="ml-1 px-1 py-[1px] rounded bg-black/30 text-[8px] font-black uppercase tracking-tight">FDS</span>'
              : '')))
        : '';

      return `
        <tr data-row-date="${dISO}" data-weekend="${isWeekend ? '1' : '0'}" data-holiday="${holiday ? '1' : '0'}" data-focus="${isFocus ? '1' : '0'}" class="pc-borrao-day-row hover:bg-slate-900/50">
          <td data-focus-date="${dISO}" data-weekend="${isWeekend ? '1' : '0'}" data-holiday="${holiday ? '1' : '0'}" data-focus="${isFocus ? '1' : '0'}" class="pc-sticky-col pc-day-th cursor-pointer border border-slate-700 px-2 py-1.5 text-left whitespace-nowrap ${dayCls}" title="${holiday ? `Feriado: ${holiday} • ` : ''}${isWeekend ? 'Fim-de-semana • ' : ''}Clique para posicionar na 1.ª linha">
            <div class="text-[11px] font-black leading-tight flex items-center justify-between gap-1">
              <span>${dNum} • ${WEEKDAY_SHORT[wdIdx]}</span>
              ${focusSpecialBadge}
            </div>
            ${holiday ? `<div class="text-[8.5px] font-bold truncate max-w-[96px] opacity-90">${escapeHtml(holiday)}</div>` : ''}
          </td>
          ${tds}
        </tr>`;
    }).join('');

    return `
      <div id="pcMatrixScrollWrap" class="bg-slate-950 border border-slate-700 rounded-2xl overflow-auto max-h-[64vh] shadow-xl">
        <table class="pc-matrix-table border-collapse w-full">
          <thead>
            <tr class="pc-borrao-head-row1">
              <th rowspan="2" class="pc-sticky-corner border border-slate-700 bg-slate-900 px-2.5 py-2 text-left text-[11px] font-extrabold text-white min-w-[104px]">Dia / Mês</th>
              ${groupThs}
            </tr>
            <tr class="pc-borrao-head-row2">${colThs}</tr>
          </thead>
          <tbody>${bodyRows}</tbody>
        </table>
        <div class="h-[52vh] pointer-events-none" aria-hidden="true"></div>
      </div>`;
  }

  function renderEscaladorPcDashboard() {
    const container = document.getElementById('escaladorPcView');
    if (!container) return;
    applyPcThemeToContainer(container);

    if (typeof syncControlsUI === 'function') syncControlsUI();
    fetchEscalaEpProfilesIfNeeded();

    if (!pcFocusDate) {
      const seed = (appState && appState.focusedDate && /^\d{4}-\d{2}-\d{2}$/.test(appState.focusedDate)) ? appState.focusedDate : formatDateISO(new Date());
      pcFocusDate = seed;
      const dtSeed = parseDateISO(seed);
      pcYear = dtSeed.getFullYear();
      pcMonth = dtSeed.getMonth();
    }

    if (!pcInitializedForSession) {
      const todayISO = formatDateISO(new Date());
      const dtToday = parseDateISO(todayISO);
      pcYear = dtToday.getFullYear();
      pcMonth = dtToday.getMonth();
      pcFocusDate = todayISO;
      pcInitializedForSession = true;
    }

    const monthDates = getMonthDates(pcYear, pcMonth);
    if (!monthDates.includes(pcFocusDate)) pcFocusDate = monthDates[0];

    const metrics = computeEscaladorMetrics(pcYear, pcMonth, pcFocusDate);
    const todayISO = formatDateISO(new Date());
    const q = normText(pcSearchQuery);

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
      { key: 'sem_escala', title: 'Sem Escala', count: metrics.sets.sem_escala.size, cls: 'border-rose-500 bg-rose-950/50 text-rose-200' },
      { key: 'alterados_esc', title: 'Alt. Escalador', count: metrics.sets.alterados_esc.size, cls: 'border-amber-400 bg-amber-950/40 text-amber-200' }
    ];

    const cardsHtml = cards.map((c) => `
      <button type="button" data-pc-filter="${c.key}"
        class="pc-filter-card px-2 py-1 rounded-lg border text-left transition bg-slate-900/90 hover:bg-slate-800 ${c.cls} ${pcActiveFilter === c.key ? 'ring-2 ring-sky-400 bg-slate-800' : ''}">
        <div class="text-[9px] font-bold uppercase tracking-tight opacity-90 truncate leading-tight">${c.title}</div>
        <div class="text-xs font-extrabold leading-tight mt-0.5">${c.count}</div>
      </button>`).join('');

    const sectorRowsHtml = Array.from(metrics.sectorTotals.entries()).map(([secName, s]) => `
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
      </tr>`).join('');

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
        </tr>`;
    }).join('') : '';

    const soloElObj = pcSoloElementId !== null && typeof getElementById === 'function' ? getElementById(pcSoloElementId) : null;

    container.innerHTML = `
      <div class="p-2 space-y-1.5 max-w-[1920px] mx-auto pb-10">
        <div class="bg-slate-900 border border-slate-700 rounded-2xl px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" id="btnPcPrevMonth" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-white">◀</button>
            <span class="text-xs sm:text-sm font-extrabold text-white min-w-[116px] text-center whitespace-nowrap">${MONTH_NAMES[pcMonth]} ${pcYear}</span>
            <button type="button" id="btnPcNextMonth" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-white">▶</button>
            <span class="text-[11px] text-slate-300 whitespace-nowrap ml-0.5">Dia em foco: <strong class="text-sky-300">${formatDatePT(pcFocusDate)}</strong></span>
            <button type="button" data-pc-filter="por_validar" id="btnPcTopPorValidar"
              class="pc-filter-card ml-1 px-2.5 py-1 rounded-lg border text-xs font-extrabold transition whitespace-nowrap flex items-center gap-1 ${metrics.sets.por_validar.size > 0 ? 'border-amber-400 bg-amber-500/25 text-amber-200' : 'border-slate-700 bg-slate-800 text-slate-300'} ${pcActiveFilter === 'por_validar' ? 'ring-2 ring-sky-400' : ''}">
              <span>⏳ Por Validar</span>
              <span class="pc-por-validar-count px-1.5 py-0.5 rounded-full text-[10px] font-black ${metrics.sets.por_validar.size > 0 ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 text-white'}">${metrics.sets.por_validar.size}</span>
            </button>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <div class="relative inline-flex items-center">
              <input id="pcEscaladorSearch" type="text" value="${escapeHtml(pcSearchQuery)}" placeholder="🔎 Procurar nome, nr. escala ou sector..."
                class="bg-slate-950 border border-slate-700 rounded-xl pl-2.5 pr-7 py-1 text-xs text-white w-48 xl:w-56 focus:outline-none focus:border-sky-400" />
              <button type="button" id="btnPcClearSearch" class="${String(pcSearchQuery || '').trim() ? '' : 'hidden '}absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center text-[11px] font-black">✕</button>
            </div>
            <button type="button" id="btnPcTempRoles" class="px-2.5 py-1 rounded-xl border border-violet-500/60 bg-violet-950/50 hover:bg-violet-900/60 text-violet-200 text-xs font-bold transition whitespace-nowrap flex items-center gap-1" title="Registar substituições temporárias de função (ex.: férias de Graduados) preservando o histórico">
              <span>🔄 Função Temp.</span>
              ${ensureRoleOverridesStore().length > 0 ? `<span class="px-1.5 rounded-full bg-violet-400 text-slate-950 text-[10px] font-black">${ensureRoleOverridesStore().length}</span>` : ''}
            </button>
            <button type="button" id="btnPcAppearance" class="px-2.5 py-1 rounded-xl border border-pink-500/60 bg-pink-950/40 hover:bg-pink-900/50 text-pink-200 text-xs font-bold transition whitespace-nowrap" title="Personalizar tema, cores e densidade do PC Escalador">
              🎨 Aparência
            </button>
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
            <span>Filtro ativo: <strong class="text-sky-300">${soloElObj ? `Apenas: ${escapeHtml(formatElementShortLabel(soloElObj))}` : (FILTER_LABELS[pcActiveFilter] || pcActiveFilter)}</strong></span>
            ${soloElObj ? `<button type="button" id="btnPcClearSoloEl" class="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10.5px] font-bold">✕ Mostrar todos</button>` : ''}

          </div>
          <span>Clique: Notas (Nível 1a) &amp; Trocas • Botão Dir.: Selecionar no Topo • Segure: Alterar turno</span>
        </div>

        ${renderBorrãoMatrixHTML(metrics, pcFocusDate, todayISO, q)}

        <div class="bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden">
          <div class="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-sky-300">Totais por Sector — Dia ${formatDatePT(pcFocusDate)}</h3>
            <span class="text-[11px] text-slate-400">${metrics.sectorTotals.size} sector(es)/categoria(s)</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-950 text-slate-400 text-[10.5px] uppercase">
                <tr>
                  <th class="px-2.5 py-1.5">Sector / Categoria</th><th class="px-2 py-1.5 text-center">Total</th>
                  <th class="px-2 py-1.5 text-center">T0</th><th class="px-2 py-1.5 text-center">T1</th>
                  <th class="px-2 py-1.5 text-center">T2</th><th class="px-2 py-1.5 text-center">T3</th>
                  <th class="px-2 py-1.5 text-center">Diurno</th><th class="px-2 py-1.5 text-center">Folga (O)</th>
                  <th class="px-2 py-1.5 text-center">Férias (F)</th><th class="px-2 py-1.5 text-center">Ausência (A)</th>
                  <th class="px-2 py-1.5 text-center">Sem Escala</th>
                </tr>
              </thead>
              <tbody>${sectorRowsHtml}</tbody>
            </table>
          </div>
        </div>

        ${pcShowStats ? `
        <div class="bg-slate-900 border border-indigo-500/40 rounded-2xl overflow-hidden">
          <div class="px-3 py-2 border-b border-slate-800"><h3 class="text-xs font-extrabold uppercase tracking-wider text-indigo-300">Estatística Mensal por Elemento — ${MONTH_NAMES[pcMonth]} ${pcYear}</h3></div>
          <div class="overflow-x-auto max-h-[360px]">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-950 text-slate-400 text-[10.5px] uppercase sticky top-0">
                <tr><th class="px-2.5 py-1.5">Elemento</th><th class="px-2 py-1.5">Sector</th><th class="px-2 py-1.5 text-center">T0</th><th class="px-2 py-1.5 text-center">T1</th><th class="px-2 py-1.5 text-center">T2</th><th class="px-2 py-1.5 text-center">T3</th><th class="px-2 py-1.5 text-center">Diurno</th><th class="px-2 py-1.5 text-center">Folga</th><th class="px-2 py-1.5 text-center">Férias</th><th class="px-2 py-1.5 text-center">Ausência</th><th class="px-2 py-1.5 text-center">Dias c/ Troca</th></tr>
              </thead>
              <tbody>${statsRowsHtml}</tbody>
            </table>
          </div>
        </div>` : ''}
      </div>`;

    const shiftMonth = (delta) => {
      const d = new Date(pcYear, pcMonth + delta, 1);
      pcYear = d.getFullYear();
      pcMonth = d.getMonth();
      pcFocusDate = `${pcYear}-${String(pcMonth + 1).padStart(2, '0')}-01`;
      if (appState) { appState.focusedDate = pcFocusDate; if (typeof saveState === 'function') saveState(false, true); }
      renderEscaladorPcDashboard();
    };
    document.getElementById('btnPcPrevMonth')?.addEventListener('click', () => shiftMonth(-1));
    document.getElementById('btnPcNextMonth')?.addEventListener('click', () => shiftMonth(1));
    document.getElementById('btnPcClearSearch')?.addEventListener('click', () => { pcSoloElementId = null; pcSearchQuery = ''; renderEscaladorPcDashboard(); document.getElementById('pcEscaladorSearch')?.focus(); });
    document.getElementById('pcEscaladorSearch')?.addEventListener('input', (e) => {
      pcSoloElementId = null;
      pcSearchQuery = e.target.value || '';
      const qNorm = normText(pcSearchQuery);
      if (qNorm && typeof appState === 'object' && appState) {
        const matches = metrics.elements.filter((el) =>
          normText(`${el.scaleNum || ''} ${el.name || ''} ${el.usualName || ''} ${el.scaleName || ''} ${getSectorName(el)}`).includes(qNorm)
        );
        let identifiedEl = null;
        if (matches.length === 1) {
          identifiedEl = matches[0];
        } else if (matches.length > 1 && /^\d+$/.test(qNorm)) {
          identifiedEl = matches.find((el) => normText(el.scaleNum || '') === qNorm) || null;
        }
        if (identifiedEl && Number(appState.selectedElement) !== Number(identifiedEl.id)) {
          appState.selectedElement = Number(identifiedEl.id);
          if (typeof saveState === 'function') saveState(false, true);
          if (typeof syncControlsUI === 'function') syncControlsUI();
        }
      }
      renderEscaladorPcDashboard();
      const inp = document.getElementById('pcEscaladorSearch');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    document.getElementById('btnPcTempRoles')?.addEventListener('click', openTempRoleModal);
    document.getElementById('btnPcAppearance')?.addEventListener('click', openPcAppearanceModal);
    document.getElementById('btnPcToggleStats')?.addEventListener('click', () => { pcShowStats = !pcShowStats; renderEscaladorPcDashboard(); });
    document.getElementById('btnPcExportCsv')?.addEventListener('click', () => {
      const blob = new Blob([buildMonthCsv(metrics)], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `escalador_turnos_ep_${pcYear}_${String(pcMonth + 1).padStart(2, '0')}.csv`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
      if (typeof showToast === 'function') showToast('CSV mensal exportado com sucesso!');
    });
    container.querySelectorAll('.pc-filter-card').forEach((btn) => btn.addEventListener('click', () => {
      pcSoloElementId = null;
      const picked = btn.dataset.pcFilter || 'all';
      pcActiveFilter = (picked === 'por_validar' && pcActiveFilter === 'por_validar') ? 'all' : picked;
      renderEscaladorPcDashboard();
    }));
    document.getElementById('btnPcClearSoloEl')?.addEventListener('click', () => { pcSoloElementId = null; renderEscaladorPcDashboard(); });

    container.querySelectorAll('.pc-day-th').forEach((th) => th.addEventListener('click', () => {
      const picked = th.dataset.focusDate;
      pcFocusDate = picked;
      if (appState && pcFocusDate) { appState.focusedDate = pcFocusDate; if (typeof saveState === 'function') saveState(false, true); }
      renderEscaladorPcDashboard();
    }));

    container.querySelectorAll('.pc-borrao-chip').forEach((chip) => {
      bindCellGestures(chip, () => ({ elId: Number(chip.dataset.elId), dateISO: chip.dataset.date }));
      chip.addEventListener('dblclick', (e) => {
        e.preventDefault(); e.stopPropagation();
        const id = Number(chip.dataset.elId);
        pcSoloElementId = (Number(pcSoloElementId) === id) ? null : id;
        renderEscaladorPcDashboard();
      });
    });

    requestAnimationFrame(() => {
      const outer = document.getElementById('calendarScrollContainer');
      if (outer) outer.scrollTop = 0;
    });
    if (pcFocusDate) {
      scrollBorrãoRowToTop(pcFocusDate, 'auto');
    }
    {
      const mWrap = document.getElementById('pcMatrixScrollWrap');
      if (mWrap) {
        let borraoScrollTimer = null;
        mWrap.addEventListener('scroll', () => {
          clearTimeout(borraoScrollTimer);
          borraoScrollTimer = setTimeout(() => {
            const thead = mWrap.querySelector('thead');
            const headerBottom = thead ? thead.getBoundingClientRect().bottom : mWrap.getBoundingClientRect().top;
            const rows = mWrap.querySelectorAll('tbody tr[data-row-date]');
            for (const r of rows) {
              const rect = r.getBoundingClientRect();
              if (rect.bottom > headerBottom + 4) {
                const topDate = r.dataset.rowDate;
                if (topDate && topDate !== pcFocusDate) {
                  pcFocusDate = topDate;
                  if (typeof appState === 'object' && appState) {
                    appState.focusedDate = topDate;
                  }
                }
                break;
              }
            }
          }, 120);
        });
      }
    }
  }

  /* ==================== MODAL FUNÇÃO TEMPORÁRIA (SUBSTITUIÇÕES POR DATAS) ==================== */

  function ensureTempRoleModalDOM() {
    let modal = document.getElementById('pcTempRoleModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'pcTempRoleModal';
    modal.className = 'fixed inset-0 bg-black/75 z-[69] hidden flex items-end sm:items-center justify-center p-0 sm:p-4';
    modal.innerHTML = `
      <div class="bg-slate-900 border border-violet-500/50 w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl">
        <div class="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div class="min-w-0">
            <h3 class="font-extrabold text-sm sm:text-base text-white">🔄 Função Temporária (Substituições)</h3>
            <p class="text-[11px] text-violet-300 font-semibold">Define funções por período sem apagar o histórico passado</p>
          </div>
          <button id="btnCloseTempRoleModal" type="button" class="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white shrink-0">✕</button>
        </div>
        <div id="pcTempRoleModalBody" class="p-4 overflow-y-auto space-y-3.5 text-xs sm:text-sm"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
      if (e.target && e.target.id === 'pcTempRoleModal') closeTempRoleModal();
    });
    modal.querySelector('#btnCloseTempRoleModal')?.addEventListener('click', closeTempRoleModal);
    return modal;
  }

  function closeTempRoleModal() {
    document.getElementById('pcTempRoleModal')?.classList.add('hidden');
  }

  function openTempRoleModal(editingOverrideId = null) {
    const modal = ensureTempRoleModalDOM();
    const body = document.getElementById('pcTempRoleModalBody');
    if (!modal || !body) return;

    const ordered = getOrderedAllElements();
    const storeAll = ensureRoleOverridesStore();
    const editingObj = editingOverrideId !== null
      ? (storeAll.find((r) => Number(r.id) === Number(editingOverrideId)) || null)
      : null;
    const isEditing = Boolean(editingObj);

    const overrides = [...storeAll].sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));

    const selectedElId = isEditing ? Number(editingObj.elementId) : 0;
    const selectedRole = isEditing ? String(editingObj.role || '') : '';
    const selectedStart = isEditing ? String(editingObj.startDate || '') : '';
    const selectedEnd = isEditing ? String(editingObj.endDate || '') : '';
    const selectedNote = isEditing ? String(editingObj.note || '') : '';

    const buildElOptionsHtml = (list, currentId) => {
      const placeholder = `<option value="" ${!currentId ? 'selected' : ''}>-- Selecione o Elemento (${list.length}) --</option>`;
      return placeholder + list.map((el) =>
        `<option value="${el.id}" ${Number(el.id) === Number(currentId) ? 'selected' : ''}>${escapeHtml(formatElementShortLabel(el))}</option>`
      ).join('');
    };

    const elOptions = buildElOptionsHtml(ordered, selectedElId);

    const roleOptions =
      `<option value="" ${!selectedRole ? 'selected' : ''}>-- Selecione a Função --</option>` +
      Object.entries(TEMP_ROLE_LABELS).map(([k, lbl]) =>
        `<option value="${k}" ${k === selectedRole ? 'selected' : ''}>${escapeHtml(lbl)}</option>`
      ).join('');

    const listHtml = overrides.length === 0
      ? `<p class="text-xs text-slate-400 bg-slate-800/50 border border-slate-700/70 rounded-xl p-3 text-center">Nenhuma função temporária registada.</p>`
      : overrides.map((ov) => {
          const elObj = typeof getElementById === 'function' ? getElementById(ov.elementId) : null;
          const elLbl = elObj ? formatElementShortLabel(elObj) : `Elemento #${ov.elementId}`;
          const roleLbl = TEMP_ROLE_LABELS[ov.role] || ov.role;
          const isBeingEdited = isEditing && Number(ov.id) === Number(editingObj.id);
          return `
            <div class="bg-slate-800/80 border ${isBeingEdited ? 'border-amber-400/80 ring-1 ring-amber-400/40' : 'border-slate-700'} rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs">
              <div class="min-w-0">
                <div class="font-bold text-white truncate">${escapeHtml(elLbl)}${isBeingEdited ? ' <span class="text-[10px] text-amber-300 font-extrabold">(A editar)</span>' : ''}</div>
                <div class="text-[11px] text-violet-300 font-semibold">${escapeHtml(roleLbl)} • ${formatDatePT(ov.startDate)} a ${formatDatePT(ov.endDate)}</div>
                ${ov.note ? `<div class="text-[10.5px] text-slate-300 truncate mt-0.5">${escapeHtml(ov.note)}</div>` : ''}
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-ov-id="${ov.id}" title="Editar função temporária" class="btn-edit-temp-role px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-amber-200 font-bold">✏️ Editar</button>
                <button type="button" data-ov-id="${ov.id}" title="Apagar função temporária" class="btn-del-temp-role px-2.5 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-300 font-bold">✕</button>
              </div>
            </div>
          `;
        }).join('');

    body.innerHTML = `
      <div class="bg-slate-800/80 border ${isEditing ? 'border-amber-400/60' : 'border-violet-500/40'} rounded-2xl p-3 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div class="text-[11px] font-bold uppercase tracking-wider ${isEditing ? 'text-amber-300' : 'text-violet-300'}">
            ${isEditing ? '✏️ Editar Substituição de Função' : 'Nova Substituição de Função'}
          </div>
          ${isEditing ? `<button id="btnCancelEditTempRole" type="button" class="text-[11px] font-bold text-slate-300 hover:text-white underline">Cancelar edição</button>` : ''}
        </div>

        <div class="relative">
          <input id="tempRoleElSearch" type="text" autocomplete="off" data-lpignore="true" data-form-type="other"
            placeholder="🔎 Pesquisar elemento por nome ou nr. escala..."
            class="w-full bg-slate-950 border border-slate-700 rounded-xl pl-3 pr-8 py-1.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400" />
          <button id="btnClearTempRoleElSearch" type="button" title="Limpar pesquisa"
            class="hidden absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs font-bold px-1">✕</button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label for="tempRoleElSelect" class="block text-[11px] font-semibold text-slate-300 mb-1">Elemento *</label>
            <select id="tempRoleElSelect" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white font-semibold">${elOptions}</select>
          </div>
          <div>
            <label for="tempRoleSelect" class="block text-[11px] font-semibold text-slate-300 mb-1">Função Temporária *</label>
            <select id="tempRoleSelect" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white font-semibold">${roleOptions}</select>
          </div>
          <div>
            <label for="tempRoleStartDate" class="block text-[11px] font-semibold text-slate-300 mb-1">Data Início *</label>
            <input id="tempRoleStartDate" type="date" value="${escapeHtml(selectedStart)}" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white" />
          </div>
          <div>
            <label for="tempRoleEndDate" class="block text-[11px] font-semibold text-slate-300 mb-1">Data Fim *</label>
            <input id="tempRoleEndDate" type="date" value="${escapeHtml(selectedEnd)}" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white" />
          </div>
        </div>
        <div>
          <label for="tempRoleNoteInput" class="block text-[11px] font-semibold text-slate-300 mb-1">Observação (opcional)</label>
          <input id="tempRoleNoteInput" type="text" value="${escapeHtml(selectedNote)}" placeholder="Ex.: Substituição de férias do Graduado..." class="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white" />
        </div>
        <button id="btnSaveTempRole" type="button" class="w-full py-2.5 rounded-xl ${isEditing ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-violet-600 hover:bg-violet-500 text-white'} font-extrabold text-xs transition shadow">
          ${isEditing ? '💾 Guardar Alterações' : '💾 Guardar Função Temporária'}
        </button>
      </div>

      <div class="space-y-2">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Funções Temporárias Registadas (${overrides.length})</div>
        <div class="space-y-1.5">${listHtml}</div>
      </div>
    `;

    const elSearchInp = body.querySelector('#tempRoleElSearch');
    const clearSearchBtn = body.querySelector('#btnClearTempRoleElSearch');
    const elSelectEl = body.querySelector('#tempRoleElSelect');

    const applyElSearch = () => {
      if (!elSearchInp || !elSelectEl) return;
      const q = normText(elSearchInp.value || '');
      if (clearSearchBtn) clearSearchBtn.classList.toggle('hidden', !q);
      const prevVal = Number(elSelectEl.value || 0);
      const filtered = q
        ? ordered.filter((el) => normText(`${el.scaleNum || ''} ${el.name || ''} ${el.usualName || ''} ${el.scaleName || ''} ${el.srh || ''}`).includes(q))
        : ordered;
      const keepId = filtered.some((el) => Number(el.id) === prevVal)
        ? prevVal
        : (q && filtered.length === 1 ? Number(filtered[0].id) : 0);
      elSelectEl.innerHTML = buildElOptionsHtml(filtered, keepId);
    };

    elSearchInp?.addEventListener('input', applyElSearch);
    clearSearchBtn?.addEventListener('click', () => {
      if (!elSearchInp) return;
      elSearchInp.value = '';
      applyElSearch();
      elSearchInp.focus();
    });

    body.querySelector('#btnCancelEditTempRole')?.addEventListener('click', () => {
      openTempRoleModal(null);
    });

    body.querySelector('#btnSaveTempRole')?.addEventListener('click', () => {
      const elementId = Number(body.querySelector('#tempRoleElSelect')?.value || 0);
      const role = String(body.querySelector('#tempRoleSelect')?.value || '').trim();
      const startDate = String(body.querySelector('#tempRoleStartDate')?.value || '').trim();
      const endDate = String(body.querySelector('#tempRoleEndDate')?.value || '').trim();
      const note = String(body.querySelector('#tempRoleNoteInput')?.value || '').trim();

      if (!elementId || !role || !startDate || !endDate) {
        if (typeof showToast === 'function') showToast('Preencha o Elemento, a Função e as Datas.');
        return;
      }
      if (endDate < startDate) {
        if (typeof showToast === 'function') showToast('A Data Fim deve ser igual ou posterior à Data Início.');
        return;
      }

      const store = ensureRoleOverridesStore();
      if (isEditing && editingObj) {
        const idx = store.findIndex((r) => Number(r.id) === Number(editingObj.id));
        if (idx !== -1) {
          store[idx] = {
            ...store[idx],
            elementId,
            role,
            startDate,
            endDate,
            note
          };
        }
      } else {
        store.push({
          id: Date.now() + Math.floor(Math.random() * 1000),
          elementId,
          role,
          startDate,
          endDate,
          note
        });
      }

      if (typeof saveState === 'function') saveState();
      if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
      renderEscaladorPcDashboard();
      openTempRoleModal(null);
      if (typeof showToast === 'function') {
        showToast(isEditing
          ? 'Função temporária atualizada e sincronizada com a Base!'
          : 'Função temporária guardada e sincronizada com a Base!');
      }
    });

    body.querySelectorAll('.btn-edit-temp-role').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.ovId);
        openTempRoleModal(id);
        body.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    body.querySelectorAll('.btn-del-temp-role').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.ovId);
        const targetOv = ensureRoleOverridesStore().find((r) => Number(r.id) === id);
        if (!targetOv) return;

        const elObj = typeof getElementById === 'function' ? getElementById(targetOv.elementId) : null;
        const elLbl = elObj ? formatElementShortLabel(elObj) : `Elemento #${targetOv.elementId}`;
        const roleLbl = TEMP_ROLE_LABELS[targetOv.role] || targetOv.role;
        const confirmMsg =
          `Tem a certeza que pretende apagar esta Função Temporária?

` +
          `• Elemento: ${elLbl}
` +
          `• Função: ${roleLbl}
` +
          `• Período: ${formatDatePT(targetOv.startDate)} a ${formatDatePT(targetOv.endDate)}`;

        const performDelete = () => {
          appState.roleOverrides = ensureRoleOverridesStore().filter((r) => Number(r.id) !== id);
          if (typeof saveState === 'function') saveState();
          if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
          renderEscaladorPcDashboard();
          openTempRoleModal(isEditing && Number(editingObj.id) === id ? null : (isEditing ? editingObj.id : null));
          if (typeof showToast === 'function') showToast('Função temporária removida.');
        };

        if (typeof openConfirmDialog === 'function') {
          openConfirmDialog('Apagar Função Temporária', confirmMsg, performDelete);
        } else if (window.confirm(confirmMsg)) {
          performDelete();
        }
      });
    });

    modal.classList.remove('hidden');
  }

  /* ==================== MODAL DE APARÊNCIA (PC ESCALADOR) ==================== */

  function ensurePcAppearanceModalDOM() {
    let modal = document.getElementById('pcAppearanceModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'pcAppearanceModal';
    modal.className = 'fixed inset-0 bg-black/60 z-[72] hidden flex items-end sm:items-center justify-end p-0 sm:p-4';
    modal.innerHTML = `
      <div class="bg-slate-900 border border-slate-700 w-full max-w-md rounded-t-3xl sm:rounded-3xl max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl">
        <div class="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h3 class="font-extrabold text-sm sm:text-base text-white">🎨 Aparência do PC Escalador</h3>
            <p class="text-[11px] text-slate-400">Independente do modo Individual • alterações em tempo real</p>
          </div>
          <button id="btnClosePcAppearance" type="button" class="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white">✕</button>
        </div>
        <div id="pcAppearanceBody" class="p-4 overflow-y-auto space-y-4 text-xs"></div>
        <div class="px-4 py-3 border-t border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60 shrink-0">
          <button id="btnResetPcAppearance" type="button" class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs">Repor Padrão</button>
          <button id="btnDonePcAppearance" type="button" class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-extrabold text-xs shadow">Concluir</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const closeFn = () => modal.classList.add('hidden');
    modal.addEventListener('click', (e) => { if (e.target === modal) closeFn(); });
    modal.querySelector('#btnClosePcAppearance')?.addEventListener('click', closeFn);
    modal.querySelector('#btnDonePcAppearance')?.addEventListener('click', closeFn);
    modal.querySelector('#btnResetPcAppearance')?.addEventListener('click', () => {
      savePcThemeConfig(getDefaultPcTheme());
      renderEscaladorPcDashboard();
      openPcAppearanceModal();
      if (typeof showToast === 'function') showToast('Aparência do PC Escalador reposta para o padrão.');
    });
    return modal;
  }

  function openPcAppearanceModal() {
    const modal = ensurePcAppearanceModalDOM();
    const body = document.getElementById('pcAppearanceBody');
    if (!modal || !body) return;
    const cur = getPcThemeConfig();

    const presetsHtml = Object.entries(PC_THEME_PRESETS).map(([key, p]) => {
      const active = cur.preset === key;
      return `
        <button type="button" data-preset="${key}"
          class="btn-pc-preset w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${active ? 'border-sky-400 ring-2 ring-sky-400/40 bg-slate-800' : 'border-slate-700 bg-slate-950/70 hover:bg-slate-800/80'}">
          <div class="min-w-0">
            <div class="font-extrabold text-white text-xs">${escapeHtml(p.name)}</div>
            <div class="text-[10.5px] text-slate-400 truncate">${escapeHtml(p.desc)}</div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <span class="w-4 h-4 rounded-full border border-slate-500" style="background:${p.bg};"></span>
            <span class="w-4 h-4 rounded-full border border-slate-500" style="background:${p.headerBg};"></span>
            <span class="w-4 h-4 rounded-full border border-slate-500" style="background:${p.focusBg};"></span>
          </div>
        </button>`;
    }).join('');

    const chipStyles = [
      { key: 'neutral', label: 'Minimalista', desc: 'Fundo neutro' },
      { key: 'bar', label: 'Barra Turno', desc: 'Risca colorida' },
      { key: 'group', label: 'Por Grupo', desc: 'Fundo suave' }
    ];
    const densities = [
      { key: 'compact', label: 'Compacto' },
      { key: 'normal', label: 'Normal' },
      { key: 'comfortable', label: 'Confortável' }
    ];
    const vSepWidths = [
      { key: 'thin', label: 'Linha Fina', desc: '2 px' },
      { key: 'medium', label: 'Linha Média', desc: '3 px' },
      { key: 'thick', label: 'Linha Grossa', desc: '5 px' }
    ];
    const hSepWidths = [
      { key: 'thin', label: 'Linha Fina', desc: '1 px' },
      { key: 'medium', label: 'Linha Média', desc: '2 px' },
      { key: 'thick', label: 'Linha Grossa', desc: '4 px' }
    ];

    body.innerHTML = `
      <div class="space-y-2">
        <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-sky-300">1. Temas Prontos (1 clique)</div>
        <div class="space-y-1.5">${presetsHtml}</div>
      </div>

      <div class="space-y-2 pt-2 border-t border-slate-800">
        <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-300">2. Cores Livres da Grelha</div>
        <div class="grid grid-cols-2 gap-2">
          <label class="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <span class="text-slate-200 font-semibold">Fundo Geral</span>
            <input type="color" id="pcColorBg" value="${cur.bg}" class="w-7 h-7 rounded bg-transparent border border-slate-600 cursor-pointer" />
          </label>
          <label class="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <span class="text-slate-200 font-semibold">Cabeçalhos</span>
            <input type="color" id="pcColorHeader" value="${cur.headerBg}" class="w-7 h-7 rounded bg-transparent border border-slate-600 cursor-pointer" />
          </label>
          <label class="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <span class="text-slate-200 font-semibold">Fim de Semana</span>
            <input type="color" id="pcColorWeekend" value="${cur.weekendBg}" class="w-7 h-7 rounded bg-transparent border border-slate-600 cursor-pointer" />
          </label>
          <label class="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <span class="text-slate-200 font-semibold">Dia em Foco</span>
            <input type="color" id="pcColorFocus" value="${cur.focusBg}" class="w-7 h-7 rounded bg-transparent border border-slate-600 cursor-pointer" />
          </label>
          <label class="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <span class="text-slate-200 font-semibold">Cabeçalho Superior</span>
            <input type="color" id="pcColorTopHeader" value="${cur.topHeaderBg || PC_THEME_PRESETS.noite_tatica.topHeaderBg}" class="w-7 h-7 rounded bg-transparent border border-slate-600 cursor-pointer" />
          </label>
          <label class="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <span class="text-slate-200 font-semibold">Cor das Letras</span>
            <input type="color" id="pcColorText" value="${cur.textColor || (PC_THEME_PRESETS[cur.preset] ? PC_THEME_PRESETS[cur.preset].text : '#f8fafc')}" class="w-7 h-7 rounded bg-transparent border border-slate-600 cursor-pointer" />
          </label>
          <label class="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <span class="text-slate-200 font-semibold">Feriados (Cabeçalho)</span>
            <input type="color" id="pcColorHolidayHeader" value="${cur.holidayHeaderBg || (PC_THEME_PRESETS[cur.preset] ? PC_THEME_PRESETS[cur.preset].holidayHeaderBg : '#881337')}" class="w-7 h-7 rounded bg-transparent border border-slate-600 cursor-pointer" />
          </label>
          <label class="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <span class="text-slate-200 font-semibold">Fins-de-semana (Cab.)</span>
            <input type="color" id="pcColorWeekendHeader" value="${cur.weekendHeaderBg || (PC_THEME_PRESETS[cur.preset] ? PC_THEME_PRESETS[cur.preset].weekendHeaderBg : '#334155')}" class="w-7 h-7 rounded bg-transparent border border-slate-600 cursor-pointer" />
          </label>
          <label class="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <span class="text-slate-200 font-semibold">Separador Vertical</span>
            <input type="color" id="pcColorVSep" value="${cur.vSepColor || (PC_THEME_PRESETS[cur.preset] ? PC_THEME_PRESETS[cur.preset].groupSep : '#94a3b8')}" class="w-7 h-7 rounded bg-transparent border border-slate-600 cursor-pointer" />
          </label>
          <label class="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <span class="text-slate-200 font-semibold">Separador Horizontal</span>
            <input type="color" id="pcColorHSep" value="${cur.hSepColor || (PC_THEME_PRESETS[cur.preset] ? PC_THEME_PRESETS[cur.preset].groupSep : '#94a3b8')}" class="w-7 h-7 rounded bg-transparent border border-slate-600 cursor-pointer" />
          </label>
        </div>
      </div>

      <div class="space-y-2 pt-2 border-t border-slate-800">
        <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-300">3. Estilo dos Chips (Borrão)</div>
        <div class="grid grid-cols-3 gap-1.5">
          ${chipStyles.map((s) => `
            <button type="button" data-chip-style="${s.key}"
              class="btn-pc-chip-style p-2 rounded-xl border text-center transition ${cur.chipStyle === s.key ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200' : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'}">
              <div class="font-extrabold text-[11px]">${s.label}</div>
              <div class="text-[9.5px] opacity-80">${s.desc}</div>
            </button>`).join('')}
        </div>
      </div>

      <div class="space-y-2 pt-2 border-t border-slate-800">
        <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-violet-300">4. Densidade da Grelha</div>
        <div class="grid grid-cols-3 gap-1.5">
          ${densities.map((d) => `
            <button type="button" data-density="${d.key}"
              class="btn-pc-density py-2 px-2 rounded-xl border font-extrabold text-[11px] transition ${cur.density === d.key ? 'border-violet-400 bg-violet-500/20 text-violet-200' : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'}">
              ${d.label}
            </button>`).join('')}
        </div>
      </div>

      <div class="space-y-2 pt-2 border-t border-slate-800">
        <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-cyan-300">5. Separador Vertical (Grupos)</div>
        <div class="grid grid-cols-3 gap-1.5">
          ${vSepWidths.map((w) => `
            <button type="button" data-vsep-width="${w.key}"
              class="btn-pc-vsep-width p-2 rounded-xl border text-center transition ${(cur.vSepWidth || 'medium') === w.key ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200' : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'}">
              <div class="font-extrabold text-[11px]">${w.label}</div>
              <div class="text-[9.5px] opacity-80">${w.desc}</div>
            </button>`).join('')}
        </div>
      </div>

      <div class="space-y-2 pt-2 border-t border-slate-800">
        <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-teal-300">6. Separador Horizontal (Dias)</div>
        <div class="grid grid-cols-3 gap-1.5">
          ${hSepWidths.map((w) => `
            <button type="button" data-hsep-width="${w.key}"
              class="btn-pc-hsep-width p-2 rounded-xl border text-center transition ${(cur.hSepWidth || 'thin') === w.key ? 'border-teal-400 bg-teal-500/20 text-teal-200' : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'}">
              <div class="font-extrabold text-[11px]">${w.label}</div>
              <div class="text-[9.5px] opacity-80">${w.desc}</div>
            </button>`).join('')}
        </div>
      </div>
    `;

    const applyAndRefresh = (patch) => {
      const updated = { ...getPcThemeConfig(), ...patch };
      savePcThemeConfig(updated);
      renderEscaladorPcDashboard();
    };

    body.querySelectorAll('.btn-pc-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        const p = PC_THEME_PRESETS[key];
        if (!p) return;
        applyAndRefresh({ preset: key, bg: p.bg, headerBg: p.headerBg, weekendBg: p.weekendBg, focusBg: p.focusBg, topHeaderBg: p.topHeaderBg, textColor: p.text, holidayHeaderBg: p.holidayHeaderBg, weekendHeaderBg: p.weekendHeaderBg, vSepColor: p.groupSep, hSepColor: p.groupSep });
        openPcAppearanceModal();
      });
    });

    body.querySelector('#pcColorBg')?.addEventListener('input', (e) => applyAndRefresh({ bg: e.target.value }));
    body.querySelector('#pcColorHeader')?.addEventListener('input', (e) => applyAndRefresh({ headerBg: e.target.value }));
    body.querySelector('#pcColorWeekend')?.addEventListener('input', (e) => applyAndRefresh({ weekendBg: e.target.value }));
    body.querySelector('#pcColorFocus')?.addEventListener('input', (e) => applyAndRefresh({ focusBg: e.target.value }));
    body.querySelector('#pcColorTopHeader')?.addEventListener('input', (e) => applyAndRefresh({ topHeaderBg: e.target.value }));
    body.querySelector('#pcColorText')?.addEventListener('input', (e) => applyAndRefresh({ textColor: e.target.value }));
    body.querySelector('#pcColorHolidayHeader')?.addEventListener('input', (e) => applyAndRefresh({ holidayHeaderBg: e.target.value }));
    body.querySelector('#pcColorWeekendHeader')?.addEventListener('input', (e) => applyAndRefresh({ weekendHeaderBg: e.target.value }));
    body.querySelector('#pcColorVSep')?.addEventListener('input', (e) => applyAndRefresh({ vSepColor: e.target.value }));
    body.querySelector('#pcColorHSep')?.addEventListener('input', (e) => applyAndRefresh({ hSepColor: e.target.value }));

    body.querySelectorAll('.btn-pc-chip-style').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyAndRefresh({ chipStyle: btn.dataset.chipStyle });
        openPcAppearanceModal();
      });
    });

    body.querySelectorAll('.btn-pc-density').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyAndRefresh({ density: btn.dataset.density });
        openPcAppearanceModal();
      });
    });

    body.querySelectorAll('.btn-pc-vsep-width').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyAndRefresh({ vSepWidth: btn.dataset.vsepWidth });
        openPcAppearanceModal();
      });
    });

    body.querySelectorAll('.btn-pc-hsep-width').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyAndRefresh({ hSepWidth: btn.dataset.hsepWidth });
        openPcAppearanceModal();
      });
    });

    modal.classList.remove('hidden');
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
      if (elId && dateISO && typeof openQuickShiftEditModal === 'function') {
        appState.selectedElement = elId;
        if (typeof syncControlsUI === 'function') syncControlsUI();
        openQuickShiftEditModal(dateISO);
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


  // No PC Escalador o T0-1 nunca se aplica, mas preserva-se a preferência personalizada do modo Individual
  if (typeof window.getUserT1Minus1 === 'function' && !window.__pcWrappedGetUserT1Minus1) {
    const _origGetUserT1Minus1 = window.getUserT1Minus1;
    window.getUserT1Minus1 = function () {
      if (isEscaladorPcActive()) return false;
      return _origGetUserT1Minus1();
    };
    window.__pcWrappedGetUserT1Minus1 = true;
  }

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
    if (typeof appState === 'object' && appState) appState.focusedDate = todayISO;
    if (isEscaladorPcActive()) {
      renderEscaladorPcDashboard();
      scrollBorrãoRowToTop(todayISO, 'auto');
    }
  };
  window.getEscaladorPcFocusDate = function () {
    return pcFocusDate || `${pcYear}-${String(pcMonth + 1).padStart(2, '0')}-01`;
  };
})();
