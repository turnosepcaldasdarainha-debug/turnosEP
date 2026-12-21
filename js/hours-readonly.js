/* ==================== MAPA DE HORAS — MODO SÓ DE LEITURA (Turnos EP v9.14.06) ==================== */
(function () {
  'use strict';

  const LOCAL_HOURS_RO_CACHE_KEY = 'turnos_ep_hours_ro_cache_v1';
  const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const DEFAULT_MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const SHIFT_BADGE_STYLES = {
    T0: { bg: '#7f1d1d', text: '#ffffff', border: '#991b1b' },
    T1: { bg: '#0f766e', text: '#ffffff', border: '#115e59' },
    T2: { bg: '#1d4ed8', text: '#ffffff', border: '#1e40af' },
    T3: { bg: '#1e293b', text: '#facc15', border: '#334155' },
    DIURNO: { bg: '#0284c7', text: '#ffffff', border: '#0369a1' },
    O: { bg: '#22c55e', text: '#052e16', border: '#16a34a' },
    'O +SE': { bg: '#15803d', text: '#fef08a', border: '#166534' },
    F: { bg: '#d97706', text: '#ffffff', border: '#b45309' },
    A: { bg: '#991b1b', text: '#ffffff', border: '#7f1d1d' },
    AS: { bg: '#7c3aed', text: '#ffffff', border: '#6d28d9' },
    DC: { bg: '#0891b2', text: '#ffffff', border: '#0e7490' },
    GF: { bg: '#059669', text: '#ffffff', border: '#047857' },
    GT: { bg: '#4f46e5', text: '#ffffff', border: '#4338ca' },
    PAT: { bg: '#b45309', text: '#ffffff', border: '#92400e' }
  };

  let roYear = new Date().getFullYear();
  let roMonth = new Date().getMonth();
  let roSelectedElementId = null;
  let remoteHoursCache = loadLocalHoursRoCache();

  function loadLocalHoursRoCache() {
    try {
      const raw = localStorage.getItem(LOCAL_HOURS_RO_CACHE_KEY);
      if (!raw) return { overrides: {}, diurnoSchedules: {}, _updatedAt: 0 };
      const p = JSON.parse(raw);
      return {
        overrides: (p && p.overrides && typeof p.overrides === 'object') ? p.overrides : {},
        diurnoSchedules: (p && p.diurnoSchedules && typeof p.diurnoSchedules === 'object') ? p.diurnoSchedules : {},
        _updatedAt: Number(p && p._updatedAt) || 0
      };
    } catch (e) {
      return { overrides: {}, diurnoSchedules: {}, _updatedAt: 0 };
    }
  }

  function saveLocalHoursRoCache(data) {
    try {
      localStorage.setItem(LOCAL_HOURS_RO_CACHE_KEY, JSON.stringify({
        overrides: (data && data.overrides) || {},
        diurnoSchedules: (data && data.diurnoSchedules) || {},
        _updatedAt: Number(data && data._updatedAt) || 0
      }));
    } catch (e) {}
  }

  function escapeHtmlRo(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function getFirstAndLastRo(fullName) {
    if (typeof getFirstAndLastName === 'function') return getFirstAndLastName(fullName);
    if (window.HorasEPTurnosReader && typeof window.HorasEPTurnosReader.getFirstAndLastName === 'function') {
      return window.HorasEPTurnosReader.getFirstAndLastName(fullName);
    }
    return String(fullName || '').trim();
  }

  function getElementDisplayNameRo(el) {
    if (!el) return '';
    if (typeof getElementDisplayNameUpper === 'function') return getElementDisplayNameUpper(el);
    if (typeof getElementDisplayName === 'function') return getElementDisplayName(el).toUpperCase();
    if (el.usualName && String(el.usualName).trim()) return String(el.usualName).trim();
    return getFirstAndLastRo(el.name);
  }

  function getOrderedElementsForHoursRo() {
    if (typeof getAllOrderedElements === 'function') {
      return getAllOrderedElements();
    }
    const list = (typeof appState === 'object' && appState && Array.isArray(appState.elements))
      ? [...appState.elements]
      : [];
    if (typeof compareScaleNumbers === 'function') {
      list.sort((a, b) => compareScaleNumbers(a, b));
    }
    return list;
  }

  function resolveTargetElementForHoursRo(preferTopSelection = false) {
    if (typeof getElementById !== 'function') return null;
    const admin = typeof isAdmin === 'function' && isAdmin();
    const uid = typeof getCurrentUserId === 'function' ? getCurrentUserId() : null;

    if (admin) {
      if (!preferTopSelection && roSelectedElementId) {
        const chosenEl = getElementById(roSelectedElementId);
        if (chosenEl) return chosenEl;
      }
      const selectedTopId = (typeof appState === 'object' && appState && appState.selectedElement)
        ? Number(appState.selectedElement)
        : 0;
      if (selectedTopId > 0) {
        const selectedEl = getElementById(selectedTopId);
        if (selectedEl) return selectedEl;
      }
      const prefId = (typeof appState === 'object' && appState && appState.preferredElementId)
        ? Number(appState.preferredElementId)
        : 0;
      if (prefId > 0) {
        const prefEl = getElementById(prefId);
        if (prefEl) return prefEl;
      }
      if (uid) {
        const ownEl = getElementById(uid);
        if (ownEl) return ownEl;
      }
      const ordered = getOrderedElementsForHoursRo();
      return ordered.length > 0 ? ordered[0] : null;
    }

    return uid ? getElementById(uid) : null;
  }

  function populateHoursRoElementElevator() {
    const wrap = document.getElementById('hoursRoElementElevatorWrap');
    const sel = document.getElementById('hoursRoElementSelect');
    const countEl = document.getElementById('hoursRoElementCount');
    const btnPrev = document.getElementById('btnHoursRoElPrev');
    const btnNext = document.getElementById('btnHoursRoElNext');
    if (!wrap || !sel) return;

    const admin = typeof isAdmin === 'function' && isAdmin();
    if (!admin) {
      wrap.classList.add('hidden');
      sel.innerHTML = '';
      sel.dataset.optionsSig = '';
      if (countEl) countEl.textContent = '';
      if (btnPrev) btnPrev.disabled = true;
      if (btnNext) btnNext.disabled = true;
      return;
    }

    wrap.classList.remove('hidden');
    const ordered = getOrderedElementsForHoursRo();
    if (countEl) {
      countEl.textContent = `${ordered.length} elemento${ordered.length === 1 ? '' : 's'}`;
    }

    if (ordered.length === 0) {
      sel.innerHTML = `<option value="">Sem elementos registados</option>`;
      sel.dataset.optionsSig = '';
      sel.disabled = true;
      if (btnPrev) btnPrev.disabled = true;
      if (btnNext) btnNext.disabled = true;
      roSelectedElementId = null;
      return;
    }

    sel.disabled = false;
    const formatLbl = (el) => (typeof formatElementShortLabel === 'function'
      ? formatElementShortLabel(el)
      : getElementDisplayNameRo(el));
    const nextSig = ordered.map((el) => `${el.id}:${formatLbl(el)}`).join('|');

    if (sel.dataset.optionsSig !== nextSig) {
      sel.innerHTML = ordered.map((el) =>
        `<option value="${el.id}">${escapeHtmlRo(formatLbl(el))}</option>`
      ).join('');
      sel.dataset.optionsSig = nextSig;
    }

    const targetEl = resolveTargetElementForHoursRo(false);
    const targetId = targetEl && ordered.some((e) => Number(e.id) === Number(targetEl.id))
      ? Number(targetEl.id)
      : Number(ordered[0].id);

    roSelectedElementId = targetId;
    if (sel.value !== String(targetId)) {
      sel.value = String(targetId);
    }

    const disableArrows = ordered.length <= 1;
    if (btnPrev) btnPrev.disabled = disableArrows;
    if (btnNext) btnNext.disabled = disableArrows;
  }

  function stepHoursRoElement(delta) {
    if (typeof isAdmin !== 'function' || !isAdmin()) return;
    const sel = document.getElementById('hoursRoElementSelect');
    if (!sel || sel.disabled || sel.options.length <= 1) return;
    const len = sel.options.length;
    const curIdx = sel.selectedIndex >= 0 ? sel.selectedIndex : 0;
    const nextIdx = (curIdx + delta + len) % len;
    sel.selectedIndex = nextIdx;
    roSelectedElementId = Number(sel.value) || null;
    renderHoursReadOnlyModal();
  }

  async function fetchHoursOverridesFromDrive() {
    const badge = document.getElementById('hoursRoSyncBadge');
    const cfg = window.scriptSyncCfg;
    if (!cfg || !cfg.execUrl || !cfg.secret) {
      if (badge) badge.textContent = '👁️ Só Leitura (Local)';
      return;
    }

    if (badge) badge.textContent = '⏳ A sincronizar...';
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
          action: 'gethours'
        })
      });
      const json = await res.json().catch(() => null);
      const data = (json && json.ok && json.hoursData && typeof json.hoursData === 'object')
        ? json.hoursData
        : null;

      if (data) {
        remoteHoursCache = {
          overrides: (data.overrides && typeof data.overrides === 'object') ? data.overrides : {},
          diurnoSchedules: (data.diurnoSchedules && typeof data.diurnoSchedules === 'object') ? data.diurnoSchedules : {},
          _updatedAt: Number(json._updatedAt || data._updatedAt || 0) || 0
        };
        saveLocalHoursRoCache(remoteHoursCache);
        if (badge) {
          badge.textContent = '☁️ Drive OK • Só Leitura';
          badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40';
        }
        return;
      }
    } catch (e) {}

    if (badge) {
      badge.textContent = '👁️ Só Leitura (Cache)';
      badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700';
    }
  }

  function initSelectors() {
    const mSel = document.getElementById('hoursRoMonthSelect');
    const ySel = document.getElementById('hoursRoYearSelect');
    const months = typeof MONTH_NAMES !== 'undefined' ? MONTH_NAMES : DEFAULT_MONTH_NAMES;

    if (mSel && mSel.options.length === 0) {
      mSel.innerHTML = months.map((m, i) => `<option value="${i}">${m}</option>`).join('');
    }
    if (mSel) mSel.value = String(roMonth);

    if (ySel && ySel.options.length === 0) {
      const cy = new Date().getFullYear();
      let opts = '';
      for (let y = cy - 1; y <= cy + 3; y++) {
        opts += `<option value="${y}">${y}</option>`;
      }
      ySel.innerHTML = opts;
    }
    if (ySel) ySel.value = String(roYear);
  }

  function renderHoursReadOnlyModal() {
    const body = document.getElementById('hoursReadOnlyBody');
    const sub = document.getElementById('hoursRoSubtitle');
    if (!body) return;

    populateHoursRoElementElevator();

    if (typeof HorasEPHoursEngine === 'undefined' || typeof HorasEPTurnosReader === 'undefined') {
      body.innerHTML = `<p class="text-rose-300 text-center py-6">Motor de cálculo de horas indisponível.</p>`;
      return;
    }

    const admin = typeof isAdmin === 'function' && isAdmin();
    const uid = typeof getCurrentUserId === 'function' ? getCurrentUserId() : null;
    const el = resolveTargetElementForHoursRo(false);
    if (!el) {
      body.innerHTML = `<p class="text-slate-400 text-center py-6">${admin ? 'Nenhum elemento selecionado ou registado.' : 'Sem elemento associado à sessão atual.'}</p>`;
      return;
    }

    const shortLbl = typeof formatElementShortLabel === 'function'
      ? formatElementShortLabel(el)
      : getElementDisplayNameRo(el);
    const isViewingOther = Boolean(admin && (!uid || Number(el.id) !== Number(uid)));

    if (sub) {
      sub.textContent = `${shortLbl}${el.srh ? ` • SRH ${el.srh}` : ''}`;
    }

    const mapOwnerText = isViewingOther
      ? `do mapa de horário de <strong>${escapeHtmlRo(shortLbl)}</strong>`
      : 'do seu mapa de horário';

    // Usa o mesmo leitor da app Horas EP (datas reais sem T0-1 visual e apenas trocas autorizadas)
    const reader = HorasEPTurnosReader.createTurnosReader(appState);
    const mSum = HorasEPHoursEngine.computeMonthSummaryForElement(
      reader,
      el.id,
      roYear,
      roMonth,
      remoteHoursCache.overrides || {},
      remoteHoursCache.diurnoSchedules || {}
    );
    const formatHHMM = HorasEPHoursEngine.formatMinutesAsHHMM;

    const daysHtml = mSum.days.map((dObj, idx) => {
      const dayNum = idx + 1;
      const dt = new Date(roYear, roMonth, dayNum, 12, 0, 0);
      const dow = dt.getDay();
      const wdShort = WEEKDAY_SHORT[dow];
      const isWeekend = dow === 0 || dow === 6;
      const holidayName = reader.getHolidayName(dObj.dateISO);

      if (!dObj.isWorkDay) {
        const st = SHIFT_BADGE_STYLES[dObj.statusCode] || { bg: '#1e293b', text: '#94a3b8', border: '#334155' };
        return `
          <div data-ro-day="${dObj.dateISO}" class="bg-slate-950/60 border border-slate-800/80 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs transition">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-6 text-center font-extrabold ${holidayName ? 'text-rose-400' : (isWeekend ? 'text-amber-400' : 'text-slate-300')}">${String(dayNum).padStart(2, '0')}</span>
              <span class="w-8 text-[11px] font-semibold ${holidayName ? 'text-rose-300' : (isWeekend ? 'text-amber-300/90' : 'text-slate-400')}">${wdShort}</span>
              <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold"
                style="background-color:${st.bg};color:${st.text};border:1px solid ${st.border};">
                ${escapeHtmlRo(dObj.statusLabel)}
              </span>
              ${holidayName ? `<span class="text-[10px] text-rose-300 truncate">• ${escapeHtmlRo(holidayName)}</span>` : ''}
            </div>
            <span class="text-[11px] text-slate-500 font-mono">0:00</span>
          </div>
        `;
      }

      const blocksHtml = dObj.blocks.map((blk) => {
        const bStyle = SHIFT_BADGE_STYLES[blk.code] || SHIFT_BADGE_STYLES.T1;
        const deltaBadge = blk.excelDeltaMin !== 0
          ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 font-mono font-bold">H(min): ${blk.excelDeltaMin > 0 ? '+' : ''}${blk.excelDeltaMin}</span>`
          : '';
        const patNoteBadge = (blk.code === 'PAT' && blk.note)
          ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40 font-semibold">${escapeHtmlRo(blk.note)}</span>`
          : '';

        return `
          <div class="bg-slate-950/90 border ${blk.isEdited ? 'border-amber-400/60' : 'border-slate-800'} rounded-xl p-2.5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-extrabold"
                  style="background-color:${bStyle.bg};color:${bStyle.text};border:1px solid ${bStyle.border};">
                  ${escapeHtmlRo(blk.excelCode)}
                </span>
                <span class="text-[11px] font-semibold text-slate-300">${escapeHtmlRo(blk.label)}</span>
                ${patNoteBadge}
                ${deltaBadge}
                ${blk.swapped ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold">↻ Troca${blk.ownerEl ? ` (${escapeHtmlRo(getElementDisplayNameRo(blk.ownerEl))})` : ''}</span>` : ''}
                ${blk.isEdited ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/40 font-bold">✏️ Editado no Horas EP</span>` : ''}
              </div>
              <div class="text-[11px] font-mono">
                <span class="text-slate-400">Base:</span> <strong class="text-slate-200">${formatHHMM(blk.baseMinutes)}</strong>
                <span class="text-slate-600 mx-1">|</span>
                <span class="text-amber-300">Extra:</span> <strong class="text-amber-300">${formatHHMM(blk.extraMinutes)}</strong>
              </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div class="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5">
                <span class="text-slate-400 block text-[9px] font-semibold">Entrada (def. ${escapeHtmlRo(blk.defaultStart)})</span>
                <strong class="font-mono text-white text-xs">${escapeHtmlRo(blk.startStr)}</strong>
              </div>
              <div class="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5">
                <span class="text-slate-400 block text-[9px] font-semibold">Saída (def. ${escapeHtmlRo(blk.defaultEnd)})</span>
                <strong class="font-mono text-white text-xs">${escapeHtmlRo(blk.endStr)}</strong>
              </div>
              <div class="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5">
                <span class="text-slate-400 block text-[9px] font-semibold">+A (+1h Ref.)</span>
                <strong class="${blk.hasMealBonus ? 'text-amber-300' : 'text-slate-400'} text-xs">${blk.hasMealBonus ? '✓ Sim (+1h00)' : 'Não'}</strong>
              </div>
              <div class="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5">
                <span class="text-slate-400 block text-[9px] font-semibold">Sigla Excel</span>
                <strong class="text-sky-200 text-xs">${escapeHtmlRo(blk.excelCode)}</strong>
              </div>
            </div>
          </div>
        `;
      }).join('');

      const partialOffHtml = (dObj.nonWorkItems || [])
        .filter((it) => String(it.code || '').toUpperCase() !== 'PAT')
        .map((it) => {
          const c = String(it.code || '').toUpperCase();
          const st = SHIFT_BADGE_STYLES[c] || { bg: '#1e293b', text: '#94a3b8', border: '#334155' };
          return `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-extrabold"
            style="background-color:${st.bg};color:${st.text};border:1px solid ${st.border};">${escapeHtmlRo(c)}</span>`;
        }).join('');

      return `
        <div data-ro-day="${dObj.dateISO}" class="bg-slate-800/60 border ${dObj.hasCustomEdit ? 'border-amber-500/50' : 'border-slate-700/80'} rounded-2xl p-3 space-y-2 transition">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="w-7 h-7 rounded-lg bg-slate-900 flex items-center justify-center text-xs font-extrabold ${holidayName ? 'text-rose-400' : (isWeekend ? 'text-amber-400' : 'text-white')}">
                ${String(dayNum).padStart(2, '0')}
              </span>
              <div class="text-xs font-extrabold text-white flex items-center gap-1.5 flex-wrap">
                <span>${wdShort}, ${String(dayNum).padStart(2, '0')}/${String(roMonth + 1).padStart(2, '0')}/${roYear}</span>
                ${partialOffHtml}
                ${dObj.isT1PlusT3 ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-400/40 font-bold">Serviço Contínuo T1 + T3 +A</span>' : ''}
                ${holidayName ? `<span class="text-[10px] text-rose-300 font-semibold">• ${escapeHtmlRo(holidayName)}</span>` : ''}
              </div>
            </div>
            <div class="flex items-center gap-1.5 text-[11px] font-mono">
              <span class="px-1.5 py-0.5 rounded bg-slate-900 text-slate-200">Base: <strong>${formatHHMM(dObj.dayBaseMinutes)}</strong></span>
              <span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">Extra: <strong>${formatHHMM(dObj.dayExtraMinutes)}</strong></span>
              <span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">Total: <strong>${formatHHMM(dObj.dayTotalMinutes)}</strong></span>
            </div>
          </div>
          <div class="space-y-1.5">${blocksHtml}</div>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div class="text-[11px] text-sky-200 bg-sky-950/60 border border-sky-500/35 rounded-xl px-3 py-2">
        👁️ <strong>Consulta só de leitura:</strong> visualização ${mapOwnerText}, horas base e extraordinárias. As edições são efetuadas exclusivamente na app <strong>Horas EP</strong>.
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-2.5">
          <div class="text-[10px] text-slate-400 font-bold uppercase">Dias de Serviço</div>
          <div class="text-base font-extrabold text-white mt-0.5">${mSum.workedDaysCount} dias</div>
        </div>
        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-2.5">
          <div class="text-[10px] text-slate-400 font-bold uppercase">Horas Base (7h)</div>
          <div class="text-base font-extrabold font-mono text-slate-100 mt-0.5">${formatHHMM(mSum.totalBaseMinutes)}</div>
        </div>
        <div class="bg-slate-950/90 border border-amber-500/40 rounded-xl p-2.5">
          <div class="text-[10px] text-amber-300 font-bold uppercase">Horas Extras</div>
          <div class="text-base font-extrabold font-mono text-amber-300 mt-0.5">${formatHHMM(mSum.totalExtraMinutes)}</div>
        </div>
        <div class="bg-slate-950/90 border border-emerald-500/40 rounded-xl p-2.5">
          <div class="text-[10px] text-emerald-300 font-bold uppercase">Total Horas Mês</div>
          <div class="text-base font-extrabold font-mono text-emerald-300 mt-0.5">${formatHHMM(mSum.totalAllMinutes)}</div>
        </div>
      </div>

      <div class="space-y-2">${daysHtml}</div>
    `;
  }

  function scrollToTodayInHoursModal() {
    const today = new Date();
    roYear = today.getFullYear();
    roMonth = today.getMonth();
    initSelectors();
    renderHoursReadOnlyModal();
    const todayISO = `${roYear}-${String(roMonth + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    setTimeout(() => {
      const target = document.querySelector(`#hoursReadOnlyBody [data-ro-day="${todayISO}"]`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('ring-2', 'ring-sky-400');
        setTimeout(() => target.classList.remove('ring-2', 'ring-sky-400'), 1800);
      }
    }, 60);
  }

  async function openHoursReadOnlyModal() {
    if (typeof isGuest === 'function' && isGuest()) {
      if (typeof showToast === 'function') showToast('Acesso disponível para os Níveis 1 a 3.');
      return;
    }
    if (typeof closeDrawer === 'function') closeDrawer();
    const now = new Date();
    roYear = now.getFullYear();
    roMonth = now.getMonth();
    const initialEl = resolveTargetElementForHoursRo(true);
    roSelectedElementId = initialEl ? Number(initialEl.id) : null;
    initSelectors();
    const modal = document.getElementById('hoursReadOnlyModal');
    modal?.classList.remove('hidden');
    populateHoursRoElementElevator();
    renderHoursReadOnlyModal();
    await fetchHoursOverridesFromDrive();
    if (modal && !modal.classList.contains('hidden')) {
      renderHoursReadOnlyModal();
    }
  }

  function closeHoursReadOnlyModal() {
    document.getElementById('hoursReadOnlyModal')?.classList.add('hidden');
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnQuickHours')?.addEventListener('click', openHoursReadOnlyModal);
    document.getElementById('btnCloseHoursReadOnlyModal')?.addEventListener('click', closeHoursReadOnlyModal);
    document.getElementById('hoursReadOnlyModal')?.addEventListener('click', (e) => {
      if (e.target && e.target.id === 'hoursReadOnlyModal') closeHoursReadOnlyModal();
    });
    document.getElementById('hoursRoElementSelect')?.addEventListener('change', (e) => {
      if (typeof isAdmin !== 'function' || !isAdmin()) return;
      roSelectedElementId = Number(e.target.value) || null;
      renderHoursReadOnlyModal();
    });
    document.getElementById('btnHoursRoElPrev')?.addEventListener('click', () => stepHoursRoElement(-1));
    document.getElementById('btnHoursRoElNext')?.addEventListener('click', () => stepHoursRoElement(1));
    document.getElementById('hoursRoMonthSelect')?.addEventListener('change', (e) => {
      roMonth = Number(e.target.value);
      renderHoursReadOnlyModal();
    });
    document.getElementById('hoursRoYearSelect')?.addEventListener('change', (e) => {
      roYear = Number(e.target.value);
      renderHoursReadOnlyModal();
    });
    document.getElementById('btnHoursRoToday')?.addEventListener('click', scrollToTodayInHoursModal);
  });

  window.openHoursReadOnlyModal = openHoursReadOnlyModal;
  window.closeHoursReadOnlyModal = closeHoursReadOnlyModal;
  window.renderHoursReadOnlyModal = renderHoursReadOnlyModal;
})();
