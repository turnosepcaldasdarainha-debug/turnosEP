/* Turnos EP — Motor de Turnos com chaves canónicas de notas (T0-1 independente) */
const WORK_SHIFT_CODES = ['T0', 'T1', 'T2', 'T3'];
const ABSENCE_SCHEDULE_CODES = ['A', 'F', 'AS', 'DC', 'GF', 'GT', 'PAT'];

function isAbsenceScheduleCode(code) { return ABSENCE_SCHEDULE_CODES.includes(String(code || '').trim().toUpperCase()); }
function isFolgaShiftCode(code) { const c = String(code || '').trim().toUpperCase(); return c === 'O' || c === 'O +SE'; }

function resolveCanonicalNoteDateAndKey(dateISO, elementId, shiftKey = '', item = null) {
  const uid = typeof getCurrentUserId === 'function' ? getCurrentUserId() : null;
  const isOwn = Boolean(uid && Number(elementId) === Number(uid));
  const t0Minus1 = typeof getUserT1Minus1 === 'function' ? getUserT1Minus1() : false;
  const rawShift = String(shiftKey || (item && item.code) || '');
  const isT0Shift = rawShift.toUpperCase().startsWith('T0');
  const shiftedByFlag = Boolean(item && item.isShiftedT1);
  const realDateISO = (isOwn && t0Minus1 && (shiftedByFlag || isT0Shift)) ? addDaysISO(dateISO, 1) : dateISO;
  const normalizedShiftKey = isT0Shift ? 'T0_0' : shiftKey;
  return { realDateISO, normalizedShiftKey };
}

function getManualBaseOverrideOnDate(elementId, dateISO) {
  const mk = `${dateISO}|${elementId}`;
  const raw = appState.manualOverrides && appState.manualOverrides[mk];
  if (!Array.isArray(raw)) return false;
  return raw.length === 0 || raw.some((it) => it && (CORE_SHIFT_KEYS.includes(it.code) || Boolean(it.baseOverridden)));
}

function getManualItemsForElement(elementId, dateISO) {
  const mk = `${dateISO}|${elementId}`;
  if (!appState.manualOverrides || !Array.isArray(appState.manualOverrides[mk])) return null;
  if (!getManualBaseOverrideOnDate(elementId, dateISO)) return null;
  return appState.manualOverrides[mk].filter((it) => it && CORE_SHIFT_KEYS.includes(it.code)).map((it) => ({ ...it, isManual: true }));
}

function getManualPersonalCustomItemsForElement(elementId, dateISO) {
  const mk = `${dateISO}|${elementId}`;
  if (!appState.manualOverrides || !Array.isArray(appState.manualOverrides[mk])) return [];
  return appState.manualOverrides[mk].filter((it) => it && !CORE_SHIFT_KEYS.includes(it.code)).map((it) => ({ ...it, isManual: true }));
}

function getDayItemsForElement(elementId, dateISO) {
  const elId = Number(elementId);
  const manual = getManualItemsForElement(elId, dateISO);
  const custom = getManualPersonalCustomItemsForElement(elId, dateISO);
  let baseList = manual !== null ? manual : [];

  if (manual === null) {
    for (let i = (appState.schedules || []).length - 1; i >= 0; i--) {
      const sch = appState.schedules[i];
      if (Number(sch.elementId) !== elId) continue;
      if (dateISO >= sch.startDate && dateISO <= sch.endDate) {
        const rawCycle = String(sch.startCycleIndex ?? '').toUpperCase();
        const code = isAbsenceScheduleCode(rawCycle) ? rawCycle : (rawCycle === 'DIURNO' ? 'DIURNO' : CYCLE_SEQUENCE[mod(Number(sch.startCycleIndex) + diffDays(sch.startDate, dateISO), 6)]);
        baseList = [{ code, swapped: false, note: '' }];
        break;
      }
    }
  }

  if (getUserT1Minus1()) {
    baseList = baseList.filter((it) => it.code !== 'T0');
    const nextISO = addDaysISO(dateISO, 1);
    const nextManual = getManualItemsForElement(elId, nextISO);
    const nextSch = (appState.schedules || []).find((sch) => Number(sch.elementId) === elId && nextISO >= sch.startDate && nextISO <= sch.endDate);
    const nextCode = nextManual !== null
      ? (nextManual.find((it) => it.code === 'T0') ? 'T0' : null)
      : (nextSch && !isAbsenceScheduleCode(nextSch.startCycleIndex) && String(nextSch.startCycleIndex).toUpperCase() !== 'DIURNO' && CYCLE_SEQUENCE[mod(Number(nextSch.startCycleIndex) + diffDays(nextSch.startDate, nextISO), 6)] === 'T0' ? 'T0' : null);
    if (nextCode === 'T0') {
      baseList = baseList.filter((it) => it.code !== 'O');
      baseList.push({ code: 'T0', isShiftedT1: true, swapped: false, note: `T0 antecipado de ${formatDatePT(nextISO)}` });
    }
  }

  return [...baseList, ...custom];
}

