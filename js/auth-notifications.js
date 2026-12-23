/* ==================== AUTENTICAÇÃO, NÍVEIS DE ACESSO E NOTIFICAÇÕES (v3.4.0) ==================== */
    const SESSION_KEY = 'turnos_ep_session_v1';
    const APP_LINK_VERSION_KEY = 'turnos_ep_link_version_v1';
    const CURRENT_APP_LINK_SIGNATURE = `${window.location.origin}${window.location.pathname}|${document.title || 'v3.4.0'}`;
    let currentUser = null; // { id, email, level, isGuest, hostElementId, preferredElementId }
    let swapVisibilityMode = 'all_with_pending';
    let pendingFirstLoginTarget = null;
    let lastNotifCount = 0;
    let lastAcceptedResponsesSignature = '';

    function normalizeAccessLevel(level) {
      const raw = String(level ?? '').trim().toLowerCase();
      if (raw === '1') return '1';
      if (raw === '1a') return '1a';
      if (raw === '1b') return '1b';
      if (raw === '2') return '2';
      if (raw === '3') return '3';
      if (raw === '4') return '4';
      return '3';
    }

    function isGuest() {
      return Boolean(
        currentUser &&
        (currentUser.isGuest === true || normalizeAccessLevel(currentUser.level) === '4')
      );
    }

    function isSuperAdmin() {
      return Boolean(currentUser && !isGuest() && normalizeAccessLevel(currentUser.level) === '1');
    }

    function isLevel1a() {
      return Boolean(currentUser && !isGuest() && normalizeAccessLevel(currentUser.level) === '1a');
    }

    function isLevel1b() {
      return Boolean(currentUser && !isGuest() && normalizeAccessLevel(currentUser.level) === '1b');
    }

    function isAdmin() {
      return isSuperAdmin() || isLevel1a() || isLevel1b();
    }

    function canAccessScriptSync() {
      return isSuperAdmin();
    }

    function getAccessLevelLabel(level, isGuestFlag = false) {
      const norm = normalizeAccessLevel(level);
      if (isGuestFlag || norm === '4') return 'Nível 4 — Convidado (Leitura)';
      if (norm === '1') return 'Nível 1 — Administrador';
      if (norm === '1a') return 'Nível 1a — Escalador';
      if (norm === '1b') return 'Nível 1b — Chefia';
      if (norm === '2') return 'Nível 2 — Graduado';
      return 'Nível 3 — Utilizador';
    }

    function canCreateCustomShifts() {
      return !isGuest();
    }

    function isRestrictedToCustomShiftsOnly() {
      if (!currentUser) return false;
      const lvl = normalizeAccessLevel(currentUser.level);
      return lvl === '2' || lvl === '3' || lvl === '4';
    }

    function getGuestById(id) {
      return (appState.guests || []).find((g) => Number(g.id) === Number(id)) || null;
    }

    function getGuestHostElementId() {
      if (!currentUser || !isGuest()) return null;
      const guestObj = currentUser.id ? getGuestById(currentUser.id) : null;
      const resolved = Number(
        (guestObj && (guestObj.preferredElementId || guestObj.hostElementId)) ||
        currentUser.preferredElementId ||
        currentUser.hostElementId ||
        0
      );
      return resolved > 0 ? resolved : null;
    }
    window.getGuestHostElementId = getGuestHostElementId;

    function getCurrentUserId() {
      if (!currentUser || isGuest()) return null;
      return Number(currentUser.id);
    }

    function userHasOwnSchedule(uid = getCurrentUserId()) {
      if (!uid) return false;
      return appState.schedules.some((s) => Number(s.elementId) === Number(uid));
    }

    function canUserAutoSyncToDrive() {
      if (!currentUser || isGuest()) return false;
      if (isAdmin()) return true;
      return userHasOwnSchedule(getCurrentUserId());
    }

    function getUserNotePrefix() {
      if (isGuest() && currentUser.id) return `g${currentUser.id}|`;
      const uid = getCurrentUserId();
      return uid !== null && uid > 0 ? `u${uid}|` : '';
    }

    function getUserPrefKey() {
      if (isGuest() && currentUser.id) return `g_${currentUser.id}`;
      const uid = getCurrentUserId();
      return uid !== null && uid > 0 ? String(uid) : '0';
    }

    function getCurrentUserPrefs() {
      if (!appState.userPrefs || typeof appState.userPrefs !== 'object') {
        appState.userPrefs = {};
      }
      const key = getUserPrefKey();
      if (!appState.userPrefs[key]) {
        appState.userPrefs[key] = {
          appBgColor: '#ffffff',
          t1Minus1: false,
          viewMode: 'month',
          shifts: JSON.parse(JSON.stringify(DEFAULT_SHIFTS))
        };
      }
      const prefs = appState.userPrefs[key];
      if (prefs.t1Minus1 === undefined) prefs.t1Minus1 = false;
      if (!['month', 'week', 'day'].includes(prefs.viewMode)) prefs.viewMode = 'month';
      if (!Array.isArray(prefs.hiddenNotifKeys)) prefs.hiddenNotifKeys = [];
      if (!prefs.shifts || typeof prefs.shifts !== 'object') {
        prefs.shifts = JSON.parse(JSON.stringify(DEFAULT_SHIFTS));
      }
      CORE_SHIFT_KEYS.forEach((k) => {
        const def = DEFAULT_SHIFTS[k];
        const cur = prefs.shifts[k] || {};
        prefs.shifts[k] = {
          code: cur.code || def.code,
          label: def.label,
          hours: def.hours,
          bg: cur.bg || def.bg,
          text: cur.text || def.text
        };
      });
      return prefs;
    }

    function getUserShifts() { return getCurrentUserPrefs().shifts; }
    function getUserAppBgColor() { return getCurrentUserPrefs().appBgColor || '#ffffff'; }
    function getUserT1Minus1() { return Boolean(getCurrentUserPrefs().t1Minus1); }
    function getUserViewMode() {
      const mode = getCurrentUserPrefs().viewMode;
      return ['month', 'week', 'day'].includes(mode) ? mode : 'month';
    }
    function setUserViewMode(mode) {
      const validMode = ['month', 'week', 'day'].includes(mode) ? mode : 'month';
      const prefs = getCurrentUserPrefs();
      prefs.viewMode = validMode;
      appState.viewMode = validMode;
    }

    function isSwapRuleVisibleInCalendar(rule) {
      if (!rule) return false;
      const status = rule.status || 'approved';
      if (status === 'rejected') return false;
      return status === 'approved' || status === 'pending' || status === 'awaiting_escalador';
    }

    function isSwapRulePending(rule) {
      return Boolean(rule && (rule.status === 'pending' || rule.status === 'awaiting_escalador'));
    }

    function getSwapParticipants(rule) {
      if (!rule) return [];
      if (rule.category === 'certas') {
        return [Number(rule.elA), Number(rule.elB), Number(rule.elC)].filter((n) => !Number.isNaN(n) && n > 0);
      }
      const ids = new Set();
      if (Number(rule.el1) > 0) ids.add(Number(rule.el1));
      if (Number(rule.el2) > 0) ids.add(Number(rule.el2));
      if (rule.status === 'pending' && Array.isArray(rule.targetIds)) {
        rule.targetIds.forEach((tid) => { if (Number(tid) > 0) ids.add(Number(tid)); });
      }
      return Array.from(ids);
    }

    function hasAnyAcceptedResponseInSwap(rule) {
      if (!rule) return false;
      if (rule.status === 'approved') return true;
      if (rule.category === 'certas') {
        const hasAccList = Array.isArray(rule.certasAcceptances) && rule.certasAcceptances.length > 0;
        const requesterId = Number(rule.requestedBy || 0);
        const otherApproved = rule.approvals && typeof rule.approvals === 'object'
          ? Object.keys(rule.approvals).some((k) => Number(k) !== requesterId && rule.approvals[k] === true)
          : false;
        return hasAccList || otherApproved;
      }
      const hasAcceptedArr = Array.isArray(rule.acceptedBy) && rule.acceptedBy.length > 0;
      const requesterId = Number(rule.requestedBy || rule.el1 || 0);
      const otherApproved = rule.approvals && typeof rule.approvals === 'object'
        ? Object.keys(rule.approvals).some((k) => Number(k) !== requesterId && rule.approvals[k] === true)
        : false;
      return hasAcceptedArr || otherApproved;
    }

    function getAllSwapParticipantsWithEmail(rule, excludeUid = 0) {
      if (!rule) return [];
      const rawIds = rule.category === 'certas'
        ? [Number(rule.elA), Number(rule.elB), Number(rule.elC)]
        : [
            Number(rule.el1),
            Number(rule.el2),
            ...(Array.isArray(rule.targetIds) ? rule.targetIds.map(Number) : []),
            ...(Array.isArray(rule.acceptedBy) ? rule.acceptedBy.map((a) => Number(a && a.elementId)) : [])
          ];
      const unique = Array.from(new Set(rawIds.filter((id) => !Number.isNaN(id) && id > 0 && id !== Number(excludeUid))));
      return unique.filter((id) => elementHasEmail(id));
    }

    function getCancellationPendingTargets(rule, requesterId) {
      const reqId = Number(requesterId);
      if (!rule || !reqId) return [];
      if (rule.category === 'normal') {
        const e1 = Number(rule.el1 || 0);
        const e2 = Number(rule.el2 || 0);
        const otherId = reqId === e1 ? e2 : e1;
        return (otherId > 0 && otherId !== reqId && elementHasEmail(otherId)) ? [otherId] : [];
      }
      const certasIds = [Number(rule.elA), Number(rule.elB), Number(rule.elC)]
        .filter((pid) => !Number.isNaN(pid) && pid > 0 && pid !== reqId && elementHasEmail(pid));
      return Array.from(new Set(certasIds));
    }

    function canDeleteSwapDirectlyWithoutConsent(rule, actingUid) {
      if (!rule) return true;
      if (getCancellationPendingTargets(rule, actingUid).length === 0) return true;
      if (!hasAnyAcceptedResponseInSwap(rule)) return true;
      const requesterId = Number(rule.requestedBy || (rule.category === 'normal' ? rule.el1 : 0) || 0);
      if (rule.status === 'pending' && Number(actingUid) === requesterId) {
        const hasAnyAcc = Array.isArray(rule.acceptedBy) && rule.acceptedBy.length > 0;
        const hasCertasAcc = Array.isArray(rule.certasAcceptances) && rule.certasAcceptances.length > 0;
        const otherApprovals = rule.approvals && typeof rule.approvals === 'object'
          ? Object.entries(rule.approvals).some(([k, v]) => Number(k) !== requesterId && v === true)
          : false;
        if (!hasAnyAcc && !hasCertasAcc && !otherApprovals) return true;
      }
      return false;
    }

    function executeAdminSwapDeletionWithPrompt(rule, onAfterComplete = null) {
      if (!rule || !isAdmin()) return;
      const ruleId = Number(rule.id);
      const adminUid = Number(getCurrentUserId() || 0);
      const targetsWithEmail = getAllSwapParticipantsWithEmail(rule, adminUid);

      const performSilentOfficialDelete = () => {
        if (typeof window.recordDeletedEntity === 'function') window.recordDeletedEntity('swap', ruleId);
        appState.swapRules = (appState.swapRules || []).filter((r) => Number(r.id) !== ruleId);
        saveState();
        if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
        updateNotificationsBadge(false);
        if (typeof renderActiveView === 'function') renderActiveView();
        if (typeof onAfterComplete === 'function') onAfterComplete('deleted');
        showToast('Troca apagada oficialmente para todos e escala revertida (sem aviso).');
      };

      if (targetsWithEmail.length === 0) {
        openConfirmDialog('Apagar Troca e Reverter Escala (Admin)', 'Nenhum dos elementos envolvidos tem email registado. Continuar?', performSilentOfficialDelete);
        return;
      }

      const namesList = targetsWithEmail.map((pid) => {
        const el = getElementById(pid);
        return el ? formatElementShortLabel(el) : `Elemento ${pid}`;
      }).join(', ');

      openChoiceDialog({
        title: 'Apagar Troca (Administrador / Chefia)',
        text: `Pretende avisar o(s) elemento(s) envolvido(s) (${namesList}) sobre a anulação desta troca?`,
        buttons: [
          { label: 'Cancelar', className: 'flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs' },
          {
            label: 'Não avisar (Apagar já)',
            className: 'flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs',
            onClick: () => { performSilentOfficialDelete(); return true; }
          },
          {
            label: 'Sim, avisar envolvidos',
            className: 'flex-1 py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs',
            onClick: () => {
              delete rule.lastCancellationDeclined;
              rule.cancellationRequest = {
                requestedById: adminUid,
                requestedByAdmin: true,
                agreedByIds: adminUid > 0 ? [adminUid] : [],
                pendingForIds: [...targetsWithEmail],
                createdAt: new Date().toISOString()
              };
              saveState();
              if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
              if (typeof dispatchImmediateSwapEmailNotification === 'function') {
                dispatchImmediateSwapEmailNotification(rule, 'cancellation_request', targetsWithEmail);
              }
              updateNotificationsBadge(false);
              if (typeof renderActiveView === 'function') renderActiveView();
              if (typeof onAfterComplete === 'function') onAfterComplete('notified');
              showToast('Aviso enviado! A troca só será apagada após a aceitação de todos os envolvidos.');
              return true;
            }
          }
        ]
      });
    }
    window.executeAdminSwapDeletionWithPrompt = executeAdminSwapDeletionWithPrompt;

    function initiateOrAgreeSwapCancellation(rule, actingUid) {
      const uid = Number(actingUid);
      if (!rule || !uid) return { action: 'none' };
      if (!rule.cancellationRequest || typeof rule.cancellationRequest !== 'object') {
        const targets = getCancellationPendingTargets(rule, uid);
        if (targets.length === 0) return { action: 'delete_now' };
        delete rule.lastCancellationDeclined;
        rule.cancellationRequest = { requestedById: uid, agreedByIds: [uid], pendingForIds: targets, createdAt: new Date().toISOString() };
        return { action: 'requested', pendingForIds: targets };
      }
      const cr = rule.cancellationRequest;
      cr.agreedByIds = Array.isArray(cr.agreedByIds) ? cr.agreedByIds.map(Number) : [];
      if (!cr.agreedByIds.includes(uid)) cr.agreedByIds.push(uid);
      cr.pendingForIds = (Array.isArray(cr.pendingForIds) ? cr.pendingForIds : []).map(Number).filter((pid) => pid !== uid && !cr.agreedByIds.includes(pid));
      return cr.pendingForIds.length === 0 ? { action: 'delete_now' } : { action: 'still_waiting', pendingForIds: cr.pendingForIds };
    }

    function declineSwapCancellation(rule, actingUid) {
      const uid = Number(actingUid);
      if (!rule) return null;
      const cr = rule.cancellationRequest && typeof rule.cancellationRequest === 'object' ? rule.cancellationRequest : null;
      const requestedById = cr ? Number(cr.requestedById || 0) : 0;
      delete rule.cancellationRequest;
      if (requestedById > 0 && requestedById !== uid) {
        rule.lastCancellationDeclined = { declinedById: uid, requestedById, declinedAt: new Date().toISOString() };
      }
      return { requestedById, declinedById: uid };
    }

    function getPendingCancellationNotificationsForMe() {
      const uid = getCurrentUserId();
      if (!uid) return [];
      return (appState.swapRules || []).filter((r) => {
        if (!r || !r.cancellationRequest || typeof r.cancellationRequest !== 'object') return false;
        const cr = r.cancellationRequest;
        if (Number(cr.requestedById) === uid) return false;
        const pendingFor = Array.isArray(cr.pendingForIds) ? cr.pendingForIds.map(Number) : [];
        return pendingFor.includes(uid);
      });
    }

    function getSwapsAwaitingEscalador() {
      if (!isAdmin()) return [];
      return (appState.swapRules || []).filter((r) => r && r.status === 'awaiting_escalador');
    }

    function getEscaladorDecisionNotificationsForMe() {
      const uid = getCurrentUserId();
      if (!uid) return [];
      return (appState.swapRules || []).filter((r) => r && Array.isArray(r.escaladorDecisionNotifications) &&
        r.escaladorDecisionNotifications.some((n) => n && Number(n.recipientId) === Number(uid) && !n.dismissed));
    }

    function addEscaladorDecisionNotifications(rule, decision, reason = '') {
      if (!rule) return;
      const parts = getSwapParticipants(rule);
      if (!Array.isArray(rule.escaladorDecisionNotifications)) rule.escaladorDecisionNotifications = [];
      const nowISO = new Date().toISOString();
      parts.forEach((pid) => {
        rule.escaladorDecisionNotifications.push({
          id: Date.now() + Math.floor(Math.random() * 10000) + Number(pid),
          recipientId: Number(pid), decision, reason: String(reason || '').trim(),
          decidedById: Number(getCurrentUserId() || 0), startDate: rule.startDate || '', endDate: rule.endDate || '',
          createdAt: nowISO, dismissed: false
        });
      });
    }

    function escaladorValidateSwap(ruleId, note = '') {
      if (!isAdmin()) return false;
      const rule = (appState.swapRules || []).find((r) => Number(r.id) === Number(ruleId));
      if (!rule) return false;
      rule.status = 'approved';
      rule.validatedBy = Number(getCurrentUserId() || 0);
      rule.validatedAt = new Date().toISOString();
      if (String(note || '').trim()) rule.escaladorNote = String(note).trim();
      addEscaladorDecisionNotifications(rule, 'approved', note);
      saveState();
      if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
      updateNotificationsBadge(false);
      if (typeof renderActiveView === 'function') renderActiveView();
      return true;
    }

    function escaladorRejectSwap(ruleId, reason = '') {
      if (!isAdmin()) return false;
      const rule = (appState.swapRules || []).find((r) => Number(r.id) === Number(ruleId));
      if (!rule) return false;
      const cleanReason = String(reason || '').trim();
      rule.status = 'rejected';
      rule.rejectedByEscalador = { id: Number(getCurrentUserId() || 0), reason: cleanReason, at: new Date().toISOString() };
      addEscaladorDecisionNotifications(rule, 'rejected', cleanReason);
      saveState();
      if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
      updateNotificationsBadge(false);
      if (typeof renderActiveView === 'function') renderActiveView();
      return true;
    }

    window.getSwapsAwaitingEscalador = getSwapsAwaitingEscalador;
    window.getEscaladorDecisionNotificationsForMe = getEscaladorDecisionNotificationsForMe;
    window.escaladorValidateSwap = escaladorValidateSwap;
    window.escaladorRejectSwap = escaladorRejectSwap;

    function loadSession() {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const s = JSON.parse(raw);
        if (!s || !s.email) return null;
        const emailLower = String(s.email).trim().toLowerCase();
        const savedPass = String(s.password || '');

        if (s.isGuest === true || String(s.level) === '4') {
          const g = (appState.guests || []).find((item) => String(item.email || '').trim().toLowerCase() === emailLower);
          if (!g) return null;
          if (String(g.password || '').trim() && savedPass && savedPass !== String(g.password)) return null;
          return {
            id: Number(g.id), email: String(g.email).trim(), level: '4', isGuest: true,
            hostElementId: g.hostElementId ? Number(g.hostElementId) : null,
            preferredElementId: g.preferredElementId ? Number(g.preferredElementId) : null
          };
        }

        const el = appState.elements.find((e) => Number(e.id) === Number(s.id) && String(e.email || '').trim().toLowerCase() === emailLower) ||
          appState.elements.find((e) => String(e.email || '').trim().toLowerCase() === emailLower);
        if (!el) return null;
        if (String(el.password || '').trim() && savedPass && savedPass !== String(el.password)) return null;
        return { id: Number(el.id), email: String(el.email).trim(), level: normalizeAccessLevel(el.level || '3'), isGuest: false };
      } catch (e) { return null; }
    }

    function saveSession(userObj) {
      const safeUser = userObj ? {
        id: userObj.id,
        email: userObj.email,
        level: userObj.level,
        isGuest: Boolean(userObj.isGuest),
        hostElementId: userObj.hostElementId ?? null,
        preferredElementId: userObj.preferredElementId ?? null
      } : null;
      currentUser = safeUser;
      window.currentUser = safeUser;
      try {
        if (safeUser) localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
        else localStorage.removeItem(SESSION_KEY);
      } catch (e) {}
    }

    let autoOpenedNotifModalForUser = null;

    function getAcceptedBroadcastResponsesForRequester(rule, uid) {
      if (!rule || rule.category !== 'normal' || rule.status !== 'pending') return [];
      if (Number(rule.el1) !== Number(uid) && Number(rule.requestedBy) !== Number(uid)) return [];
      const list = [];
      const seenIds = new Set();
      if (Array.isArray(rule.acceptedBy)) {
        rule.acceptedBy.forEach((entry) => {
          const cid = Number(entry && entry.elementId);
          if (cid > 0 && !seenIds.has(cid)) {
            seenIds.add(cid);
            list.push({ elementId: cid, endDate: entry.endDate || '', shiftCode2: entry.shiftCode2 || '', acceptedAt: entry.acceptedAt || '' });
          }
        });
      }
      if (rule.approvals && typeof rule.approvals === 'object') {
        Object.keys(rule.approvals).forEach((k) => {
          const cid = Number(k);
          if (cid > 0 && cid !== Number(rule.el1) && rule.approvals[k] === true && !seenIds.has(cid)) {
            seenIds.add(cid);
            list.push({ elementId: cid, endDate: rule.endDate || '', shiftCode2: rule.shiftCode2 || '', acceptedAt: '' });
          }
        });
      }
      return list;
    }

    function getPendingSwapsAwaitingMe() {
      const uid = getCurrentUserId();
      if (!uid) return [];
      return appState.swapRules.filter((r) => {
        if (r.status !== 'pending') return false;
        if (r.approvals && r.approvals[uid] === false) return true;
        return getAcceptedBroadcastResponsesForRequester(r, uid).length > 0;
      });
    }

    function getPendingSwapsRequestedByOrInvolvingMe() {
      const uid = getCurrentUserId();
      if (!uid) return [];
      return appState.swapRules.filter((r) => {
        if (r.status !== 'pending') return false;
        if (isAdmin()) return true;
        return getSwapParticipants(r).includes(uid) || Number(r.requestedBy) === uid;
      });
    }

    function formatShiftSiglaAndLabel(code) {
      if (!code) return '';
      const cleanCode = String(code).split('|')[0].trim();
      if (cleanCode.includes('+')) {
        return cleanCode.split('+').map((part) => {
          const c = part.trim();
          const cfg = getShiftConfig(c);
          return `${cfg.code || c}${cfg.hours ? ` (${cfg.hours})` : ''}`;
        }).join(' + ');
      }
      const cfg = getShiftConfig(cleanCode);
      const sigla = cfg.code || cleanCode;
      const hours = cfg.hours ? ` (${cfg.hours})` : '';
      return cfg.label && cfg.label !== sigla ? `${sigla} — ${cfg.label}${hours}` : `${sigla}${hours}`;
    }

    const BROWSER_NOTIF_SEEN_KEY = 'turnos_ep_browser_notif_seen_v1';
    function getSeenBrowserNotifKeysSet() {
      try {
        const raw = localStorage.getItem(BROWSER_NOTIF_SEEN_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr.map(String) : []);
      } catch (e) { return new Set(); }
    }
    function markBrowserNotifKeysSeen(keys) {
      if (!Array.isArray(keys) || keys.length === 0) return;
      try {
        const set = getSeenBrowserNotifKeysSet();
        keys.forEach((k) => { if (k) set.add(String(k)); });
        localStorage.setItem(BROWSER_NOTIF_SEEN_KEY, JSON.stringify(Array.from(set).slice(-250)));
      } catch (e) {}
    }

    function requestBrowserNotificationPermissionFromGesture() {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        showToast('Este navegador não suporta notificações pop-up.');
        return Promise.resolve('unsupported');
      }
      if (Notification.permission === 'granted') return Promise.resolve('granted');
      if (Notification.permission === 'denied') return Promise.resolve('denied');
      return Notification.requestPermission().then((perm) => {
        showToast(perm === 'granted' ? '🔔 Alertas pop-up ativados com sucesso!' : 'Permissão de notificações pop-up não concedida.');
        return perm;
      }).catch(() => 'denied');
    }

    function triggerBrowserSwapPopup(title, bodyText, tagKey) {
      if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return false;
      try {
        const notif = new Notification(title, { body: bodyText, tag: tagKey || `turnos-ep-${Date.now()}`, icon: './1000101809.png', badge: './1000101809.png' });
        notif.onclick = function () {
          try { window.focus(); notif.close(); } catch (e) {}
          if (typeof openNotificationsModal === 'function') openNotificationsModal();
        };
        return true;
      } catch (e) { return false; }
    }

    function buildCertasShiftsSummaryList(rule) {
      if (!rule || rule.category !== 'certas') return [];
      const eA = getElementById(rule.elA), eB = getElementById(rule.elB), eC = getElementById(rule.elC);
      const nA = Number(rule.elA) === 0 ? 'Elemento 0' : (eA ? formatElementShortLabel(eA) : 'A');
      const nB = Number(rule.elB) === 0 ? 'Elemento 0' : (eB ? formatElementShortLabel(eB) : 'B');
      const nC = Number(rule.elC) === 0 ? 'Elemento 0' : (eC ? formatElementShortLabel(eC) : 'C');
      if (rule.subType === '1_2') return [`A (${nA}): ${getCustomShiftSigla('T3')} (16-00)`, `B (${nB}): ${getCustomShiftSigla('T1')} (08-16)`, `C (${nC}): ${getCustomShiftSigla('T0')} (00-08)`];
      const elev = rule.elevador || '16-00';
      if (elev === '08-16') return [`A (${nA}): ${getCustomShiftSigla('T1')} (08-16)`, `B (${nB}): ${getCustomShiftSigla('T3')} (16-00)`, `C (${nC}): ${getCustomShiftSigla('T0')} (00-08)`];
      return [`A (${nA}): ${getCustomShiftSigla('T3')} (16-00) [${elev}]`, `B (${nB}): ${getCustomShiftSigla('T1')} (08-16)`, `C (${nC}): ${getCustomShiftSigla('T0')} (00-08)`];
    }

    function buildSwapEmailInfoPayload(rule, customTargetIds = null) {
      if (!rule) return { tipoLabel: '', datesLabel: '', shiftsLabel: '', participantsLabel: '', recipientsEmails: [] };
      const isCertas = rule.category === 'certas';
      const tipoLabel = isCertas ? (rule.subType === '1_2' ? 'Troca Certa 1/2' : `Troca Certa 2/4 (${rule.elevador || '16-00'})`) : 'Troca Normal';
      const datesLabel = rule.endDate ? (rule.startDate === rule.endDate ? formatDatePT(rule.startDate) : `${formatDatePT(rule.startDate)} a ${formatDatePT(rule.endDate)}`) : formatDatePT(rule.startDate || '');
      const shiftsParts = [];
      if (isCertas) {
        const list = Array.isArray(rule.certasShiftsSummary) && rule.certasShiftsSummary.length > 0 ? rule.certasShiftsSummary : buildCertasShiftsSummaryList(rule);
        if (list.length > 0) shiftsParts.push(list.join(' • '));
      } else {
        if (rule.shiftCode1 || rule.shiftCode) shiftsParts.push(`Troca: ${formatShiftCodeAndHoursForUser(rule.shiftCode1 || rule.shiftCode)}`);
        if (rule.shiftCode2) shiftsParts.push(`Destroca: ${formatShiftCodeAndHoursForUser(String(rule.shiftCode2).split('|')[0])}`);
      }
      const participantIds = getSwapParticipants(rule);
      const participantsLabel = participantIds.map((pid) => { const el = getElementById(pid); return el ? formatElementShortLabel(el) : `Elemento ${pid}`; }).join(', ');
      const requesterId = Number(rule.requestedBy || rule.el1 || 0);
      const emailTargetIds = Array.isArray(customTargetIds) && customTargetIds.length > 0 ? customTargetIds.map(Number) : participantIds.filter((pid) => !(rule.status === 'pending' && Number(pid) === requesterId));
      const recipientsEmails = Array.from(new Set(emailTargetIds.map((pid) => { const el = getElementById(pid); return el && el.email ? String(el.email).trim() : ''; }).filter(Boolean)));
      return { tipoLabel, datesLabel, shiftsLabel: shiftsParts.join(' | '), participantsLabel, recipientsEmails };
    }

    async function dispatchImmediateSwapEmailNotification(rule, eventType = 'created', customTargetIds = null, extraContext = {}) {
      if (!rule || (rule.category === 'certas' && (eventType === 'accepted' || eventType === 'approved'))) return;
      const info = buildSwapEmailInfoPayload(rule, customTargetIds);
      if (!info.recipientsEmails || info.recipientsEmails.length === 0) return;
      const cfg = window.scriptSyncCfg;
      if (!cfg || !cfg.execUrl || !cfg.secret) return;
      if (typeof pushToAppsScript === 'function') await pushToAppsScript('saveAll', true);
      const appUrl = 'https://turnosepcaldasdarainha-debug.github.io/turnosEP/';
      const subject = `Turnos EP — ${info.tipoLabel} (${info.datesLabel})`;
      const lines = ['Olá,', '', `Atualização em ${info.tipoLabel} (${info.datesLabel}).`, `Consulte: ${appUrl}`];
      if (typeof window.sendSwapEmailViaAppsScript === 'function') {
        await window.sendSwapEmailViaAppsScript({ to: info.recipientsEmails.join(','), subject, body: lines.join('\n'), name: 'Turnos EP', senderName: 'Turnos EP' }, false);
      }
    }

    function getCertasAcceptanceNotificationsForMe() {
      const uid = getCurrentUserId();
      if (!uid) return [];
      return (appState.swapRules || []).filter((r) => {
        if (!r || r.category !== 'certas' || r.status !== 'pending' || !Array.isArray(r.certasAcceptances)) return false;
        return r.certasAcceptances.some((acc) => {
          if (!acc || Number(acc.acceptedById) === Number(uid)) return false;
          const dismissedBy = Array.isArray(acc.dismissedBy) ? acc.dismissedBy.map(Number) : [];
          if (dismissedBy.includes(Number(uid))) return false;
          const recipients = Array.isArray(acc.notifyIds) && acc.notifyIds.length > 0 ? acc.notifyIds.map(Number) : getSwapParticipants(r).filter((pid) => Number(pid) !== Number(acc.acceptedById));
          return recipients.includes(Number(uid));
        });
      });
    }

    function getRejectedSwapNotificationsForMe() {
      const uid = getCurrentUserId();
      if (!uid) return [];
      return (appState.swapRules || []).filter((r) => r && Array.isArray(r.rejectionNotifications) && r.rejectionNotifications.some((n) => n && Number(n.recipientId) === Number(uid) && !n.dismissed));
    }

    function addRejectionNotificationToRule(rule, recipientId, rejectedById) {
      if (!rule || !recipientId) return;
      if (!Array.isArray(rule.rejectionNotifications)) rule.rejectionNotifications = [];
      rule.rejectionNotifications.push({
        id: Date.now() + Math.floor(Math.random() * 1000), recipientId: Number(recipientId), rejectedById: Number(rejectedById || 0),
        startDate: rule.startDate || '', shiftCode1: rule.shiftCode1 || rule.shiftCode || '', endDate: rule.endDate || '', shiftCode2: rule.shiftCode2 || '',
        createdAt: new Date().toISOString(), dismissed: false
      });
    }

    function getFirstPendingSwapDateForCurrentUser() {
      const uid = getCurrentUserId();
      const allPending = (appState.swapRules || []).filter((r) => r && r.status === 'pending' && /^\d{4}-\d{2}-\d{2}$/.test(r.startDate || '') && (isAdmin() || (uid && (getSwapParticipants(r).includes(uid) || Number(r.requestedBy) === uid))));
      if (allPending.length === 0) return null;
      const dates = allPending.map((r) => r.startDate).sort();
      const todayISO = formatDateISO(new Date());
      return dates.find((d) => d >= todayISO) || dates[0];
    }
    window.getFirstPendingSwapDateForCurrentUser = getFirstPendingSwapDateForCurrentUser;

    function jumpCalendarToSwapDate(dateISO, includePending = false) {
      if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateISO).trim())) return false;
      const cleanISO = String(dateISO).trim();
      if (includePending && !isGuest()) swapVisibilityMode = 'all_with_pending';
      if (typeof appState === 'object' && appState) {
        appState.focusedDate = cleanISO;
        if (appState.viewMode !== 'month') appState.viewMode = 'month';
        if (typeof saveState === 'function') saveState(false, true);
        if (typeof renderActiveView === 'function') renderActiveView();
      }
      return true;
    }
    window.jumpCalendarToSwapDate = jumpCalendarToSwapDate;

    function getFinalizedSwapNotificationsForMe() {
      const uid = getCurrentUserId();
      if (!uid) return [];
      return appState.swapRules.filter((r) => {
        if (!r || r.status !== 'approved') return false;
        if (r.category === 'certas' && Array.isArray(r.certasFinalNotifications)) {
          return r.certasFinalNotifications.some((n) => n && Number(n.recipientId) === Number(uid) && !n.dismissed);
        }
        return Boolean(r.finalConfirmationNotification && Number(r.finalConfirmationNotification.recipientId) === Number(uid) && !r.finalConfirmationNotification.dismissed);
      });
    }

    function evaluateAndTriggerBrowserPopups(uid, awaitingMe, certasAcceptances, finalizedForMe, cancelReqsForMe = [], rejectedForMe = []) {
      if (!uid) return;
      const seen = getSeenBrowserNotifKeysSet();
      const newlySeen = [];
      awaitingMe.forEach((r) => {
        const key = `awaiting_${uid}_${r.id}`;
        if (!seen.has(key)) { newlySeen.push(key); triggerBrowserSwapPopup('Turnos EP — Pedido de Troca', `Novo pedido em ${formatDatePT(r.startDate)}.`, key); }
      });
      if (newlySeen.length > 0) markBrowserNotifKeysSeen(newlySeen);
    }

    function updatePendingSwapsFilterBadge() {
      const badge = document.getElementById('swapPendingBadgeCount');
      if (!badge) return;
      if (isGuest()) { badge.classList.add('hidden'); return; }
      const count = getPendingSwapsRequestedByOrInvolvingMe().length;
      if (count > 0) { badge.textContent = String(count); badge.classList.remove('hidden'); }
      else badge.classList.add('hidden');
    }

    function updateNotificationsBadge(notifyIfIncreased = false) {
      updatePendingSwapsFilterBadge();
      const cancelReqsForMe = getPendingCancellationNotificationsForMe();
      const awaitingMe = getPendingSwapsAwaitingMe();
      const certasAcceptances = getCertasAcceptanceNotificationsForMe();
      const finalizedForMe = getFinalizedSwapNotificationsForMe();
      const rejectedForMe = getRejectedSwapNotificationsForMe();
      const awaitingEscalador = getSwapsAwaitingEscalador();
      const escaladorDecisionsForMe = getEscaladorDecisionNotificationsForMe();
      const count = cancelReqsForMe.length + awaitingMe.length + certasAcceptances.length + finalizedForMe.length + rejectedForMe.length + awaitingEscalador.length + escaladorDecisionsForMe.length;
      const badge = document.getElementById('notifBadgeCount');
      if (badge) {
        if (count > 0) { badge.textContent = String(count); badge.classList.remove('hidden'); }
        else badge.classList.add('hidden');
      }
      const drawerBadge = document.getElementById('drawerNotifBadge');
      if (drawerBadge) {
        if (count > 0) { drawerBadge.textContent = String(count); drawerBadge.classList.remove('hidden'); }
        else drawerBadge.classList.add('hidden');
      }
      if (notifyIfIncreased) evaluateAndTriggerBrowserPopups(getCurrentUserId(), awaitingMe, certasAcceptances, finalizedForMe, cancelReqsForMe, rejectedForMe);
      if (notifyIfIncreased && count > lastNotifCount) showToast(`🔔 Tem ${count} notificação(ões) de troca!`);
      lastNotifCount = count;
    }

    function maybeAutoOpenNotificationsOnStartup() {
      if (!currentUser || isGuest()) return;
      const loginOverlay = document.getElementById('loginOverlay');
      if (loginOverlay && !loginOverlay.classList.contains('hidden')) return;
      const uid = getCurrentUserId();
      if (!uid || autoOpenedNotifModalForUser === uid) return;
      const total = getPendingCancellationNotificationsForMe().length + getPendingSwapsAwaitingMe().length + getCertasAcceptanceNotificationsForMe().length +
        getFinalizedSwapNotificationsForMe().length + getRejectedSwapNotificationsForMe().length + getSwapsAwaitingEscalador().length + getEscaladorDecisionNotificationsForMe().length;
      if (total > 0) { autoOpenedNotifModalForUser = uid; openNotificationsModal(); }
    }

    function syncSwapVisibilityFilterUI() { updatePendingSwapsFilterBadge(); }

    function applyRoleRestrictionsUI(forceSelectOwn = false) {
      const admin = isAdmin();
      const guest = isGuest();
      const guestObj = guest && currentUser.id ? getGuestById(currentUser.id) : null;
      if (guest && guestObj) {
        currentUser.hostElementId = guestObj.hostElementId ? Number(guestObj.hostElementId) : null;
        currentUser.preferredElementId = guestObj.preferredElementId ? Number(guestObj.preferredElementId) : null;
      }
      const el = !guest && currentUser && currentUser.id ? getElementById(currentUser.id) : null;

      document.querySelectorAll('[data-nav="backup"], [data-nav="guests"], #adminNormalSwapNoNotifWrap, #adminCertasSwapNoNotifWrap').forEach((btn) => btn.classList.toggle('hidden', !admin));
      const canScriptSync = canAccessScriptSync();
      document.querySelectorAll('[data-nav="script-sync"], #btnOpenScriptSync').forEach((btn) => btn.classList.toggle('hidden', !canScriptSync));
      document.querySelectorAll('#btnQuickSchedule, #btnGoToScheduleFromElements').forEach((btn) => btn.classList.toggle('hidden', !admin));
      document.querySelectorAll('#btnQuickElements, #btnQuickSwaps, #btnQuickHours').forEach((btn) => btn.classList.toggle('hidden', guest));

      const notifBtn = document.getElementById('btnOpenNotifications');
      if (notifBtn) notifBtn.classList.toggle('hidden', guest);
      document.querySelectorAll('[data-nav="notifications-history"]').forEach((btn) => btn.classList.toggle('hidden', guest));

      const guestHostId = guest ? getGuestHostElementId() : null;
      const btnElTrocas = document.getElementById('btnModeElTrocas');
      const btnAll = document.getElementById('btnModeAll');
      if (btnElTrocas) btnElTrocas.classList.toggle('hidden', guest);
      if (btnAll) btnAll.classList.toggle('hidden', guest);

      if (guest) {
        appState.preferredElementId = guestHostId;
        appState.selectedElement = guestHostId;
        appState.displayMode = 'individual';
      } else if (el) {
        appState.preferredElementId = Number(el.id);
        if (forceSelectOwn || !appState.selectedElement || !getElementById(appState.selectedElement)) {
          appState.selectedElement = Number(el.id);
          if (isLevel1a()) {
            appState.displayMode = 'all';
            if (typeof window.enableEscaladorPcOnStartup === 'function') window.enableEscaladorPcOnStartup();
          } else {
            appState.displayMode = 'individual';
          }
        }
      }

      const lbl = document.getElementById('drawerUserLabel');
      const lvl = document.getElementById('drawerUserLevel');
      if (lbl) lbl.textContent = guest ? (guestObj ? getElementDisplayName(guestObj).toUpperCase() : 'CONVIDADO') : (el ? formatElementShortLabel(el) : 'Administrador (Inicial)');
      if (lvl) lvl.textContent = getAccessLevelLabel(currentUser ? currentUser.level : '3', guest);

      appState.viewMode = getUserViewMode();
      syncSwapVisibilityFilterUI();
      updateNotificationsBadge(false);
      if (typeof updateScriptSyncUI === 'function') updateScriptSyncUI();
    }

    let isChangePassModeInLogin = false;
    function setLoginInputsDisabled(disabled) {
      ['loginEmailInput', 'loginPasswordInput', 'loginConfirmPasswordInput', 'loginCurrentPassInput', 'loginNewPassInput', 'loginNewPassConfirmInput'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) { el.disabled = Boolean(disabled); if (disabled && id !== 'loginEmailInput') el.value = ''; }
      });
    }
    window.setLoginInputsDisabled = setLoginInputsDisabled;

    function resetLoginFormUI() {
      setLoginInputsDisabled(false);
      pendingFirstLoginTarget = null;
      isChangePassModeInLogin = false;
      document.getElementById('loginErrorText')?.classList.add('hidden');
      const sub = document.getElementById('loginSubtitle');
      if (sub) sub.textContent = 'Introduza o seu email registado pelo Administrador';
      document.getElementById('loginPasswordWrap')?.classList.remove('hidden');
      document.getElementById('loginConfirmPasswordWrap')?.classList.add('hidden');
      document.getElementById('loginChangePassSection')?.classList.add('hidden');
      const btn = document.getElementById('btnDoLogin');
      if (btn) btn.textContent = 'Entrar';
    }

    function hasSavedAppSecret() {
      return Boolean(window.scriptSyncCfg && String(window.scriptSyncCfg.secret || '').trim());
    }

    function checkLoginOnStartup(isPostSyncCheck = false) {
      const overlay = document.getElementById('loginOverlay');
      try { localStorage.setItem(APP_LINK_VERSION_KEY, CURRENT_APP_LINK_SIGNATURE); } catch (e) {}

      const hasAnyEmailConfigured = appState.elements.some((el) => String(el.email || '').trim() !== '') ||
        (appState.guests || []).some((g) => String(g.email || '').trim() !== '');

      if (!hasAnyEmailConfigured) {
        if (!isPostSyncCheck && typeof pullFromAppsScript === 'function') {
          currentUser = null; window.currentUser = null; resetLoginFormUI();
          if (overlay) overlay.classList.remove('hidden');
          return;
        }
        saveSession({ id: 0, email: 'admin@local', level: '1', isGuest: false });
        window.__turnosEpLockLogin = false;
        if (window.__turnosEpLoginObserver) { try { window.__turnosEpLoginObserver.disconnect(); } catch (err) {} }
        if (overlay) overlay.classList.add('hidden');
        setLoginInputsDisabled(true);
        applyRoleRestrictionsUI(true);
        return;
      }

      const saved = loadSession();
      if (saved) {
        saveSession(saved);
        window.__turnosEpLockLogin = false;
        if (window.__turnosEpLoginObserver) { try { window.__turnosEpLoginObserver.disconnect(); } catch (err) {} }
        if (overlay) overlay.classList.add('hidden');
        setLoginInputsDisabled(true);
        applyRoleRestrictionsUI(true);
        appState.focusedDate = formatDateISO(new Date());
        if (typeof syncControlsUI === 'function') syncControlsUI();
        if (typeof renderActiveView === 'function') renderActiveView();
        maybeAutoOpenNotificationsOnStartup();
      } else {
        currentUser = null; window.currentUser = null; resetLoginFormUI();
        if (overlay) overlay.classList.remove('hidden');
      }
    }

    async function handleLoginSubmit() {
      const email = (document.getElementById('loginEmailInput')?.value || '').trim().toLowerCase();
      const pass = document.getElementById('loginPasswordInput')?.value || '';
      const confirmPass = document.getElementById('loginConfirmPasswordInput')?.value || '';
      const errEl = document.getElementById('loginErrorText');
      if (errEl) errEl.classList.add('hidden');
      const showErr = (msg) => { if (errEl) { errEl.textContent = msg; errEl.classList.remove('hidden'); } };
      if (!email) return showErr('Introduza o seu email.');

      const el = appState.elements.find((e) => String(e.email || '').trim().toLowerCase() === email);
      const guest = !el ? (appState.guests || []).find((g) => String(g.email || '').trim().toLowerCase() === email) : null;
      const account = el || guest;
      const accountType = el ? 'element' : (guest ? 'guest' : null);
      if (!account) return showErr('Email não autorizado.');

      const hasPassword = Boolean(String(account.password || '').trim());
      if (!hasPassword) {
        if (!pendingFirstLoginTarget || pendingFirstLoginTarget.id !== Number(account.id)) {
          if (pass.length < 4) return showErr('A palavra-passe deve ter pelo menos 4 caracteres.');
          pendingFirstLoginTarget = { type: accountType, id: Number(account.id) };
          document.getElementById('loginConfirmPasswordWrap')?.classList.remove('hidden');
          document.getElementById('btnDoLogin').textContent = 'Guardar Palavra-passe e Entrar';
          return;
        }
        if (pass !== confirmPass) return showErr('As palavras-passe não coincidem.');
        account.password = pass;
        pendingFirstLoginTarget = null;
        saveState(true);
      } else {
        if (!pass || pass !== account.password) return showErr('Palavra-passe incorreta.');
      }

      if (accountType === 'guest') {
        saveSession({ id: Number(guest.id), email: String(guest.email).trim(), level: '4', isGuest: true, hostElementId: guest.hostElementId || null, preferredElementId: guest.preferredElementId || null });
      } else {
        const normLvl = normalizeAccessLevel(el.level || '3');
        appState.preferredElementId = Number(el.id);
        appState.selectedElement = Number(el.id);
        appState.displayMode = normLvl === '1a' ? 'all' : 'individual';
        if (normLvl === '1a' && typeof window.enableEscaladorPcOnStartup === 'function') window.enableEscaladorPcOnStartup();
        saveSession({ id: Number(el.id), email: String(el.email).trim(), level: normLvl, isGuest: false });
      }

      appState.viewMode = getUserViewMode();
      appState.focusedDate = formatDateISO(new Date());
      document.getElementById('loginOverlay')?.classList.add('hidden');
      resetLoginFormUI();
      setLoginInputsDisabled(true);
      applyRoleRestrictionsUI(true);
      if (typeof syncControlsUI === 'function') syncControlsUI();
      if (typeof renderActiveView === 'function') renderActiveView();
      showToast(`Sessão iniciada: ${getElementDisplayName(account)}`);
      maybeAutoOpenNotificationsOnStartup();
    }

    function parseShiftCodesList(codeStr) {
      if (!codeStr) return [];
      const clean = String(codeStr).split('|')[0].trim().toUpperCase();
      if (!clean || clean === 'O' || clean === 'O +SE' || clean === 'AUTO') return [];
      return clean.split('+').map((c) => c.trim()).filter((c) => WORK_SHIFT_CODES.includes(c));
    }

    function isDoubleShiftSwapSelection(codeStr) { return parseShiftCodesList(codeStr).length >= 2; }

    function formatShiftCodeAndHoursForUser(code) {
      if (!code) return '';
      const cleanCode = String(code).split('|')[0].trim();
      if (cleanCode.includes('+')) {
        return cleanCode.split('+').map((part) => {
          const cfg = getShiftConfig(part.trim());
          return `${cfg.code || part}${cfg.hours ? ` (${cfg.hours})` : ''}`;
        }).join(' + ');
      }
      const cfg = getShiftConfig(cleanCode);
      return `${cfg.code || cleanCode}${cfg.hours ? ` (${cfg.hours})` : ''}`;
    }

    function toVisualDestrocaDateForT0Minus1(realDateISO, shiftCodeWithTag) {
      if (!realDateISO) return '';
      const cleanCode = String(shiftCodeWithTag || '').split('|')[0].trim().toUpperCase();
      return (getUserT1Minus1() && cleanCode === 'T0') ? addDaysISO(realDateISO, -1) : realDateISO;
    }

    function fromVisualDestrocaDateForT0Minus1(visualDateISO, shiftCodeWithTag) {
      if (!visualDateISO) return '';
      const cleanCode = String(shiftCodeWithTag || '').split('|')[0].trim().toUpperCase();
      return (getUserT1Minus1() && cleanCode === 'T0') ? addDaysISO(visualDateISO, 1) : visualDateISO;
    }

    function openNotificationsModal() {
      const body = document.getElementById('notificationsModalBody');
      if (!body) return;
      body.innerHTML = `<p class="text-slate-400 text-center py-6">Sem notificações pendentes.</p>`;
      document.getElementById('notificationsModal')?.classList.remove('hidden');
    }

    let notifHistDirectionFilter = 'all', notifHistStatusFilter = 'all', notifHistSearchQuery = '', adminSelectedNotifTarget = '', adminExplicitlyChoseAllElements = false;
    function buildUserNotificationHistoryEntries() { return []; }
    function openNotificationsHistoryModal() { document.getElementById('notificationsHistoryModal')?.classList.remove('hidden'); }
    function closeNotificationsHistoryModal() { document.getElementById('notificationsHistoryModal')?.classList.add('hidden'); }
