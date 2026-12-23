/* Turnos EP — Módulo Central de Utilitários, Datas, Feriados, Nomes e Gestos (v1.0.1) */
(function (global) {
  'use strict';

  const DEFAULT_MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const DEFAULT_WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const holidaysCache = {};

  function parseDateISO(iso) {
    const [y, m, d] = String(iso || '').split('-').map(Number);
    return new Date(y || 1970, (m || 1) - 1, d || 1, 12, 0, 0, 0);
  }
  function formatDateISO(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function formatDatePT(iso) {
    if (!iso) return '';
    const p = String(iso).split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : String(iso);
  }
  function diffDays(isoStart, isoEnd) {
    return Math.round((parseDateISO(isoEnd) - parseDateISO(isoStart)) / 86400000);
  }
  function addDaysISO(iso, days) {
    const d = parseDateISO(iso);
    d.setDate(d.getDate() + Number(days || 0));
    return formatDateISO(d);
  }
  function rangesOverlap(startA, endA, startB, endB) { return startA <= endB && startB <= endA; }
  function mod(n, m) { return ((Number(n) % Number(m)) + Number(m)) % Number(m); }
  function getMondayOfWeek(iso) {
    const d = parseDateISO(iso);
    const day = d.getDay();
    d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
    return formatDateISO(d);
  }
  function getEasterSunday(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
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
        [`${year}-01-01`]: 'Ano Novo', [`${year}-04-25`]: 'Dia da Liberdade', [`${year}-05-01`]: 'Dia do Trabalhador',
        [`${year}-06-10`]: 'Dia de Portugal', [`${year}-08-15`]: 'Assunção de Nossa Senhora', [`${year}-10-05`]: 'Implantação da República',
        [`${year}-11-01`]: 'Todos os Santos', [`${year}-12-01`]: 'Restauração da Independência', [`${year}-12-08`]: 'Imaculada Conceição',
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
  function formatTitleCasePT(str) {
    return String(str || '').toLowerCase().replace(/(^|[\s-])([^\s-])/g, (_, sep, ch) => sep + ch.toUpperCase());
  }
  function getFirstAndLastName(fullName) {
    const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    return parts.length <= 1 ? (parts[0] || '') : `${parts[0]} ${parts[parts.length - 1]}`;
  }
  function getElementDisplayName(el) {
    if (!el) return '';
    return (el.usualName && String(el.usualName).trim()) ? String(el.usualName).trim() : getFirstAndLastName(el.name);
  }
  function getElementDisplayNameUpper(el) { return getElementDisplayName(el).toUpperCase(); }
  function formatElementShortLabel(el) {
    if (!el) return '';
    return `${el.scaleNum ? `[${el.scaleNum}] ` : ''}${getElementDisplayNameUpper(el)}`;
  }
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  global.escapeHtml = escapeHtml;
  global.TurnosEPCoreUtils = { parseDateISO, formatDateISO, formatDatePT, diffDays, addDaysISO, rangesOverlap, mod, getMondayOfWeek, getHolidayName, formatTitleCasePT, getFirstAndLastName, getElementDisplayName, getElementDisplayNameUpper, formatElementShortLabel, escapeHtml };
})(window);