function getNote(dateISO, elementId, shiftKey = '', item = null) {
  const u = getUserNotePrefix();
  const { realDateISO, normalizedShiftKey } = resolveCanonicalNoteDateAndKey(dateISO, elementId, shiftKey, item);
  const candidates = [
    normalizedShiftKey ? `${u}${realDateISO}|${elementId}|${normalizedShiftKey}` : '',
    `${u}${realDateISO}|${elementId}`,
    shiftKey ? `${u}${dateISO}|${elementId}|${shiftKey}` : '',
    `${u}${dateISO}|${elementId}`
  ].filter(Boolean);
  for (const k of candidates) {
    if (appState.notes && appState.notes[k]) return appState.notes[k];
  }
  return '';
}

function getShiftNoteOnly(dateISO, elementId, shiftKey) {
  return getNote(dateISO, elementId, shiftKey);
}

function setNote(dateISO, elementId, text, shiftKey = '', item = null) {
  const myUid = getCurrentUserId();
  if (!myUid || Number(elementId) !== Number(myUid)) return;
  const u = getUserNotePrefix();
  const { realDateISO, normalizedShiftKey } = resolveCanonicalNoteDateAndKey(dateISO, elementId, shiftKey, item);
  const key = normalizedShiftKey ? `${u}${realDateISO}|${elementId}|${normalizedShiftKey}` : `${u}${realDateISO}|${elementId}`;
  const clean = String(text || '').trim();
  if (clean) appState.notes[key] = clean;
  else { delete appState.notes[key]; if (typeof window.recordDeletedEntity === 'function') window.recordDeletedEntity('note', key); }

  const legacyKeys = [`${u}${dateISO}|${elementId}`, shiftKey ? `${u}${dateISO}|${elementId}|${shiftKey}` : '', `${u}${realDateISO}|${elementId}`].filter((k) => k && k !== key);
  legacyKeys.forEach((lk) => { if (appState.notes[lk]) { delete appState.notes[lk]; if (typeof window.recordDeletedEntity === 'function') window.recordDeletedEntity('note', lk); } });
  saveState();
  if (typeof renderActiveView === 'function') renderActiveView();
}

function hasAnyNoteForElementOnDate(dateISO, elementId) {
  const items = getDayItemsForElement(elementId, dateISO);
  if (items.some((it, idx) => hasNoteForShiftItem(dateISO, elementId, it, idx))) return true;
  const prefix = `${getUserNotePrefix()}${dateISO}|${elementId}`;
  return Object.keys(appState.notes || {}).some((k) => (k === prefix || k.startsWith(`${prefix}|`)) && Boolean(appState.notes[k]));
}

function hasNoteForShiftItem(dateISO, elementId, item, itemIndex = 0) {
  const uid = getCurrentUserId();
  if (!uid || Number(elementId) !== Number(uid) || !item) return false;
  return Boolean(getNote(dateISO, elementId, `${item.code}_${itemIndex}`, item));
}

function snapshotCalendarDiffState(state = appState) {
  return { manualOverrides: JSON.parse(JSON.stringify((state && state.manualOverrides) || {})), notes: JSON.parse(JSON.stringify((state && state.notes) || {})), swapRules: JSON.parse(JSON.stringify((state && state.swapRules) || [])), schedules: JSON.parse(JSON.stringify((state && state.schedules) || [])) };
}
function applyCalendarUpdateAfterDiff() { if (typeof renderActiveView === 'function') renderActiveView(); }
function openChoiceDialog({ title, text, buttons = [] }) {
  const dlg = document.getElementById('choiceDialog');
  if (!dlg) return;
  document.getElementById('choiceTitle').textContent = title;
  document.getElementById('choiceText').textContent = text;
  const wrap = document.getElementById('choiceButtons');
  wrap.innerHTML = '';
  buttons.forEach((b) => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = b.label;
    btn.className = b.className || 'flex-1 py-2.5 px-3 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs';
    btn.addEventListener('click', () => { if (!b.onClick || b.onClick('') !== false) dlg.classList.add('hidden'); });
    wrap.appendChild(btn);
  });
  dlg.classList.remove('hidden');
}
function attachPressHandlers(el, onShort, onLong) {
  let timer = null, fired = false;
  el.addEventListener('pointerdown', () => { fired = false; timer = setTimeout(() => { fired = true; onLong(); }, 520); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => el.addEventListener(ev, () => clearTimeout(timer)));
  el.addEventListener('click', (e) => { if (fired) { e.preventDefault(); fired = false; return; } onShort(e); });
}
function getSwapPartnersOnDate() { return []; }
function hasPendingSwapRequestOnDate() { return false; }
function getElementDayStatusForNormalSwap() { return { valid: false, isFolga: false, workShifts: [] }; }
function canElementCoverShiftOnDate() { return false; }
function isDayEligibleForQuickNormalSwap() { return false; }
function getEligibleNormalSwapCoveringElements() { return []; }
function getEligibleDestrocaShiftsForSwap() { return []; }
function renderEligibleTargetChecklistHTML() { return ''; }
function hasDiurnoShiftOnDate() { return false; }
function wouldCauseThreeConsecutiveShifts() { return false; }
function isManualAvulsoCompatibleWithCertas() { return true; }
function inspectNormalSwapsAgainstCertasRange() { return { conflicts: [], compatible: [] }; }
