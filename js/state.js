/* Turnos EP — v9.14.05 */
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
        elementsSortMode: 'scaleNum', // 'scaleNum' | 'alpha' | 'category'
        displayMode: 'individual', // 'individual' | 'el_trocas' | 'all'
        viewMode: 'month', // 'month' | 'week' | 'day'
        focusedDate: formatDateISO(new Date()),
        appBgColor: '#ffffff',
        shiftSchemaVersion: 3,
        accessLevelSchemaVersion: 2,
        t1Minus1: false,
        shifts: JSON.parse(JSON.stringify(DEFAULT_SHIFTS)),
        userPrefs: {}, // Personalização individual por utilizador/convidado
        schedules: [], // { id, elementId, startDate, endDate, startCycleIndex }
        swapRules: [], // Trocas Normais e Trocas Certas (1/2 e 2/4)
        manualOverrides: {}, // { "YYYY-MM-DD|elementId": [{ code, swapped, note }] }
        notes: {}, // { "uX|YYYY-MM-DD|elementId": "texto" }
        escaladorNotes: {}, // { "YYYY-MM-DD|elementId|shiftKey": { text, sendToEscalaDiaria, shiftCode, authorId, updatedAt } }
        roleOverrides: [] // { id, elementId, role, startDate, endDate, note }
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
      if (changed && persist) {
        saveState();
      }
      return changed;
    }

    advanceRollingSchedulesToToday(false);

    /* ==================== FERIADOS NACIONAIS PORTUGAL ==================== */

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

    /* ==================== FORMATAÇÃO DE NOMES & ETIQUETAS ==================== */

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
      if (!el) return '';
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

    /* ==================== UTILITÁRIOS DE DATA ==================== */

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
      const uniqueIds = Array.from(
        new Set((participantIds || []).map(Number).filter((id) => id > 0))
      );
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

      const status = notifiedIds.length === 0 ? 'approved' : 'pending';
      return { approvals, status, notifiedIds };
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

    function isPersonalCustomShiftCode(code, elementId = null) {
      const c = String(code || '').trim().toUpperCase();
      if (!c || CORE_SHIFT_KEYS.includes(c) || WORK_SHIFT_CODES.includes(c) || c === 'O' || c === 'O +SE' || isAbsenceScheduleCode(c)) {
        return false;
      }
      const targetElId = elementId !== null ? elementId : (typeof getCurrentUserId === 'function' ? getCurrentUserId() : null);
      if (!targetElId) return true;
      return doesShiftExistForElement(targetElId, c);
    }

    const LEGACY_SHIFT_CODE_MAP = { T1: 'T0', T2: 'T1', T3: 'T2', T4: 'T3' };
    const LEGACY_SHIFT_LABEL_MAP = {
      '1.º Turno': 'Turno 0',
      '2.º Turno': 'Turno 1',
      '3.º Turno': 'Turno 2',
      '4.º Turno': 'Turno 3'
    };

    function mapLegacyShiftCode(code) {
      if (!code || typeof code !== 'string') return code;
      if (code.includes('|')) {
        const [c, suffix] = code.split('|');
        return `${LEGACY_SHIFT_CODE_MAP[c] || c}|${suffix}`;
      }
      return LEGACY_SHIFT_CODE_MAP[code] || code;
    }

    function migrateLegacyShiftSchema(parsed) {
      if (!parsed || typeof parsed !== 'object') return parsed;
      if (Number(parsed.shiftSchemaVersion) >= 2) return parsed;

      const rawShifts = (parsed.shifts && typeof parsed.shifts === 'object') ? parsed.shifts : {};
      const hasLegacyShifts = Boolean(rawShifts.T4 || (rawShifts.T1 && !rawShifts.T0));
      const migratedShifts = JSON.parse(JSON.stringify(DEFAULT_SHIFTS));

      if (hasLegacyShifts) {
        Object.keys(rawShifts).forEach((k) => {
          const item = rawShifts[k];
          if (!item || typeof item !== 'object') return;
          if (LEGACY_SHIFT_CODE_MAP[k]) {
            const newKey = LEGACY_SHIFT_CODE_MAP[k];
            const def = DEFAULT_SHIFTS[newKey];
            migratedShifts[newKey] = {
              ...def,
              ...item,
              code: item.code === k ? newKey : (LEGACY_SHIFT_CODE_MAP[item.code] || item.code || newKey),
              label: LEGACY_SHIFT_LABEL_MAP[item.label] || item.label || def.label
            };
          } else {
            migratedShifts[k] = { ...item };
          }
        });
      } else {
        Object.assign(migratedShifts, rawShifts);
      }

      const migratedSwaps = Array.isArray(parsed.swapRules)
        ? parsed.swapRules.map((r) => {
            if (!r || typeof r !== 'object' || r.category !== 'normal') return r;
            return {
              ...r,
              shiftCode: mapLegacyShiftCode(r.shiftCode),
              shiftCode1: mapLegacyShiftCode(r.shiftCode1),
              shiftCode2: mapLegacyShiftCode(r.shiftCode2)
            };
          })
        : [];

      const migratedManual = {};
      if (parsed.manualOverrides && typeof parsed.manualOverrides === 'object') {
        Object.keys(parsed.manualOverrides).forEach((mk) => {
          const arr = parsed.manualOverrides[mk];
          migratedManual[mk] = Array.isArray(arr)
            ? arr.map((it) => (it && typeof it === 'object' ? { ...it, code: mapLegacyShiftCode(it.code) } : it))
            : arr;
        });
      }

      const migratedNotes = {};
      if (parsed.notes && typeof parsed.notes === 'object') {
        Object.keys(parsed.notes).forEach((nk) => {
          const newKey = nk.replace(/\|(T[1-4])_(\d+)$/, (_, c, idx) => `|${LEGACY_SHIFT_CODE_MAP[c] || c}_${idx}`);
          migratedNotes[newKey] = parsed.notes[nk];
        });
      }

      return {
        ...parsed,
        shiftSchemaVersion: 2,
        shifts: migratedShifts,
        swapRules: migratedSwaps,
        manualOverrides: migratedManual,
        notes: migratedNotes
      };
    }

    const V2_TO_V3_CODE_MAP = { F: 'O', FER: 'F', FLT: 'A' };

    function mapV2ToV3Code(code) {
      if (!code || typeof code !== 'string') return code;
      const upper = code.trim().toUpperCase();
      if (V2_TO_V3_CODE_MAP[upper]) return V2_TO_V3_CODE_MAP[upper];
      return code;
    }

    function migrateShiftMapV2ToV3(rawMap) {
      const src = (rawMap && typeof rawMap === 'object') ? rawMap : {};
      const out = JSON.parse(JSON.stringify(DEFAULT_SHIFTS));
      Object.keys(src).forEach((k) => {
        const item = src[k];
        if (!item || typeof item !== 'object') return;
        if (k === 'F') {
          out.O = {
            ...DEFAULT_SHIFTS.O,
            ...item,
            code: (!item.code || String(item.code).toUpperCase() === 'F') ? 'O' : item.code,
            label: DEFAULT_SHIFTS.O.label,
            hours: DEFAULT_SHIFTS.O.hours
          };
        } else if (k === 'FER') {
          out.F = {
            ...DEFAULT_SHIFTS.F,
            ...item,
            code: (!item.code || String(item.code).toUpperCase() === 'FER') ? 'F' : item.code,
            label: DEFAULT_SHIFTS.F.label,
            hours: DEFAULT_SHIFTS.F.hours
          };
        } else if (k === 'FLT') {
          out.A = {
            ...DEFAULT_SHIFTS.A,
            ...item,
            code: (!item.code || String(item.code).toUpperCase() === 'FLT') ? 'A' : item.code,
            label: DEFAULT_SHIFTS.A.label,
            hours: DEFAULT_SHIFTS.A.hours
          };
        } else if (DEFAULT_SHIFTS[k]) {
          out[k] = {
            ...DEFAULT_SHIFTS[k],
            ...item,
            label: DEFAULT_SHIFTS[k].label,
            hours: k === 'DIURNO' ? (item.hours || DEFAULT_SHIFTS.DIURNO.hours) : DEFAULT_SHIFTS[k].hours
          };
        } else {
          out[k] = { ...item };
        }
      });
      return out;
    }

    function migrateShiftSchemaV2ToV3(parsed) {
      if (!parsed || typeof parsed !== 'object') return parsed;
      if (Number(parsed.shiftSchemaVersion || 1) >= 3) return parsed;

      const migratedShifts = migrateShiftMapV2ToV3(parsed.shifts);

      const migratedUserPrefs = {};
      if (parsed.userPrefs && typeof parsed.userPrefs === 'object') {
        Object.keys(parsed.userPrefs).forEach((uk) => {
          const up = parsed.userPrefs[uk];
          if (up && typeof up === 'object') {
            migratedUserPrefs[uk] = {
              ...up,
              shifts: up.shifts ? migrateShiftMapV2ToV3(up.shifts) : JSON.parse(JSON.stringify(DEFAULT_SHIFTS))
            };
          } else {
            migratedUserPrefs[uk] = up;
          }
        });
      }

      const migratedSchedules = Array.isArray(parsed.schedules)
        ? parsed.schedules.map((sch) => {
            if (!sch || typeof sch !== 'object') return sch;
            const rawIdx = String(sch.startCycleIndex ?? '').trim().toUpperCase();
            if (rawIdx === 'FER') return { ...sch, startCycleIndex: 'F' };
            if (rawIdx === 'FLT') return { ...sch, startCycleIndex: 'A' };
            return sch;
          })
        : [];

      const migratedManual = {};
      if (parsed.manualOverrides && typeof parsed.manualOverrides === 'object') {
        Object.keys(parsed.manualOverrides).forEach((mk) => {
          const arr = parsed.manualOverrides[mk];
          migratedManual[mk] = Array.isArray(arr)
            ? arr.map((it) => (it && typeof it === 'object' ? { ...it, code: mapV2ToV3Code(it.code) } : it))
            : arr;
        });
      }

      const migratedNotes = {};
      if (parsed.notes && typeof parsed.notes === 'object') {
        Object.keys(parsed.notes).forEach((nk) => {
          const newKey = nk.replace(/\|(F|FER|FLT)_(\d+)$/, (_, c, idx) => `|${V2_TO_V3_CODE_MAP[c] || c}_${idx}`);
          migratedNotes[newKey] = parsed.notes[nk];
        });
      }

      return {
        ...parsed,
        shiftSchemaVersion: 3,
        shifts: migratedShifts,
        userPrefs: migratedUserPrefs,
        schedules: migratedSchedules,
        manualOverrides: migratedManual,
        notes: migratedNotes
      };
    }

    function normalizeAppState(parsed) {
      const base = createInitialState();
      if (!parsed || typeof parsed !== 'object') return base;
      const migratedV2 = migrateLegacyShiftSchema(parsed);
      const migrated = migrateShiftSchemaV2ToV3(migratedV2);
      const needsLevelMigration = Number(migrated.accessLevelSchemaVersion || 1) < 2;
      const rawElements = Array.isArray(migrated.elements) ? migrated.elements : [];
      let elementsFormatChanged = false;
      const elements = rawElements.map((el) => {
        if (!el || typeof el !== 'object') return el;
        let updated = el;
        const rawLvl = String(el.level ?? '').trim().toLowerCase();
        if (needsLevelMigration && (rawLvl === '2' || rawLvl === '')) {
          updated = { ...updated, level: '3' };
        }
        const curScaleName = String(updated.scaleName || '').trim();
        const curUsualName = String(updated.usualName || '').trim();
        const nextScaleName = curScaleName ? formatTitleCasePT(curScaleName) : '';
        const nextUsualName = curUsualName ? formatTitleCasePT(curUsualName) : '';
        if (nextScaleName !== curScaleName || nextUsualName !== curUsualName) {
          elementsFormatChanged = true;
          updated = {
            ...updated,
            scaleName: nextScaleName,
            usualName: nextUsualName
          };
        }
        return updated;
      });
      if (elementsFormatChanged) {
        window.__turnosEpPendingElementFormatSync = true;
      }
      const maxElemId = elements.reduce((acc, el) => Math.max(acc, Number(el && el.id) || 0), 0);
      const rawGuests = Array.isArray(migrated.guests) ? migrated.guests : [];
      const guests = rawGuests.map((g) => {
        if (!g || typeof g !== 'object') return g;
        const rawLvl = String(g.level ?? '').trim().toLowerCase();
        if (needsLevelMigration && (rawLvl === '3' || rawLvl === '')) {
          return { ...g, level: '4' };
        }
        return g;
      });
      const maxGuestId = guests.reduce((acc, g) => Math.max(acc, Number(g && g.id) || 0), 0);
      return {
        ...base,
        ...migrated,
        shiftSchemaVersion: 3,
        accessLevelSchemaVersion: 2,
        nextElementId: Math.max(Number(migrated.nextElementId) || 1, maxElemId + 1),
        guests,
        nextGuestId: Math.max(Number(migrated.nextGuestId) || 1, maxGuestId + 1),
        appBgColor: migrated.appBgColor || '#ffffff',
        t1Minus1: Boolean(migrated.t1Minus1),
        shifts: { ...DEFAULT_SHIFTS, ...(migrated.shifts || {}) },
        userPrefs: (migrated.userPrefs && typeof migrated.userPrefs === 'object') ? migrated.userPrefs : {},
        elements,
        schedules: Array.isArray(migrated.schedules) ? migrated.schedules.map((sch) => {
          if (sch && sch.autoRolling && sch.startDate) {
            const todayISO = formatDateISO(new Date());
            const baseISO = sch.startDate > todayISO ? sch.startDate : todayISO;
            const d = parseDateISO(baseISO);
            d.setFullYear(d.getFullYear() + 3);
            const targetEnd = formatDateISO(d);
            if (!sch.endDate || sch.endDate < targetEnd) {
              return { ...sch, endDate: targetEnd };
            }
          }
          return sch;
        }) : [],
        swapRules: Array.isArray(migrated.swapRules) ? migrated.swapRules : [],
        manualOverrides: (migrated.manualOverrides && typeof migrated.manualOverrides === 'object') ? migrated.manualOverrides : {},
        notes: (migrated.notes && typeof migrated.notes === 'object') ? migrated.notes : {},
        escaladorNotes: (migrated.escaladorNotes && typeof migrated.escaladorNotes === 'object') ? migrated.escaladorNotes : {},
        roleOverrides: Array.isArray(migrated.roleOverrides) ? migrated.roleOverrides : [],
        entryMeta: (migrated.entryMeta && typeof migrated.entryMeta === 'object') ? migrated.entryMeta : {
          manualOverrides: {},
          notes: {},
          elements: {},
          schedules: {},
          swaps: {},
          deletedElements: {},
          deletedSchedules: {},
          deletedSwaps: {},
          deletedManualOverrides: {},
          deletedNotes: {}
        }
      };
    }

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return createInitialState();
        const st = normalizeAppState(JSON.parse(raw));
        if (st && st.manualOverrides && typeof st.manualOverrides === 'object') {
          Object.keys(st.manualOverrides).forEach((mk) => {
            const arr = st.manualOverrides[mk];
            if (!Array.isArray(arr)) return;
            const elId = mk.split('|')[1];
            const elShifts = (elId && st.userPrefs && st.userPrefs[String(elId)] && st.userPrefs[String(elId)].shifts) || null;
            const filtered = arr.filter((it) => {
              if (!it || !it.code) return false;
              if (DEFAULT_SHIFTS[it.code]) return true;
              if (elShifts) return Boolean(elShifts[it.code]);
              return true;
            });
            if (filtered.length !== arr.length) {
              if (filtered.length === 0) delete st.manualOverrides[mk];
              else st.manualOverrides[mk] = filtered;
            }
          });
        }
        return st;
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
        const errMsg = (e && e.message) ? e.message : String(e || '');
        lastLocalStorageError = `${errName}${errMsg ? ': ' + errMsg : ''}`;
        console.warn('[Turnos EP] Falha no localStorage:', e);
        showToast(`Aviso armazenamento local (${errName}). A app continua em memória.`);
      }

      if (!skipCloudSync && !navOnly && canUserAutoSyncToDrive()) {
        if (typeof scheduleAppsScriptAutoSync === 'function') {
          scheduleAppsScriptAutoSync();
        }
      }
    }
