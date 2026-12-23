/* Turnos EP — Módulo Central de Utilitários, Datas, Feriados, Nomes e Gestos (v1.0.0) */
(function (global) {
  'use strict';

  const DEFAULT_MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const DEFAULT_WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const holidaysCache = {};

  function getMonthNames() {
    return (typeof global.MONTH_NAMES !== 'undefined' && Array.isArray(global.MONTH_NAMES))
      ? global.MONTH_NAMES
      : DEFAULT_MONTH_NAMES;
  }

  function getWeekdayShort() {
    return (typeof global.WEEKDAY_SHORT !== 'undefined' && Array.isArray(global.WEEKDAY_SHORT))
      ? global.WEEKDAY_SHORT
      : DEFAULT_WEEKDAY_SHORT;
  }

  function parseDateISO(iso) {
    const [y, m, d] = String(iso || '').split('-').map(Number);
    return new Date(y || 1970, (m || 1) - 1, d || 1, 12, 0, 0, 0);
  }

  function formatDateISO(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDatePT(iso) {
    if (!iso) return '';
    const parts = String(iso).split('-');
    if (parts.length !== 3) return String(iso);
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function diffDays(isoStart, isoEnd) {
    const a = parseDateISO(isoStart);
    const b = parseDateISO(isoEnd);
    return Math.round((b - a) / 86400000);
  }

  function addDaysISO(iso, days) {
    const d = parseDateISO(iso);
    d.setDate(d.getDate() + Number(days || 0));
    return formatDateISO(d);
  }

  function rangesOverlap(startA, endA, startB, endB) {
    return startA <= endB && startB <= endA;
  }

  function mod(n, m) {
    return ((Number(n) % Number(m)) + Number(m)) % Number(m);
  }

  function getMondayOfWeek(iso) {
    const d = parseDateISO(iso);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return formatDateISO(d);
  }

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

  function getHolidayName(dateISO) {
    if (!dateISO) return null;
    const year = Number(String(dateISO).slice(0, 4));
    if (Number.isNaN(year)) return null;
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
      const easterISO = formatDateISO(getEasterSunday(year));
      map[addDaysISO(easterISO, -47)] = 'Carnaval';
      map[addDaysISO(easterISO, -2)] = 'Sexta-feira Santa';
      map[easterISO] = 'Páscoa';
      map[addDaysISO(easterISO, 60)] = 'Corpo de Deus';
      holidaysCache[year] = map;
    }
    return holidaysCache[year][dateISO] || null;
  }

  function isWeekendOrHolidayDate(dateISO) {
    if (!dateISO) return false;
    const dow = parseDateISO(dateISO).getDay();
    return dow === 0 || dow === 6 || Boolean(getHolidayName(dateISO));
  }

  function formatTitleCasePT(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/(^|[\s-])([^\s-])/g, (_, sep, ch) => sep + ch.toUpperCase());
  }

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

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeSearchText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function attachPressHandlers(element, onShortClick, onLongPress, options = {}) {
    if (!element) return;
    const holdMs = Number(options.holdMs || 520);
    const moveThreshold = Number(options.moveThreshold || 10);
    let pressTimer = null;
    let longPressTriggered = false;
    let startX = 0;
    let startY = 0;

    const cancelPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    element.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      longPressTriggered = false;
      startX = e.clientX;
      startY = e.clientY;
      cancelPress();
      pressTimer = setTimeout(() => {
        longPressTriggered = true;
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try { navigator.vibrate(25); } catch (_) {}
        }
        if (typeof onLongPress === 'function') onLongPress(e);
      }, holdMs);
    });

    element.addEventListener('pointermove', (e) => {
      if (!pressTimer) return;
      if (Math.abs(e.clientX - startX) > moveThreshold || Math.abs(e.clientY - startY) > moveThreshold) {
        cancelPress();
      }
    });

    element.addEventListener('pointerup', cancelPress);
    element.addEventListener('pointercancel', cancelPress);
    element.addEventListener('pointerleave', cancelPress);
    element.addEventListener('contextmenu', (e) => e.preventDefault());

    element.addEventListener('click', (e) => {
      if (longPressTriggered) {
        e.preventDefault();
        e.stopPropagation();
        longPressTriggered = false;
        return;
      }
      if (typeof onShortClick === 'function') onShortClick(e);
    });
  }

  const TurnosEPCoreUtils = {
    getMonthNames,
    getWeekdayShort,
    parseDateISO,
    formatDateISO,
    formatDatePT,
    diffDays,
    addDaysISO,
    rangesOverlap,
    mod,
    getMondayOfWeek,
    getEasterSunday,
    getHolidayName,
    isWeekendOrHolidayDate,
    formatTitleCasePT,
    getFirstAndLastName,
    getElementDisplayName,
    getElementDisplayNameUpper,
    formatElementShortLabel,
    escapeHtml,
    normalizeSearchText,
    attachPressHandlers
  };

  global.TurnosEPCoreUtils = TurnosEPCoreUtils;

  // Expõe aliases sem sobrepor implementações já carregadas
  const aliases = {
    parseDateISO,
    formatDateISO,
    formatDatePT,
    diffDays,
    addDaysISO,
    rangesOverlap,
    mod,
    getMondayOfWeek,
    getEasterSunday,
    getHolidayName,
    isWeekendOrHolidayDate,
    formatTitleCasePT,
    getFirstAndLastName,
    getElementDisplayName,
    getElementDisplayNameUpper,
    formatElementShortLabel,
    escapeHtml,
    normalizeSearchText,
    attachPressHandlers
  };
  Object.keys(aliases).forEach((k) => {
    if (typeof global[k] !== 'function') {
      global[k] = aliases[k];
    }
  });
})(window);
