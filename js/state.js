/* Turnos EP — v9.14.06 */
/* ==================== ESTADO GLOBAL, CONSTANTES, DATAS E PERSISTÊNCIA ==================== */
    window.addEventListener('error', function (event) {
      try {
        var msg = (event && event.message) ? event.message : 'Erro desconhecido no script';
        var line = (event && event.lineno) ? ' (linha ' + event.lineno + ')' : '';
        var box = document.getElementById('syncToast') || document.getElementById('toastMessage');
        if (box) {
          box.textContent = 'Erro JS: ' + msg + line;
          box.classList.remove('hidden');
        }
      } catch (e) {}
    });

    const STORAGE_KEY = 'turnos_ep_v5_data';

    const CYCLE_SEQUENCE = ['T0', 'O', 'T1', 'T2', 'T3', 'O'];

    const DEFAULT_SHIFTS = {
      T0: { code: 'T0', label: 'Turno 0', hours: '00:00 - 08:00', bg: '#7f1d1d', text: '#ffffff' },
      T1: { code: 'T1', label: 'Turno 1', hours: '08:00 - 16:00', bg: '#0f766e', text: '#ffffff' },
      T2: { code: 'T2', label: 'Turno 2', hours: '08:00 - 19:00', bg: '#1d4ed8', text: '#ffffff' },
      T3: { code: 'T3', label: 'Turno 3', hours: '16:00 - 00:00', bg: '#1e293b', text: '#facc15' },
      DIURNO: { code: 'Dia', label: 'Diurno', hours: '08-16; 08-17; 08-18; 08-19; 09-17', bg: '#0284c7', text: '#ffffff' },
      O: { code: 'O', label: 'Folga', hours: 'Folga', bg: '#22c55e', text: '#052e16' },
      F: { code: 'F', label: 'Férias', hours: '00:00-23:59', bg: '#d97706', text: '#ffffff' },
      A: { code: 'A', label: 'Ausência', hours: '00:00-23:59', bg: '#991b1b', text: '#ffffff' },
      AS: { code: 'AS', label: 'Ativ. Sindical', hours: '00:00-23:59', bg: '#7c3aed', text: '#ffffff' },
      DC: { code: 'DC', label: 'Descanso Compensatório', hours: '00:00-23:59', bg: '#0891b2', text: '#ffffff' },
      GF: { code: 'GF', label: 'Gozo Feriado', hours: '00:00-23:59', bg: '#059669', text: '#ffffff' },
      GT: { code: 'GT', label: 'Gozo Tolerância', hours: '00:00-23:59', bg: '#4f46e5', text: '#ffffff' },
      'O +SE': { code: 'O +SE', label: 'Folga + Serviço Externo', hours: 'Folga + SE', bg: '#15803d', text: '#fef08a' },
      PAT: { code: 'PAT', label: 'Plano Anual de Tiro', hours: '08:00 - 16:00', bg: '#b45309', text: '#ffffff' }
    };

    const MONTH_NAMES = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    const WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

    function createInitialState() {
      return {
        elements: [],
        nextElementId: 1,
        guests: [],
        nextGuestId: 1,
        preferredElementId: null,
        selectedElement: null,
        elementsSortMode: 'scaleNum',
        displayMode: 'individual',
        viewMode: 'month',
        focusedDate: formatDateISO(new Date()),
        appBgColor: '#ffffff',
        shiftSchemaVersion: 3,
        accessLevelSchemaVersion: 2,
        t1Minus1: false,
        shifts: JSON.parse(JSON.stringify(DEFAULT_SHIFTS)),
        userPrefs: {},
        userPermissions: {}, // { [elementId]: { [permKey]: boolean } }
        schedules: [],
        swapRules: [],
        manualOverrides: {},
        notes: {},
        escaladorNotes: {}
      };
    }

    let appState = loadState();

    function getThreeYearsAheadISO(baseDateISO) {
      const d = parseDateISO(baseDateISO);
      d.setFullYear(d.getFullYear() + 3);
      return formatDateISO(d);
    }

    function advanceRollingSchedulesToToday(persist = false) {
      if (!appState || !Array.isArray(appState.schedules)) return false;
      const todayISO = formatDateISO(new Date());
      const targetEndISO = getThreeYearsAheadISO(todayISO);
      let changed = false;
      appState.schedules.forEach((sch) => {
        if (!sch || !sch.autoRolling || !sch.startDate) return;
        const minEnd = targetEndISO >= sch.startDate ? targetEndISO : getThreeYearsAheadISO(sch.startDate);
        if (!sch.endDate || sch.endDate < minEnd) {
          sch.endDate = minEnd;
          changed = true;
        }
      });
      if (changed && persist) saveState();
      return changed;
    }

    advanceRollingSchedulesToToday(false);

    function getEasterSunday(year) {
      const a = year % 19;
      const b = Math.floor(year / 100);
      const c = year % 100;
      const d = Math.floor(b / 4);
      const e = b % 4;
      const f = Math.floor((b + 8) / 25);
      const g = Math.floor((b - f + 1) / 3);
      const h = (19 * a + b - d - g + 15) % 30;
      const i = Math.floor(c / 4);
      const k = c % 4;
      const l = (32 + 2 * e + 2 * i - h - k) % 7;
      const m = Math.floor((a + 11 * h + 22 * l) / 451);
      const month = Math.floor((h + l - 7 * m + 114) / 31);
      const day = ((h + l - 7 * m + 114) % 31) + 1;
      return new Date(year, month - 1, day, 12, 0, 0, 0);
    }

    const holidaysCache = {};
    function getHolidayName(dateISO) {
      const year = Number(dateISO.slice(0, 4));
      if (!holidaysCache[year]) {
        const map = {
          [`${year}-01-01`]: 'Ano Novo',
          [`${year}-04-25`]: 'Dia da Liberdade',
          [`${year}-05-01`]: 'Dia do Trabalhador',
          [`${year}-06-10`]: 'Dia de Portugal',
          [`${year}-08-15`]: 'Assunção de Nossa Senhora',
          [`${year}-10-05`]: 'Implantação da República',
          [`${year}-11-01`]: 'Todos os Santos',
          [`${year}-12-01`]: 'Restauração da Independência',
          [`${year}-12-08`]: 'Imaculada Conceição',
          [`${year}-12-25`]: 'Natal'
        };
        const easter = getEasterSunday(year);
        const easterISO = formatDateISO(easter);
        map[addDaysISO(easterISO, -47)] = 'Carnaval';
        map[addDaysISO(easterISO, -2)] = 'Sexta-feira Santa';
        map[easterISO] = 'Páscoa';
        map[addDaysISO(easterISO, 60)] = 'Corpo de Deus';
        holidaysCache[year] = map;
      }
      return holidaysCache[year][dateISO] || null;
    }

    function formatTitleCasePT(str) {
      return String(str || '')
        .toLowerCase()
        .replace(/(^|[\s-])([^\s-])/g, (_, sep, ch) => sep + ch.toUpperCase());
    }
    window.formatTitleCasePT = formatTitleCasePT;

    function getFirstAndLastName(fullName) {
      const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
      if (parts.length <= 1) return parts[0] || '';
      return `${parts[0]} ${parts[parts.length - 1]}`;
    }

    function getElementDisplayName(el) {
      if (!el) return '';
      if (el.usualName && String(el.usualName).trim()) return String(el.usualName).trim();
      return getFirstAndLastName(el.name);
    }

    function getElementDisplayNameUpper(el) {
      return getElementDisplayName(el).toUpperCase();
    }

    function formatElementShortLabel(el) {
      if (!el) return '';
      const shortName = getElementDisplayNameUpper(el);
      const nr = el.scaleNum ? `[${el.scaleNum}] ` : '';
      return `${nr}${shortName}`;
    }

    function formatElementScaleOnly(el) {
      if (!el) return '';
      return el.scaleNum ? String(el.scaleNum) : getElementDisplayNameUpper(el);
    }

    function formatOwnerInParens(ownerEl) {
      if (!ownerEl) return '';
      const ownerName = getElementDisplayNameUpper(ownerEl) || formatElementScaleOnly(ownerEl);
      const ownerScale = ownerEl.scaleNum ? ` #${ownerEl.scaleNum}` : '';
      return ownerName ? ` (${ownerName}${ownerScale})` : '';
    }

    function formatElementAbbreviatedName(el) {
      if (!el) return '';
      if (el.scaleName && String(el.scaleName).trim()) return String(el.scaleName).trim().toUpperCase();
      const parts = String(el.name || '').trim().split(/\s+/).filter(Boolean);
      if (parts.length === 0) return '';
      if (parts.length === 1) return parts[0].toUpperCase();
      return `${parts[0][0].toUpperCase()}. ${parts[parts.length - 1].toUpperCase()}`;
    }

    function formatElementFirstLastAndScale(el) {
      if (!el) return '';
      const flName = getElementDisplayNameUpper(el);
      const scalePart = el.scaleNum ? `, Nr. ${el.scaleNum}` : '';
      return `${flName}${scalePart}`;
    }

    function parseDateISO(iso) {
      const [y, m, d] = iso.split('-').map(Number);
      return new Date(y, m - 1, d, 12, 0, 0, 0);
    }

    function formatDateISO(dateObj) {
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, '0');
      const d = String(dateObj.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function formatDatePT(iso) {
      if (!iso) return '';
      const [y, m, d] = iso.split('-');
      return `${d}/${m}/${y}`;
    }

    function diffDays(isoStart, isoEnd) {
      const a = parseDateISO(isoStart);
      const b = parseDateISO(isoEnd);
      return Math.round((b - a) / 86400000);
    }

    function addDaysISO(iso, days) {
      const d = parseDateISO(iso);
      d.setDate(d.getDate() + days);
      return formatDateISO(d);
    }

    function rangesOverlap(startA, endA, startB, endB) {
      return startA <= endB && startB <= endA;
    }

    function mod(n, m) {
      return ((n % m) + m) % m;
    }

    function getMondayOfWeek(iso) {
      const d = parseDateISO(iso);
      const day = d.getDay();
      const diff = day === 0 ? -6 : 1 - day;
      d.setDate(d.getDate() + diff);
      return formatDateISO(d);
    }

    function getElementById(id) {
      return appState.elements.find((e) => Number(e.id) === Number(id)) || null;
    }

    function elementHasEmail(elementId) {
      const el = getElementById(elementId);
      return Boolean(el && String(el.email || '').trim() !== '');
    }

    function buildSwapApprovalsAndStatus(participantIds, requesterId) {
      const uniqueIds = Array.from(new Set((participantIds || []).map(Number).filter((id) => id > 0)));
      const approvals = {};
      const notifiedIds = [];
      const curUid = Number(requesterId || getCurrentUserId() || 0);
      uniqueIds.forEach((pid) => {
        const hasEmail = elementHasEmail(pid);
        if (pid === curUid || !hasEmail) {
          approvals[pid] = true;
        } else {
          approvals[pid] = false;
          notifiedIds.push(pid);
        }
      });
      return { approvals, status: notifiedIds.length === 0 ? 'approved' : 'pending', notifiedIds };
    }

    const CORE_SHIFT_KEYS = ['T0', 'T1', 'T2', 'T3', 'DIURNO', 'O', 'F', 'A', 'AS', 'DC', 'GF', 'GT', 'O +SE', 'PAT'];

    function getAllShiftKeys() {
      const userShifts = getUserShifts();
      const extraKeys = Object.keys(userShifts).filter((k) => !CORE_SHIFT_KEYS.includes(k));
      return [...CORE_SHIFT_KEYS, ...extraKeys];
    }

    function getShiftConfig(code) {
      const userShifts = getUserShifts();
      return userShifts[code] || DEFAULT_SHIFTS[code] || {
        code: String(code || '?'),
        label: String(code || 'Turno'),
        hours: '',
        bg: '#334155',
        text: '#ffffff'
      };
    }

    function normalizeAppState(parsed) {
      const base = createInitialState();
      if (!parsed || typeof parsed !== 'object') return base;
      const rawElements = Array.isArray(parsed.elements) ? parsed.elements : [];
      const maxElemId = rawElements.reduce((acc, el) => Math.max(acc, Number(el && el.id) || 0), 0);
      const rawGuests = Array.isArray(parsed.guests) ? parsed.guests : [];
      const maxGuestId = rawGuests.reduce((acc, g) => Math.max(acc, Number(g && g.id) || 0), 0);
      return {
        ...base,
        ...parsed,
        shiftSchemaVersion: 3,
        accessLevelSchemaVersion: 2,
        nextElementId: Math.max(Number(parsed.nextElementId) || 1, maxElemId + 1),
        guests: rawGuests,
        nextGuestId: Math.max(Number(parsed.nextGuestId) || 1, maxGuestId + 1),
        appBgColor: parsed.appBgColor || '#ffffff',
        t1Minus1: Boolean(parsed.t1Minus1),
        shifts: { ...DEFAULT_SHIFTS, ...(parsed.shifts || {}) },
        userPrefs: (parsed.userPrefs && typeof parsed.userPrefs === 'object') ? parsed.userPrefs : {},
        userPermissions: (parsed.userPermissions && typeof parsed.userPermissions === 'object') ? parsed.userPermissions : {},
        elements: rawElements,
        schedules: Array.isArray(parsed.schedules) ? parsed.schedules : [],
        swapRules: Array.isArray(parsed.swapRules) ? parsed.swapRules : [],
        manualOverrides: (parsed.manualOverrides && typeof parsed.manualOverrides === 'object') ? parsed.manualOverrides : {},
        notes: (parsed.notes && typeof parsed.notes === 'object') ? parsed.notes : {},
        escaladorNotes: (parsed.escaladorNotes && typeof parsed.escaladorNotes === 'object') ? parsed.escaladorNotes : {}
      };
    }

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return createInitialState();
        return normalizeAppState(JSON.parse(raw));
      } catch (e) {
        return createInitialState();
      }
    }

    let lastLocalStorageError = '';

    function saveState(skipCloudSync = false, navOnly = false) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
        lastLocalStorageError = '';
      } catch (e) {
        const errName = (e && e.name) ? e.name : 'Erro';
        lastLocalStorageError = errName;
        if (typeof showToast === 'function') showToast(`Aviso armazenamento local (${errName}).`);
      }
      if (!skipCloudSync && !navOnly && typeof canUserAutoSyncToDrive === 'function' && canUserAutoSyncToDrive()) {
        if (typeof scheduleAppsScriptAutoSync === 'function') scheduleAppsScriptAutoSync();
      }
    }
