/* ==================== ESCALA DIÁRIA (POSTOS DE SERVIÇO) — MODO SÓ DE LEITURA (Turnos EP) ==================== */
(function () {
  'use strict';

  const SUPABASE_URL = 'https://zauzqdnppzayqwngpaog.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_gX5hkGh8Ny3tnL2FBDJ-XA_sezNpsM7';
  const LOCAL_CACHE_KEY = 'turnos_ep_daily_scale_ro_cache_v1';

  const MONTH_NAMES_PT = [
    'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
    'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
  ];
  const WEEKDAY_NAMES_PT = [
    'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira',
    'Quinta-feira', 'Sexta-feira', 'Sábado'
  ];

  const sb = (typeof window !== 'undefined' && window.supabase)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

  let selectedDateISO = '';
  let daysCache = loadCache();
  let isLoadingRemote = false;

  function loadCache() {
    try {
      const raw = localStorage.getItem(LOCAL_CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveCache() {
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(daysCache));
    } catch (e) {}
  }

  function escHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getTodayISO() {
    if (typeof formatDateISO === 'function') return formatDateISO(new Date());
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function addDays(iso, delta) {
    if (typeof addDaysISO === 'function') return addDaysISO(iso, delta);
    const [y, m, d] = String(iso).split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, (d || 1) + delta, 12, 0, 0);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function isAfter17h() {
    return new Date().getHours() >= 17;
  }

  function getMaxAllowedDateISO() {
    const today = getTodayISO();
    return isAfter17h() ? addDays(today, 1) : today;
  }

  function isOfficializedRecord(rec) {
    if (!rec || typeof rec !== 'object') return false;
    const data = rec.data && typeof rec.data === 'object' ? rec.data : rec;
    if (!data || typeof data !== 'object') return false;
    if (data.isBlankDraft) return false;
    return Boolean(rec.officialized === true || data.officialized === true || data.savedOnDrive === true);
  }

  function getNested(obj, path) {
    return path.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : ''), obj) || '';
  }

  function getCurrentUserTokens() {
    const tokens = new Set();
    if (typeof getCurrentUserId !== 'function' || typeof getElementById !== 'function') return tokens;
    const uid = getCurrentUserId();
    if (!uid) return tokens;
    const el = getElementById(uid);
    if (!el) return tokens;
    if (el.scaleNum) tokens.add(String(el.scaleNum).trim().toLowerCase());
    if (el.scaleName) tokens.add(String(el.scaleName).trim().toLowerCase());
    if (el.usualName) tokens.add(String(el.usualName).trim().toLowerCase());
    return tokens;
  }

  function cellMatchesCurrentUser(rawVal, userTokens) {
    if (!rawVal || !userTokens || userTokens.size === 0) return false;
    const parts = String(rawVal).split(/[\\/]+/).map((t) => t.trim().toLowerCase()).filter(Boolean);
    return parts.some((p) => userTokens.has(p));
  }

  function renderReadOnlySlot(scale, path, userTokens) {
    const val = String(getNested(scale, path) || '').trim();
    const isMe = cellMatchesCurrentUser(val, userTokens);
    const cls = !val
      ? 'text-slate-600 font-normal'
      : (isMe
        ? 'bg-sky-500/25 text-sky-200 font-black ring-1 ring-inset ring-sky-400'
        : 'text-white font-extrabold');
    return `<td class="border border-slate-700 px-1.5 py-1.5 text-center text-xs ${cls}">${val ? escHtml(val) : '—'}</td>`;
  }

  function formatFullDateLabel(dateISO) {
    const [y, m, d] = String(dateISO || '').split('-').map(Number);
    if (!y || !m || !d) return dateISO;
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    const wd = WEEKDAY_NAMES_PT[dt.getDay()] || '';
    const hol = typeof getHolidayName === 'function' ? getHolidayName(dateISO) : null;
    const isWknd = dt.getDay() === 0 || dt.getDay() === 6;
    return {
      text: `${wd}, ${String(d).padStart(2, '0')} de ${MONTH_NAMES_PT[m - 1]} de ${y}`,
      holiday: hol,
      isWeekend: isWknd
    };
  }

  async function fetchDayFromSupabase(dateISO) {
    if (!sb || !dateISO) return null;
    isLoadingRemote = true;
    updateStatusBadge('⏳ A verificar na Base...');
    try {
      const { data, error } = await sb
        .from('escala_days')
        .select('date_iso, data, officialized, updated_at')
        .eq('date_iso', dateISO)
        .maybeSingle();
      if (error) throw error;

      if (data && isOfficializedRecord(data)) {
        daysCache[dateISO] = {
          date_iso: data.date_iso,
          officialized: true,
          data: data.data,
          updated_at: data.updated_at || ''
        };
      } else {
        daysCache[dateISO] = {
          date_iso: dateISO,
          officialized: false,
          data: null
        };
      }
      saveCache();
      updateStatusBadge('☁️ Base OK • Só Leitura', true);
      return daysCache[dateISO];
    } catch (err) {
      updateStatusBadge('👁️ Só Leitura (Offline)', false);
      return daysCache[dateISO] || null;
    } finally {
      isLoadingRemote = false;
    }
  }

  function updateStatusBadge(text, isOk = null) {
    const badge = document.getElementById('dailyScaleRoStatusBadge');
    if (!badge) return;
    badge.textContent = text;
    if (isOk === true) {
      badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40';
    } else if (isOk === false) {
      badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700';
    } else {
      badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/40';
    }
  }

  function syncDateControlsUI() {
    const picker = document.getElementById('dailyScaleRoDatePicker');
    const btnNext = document.getElementById('btnDailyScaleRoNext');
    const btnTomorrow = document.getElementById('btnDailyScaleRoTomorrow');
    const maxISO = getMaxAllowedDateISO();
    const todayISO = getTodayISO();
    const tomorrowISO = addDays(todayISO, 1);

    if (picker) {
      picker.max = maxISO;
      picker.value = selectedDateISO;
    }
    if (btnNext) {
      const atMax = selectedDateISO >= maxISO;
      btnNext.disabled = atMax;
      btnNext.classList.toggle('opacity-40', atMax);
      btnNext.classList.toggle('cursor-not-allowed', atMax);
      btnNext.title = atMax
        ? (isAfter17h()
          ? 'Apenas disponível até ao dia seguinte.'
          : 'A Escala Diária do dia seguinte só fica disponível a partir das 17:00.')
        : 'Dia seguinte (+1 dia)';
    }
    if (btnTomorrow) {
      const canSeeTomorrow = isAfter17h();
      btnTomorrow.classList.toggle('hidden', !canSeeTomorrow);
      if (canSeeTomorrow) {
        btnTomorrow.classList.toggle('ring-2', selectedDateISO === tomorrowISO);
        btnTomorrow.classList.toggle('ring-amber-300', selectedDateISO === tomorrowISO);
      }
    }
  }

  function renderDailyScaleReadOnlyBody() {
    const body = document.getElementById('dailyScaleReadOnlyBody');
    const sub = document.getElementById('dailyScaleRoSubtitle');
    if (!body) return;

    syncDateControlsUI();

    const todayISO = getTodayISO();
    const tomorrowISO = addDays(todayISO, 1);
    const maxISO = getMaxAllowedDateISO();
    const dateMeta = formatFullDateLabel(selectedDateISO);

    if (sub) {
      const tag = selectedDateISO === todayISO
        ? 'Hoje'
        : (selectedDateISO === tomorrowISO ? 'Dia Seguinte' : 'Dia Anterior');
      sub.textContent = `${dateMeta.text} (${tag})`;
    }

    // Regra das 17h para o dia seguinte e bloqueio de datas futuras
    if (selectedDateISO > maxISO) {
      body.innerHTML = `
        <div class="bg-amber-950/50 border border-amber-500/40 rounded-2xl p-5 text-center space-y-2">
          <div class="text-2xl">🕔</div>
          <div class="text-sm font-extrabold text-amber-200">Escala Diária ainda não disponível</div>
          <p class="text-xs text-slate-300 leading-relaxed">
            ${selectedDateISO === tomorrowISO
              ? 'A Escala Diária do dia seguinte só fica disponível para consulta a partir das <strong>17:00</strong> (se estiver oficializada na Base).'
              : 'Só é possível consultar escalas oficializadas de hoje, de dias anteriores ou do dia seguinte (a partir das 17:00).'}
          </p>
        </div>
      `;
      return;
    }

    const cached = daysCache[selectedDateISO];
    if (!cached && isLoadingRemote) {
      body.innerHTML = `
        <div class="py-10 text-center space-y-2">
          <div class="mx-auto w-7 h-7 rounded-full border-2 border-sky-400/30 border-t-sky-400 animate-spin"></div>
          <p class="text-xs text-slate-400">A carregar Escala Diária oficializada...</p>
        </div>
      `;
      return;
    }

    if (!cached || !isOfficializedRecord(cached) || !cached.data) {
      body.innerHTML = `
        <div class="bg-slate-800/70 border border-slate-700 rounded-2xl p-5 text-center space-y-2">
          <div class="text-2xl">📋</div>
          <div class="text-sm font-extrabold text-slate-200">Sem Escala Diária oficializada</div>
          <p class="text-xs text-slate-400 leading-relaxed">
            A Escala Diária de <strong>${escHtml(dateMeta.text)}</strong> não se encontra oficializada na Base.
          </p>
        </div>
      `;
      return;
    }

    const scale = cached.data;
    const userTokens = getCurrentUserTokens();
    const s = (path) => renderReadOnlySlot(scale, path, userTokens);

    const diligNotes = String(getNested(scale, 'diurno.diligencias') || '').trim();
    const outrosServ = String(getNested(scale, 'diurno.outrosServicos') || '').trim();
    const obsText = String(scale.observacoes || '').trim();

    const dayBadgeHtml = dateMeta.holiday
      ? `<span class="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/40 text-[10px] font-extrabold">Feriado: ${escHtml(dateMeta.holiday)}</span>`
      : (dateMeta.isWeekend
        ? `<span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/40 text-[10px] font-extrabold">Fim de Semana</span>`
        : '');

    body.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 bg-emerald-950/45 border border-emerald-500/40 rounded-xl px-3 py-2 text-[11px] text-emerald-200">
        <span>✅ <strong>Escala oficializada na Base</strong> • Distribuição pelos Postos de Serviço (só leitura)</span>
        ${dayBadgeHtml}
      </div>

      <!-- 1. Chefia e Graduados -->
      <div class="space-y-1.5">
        <div class="bg-slate-800 text-sky-300 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1.5 rounded-lg">
          Chefia e Graduados de Serviço
        </div>
        <div class="overflow-x-auto rounded-xl border border-slate-700">
          <table class="w-full border-collapse min-w-[480px]">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300">
              <th class="border border-slate-700 px-1.5 py-1">Adjunto</th>
              <th class="border border-slate-700 px-1.5 py-1">Graduado T0 (00-08)</th>
              <th class="border border-slate-700 px-1.5 py-1">Graduado T1 (08-16)</th>
              <th class="border border-slate-700 px-1.5 py-1">Graduado T2 (08-19)</th>
              <th class="border border-slate-700 px-1.5 py-1">Graduado T3 (16-00)</th>
            </tr>
            <tr class="bg-slate-900">
              ${s('chefia.adjunto')}
              ${s('chefia.gradT0')}
              ${s('chefia.gradT1')}
              ${s('chefia.gradT2')}
              ${s('chefia.gradT3')}
            </tr>
          </table>
        </div>
      </div>

      <!-- 2. Postos T0 -->
      <div class="space-y-1.5">
        <div class="bg-rose-950/80 border border-rose-800/60 text-rose-200 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1.5 rounded-lg">
          Elementos de Serviço ao T0 (00:00 - 08:00)
        </div>
        <div class="overflow-x-auto rounded-xl border border-slate-700">
          <table class="w-full border-collapse min-w-[560px]">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300">
              <th colspan="2" class="border border-slate-700 px-1.5 py-1">Zona Prisional — 1.º Piso</th>
              <th colspan="2" class="border border-slate-700 px-1.5 py-1">Zona Prisional — 2.º Piso</th>
              <th colspan="2" class="border border-slate-700 px-1.5 py-1">Posto 2</th>
              <th colspan="2" class="border border-slate-700 px-1.5 py-1">Portaria</th>
              <th class="border border-slate-700 px-1.5 py-1">CCTV</th>
              <th class="border border-slate-700 px-1.5 py-1">Torre</th>
            </tr>
            <tr class="bg-slate-900">
              ${s('t0.piso1_1')}${s('t0.piso1_2')}
              ${s('t0.piso2_1')}${s('t0.piso2_2')}
              ${s('t0.posto2_1')}${s('t0.posto2_2')}
              ${s('t0.portaria_1')}${s('t0.portaria_2')}
              ${s('t0.cctv_1')}${s('t0.torre_1')}
            </tr>
          </table>
        </div>
      </div>

      <!-- 3. Postos T1, T2 e Horário Rígido -->
      <div class="space-y-2 bg-slate-950/60 border border-sky-500/35 rounded-2xl p-2.5">
        <div class="bg-sky-900/80 text-sky-100 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1.5 rounded-lg">
          Elementos de Serviço ao T1, T2 e Horário Rígido (08:00 - 16:00 / 08:00 - 19:00)
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          <table class="w-full border-collapse rounded-lg overflow-hidden">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="2" class="border border-slate-700 py-1">Chefe de Ala</th></tr>
            <tr class="bg-slate-900">${s('diurno.chefeAla_1')}${s('diurno.chefeAla_2')}</tr>
          </table>
          <table class="w-full border-collapse rounded-lg overflow-hidden">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="2" class="border border-slate-700 py-1">1.º Piso</th></tr>
            <tr class="bg-slate-900">${s('diurno.piso1_1')}${s('diurno.piso1_2')}</tr>
          </table>
          <table class="w-full border-collapse rounded-lg overflow-hidden">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="2" class="border border-slate-700 py-1">2.º Piso</th></tr>
            <tr class="bg-slate-900">${s('diurno.piso2_1')}${s('diurno.piso2_2')}</tr>
          </table>
          <table class="w-full border-collapse rounded-lg overflow-hidden">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="3" class="border border-slate-700 py-1">Pátio</th></tr>
            <tr class="bg-slate-900">${s('diurno.patio_1')}${s('diurno.patio_2')}${s('diurno.patio_3')}</tr>
          </table>
          <table class="w-full border-collapse rounded-lg overflow-hidden">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th class="border border-slate-700 py-1">Motorista Dia</th></tr>
            <tr class="bg-slate-900">${s('diurno.motoristaDia')}</tr>
          </table>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="2" class="border border-slate-700 py-1">CCTV</th></tr>
            <tr class="bg-slate-900">${s('diurno.cctv_1')}${s('diurno.cctv_2')}</tr>
          </table>
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="2" class="border border-slate-700 py-1">Posto 2</th></tr>
            <tr class="bg-slate-900">${s('diurno.posto2_1')}${s('diurno.posto2_2')}</tr>
          </table>
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="2" class="border border-slate-700 py-1">Posto 3</th></tr>
            <tr class="bg-slate-900">${s('diurno.posto3_1')}${s('diurno.posto3_2')}</tr>
          </table>
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="3" class="border border-slate-700 py-1">Portaria</th></tr>
            <tr class="bg-slate-900">${s('diurno.portaria_1')}${s('diurno.portaria_2')}${s('diurno.portaria_3')}</tr>
          </table>
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th class="border border-slate-700 py-1">Torre 1.º T</th></tr>
            <tr class="bg-slate-900">${s('diurno.torre_t1')}</tr>
          </table>
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th class="border border-slate-700 py-1">Torre 2.º T</th></tr>
            <tr class="bg-slate-900">${s('diurno.torre_t2')}</tr>
          </table>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-4 gap-2">
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="2" class="border border-slate-700 py-1">Brigadas</th></tr>
            <tr class="bg-slate-950/70 text-[9.5px] text-slate-400"><th class="border border-slate-700 py-0.5">MAN</th><th class="border border-slate-700 py-0.5">POLIS</th></tr>
            <tr class="bg-slate-900">${s('diurno.brigadas.man')}${s('diurno.brigadas.polis')}</tr>
          </table>
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="4" class="border border-slate-700 py-1">Visitas — Acesso</th></tr>
            <tr class="bg-slate-950/70 text-[9.5px] text-slate-400"><th class="border border-slate-700 py-0.5">M 1ªH</th><th class="border border-slate-700 py-0.5">M 2ªH</th><th class="border border-slate-700 py-0.5">T 1ªH</th><th class="border border-slate-700 py-0.5">T 2ªH</th></tr>
            <tr class="bg-slate-900">${s('diurno.visitas.acesso_m1')}${s('diurno.visitas.acesso_m2')}${s('diurno.visitas.acesso_t1')}${s('diurno.visitas.acesso_t2')}</tr>
          </table>
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="4" class="border border-slate-700 py-1">Visitas — Parlatório</th></tr>
            <tr class="bg-slate-950/70 text-[9.5px] text-slate-400"><th class="border border-slate-700 py-0.5">M 1ªH</th><th class="border border-slate-700 py-0.5">M 2ªH</th><th class="border border-slate-700 py-0.5">T 1ªH</th><th class="border border-slate-700 py-0.5">T 2ªH</th></tr>
            <tr class="bg-slate-900">${s('diurno.visitas.parl_m1')}${s('diurno.visitas.parl_m2')}${s('diurno.visitas.parl_t1')}${s('diurno.visitas.parl_t2')}</tr>
          </table>
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="2" class="border border-slate-700 py-1">Sacos</th></tr>
            <tr class="bg-slate-950/70 text-[9.5px] text-slate-400"><th class="border border-slate-700 py-0.5">Manhã</th><th class="border border-slate-700 py-0.5">Tarde</th></tr>
            <tr class="bg-slate-900">${s('diurno.visitas.sacos_m')}${s('diurno.visitas.sacos_t')}</tr>
          </table>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-2">
          <table class="w-full border-collapse">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300">
              <th class="border border-slate-700 px-2 py-1 text-left">Rendições</th>
              <th class="border border-slate-700 px-2 py-1">12h00</th>
              <th class="border border-slate-700 px-2 py-1">13h00</th>
            </tr>
            <tr class="bg-slate-900"><th class="border border-slate-700 px-2 py-1 text-left text-[10px] text-slate-300">Portaria</th>${s('diurno.rendicoes.portaria_12')}${s('diurno.rendicoes.portaria_13')}</tr>
            <tr class="bg-slate-900"><th class="border border-slate-700 px-2 py-1 text-left text-[10px] text-slate-300">Zona Prisional</th>${s('diurno.rendicoes.zp_12')}${s('diurno.rendicoes.zp_13')}</tr>
            <tr class="bg-slate-900"><th class="border border-slate-700 px-2 py-1 text-left text-[10px] text-slate-300">Posto 2</th>${s('diurno.rendicoes.posto2_12')}${s('diurno.rendicoes.posto2_13')}</tr>
            <tr class="bg-slate-900"><th class="border border-slate-700 px-2 py-1 text-left text-[10px] text-slate-300">CCTV</th>${s('diurno.rendicoes.cctv_12')}${s('diurno.rendicoes.cctv_13')}</tr>
          </table>

          <div class="space-y-1.5">
            <table class="w-full border-collapse">
              <tr class="bg-slate-950 text-[10px] font-bold text-slate-300"><th colspan="6" class="border border-slate-700 py-1">Diligências (6 lugares)</th></tr>
              <tr class="bg-slate-900">
                ${s('diurno.diligenciasSlots.d1')}${s('diurno.diligenciasSlots.d2')}${s('diurno.diligenciasSlots.d3')}
                ${s('diurno.diligenciasSlots.d4')}${s('diurno.diligenciasSlots.d5')}${s('diurno.diligenciasSlots.d6')}
              </tr>
            </table>
            ${diligNotes ? `<div class="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200"><strong class="text-slate-400">Notas de Diligências:</strong> ${escHtml(diligNotes)}</div>` : ''}
            ${outrosServ ? `<div class="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200"><strong class="text-slate-400">Outros Serviços:</strong> ${escHtml(outrosServ)}</div>` : ''}
          </div>
        </div>
      </div>

      <!-- 4. Postos T3 -->
      <div class="space-y-1.5">
        <div class="bg-slate-800 border border-amber-500/40 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1.5 rounded-lg">
          Elementos de Serviço ao T3 (16:00 - 00:00)
        </div>
        <div class="overflow-x-auto rounded-xl border border-slate-700">
          <table class="w-full border-collapse min-w-[560px]">
            <tr class="bg-slate-950 text-[10px] font-bold text-slate-300">
              <th colspan="2" class="border border-slate-700 px-1.5 py-1">Zona Prisional — 1.º Piso</th>
              <th colspan="2" class="border border-slate-700 px-1.5 py-1">Zona Prisional — 2.º Piso</th>
              <th colspan="2" class="border border-slate-700 px-1.5 py-1">Posto 2</th>
              <th colspan="2" class="border border-slate-700 px-1.5 py-1">Portaria</th>
              <th class="border border-slate-700 px-1.5 py-1">CCTV</th>
              <th class="border border-slate-700 px-1.5 py-1">Torre</th>
            </tr>
            <tr class="bg-slate-900">
              ${s('t3.piso1_1')}${s('t3.piso1_2')}
              ${s('t3.piso2_1')}${s('t3.piso2_2')}
              ${s('t3.posto2_1')}${s('t3.posto2_2')}
              ${s('t3.portaria_1')}${s('t3.portaria_2')}
              ${s('t3.cctv_1')}${s('t3.torre_1')}
            </tr>
          </table>
        </div>
      </div>

      ${obsText ? `
        <div class="bg-slate-950/80 border border-slate-700 rounded-xl p-2.5 text-xs text-slate-200 whitespace-pre-line">
          <div class="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 mb-1">Observações</div>
          ${escHtml(obsText)}
        </div>
      ` : ''}
    `;
  }

  async function selectDateAndLoad(dateISO) {
    const maxISO = getMaxAllowedDateISO();
    if (dateISO > maxISO) {
      if (typeof showToast === 'function') {
        showToast(isAfter17h()
          ? 'Apenas disponível até ao dia seguinte.'
          : 'A Escala Diária do dia seguinte só fica disponível a partir das 17:00.');
      }
      selectedDateISO = maxISO;
    } else {
      selectedDateISO = dateISO;
    }
    renderDailyScaleReadOnlyBody();
    await fetchDayFromSupabase(selectedDateISO);
    const modal = document.getElementById('dailyScaleReadOnlyModal');
    if (modal && !modal.classList.contains('hidden')) {
      renderDailyScaleReadOnlyBody();
    }
  }

  async function openDailyScaleReadOnlyModal() {
    if (typeof isGuest === 'function' && isGuest()) {
      if (typeof showToast === 'function') showToast('Acesso disponível para os Níveis 1 a 3.');
      return;
    }
    if (typeof closeDrawer === 'function') closeDrawer();

    const todayISO = getTodayISO();
    const tomorrowISO = addDays(todayISO, 1);
    const modal = document.getElementById('dailyScaleReadOnlyModal');
    if (!modal) return;

    // A partir das 17h abre diretamente no dia seguinte (se oficializada), senão hoje
    selectedDateISO = isAfter17h() ? tomorrowISO : todayISO;
    modal.classList.remove('hidden');
    renderDailyScaleReadOnlyBody();

    const rec = await fetchDayFromSupabase(selectedDateISO);
    if (isAfter17h() && selectedDateISO === tomorrowISO && (!rec || !isOfficializedRecord(rec))) {
      // Mantém no dia seguinte para o utilizador ver o aviso ou pode recuar para hoje
    }
    if (!modal.classList.contains('hidden')) {
      renderDailyScaleReadOnlyBody();
    }
  }

  function closeDailyScaleReadOnlyModal() {
    document.getElementById('dailyScaleReadOnlyModal')?.classList.add('hidden');
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnQuickDailyScale')?.addEventListener('click', openDailyScaleReadOnlyModal);
    document.getElementById('btnCloseDailyScaleReadOnlyModal')?.addEventListener('click', closeDailyScaleReadOnlyModal);
    document.getElementById('dailyScaleReadOnlyModal')?.addEventListener('click', (e) => {
      if (e.target && e.target.id === 'dailyScaleReadOnlyModal') closeDailyScaleReadOnlyModal();
    });
    document.getElementById('btnDailyScaleRoPrev')?.addEventListener('click', () => {
      selectDateAndLoad(addDays(selectedDateISO || getTodayISO(), -1));
    });
    document.getElementById('btnDailyScaleRoNext')?.addEventListener('click', () => {
      selectDateAndLoad(addDays(selectedDateISO || getTodayISO(), 1));
    });
    document.getElementById('btnDailyScaleRoToday')?.addEventListener('click', () => {
      selectDateAndLoad(getTodayISO());
    });
    document.getElementById('btnDailyScaleRoTomorrow')?.addEventListener('click', () => {
      selectDateAndLoad(addDays(getTodayISO(), 1));
    });
    document.getElementById('dailyScaleRoDatePicker')?.addEventListener('change', (e) => {
      if (e.target.value) selectDateAndLoad(e.target.value);
    });
  });

  window.openDailyScaleReadOnlyModal = openDailyScaleReadOnlyModal;
  window.closeDailyScaleReadOnlyModal = closeDailyScaleReadOnlyModal;
})();
