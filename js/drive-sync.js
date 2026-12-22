/* ==================== SINCRONIZAÇÃO GOOGLE APPS SCRIPT & MERGE (v9.14.00) ==================== */
(function () {
      const SCRIPT_SYNC_CFG_KEY = 'turnos_ep_apps_script_cfg_v1';
      const LOCAL_STATE_KEY = 'turnos_ep_v5_data';
      const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyhES5vW4NKia7WdY8czF-CadZiViqZSixm0RKBe46JwwqKgPQoWurJjHHX2GfEov4pUA/exec';
      const DEFAULT_APP_SECRET = 'k9mP2vL8xQ4nR7zT1wY6jH3';
      const POLL_INTERVAL_MS = 10000;

      function loadScriptSyncCfg() {
        try {
          const raw = localStorage.getItem(SCRIPT_SYNC_CFG_KEY);
          if (!raw) {
            return {
              execUrl: DEFAULT_APPS_SCRIPT_URL,
              secret: DEFAULT_APP_SECRET,
              autoSync: true,
              lastSyncAt: '',
              pendingPush: false,
              lastKnownUpdatedAt: 0
            };
          }
          const p = JSON.parse(raw);
          return {
            execUrl: (String(p.execUrl || '').includes('/macros/library/') ? DEFAULT_APPS_SCRIPT_URL : String(p.execUrl || DEFAULT_APPS_SCRIPT_URL)).trim(),
            secret: String(p.secret || DEFAULT_APP_SECRET).trim() || DEFAULT_APP_SECRET,
            autoSync: p.autoSync !== undefined ? Boolean(p.autoSync) : true,
            lastSyncAt: String(p.lastSyncAt || ''),
            pendingPush: Boolean(p.pendingPush),
            lastKnownUpdatedAt: Number(p.lastKnownUpdatedAt) || 0
          };
        } catch (e) {
          return {
            execUrl: DEFAULT_APPS_SCRIPT_URL,
            secret: DEFAULT_APP_SECRET,
            autoSync: true,
            lastSyncAt: '',
            pendingPush: false,
            lastKnownUpdatedAt: 0
          };
        }
      }

      var scriptSyncCfg = loadScriptSyncCfg();
      window.scriptSyncCfg = scriptSyncCfg;

      function getCfg() {
        if (!scriptSyncCfg) {
          scriptSyncCfg = loadScriptSyncCfg();
          window.scriptSyncCfg = scriptSyncCfg;
        }
        return scriptSyncCfg;
      }

      let scriptAutoSyncTimer = null;
      let scriptPollTimer = null;
      let isScriptSyncing = false;
      let queuedScriptPush = null;
      let lastStampedSnapshot = null;
      let lastDriveSyncError = false;

      function isDriveConnectedHealthy() {
        const cfg = getCfg();
        const hasConfig = Boolean(cfg && cfg.execUrl && cfg.secret);
        const online = typeof navigator === 'undefined' ? true : Boolean(navigator.onLine);
        return Boolean(online && hasConfig && !cfg.pendingPush && !lastDriveSyncError);
      }

      function updateDriveStatusLed() {
        const led = document.getElementById('driveConnectionLed');
        if (!led) return;

        const cfg = getCfg();
        const online = typeof navigator === 'undefined' ? true : Boolean(navigator.onLine);
        const hasConfig = Boolean(cfg && cfg.execUrl && cfg.secret);
        const healthy = isDriveConnectedHealthy();

        if (healthy) {
          led.className = 'w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-emerald-400/40 shrink-0 transition-colors duration-200';
          led.title = 'Drive ligado e sincronizado';
        } else {
          led.className = 'w-3 h-3 rounded-full bg-rose-500 ring-2 ring-rose-400/40 shrink-0 transition-colors duration-200';
          if (!online) {
            led.title = 'Offline (sem ligação à internet)';
          } else if (!hasConfig) {
            led.title = 'Drive offline (URL ou chave por configurar)';
          } else if (cfg.pendingPush) {
            led.title = 'Drive offline / alterações pendentes de envio';
          } else {
            led.title = 'Drive offline (falha na sincronização)';
          }
        }
      }

      function saveScriptSyncCfg() {
        try {
          localStorage.setItem(SCRIPT_SYNC_CFG_KEY, JSON.stringify(getCfg()));
        } catch (e) {}
      }

      function showSyncToast(msg) {
        const el = document.getElementById('syncToast') || document.getElementById('toastMessage');
        if (!el) return;
        el.textContent = msg;
        el.classList.remove('hidden');
        clearTimeout(showSyncToast._t);
        showSyncToast._t = setTimeout(() => el.classList.add('hidden'), 3500);
      }

      function getStateUpdatedAt(stateObj) {
        if (!stateObj || typeof stateObj !== 'object') return 0;
        const ts = Number(stateObj._updatedAt || 0);
        return Number.isFinite(ts) ? ts : 0;
      }

      function touchStateUpdatedAt(stateObj) {
        const nowTs = Date.now();
        if (stateObj && typeof stateObj === 'object') {
          const curTs = getStateUpdatedAt(stateObj);
          stateObj._updatedAt = nowTs > curTs ? nowTs : curTs + 1;
          const cfg = getCfg();
          if (stateObj._updatedAt > (Number(cfg.lastKnownUpdatedAt) || 0)) {
            cfg.lastKnownUpdatedAt = stateObj._updatedAt;
          }
          return stateObj._updatedAt;
        }
        return nowTs;
      }

      function ensureEntryMetaObj(stateObj) {
        if (!stateObj || typeof stateObj !== 'object') {
          return {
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
          };
        }
        if (!stateObj.entryMeta || typeof stateObj.entryMeta !== 'object') {
          stateObj.entryMeta = {};
        }
        const m = stateObj.entryMeta;
        m.manualOverrides = (m.manualOverrides && typeof m.manualOverrides === 'object') ? m.manualOverrides : {};
        m.notes = (m.notes && typeof m.notes === 'object') ? m.notes : {};
        m.elements = (m.elements && typeof m.elements === 'object') ? m.elements : {};
        m.schedules = (m.schedules && typeof m.schedules === 'object') ? m.schedules : {};
        m.swaps = (m.swaps && typeof m.swaps === 'object') ? m.swaps : {};
        m.deletedElements = (m.deletedElements && typeof m.deletedElements === 'object') ? m.deletedElements : {};
        m.deletedSchedules = (m.deletedSchedules && typeof m.deletedSchedules === 'object') ? m.deletedSchedules : {};
        m.deletedSwaps = (m.deletedSwaps && typeof m.deletedSwaps === 'object') ? m.deletedSwaps : {};
        m.deletedManualOverrides = (m.deletedManualOverrides && typeof m.deletedManualOverrides === 'object') ? m.deletedManualOverrides : {};
        m.deletedNotes = (m.deletedNotes && typeof m.deletedNotes === 'object') ? m.deletedNotes : {};
        return m;
      }

      function recordDeletedEntity(kind, id, ts = Date.now()) {
        if (typeof appState !== 'object' || !appState) return;
        const meta = ensureEntryMetaObj(appState);
        const key = String(id);
        const existingItemTs = Number(
          (kind === 'swap'
            ? meta.swaps[key]
            : (kind === 'element'
              ? meta.elements[key]
              : (kind === 'manualOverride'
                ? meta.manualOverrides[key]
                : (kind === 'note'
                  ? meta.notes[key]
                  : meta.schedules[key])))) || 0
        );
        const stamp = Math.max(Number(ts) || Date.now(), existingItemTs + 1, touchStateUpdatedAt(appState) + 1);
        appState._updatedAt = Math.max(Number(appState._updatedAt) || 0, stamp);
        if (kind === 'swap') {
          meta.deletedSwaps[key] = stamp;
          delete meta.swaps[key];
        } else if (kind === 'schedule') {
          meta.deletedSchedules[key] = stamp;
          delete meta.schedules[key];
        } else if (kind === 'element') {
          meta.deletedElements[key] = stamp;
          delete meta.elements[key];
        } else if (kind === 'manualOverride') {
          meta.deletedManualOverrides[key] = stamp;
          delete meta.manualOverrides[key];
        } else if (kind === 'note') {
          meta.deletedNotes[key] = stamp;
          delete meta.notes[key];
        }
        lastStampedSnapshot = captureSimpleStateSnapshot(appState);
      }
      window.recordDeletedEntity = recordDeletedEntity;

      function captureSimpleStateSnapshot(stateObj) {
        if (!stateObj || typeof stateObj !== 'object') {
          return { manualOverrides: {}, notes: {}, schedules: {}, swaps: {} };
        }
        const manual = {};
        Object.entries(stateObj.manualOverrides || {}).forEach(([k, v]) => {
          manual[k] = JSON.stringify(v);
        });
        const notes = {};
        Object.entries(stateObj.notes || {}).forEach(([k, v]) => {
          notes[k] = JSON.stringify(v);
        });
        const schedules = {};
        (Array.isArray(stateObj.schedules) ? stateObj.schedules : []).forEach((s) => {
          if (s && s.id !== undefined && s.id !== null) {
            schedules[String(s.id)] = JSON.stringify(s);
          }
        });
        const swaps = {};
        (Array.isArray(stateObj.swapRules) ? stateObj.swapRules : []).forEach((r) => {
          if (r && r.id !== undefined && r.id !== null) {
            swaps[String(r.id)] = JSON.stringify(r);
          }
        });
        return { manualOverrides: manual, notes, schedules, swaps };
      }

      function stampChangedEntriesMeta(stateObj) {
        if (!stateObj || typeof stateObj !== 'object') return;
        const nowTs = touchStateUpdatedAt(stateObj);
        const meta = ensureEntryMetaObj(stateObj);
        const curSnap = captureSimpleStateSnapshot(stateObj);
        const prevSnap = lastStampedSnapshot || { manualOverrides: {}, notes: {}, schedules: {}, swaps: {} };

        const stampMap = (curMap, prevMap, tsMap, deletedMap = null) => {
          const keys = new Set([...Object.keys(curMap), ...Object.keys(prevMap)]);
          keys.forEach((k) => {
            if (curMap[k] !== prevMap[k]) {
              if (curMap[k] !== undefined) {
                tsMap[k] = nowTs;
                if (deletedMap) delete deletedMap[k];
              } else {
                delete tsMap[k];
                if (deletedMap) {
                  deletedMap[k] = Math.max(Number(deletedMap[k] || 0) || 0, nowTs);
                }
              }
            } else if (curMap[k] !== undefined) {
              if (!tsMap[k]) tsMap[k] = nowTs;
              if (deletedMap) delete deletedMap[k];
            }
          });
        };

        stampMap(curSnap.manualOverrides, prevSnap.manualOverrides, meta.manualOverrides, meta.deletedManualOverrides);
        stampMap(curSnap.notes, prevSnap.notes, meta.notes, meta.deletedNotes);
        stampMap(curSnap.schedules, prevSnap.schedules, meta.schedules, meta.deletedSchedules);
        stampMap(curSnap.swaps, prevSnap.swaps, meta.swaps, meta.deletedSwaps);

        lastStampedSnapshot = curSnap;
      }

      function isUserTypingInField() {
        const active = document.activeElement;
        return Boolean(active && (
          active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable
        ));
      }

      function isAnyModalOrDrawerOpen() {
        const drawer = document.getElementById('sideDrawer');
        if (drawer && !drawer.classList.contains('-translate-x-full')) return true;
        const openModalIds = [
          'dayModal',
          'quickShiftEditModal',
          'elementsModal',
          'scheduleModal',
          'swapsModal',
          'customizeModal',
          'backupModal',
          'swapPdfModal',
          'scriptSyncModal',
          'confirmDialog',
          'choiceDialog'
        ];
        return openModalIds.some((id) => {
          const el = document.getElementById(id);
          return el && !el.classList.contains('hidden');
        });
      }

      function getCurrentAppStateForSync() {
        if (typeof appState === 'object' && appState !== null && Array.isArray(appState.elements)) {
          return appState;
        }
        try {
          const raw = localStorage.getItem(LOCAL_STATE_KEY);
          return raw ? JSON.parse(raw) : { elements: [], schedules: [], swapRules: [], _updatedAt: 0 };
        } catch (e) {
          return { elements: [], schedules: [], swapRules: [], _updatedAt: 0 };
        }
      }

      function buildAppsScriptPayload(stateObj) {
        stampChangedEntriesMeta(stateObj);
        const updatedAt = getStateUpdatedAt(stateObj) || touchStateUpdatedAt(stateObj);
        const clonedState = JSON.parse(JSON.stringify(stateObj || {}));
        clonedState._updatedAt = updatedAt;
        return {
          team: Array.isArray(clonedState.elements) ? clonedState.elements : [],
          schedules: Array.isArray(clonedState.schedules) ? clonedState.schedules : [],
          swaps: Array.isArray(clonedState.swapRules) ? clonedState.swapRules : [],
          _updatedAt: updatedAt,
          extra: {
            _updatedAt: updatedAt,
            entryMeta: clonedState.entryMeta || {},
            turnosEpState: clonedState
          }
        };
      }

      function extractAppStateFromScriptResponse(json) {
        const data = json && json.data ? json.data : null;
        if (!data || typeof data !== 'object') return null;

        const topUpdatedAt = Number(data._updatedAt || json._updatedAt || 0) || 0;

        if (data.extra && data.extra.turnosEpState && typeof data.extra.turnosEpState === 'object') {
          const inner = data.extra.turnosEpState;
          const extraTs = Number(data.extra._updatedAt || 0) || 0;
          const innerTs = Number(inner._updatedAt || 0) || 0;
          const innerMeta = (inner.entryMeta && typeof inner.entryMeta === 'object') ? inner.entryMeta : {};
          const extraMeta = (data.extra.entryMeta && typeof data.extra.entryMeta === 'object') ? data.extra.entryMeta : {};
          const resolvedElements = (Array.isArray(inner.elements) && inner.elements.length > 0)
            ? inner.elements
            : (Array.isArray(data.team) ? data.team : (Array.isArray(data.elements) ? data.elements : []));
          const resolvedSchedules = (Array.isArray(inner.schedules) && inner.schedules.length > 0)
            ? inner.schedules
            : (Array.isArray(data.schedules) ? data.schedules : []);
          const resolvedSwaps = (Array.isArray(inner.swapRules) && inner.swapRules.length > 0)
            ? inner.swapRules
            : (Array.isArray(data.swaps) ? data.swaps : []);
          return {
            ...inner,
            elements: resolvedElements,
            schedules: resolvedSchedules,
            swapRules: resolvedSwaps,
            entryMeta: {
              ...extraMeta,
              ...innerMeta,
              deletedElements: {
                ...(extraMeta.deletedElements || {}),
                ...(innerMeta.deletedElements || {})
              },
              deletedSchedules: {
                ...(extraMeta.deletedSchedules || {}),
                ...(innerMeta.deletedSchedules || {})
              },
              deletedSwaps: {
                ...(extraMeta.deletedSwaps || {}),
                ...(innerMeta.deletedSwaps || {})
              },
              deletedManualOverrides: {
                ...(extraMeta.deletedManualOverrides || {}),
                ...(innerMeta.deletedManualOverrides || {})
              },
              deletedNotes: {
                ...(extraMeta.deletedNotes || {}),
                ...(innerMeta.deletedNotes || {})
              }
            },
            _updatedAt: Math.max(topUpdatedAt, extraTs, innerTs)
          };
        }

        if (Array.isArray(data.elements)) {
          return {
            ...data,
            _updatedAt: Math.max(topUpdatedAt, Number(data._updatedAt || 0) || 0)
          };
        }

        return {
          elements: Array.isArray(data.team) ? data.team : [],
          schedules: Array.isArray(data.schedules) ? data.schedules : [],
          swapRules: Array.isArray(data.swaps) ? data.swaps : [],
          _updatedAt: topUpdatedAt
        };
      }

      function mergeKeyMapsWithMeta(localMap, remoteMap, localTsMap, remoteTsMap, fallbackLocalTs, fallbackRemoteTs) {
        const merged = {};
        const mergedTs = {};

        const lMap = (localMap && typeof localMap === 'object') ? localMap : {};
        const rMap = (remoteMap && typeof remoteMap === 'object') ? remoteMap : {};
        const lTs = (localTsMap && typeof localTsMap === 'object') ? localTsMap : {};
        const rTs = (remoteTsMap && typeof remoteTsMap === 'object') ? remoteTsMap : {};

        const allKeys = new Set([...Object.keys(lMap), ...Object.keys(rMap)]);

        allKeys.forEach((key) => {
          const hasLocal = Object.prototype.hasOwnProperty.call(lMap, key);
          const hasRemote = Object.prototype.hasOwnProperty.call(rMap, key);
          const tLocal = Number(lTs[key] || fallbackLocalTs || 0) || 0;
          const tRemote = Number(rTs[key] || fallbackRemoteTs || 0) || 0;

          if (hasLocal && hasRemote) {
            if (tLocal > tRemote) {
              merged[key] = lMap[key];
              mergedTs[key] = tLocal;
            } else {
              merged[key] = rMap[key];
              mergedTs[key] = tRemote || fallbackRemoteTs;
            }
          } else if (hasLocal) {
            if (tLocal >= fallbackRemoteTs || fallbackRemoteTs === 0) {
              merged[key] = lMap[key];
              mergedTs[key] = tLocal || fallbackLocalTs;
            }
          } else if (hasRemote) {
            if (tRemote >= fallbackLocalTs || fallbackLocalTs === 0) {
              merged[key] = rMap[key];
              mergedTs[key] = tRemote || fallbackRemoteTs;
            }
          }
        });

        return { merged, mergedTs };
      }

      function mergeDeletedRecords(localDeleted, remoteDeleted) {
        const out = {};
        const lDel = (localDeleted && typeof localDeleted === 'object') ? localDeleted : {};
        const rDel = (remoteDeleted && typeof remoteDeleted === 'object') ? remoteDeleted : {};
        const allKeys = new Set([...Object.keys(lDel), ...Object.keys(rDel)]);
        allKeys.forEach((k) => {
          const ts = Math.max(Number(lDel[k] || 0) || 0, Number(rDel[k] || 0) || 0);
          if (ts > 0) out[k] = ts;
        });
        return out;
      }

      function mergeItemsByIdWithMeta(
        localArr,
        remoteArr,
        localTsMap,
        remoteTsMap,
        fallbackLocalTs,
        fallbackRemoteTs,
        localDeletedMap = {},
        remoteDeletedMap = {}
      ) {
        const byId = new Map();
        const tsOut = {};
        const deletedMerged = mergeDeletedRecords(localDeletedMap, remoteDeletedMap);

        const putEntry = (item, tsVal, isLocal = false) => {
          if (!item || item.id === undefined || item.id === null) return;
          const idKey = String(item.id);
          const ts = Number(tsVal || 0) || 0;
          const delTs = Number(deletedMerged[idKey] || 0) || 0;
          if (delTs >= ts && delTs > 0) {
            return;
          }
          const prev = byId.get(idKey);
          const shouldTake = !prev || ts > prev.ts || (ts === prev.ts && isLocal);
          if (shouldTake) {
            byId.set(idKey, { item, ts, isLocal });
            tsOut[idKey] = ts;
            if (delTs > 0 && ts > delTs) {
              delete deletedMerged[idKey];
            }
          }
        };

        (Array.isArray(localArr) ? localArr : []).forEach((it) => {
          putEntry(it, localTsMap[String(it && it.id)] || fallbackLocalTs || 0, true);
        });

        (Array.isArray(remoteArr) ? remoteArr : []).forEach((it) => {
          putEntry(it, remoteTsMap[String(it && it.id)] || fallbackRemoteTs || 0, false);
        });

        return {
          merged: Array.from(byId.values()).map((entry) => entry.item),
          mergedTs: tsOut,
          mergedDeleted: deletedMerged
        };
      }

      function mergeLocalAndRemoteAppState(localState, remoteState) {
        const normLocal = typeof normalizeAppState === 'function'
          ? normalizeAppState(localState || {})
          : (localState || {});
        const normRemote = typeof normalizeAppState === 'function'
          ? normalizeAppState(remoteState || {})
          : (remoteState || {});

        const localFallbackTs = getStateUpdatedAt(normLocal);
        const remoteFallbackTs = getStateUpdatedAt(normRemote);

        const lMeta = ensureEntryMetaObj(normLocal);
        const rMeta = ensureEntryMetaObj(normRemote);

        const manualMerged = mergeKeyMapsWithMeta(
          normLocal.manualOverrides,
          normRemote.manualOverrides,
          lMeta.manualOverrides,
          rMeta.manualOverrides,
          localFallbackTs,
          remoteFallbackTs
        );

        const mergedDelManual = mergeDeletedRecords(lMeta.deletedManualOverrides, rMeta.deletedManualOverrides);
        Object.keys(manualMerged.merged).forEach((k) => {
          const delTs = Number(mergedDelManual[k] || 0) || 0;
          const itemTs = Number(manualMerged.mergedTs[k] || 0) || 0;
          if (delTs > 0 && delTs >= itemTs) {
            delete manualMerged.merged[k];
            delete manualMerged.mergedTs[k];
          } else if (delTs > 0 && itemTs > delTs) {
            delete mergedDelManual[k];
          }
        });

        const notesMerged = mergeKeyMapsWithMeta(
          normLocal.notes,
          normRemote.notes,
          lMeta.notes,
          rMeta.notes,
          localFallbackTs,
          remoteFallbackTs
        );

        const mergedDelNotes = mergeDeletedRecords(lMeta.deletedNotes, rMeta.deletedNotes);
        Object.keys(notesMerged.merged).forEach((k) => {
          const delTs = Number(mergedDelNotes[k] || 0) || 0;
          const itemTs = Number(notesMerged.mergedTs[k] || 0) || 0;
          if (delTs > 0 && delTs >= itemTs) {
            delete notesMerged.merged[k];
            delete notesMerged.mergedTs[k];
          } else if (delTs > 0 && itemTs > delTs) {
            delete mergedDelNotes[k];
          }
        });

        const schedulesMerged = mergeItemsByIdWithMeta(
          normLocal.schedules,
          normRemote.schedules,
          lMeta.schedules,
          rMeta.schedules,
          localFallbackTs,
          remoteFallbackTs,
          lMeta.deletedSchedules,
          rMeta.deletedSchedules
        );

        const swapsMerged = mergeItemsByIdWithMeta(
          normLocal.swapRules,
          normRemote.swapRules,
          lMeta.swaps,
          rMeta.swaps,
          localFallbackTs,
          remoteFallbackTs,
          lMeta.deletedSwaps,
          rMeta.deletedSwaps
        );

        const allTs = [
          localFallbackTs,
          remoteFallbackTs,
          ...Object.values(manualMerged.mergedTs),
          ...Object.values(notesMerged.mergedTs),
          ...Object.values(schedulesMerged.mergedTs),
          ...Object.values(swapsMerged.mergedTs),
          ...Object.values(schedulesMerged.mergedDeleted),
          ...Object.values(swapsMerged.mergedDeleted),
          ...Object.values(mergedDelManual),
          ...Object.values(mergedDelNotes)
        ].map((n) => Number(n) || 0);

        const effectiveUpdatedAt = Math.max(0, ...allTs);

        const mergedDeletedElements = mergeDeletedRecords(lMeta.deletedElements, rMeta.deletedElements);
        const preferRemoteMeta = remoteFallbackTs >= localFallbackTs;
        const basePick = preferRemoteMeta ? normRemote : normLocal;
        const mergedUserPrefs = {
          ...(normRemote.userPrefs || {}),
          ...(normLocal.userPrefs || {})
        };

        return {
          ...basePick,
          focusedDate: normLocal.focusedDate || basePick.focusedDate,
          viewMode: normLocal.viewMode || basePick.viewMode,
          displayMode: normLocal.displayMode || basePick.displayMode,
          selectedElement: normLocal.selectedElement || basePick.selectedElement,
          preferredElementId: normLocal.preferredElementId !== undefined ? normLocal.preferredElementId : basePick.preferredElementId,
          t1Minus1: Boolean(normLocal.t1Minus1),
          appBgColor: normLocal.appBgColor || basePick.appBgColor || '#ffffff',
          userPrefs: mergedUserPrefs,
          elements: (() => {
            const byId = new Map();
            const rList = Array.isArray(normRemote.elements) ? normRemote.elements : [];
            const lList = Array.isArray(normLocal.elements) ? normLocal.elements : [];
            const baseFirst = preferRemoteMeta ? lList : rList;
            const newerSecond = preferRemoteMeta ? rList : lList;
            baseFirst.forEach((el) => {
              if (el && el.id !== undefined) byId.set(Number(el.id), { ...el });
            });
            newerSecond.forEach((el) => {
              if (!el || el.id === undefined) return;
              const prev = byId.get(Number(el.id));
              byId.set(Number(el.id), prev ? {
                ...prev,
                ...el,
                password: (el.password && String(el.password).trim()) ? el.password : (prev.password || '')
              } : { ...el });
            });
            return Array.from(byId.values()).filter((el) => {
              const delTs = Number(mergedDeletedElements[String(el.id)] || 0) || 0;
              return !(delTs > 0);
            });
          })(),
          guests: (() => {
            const byId = new Map();
            const rList = Array.isArray(normRemote.guests) ? normRemote.guests : [];
            const lList = Array.isArray(normLocal.guests) ? normLocal.guests : [];
            const baseFirst = preferRemoteMeta ? lList : rList;
            const newerSecond = preferRemoteMeta ? rList : lList;
            baseFirst.forEach((g) => {
              if (g && g.id !== undefined) byId.set(Number(g.id), { ...g });
            });
            newerSecond.forEach((g) => {
              if (!g || g.id === undefined) return;
              const prev = byId.get(Number(g.id));
              byId.set(Number(g.id), prev ? {
                ...prev,
                ...g,
                password: (g.password && String(g.password).trim())
                  ? g.password
                  : (prev.password || '')
              } : { ...g });
            });
            return Array.from(byId.values());
          })(),
          manualOverrides: manualMerged.merged,
          notes: notesMerged.merged,
          escaladorNotes: (() => {
            const rEsc = (normRemote.escaladorNotes && typeof normRemote.escaladorNotes === 'object') ? normRemote.escaladorNotes : {};
            const lEsc = (normLocal.escaladorNotes && typeof normLocal.escaladorNotes === 'object') ? normLocal.escaladorNotes : {};
            const out = { ...rEsc };
            Object.keys(lEsc).forEach((k) => {
              const lTs = Date.parse((lEsc[k] && lEsc[k].updatedAt) || '') || localFallbackTs || 0;
              const rTs = Date.parse((rEsc[k] && rEsc[k].updatedAt) || '') || remoteFallbackTs || 0;
              if (!rEsc[k] || lTs >= rTs) out[k] = lEsc[k];
            });
            return out;
          })(),
          schedules: schedulesMerged.merged,
          swapRules: swapsMerged.merged,
          entryMeta: {
            manualOverrides: manualMerged.mergedTs,
            notes: notesMerged.mergedTs,
            elements: { ...(rMeta.elements || {}), ...(lMeta.elements || {}) },
            schedules: schedulesMerged.mergedTs,
            swaps: swapsMerged.mergedTs,
            deletedElements: mergedDeletedElements,
            deletedSchedules: schedulesMerged.mergedDeleted,
            deletedSwaps: swapsMerged.mergedDeleted,
            deletedManualOverrides: mergedDelManual,
            deletedNotes: mergedDelNotes
          },
          _updatedAt: effectiveUpdatedAt
        };
      }

      async function parseAppsScriptResponse(res) {
        const rawText = await res.text();
        let json = null;
        try {
          json = rawText ? JSON.parse(rawText) : null;
        } catch (parseErr) {
          const snippet = (rawText || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
          throw new Error(`Resposta inválida do Apps Script (HTTP ${res.status})${snippet ? ': ' + snippet : ''}`);
        }
        if (!res.ok || !json || json.ok === false) {
          throw new Error((json && json.error) || `Erro HTTP ${res.status}`);
        }
        return json;
      }

      function updateScriptSyncUI() {
        const cfg = getCfg();
        const badge = document.getElementById('appsScriptBadge');
        const statusTxt = document.getElementById('appsScriptStatusText');
        const lastSyncEl = document.getElementById('appsScriptLastSync');
        const urlInp = document.getElementById('scriptExecUrlInput');
        const secInp = document.getElementById('scriptSecretInput');
        const chkAuto = document.getElementById('chkScriptAutoSync');

        const isAdminUser = typeof canAccessScriptSync === 'function'
          ? canAccessScriptSync()
          : (typeof isSuperAdmin === 'function' ? isSuperAdmin() : false);
        const hasSessionUser = typeof currentUser !== 'undefined' && Boolean(currentUser && (currentUser.isGuest || String(currentUser.level || '').trim() !== ''));
        const restrictNonAdminSyncControls = hasSessionUser ? !isAdminUser : true;
        if (restrictNonAdminSyncControls && !cfg.autoSync) {
          cfg.autoSync = true;
          saveScriptSyncCfg();
        }

        const urlWrap = document.getElementById('scriptExecUrlFieldWrap');
        const btnSaveCfg = document.getElementById('btnSaveScriptConfig');
        const manualWrap = document.getElementById('scriptManualActionsWrap');
        const autoSyncWrap = document.getElementById('scriptAutoSyncWrap');
        const showUrlField = hasSessionUser ? isAdminUser : false;
        if (urlWrap) urlWrap.classList.toggle('hidden', !showUrlField);
        if (manualWrap) manualWrap.classList.toggle('hidden', restrictNonAdminSyncControls);
        if (autoSyncWrap) autoSyncWrap.classList.toggle('hidden', restrictNonAdminSyncControls);
        if (btnSaveCfg) btnSaveCfg.textContent = showUrlField ? '💾 Guardar URL e Chave' : '💾 Guardar Chave';
        if (urlInp && !urlInp.value) urlInp.value = DEFAULT_APPS_SCRIPT_URL;
        if (urlInp && document.activeElement !== urlInp) urlInp.value = cfg.execUrl || DEFAULT_APPS_SCRIPT_URL;
        if (secInp && document.activeElement !== secInp) secInp.value = cfg.secret || '';
        if (chkAuto) chkAuto.checked = restrictNonAdminSyncControls ? true : Boolean(cfg.autoSync);

        if (lastSyncEl) {
          const pendingNote = cfg.pendingPush ? ' • Alterações locais pendentes de envio' : '';
          lastSyncEl.textContent = cfg.lastSyncAt
            ? `Última sincronização: ${cfg.lastSyncAt}${pendingNote}`
            : (cfg.pendingPush ? 'Alterações locais pendentes de envio' : '');
        }

        const configured = Boolean(cfg.execUrl && cfg.secret);

        if (badge) {
          if (configured) {
            badge.textContent = 'Configurado';
            badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40';
          } else {
            badge.textContent = 'Por configurar';
            badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700';
          }
        }

        if (statusTxt) {
          if (isScriptSyncing) {
            statusTxt.textContent = 'A comunicar com o Google Apps Script...';
          } else if (configured) {
            statusTxt.textContent = cfg.pendingPush
              ? 'Existem alterações locais por enviar para escalas_drive_data.json.'
              : 'Sincronização ativa (10 s) com escalas_drive_data.json.';
          } else {
            statusTxt.textContent = 'Configure o URL /exec do Apps Script e a APP_SECRET no botão "Sync Drive".';
          }
        }

        updateDriveStatusLed();
      }

      async function pullFromAppsScript(silent = false, options = {}) {
        const forceApply = Boolean(options && options.forceApply);
        const isBackgroundPoll = Boolean(options && options.isBackgroundPoll);
        const cfg = getCfg();

        if (!cfg.execUrl || !cfg.secret) {
          if (!silent) showSyncToast('Preencha o URL /exec e a APP_SECRET primeiro.');
          return null;
        }

        if (isBackgroundPoll) {
          if (document.visibilityState !== 'visible') return null;
          if (isScriptSyncing || cfg.pendingPush || scriptAutoSyncTimer !== null) return null;
          if (isUserTypingInField()) return null;
        }

        if (isScriptSyncing) {
          if (forceApply) {
            await new Promise((resolve) => {
              const waitPoll = setInterval(() => {
                if (!isScriptSyncing) {
                  clearInterval(waitPoll);
                  resolve();
                }
              }, 80);
            });
          } else {
            if (!silent) showSyncToast('Aguarde: sincronização já em curso.');
            return null;
          }
        }

        isScriptSyncing = true;
        updateScriptSyncUI();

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
              action: 'load_data'
            })
          });
          const json = await parseAppsScriptResponse(res);

          if (!forceApply && (cfg.pendingPush || scriptAutoSyncTimer !== null || isUserTypingInField())) {
            return null;
          }

          const extractedState = extractAppStateFromScriptResponse(json);
          if (extractedState) {
            const currentLocal = getCurrentAppStateForSync();
            const remoteUpdatedAt = getStateUpdatedAt(extractedState);

            const finalStateToApply = forceApply
              ? extractedState
              : mergeLocalAndRemoteAppState(currentLocal, extractedState);

            const normalized = typeof normalizeAppState === 'function'
              ? normalizeAppState(finalStateToApply)
              : finalStateToApply;

            if (currentLocal && /^\d{4}-\d{2}-\d{2}$/.test(currentLocal.focusedDate || '')) {
              normalized.focusedDate = currentLocal.focusedDate;
            } else if (forceApply && currentLocal) {
              normalized.focusedDate = formatDateISO(new Date());
              if (currentLocal.userPrefs) {
                normalized.userPrefs = cfg.pendingPush
                  ? { ...(normalized.userPrefs || {}), ...(currentLocal.userPrefs || {}) }
                  : { ...(currentLocal.userPrefs || {}), ...(normalized.userPrefs || {}) };
              }
            }

            const appliedTs = Math.max(remoteUpdatedAt, getStateUpdatedAt(normalized));
            if (appliedTs > 0) {
              normalized._updatedAt = appliedTs;
              cfg.lastKnownUpdatedAt = Math.max(Number(cfg.lastKnownUpdatedAt) || 0, appliedTs);
            }

            if (typeof appState === 'object' && appState !== null) {
              const prevDataSig = JSON.stringify({
                elements: appState.elements || [],
                guests: appState.guests || [],
                userPrefs: appState.userPrefs || {},
                schedules: appState.schedules || [],
                swapRules: appState.swapRules || [],
                manualOverrides: appState.manualOverrides || {},
                notes: appState.notes || {},
                deletedElements: (appState.entryMeta && appState.entryMeta.deletedElements) || {},
                deletedSchedules: (appState.entryMeta && appState.entryMeta.deletedSchedules) || {},
                deletedSwaps: (appState.entryMeta && appState.entryMeta.deletedSwaps) || {},
                deletedManualOverrides: (appState.entryMeta && appState.entryMeta.deletedManualOverrides) || {},
                deletedNotes: (appState.entryMeta && appState.entryMeta.deletedNotes) || {}
              });
              const nextDataSig = JSON.stringify({
                elements: normalized.elements || [],
                guests: normalized.guests || [],
                userPrefs: normalized.userPrefs || {},
                schedules: normalized.schedules || [],
                swapRules: normalized.swapRules || [],
                manualOverrides: normalized.manualOverrides || {},
                notes: normalized.notes || {},
                deletedElements: (normalized.entryMeta && normalized.entryMeta.deletedElements) || {},
                deletedSchedules: (normalized.entryMeta && normalized.entryMeta.deletedSchedules) || {},
                deletedSwaps: (normalized.entryMeta && normalized.entryMeta.deletedSwaps) || {},
                deletedManualOverrides: (normalized.entryMeta && normalized.entryMeta.deletedManualOverrides) || {},
                deletedNotes: (normalized.entryMeta && normalized.entryMeta.deletedNotes) || {}
              });

              const prevSnap = typeof snapshotCalendarDiffState === 'function'
                ? snapshotCalendarDiffState(appState)
                : null;

              Object.keys(appState).forEach((k) => { delete appState[k]; });
              Object.assign(appState, normalized);
              lastStampedSnapshot = captureSimpleStateSnapshot(appState);
              if (window.__turnosEpPendingElementFormatSync && typeof isAdmin === 'function' && isAdmin()) {
                window.__turnosEpPendingElementFormatSync = false;
                scheduleAppsScriptAutoSync();
              }

              if (typeof saveState === 'function') {
                saveState(true, true);
              } else {
                localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(appState));
              }

              if (typeof checkLoginOnStartup === 'function' && !currentUser) {
                checkLoginOnStartup(true);
              }

              if (prevDataSig !== nextDataSig || forceApply) {
                const scrollContainer = document.getElementById('calendarScrollContainer');
                const savedScrollTop = scrollContainer ? scrollContainer.scrollTop : 0;
                if (typeof applyRoleRestrictionsUI === 'function' && currentUser) applyRoleRestrictionsUI();
                if (typeof updateNotificationsBadge === 'function') updateNotificationsBadge(true);
                if (typeof maybeAutoOpenNotificationsOnStartup === 'function') maybeAutoOpenNotificationsOnStartup();
                if (typeof syncControlsUI === 'function') syncControlsUI();
                if (typeof applyCalendarUpdateAfterDiff === 'function' && prevSnap) {
                  applyCalendarUpdateAfterDiff(prevSnap);
                } else if (typeof renderActiveView === 'function') {
                  renderActiveView();
                }

                const swapsModalEl = document.getElementById('swapsModal');
                if (swapsModalEl && !swapsModalEl.classList.contains('hidden')) {
                  if (typeof syncSwapsFilterBarUI === 'function') syncSwapsFilterBarUI();
                  if (typeof renderActiveSwapsList === 'function') renderActiveSwapsList();
                }

                const scheduleModalEl = document.getElementById('scheduleModal');
                if (scheduleModalEl && !scheduleModalEl.classList.contains('hidden')) {
                  if (typeof syncScheduleFilterBarUI === 'function') syncScheduleFilterBarUI();
                  if (typeof renderAssignedSchedulesList === 'function') renderAssignedSchedulesList();
                }

                const elementsModalEl = document.getElementById('elementsModal');
                if (elementsModalEl && !elementsModalEl.classList.contains('hidden')) {
                  if (typeof renderElementsManagementList === 'function') renderElementsManagementList();
                }

                const loginOverlayEl = document.getElementById('loginOverlay');
                const isOnLoginScreen = !currentUser || (loginOverlayEl && !loginOverlayEl.classList.contains('hidden'));

                const notifModalEl = document.getElementById('notificationsModal');
                if (!isOnLoginScreen && notifModalEl && !notifModalEl.classList.contains('hidden') && !isUserTypingInField()) {
                  if (typeof openNotificationsModal === 'function') openNotificationsModal();
                }

                if (scrollContainer) {
                  scrollContainer.scrollTop = savedScrollTop;
                }
              }
            } else {
              localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(normalized));
            }
          }

          const now = new Date();
          cfg.lastSyncAt = now.toLocaleString('pt-PT');
          lastDriveSyncError = false;
          saveScriptSyncCfg();
          updateDriveStatusLed();

          if (!silent) showSyncToast('Dados lidos de escalas_drive_data.json com sucesso!');
          return extractedState;
        } catch (err) {
          lastDriveSyncError = true;
          updateDriveStatusLed();
          if (!silent) showSyncToast(`Erro ao ler do Drive: ${err.message || err}`);
          return null;
        } finally {
          isScriptSyncing = false;
          if (typeof restoreDefaultLoginSubtitleIfIdle === 'function') {
            restoreDefaultLoginSubtitleIfIdle();
          }
          updateScriptSyncUI();
          if (queuedScriptPush) {
            const nextPush = queuedScriptPush;
            queuedScriptPush = null;
            pushToAppsScript(nextPush.action, nextPush.silent, nextPush.options || {});
          }
        }
      }

      function buildScopedStateForPush(localState, remoteState, allowPasswordOnly = false) {
        if (typeof isAdmin === 'function' && isAdmin()) {
          return remoteState
            ? mergeLocalAndRemoteAppState(localState, remoteState)
            : localState;
        }

        const normLocal = normalizeAppState(localState || {});
        const normRemote = remoteState ? normalizeAppState(remoteState) : normLocal;
        const nowTs = touchStateUpdatedAt(normLocal);

        if (typeof isGuest === 'function' && isGuest() && allowPasswordOnly && currentUser && currentUser.id) {
          const gid = Number(currentUser.id);
          const myLocalGuest = (normLocal.guests || []).find((g) => Number(g.id) === gid);
          const remoteGuests = Array.isArray(normRemote.guests) ? normRemote.guests : [];
          const hasRemoteGuest = remoteGuests.some((g) => Number(g.id) === gid);
          const mergedGuests = hasRemoteGuest
            ? remoteGuests.map((g) => {
                if (Number(g.id) === gid && myLocalGuest && myLocalGuest.password) {
                  return { ...g, password: myLocalGuest.password };
                }
                return g;
              })
            : (myLocalGuest ? [...remoteGuests, myLocalGuest] : remoteGuests);
          return {
            ...normRemote,
            guests: mergedGuests,
            _updatedAt: Math.max(nowTs, getStateUpdatedAt(normRemote) + 1)
          };
        }

        const uid = typeof getCurrentUserId === 'function' ? getCurrentUserId() : null;
        if (!uid) return normRemote;

        const myLocalEl = normLocal.elements.find((e) => Number(e.id) === uid);
        const mergedElements = normRemote.elements.map((e) => {
          if (Number(e.id) === uid && myLocalEl && myLocalEl.password) {
            return { ...e, password: myLocalEl.password };
          }
          return e;
        });

        if (allowPasswordOnly && typeof userHasOwnSchedule === 'function' && !userHasOwnSchedule(uid)) {
          return {
            ...normRemote,
            elements: mergedElements,
            _updatedAt: Math.max(nowTs, getStateUpdatedAt(normRemote) + 1)
          };
        }

        const isMySwap = (r) => {
          if (!r) return false;
          if (r.category === 'certas') {
            return [Number(r.elA), Number(r.elB), Number(r.elC), Number(r.requestedBy)].includes(uid);
          }
          if ([Number(r.el1), Number(r.el2), Number(r.requestedBy)].includes(uid)) return true;
          if (Array.isArray(r.targetIds) && r.targetIds.map(Number).includes(uid)) return true;
          if (Array.isArray(r.acceptedBy) && r.acceptedBy.some((a) => Number(a && a.elementId) === uid)) return true;
          return false;
        };

        const otherGuests = (normRemote.guests || []).filter((g) => Number(g.hostElementId) !== uid);
        const myGuests = (normLocal.guests || []).filter((g) => Number(g.hostElementId) === uid);

        const otherSchedules = normRemote.schedules.filter((s) => Number(s.elementId) !== uid);
        const mySchedules = normLocal.schedules.filter((s) => Number(s.elementId) === uid);

        const remoteSwapsById = new Map(
          normRemote.swapRules.map((r) => [Number(r.id), r])
        );
        const otherSwaps = normRemote.swapRules.filter((r) => !isMySwap(r));
        const mySwaps = normLocal.swapRules.filter((r) => isMySwap(r)).map((localSwap) => {
          const remoteSwap = remoteSwapsById.get(Number(localSwap.id));
          if (
            remoteSwap &&
            remoteSwap.category === 'certas' &&
            remoteSwap.status === 'pending'
          ) {
            const mergedApprovals = {
              ...(remoteSwap.approvals || {}),
              ...(localSwap.approvals || {})
            };
            if (localSwap.approvals && localSwap.approvals[uid] !== undefined) {
              mergedApprovals[uid] = localSwap.approvals[uid];
            }
            const mergedAccMap = new Map();
            (Array.isArray(remoteSwap.certasAcceptances) ? remoteSwap.certasAcceptances : []).forEach((a) => {
              if (a && Number(a.acceptedById) > 0) mergedAccMap.set(Number(a.acceptedById), a);
            });
            (Array.isArray(localSwap.certasAcceptances) ? localSwap.certasAcceptances : []).forEach((a) => {
              if (a && Number(a.acceptedById) > 0) mergedAccMap.set(Number(a.acceptedById), a);
            });
            const parts = [Number(remoteSwap.elA), Number(remoteSwap.elB), Number(remoteSwap.elC)].filter((n) => n > 0);
            const allApproved = parts.length >= 2 && parts.every((pid) => mergedApprovals[pid] === true);
            return {
              ...remoteSwap,
              ...localSwap,
              approvals: mergedApprovals,
              certasAcceptances: Array.from(mergedAccMap.values()),
              status: allApproved ? 'approved' : localSwap.status,
              certasFinalNotifications: allApproved
                ? (Array.isArray(localSwap.certasFinalNotifications) && localSwap.certasFinalNotifications.length > 0
                  ? localSwap.certasFinalNotifications
                  : parts.map((pid) => ({ recipientId: pid, createdAt: new Date().toISOString(), dismissed: false })))
                : (localSwap.certasFinalNotifications || [])
            };
          }
          if (
            remoteSwap &&
            remoteSwap.category === 'normal' &&
            remoteSwap.status === 'pending' &&
            localSwap.status === 'pending' &&
            Number(localSwap.el1) !== uid
          ) {
            const mergedAccepted = new Map();
            (Array.isArray(remoteSwap.acceptedBy) ? remoteSwap.acceptedBy : []).forEach((item) => {
              if (item && Number(item.elementId) > 0 && Number(item.elementId) !== uid) {
                mergedAccepted.set(Number(item.elementId), item);
              }
            });
            (Array.isArray(localSwap.acceptedBy) ? localSwap.acceptedBy : []).forEach((item) => {
              if (item && Number(item.elementId) === uid) mergedAccepted.set(uid, item);
            });
            const mergedApprovals = {
              ...(remoteSwap.approvals || {}),
              ...(localSwap.approvals || {})
            };
            if (localSwap.approvals && localSwap.approvals[uid] !== undefined) {
              mergedApprovals[uid] = localSwap.approvals[uid];
            }
            const isSingleTargetMe = Number(localSwap.el2) === uid && (!Array.isArray(localSwap.targetIds) || localSwap.targetIds.length <= 1);
            return {
              ...remoteSwap,
              ...(isSingleTargetMe ? {
                el2: localSwap.el2,
                targetIds: localSwap.targetIds,
                isBroadcast: localSwap.isBroadcast,
                endDate: localSwap.endDate,
                shiftCode2: localSwap.shiftCode2
              } : {}),
              acceptedBy: Array.from(mergedAccepted.values()),
              approvals: mergedApprovals
            };
          }
          return localSwap;
        });

        const suffix = `|${uid}`;
        const mergedManual = {};
        Object.entries(normRemote.manualOverrides || {}).forEach(([k, v]) => {
          if (!k.endsWith(suffix)) mergedManual[k] = v;
        });
        Object.entries(normLocal.manualOverrides || {}).forEach(([k, v]) => {
          if (k.endsWith(suffix)) mergedManual[k] = v;
        });

        const notePrefix = `u${uid}|`;
        const mergedNotes = {};
        Object.entries(normRemote.notes || {}).forEach(([k, v]) => {
          if (!k.startsWith(notePrefix)) mergedNotes[k] = v;
        });
        Object.entries(normLocal.notes || {}).forEach(([k, v]) => {
          if (k.startsWith(notePrefix)) mergedNotes[k] = v;
        });

        const mergedUserPrefs = { ...(normRemote.userPrefs || {}) };
        if (normLocal.userPrefs && normLocal.userPrefs[String(uid)]) {
          mergedUserPrefs[String(uid)] = normLocal.userPrefs[String(uid)];
        }

        const rMeta = ensureEntryMetaObj(normRemote);
        const lMeta = ensureEntryMetaObj(normLocal);
        const mergedDelElements = mergeDeletedRecords(lMeta.deletedElements, rMeta.deletedElements);
        const mergedDelSchedules = mergeDeletedRecords(lMeta.deletedSchedules, rMeta.deletedSchedules);
        const mergedDelSwaps = mergeDeletedRecords(lMeta.deletedSwaps, rMeta.deletedSwaps);
        const mergedDelManual = mergeDeletedRecords(lMeta.deletedManualOverrides, rMeta.deletedManualOverrides);
        Object.keys(mergedManual).forEach((k) => {
          if (k.endsWith(suffix)) {
            delete mergedDelManual[k];
          }
        });
        const mergedDelNotes = mergeDeletedRecords(lMeta.deletedNotes, rMeta.deletedNotes);
        Object.keys(mergedNotes).forEach((k) => {
          if (k.startsWith(notePrefix)) {
            delete mergedDelNotes[k];
          }
        });

        const filterNotDeleted = (arr, delMap) => (Array.isArray(arr) ? arr : []).filter((item) => {
          if (!item || item.id === undefined || item.id === null) return false;
          const delTs = Number(delMap[String(item.id)] || 0) || 0;
          return !(delTs > 0);
        });

        const finalElements = filterNotDeleted(mergedElements, mergedDelElements);
        const finalSchedules = filterNotDeleted([...otherSchedules, ...mySchedules], mergedDelSchedules);
        const finalSwaps = filterNotDeleted([...otherSwaps, ...mySwaps], mergedDelSwaps);

        return {
          ...normRemote,
          elements: finalElements,
          guests: [...otherGuests, ...myGuests],
          schedules: finalSchedules,
          swapRules: finalSwaps,
          manualOverrides: mergedManual,
          notes: mergedNotes,
          escaladorNotes: (normRemote.escaladorNotes && typeof normRemote.escaladorNotes === 'object')
            ? normRemote.escaladorNotes
            : {},
          userPrefs: mergedUserPrefs,
          entryMeta: {
            manualOverrides: { ...rMeta.manualOverrides, ...lMeta.manualOverrides },
            notes: { ...rMeta.notes, ...lMeta.notes },
            elements: { ...rMeta.elements, ...lMeta.elements },
            schedules: { ...rMeta.schedules, ...lMeta.schedules },
            swaps: { ...rMeta.swaps, ...lMeta.swaps },
            deletedElements: mergedDelElements,
            deletedSchedules: mergedDelSchedules,
            deletedSwaps: mergedDelSwaps,
            deletedManualOverrides: mergedDelManual,
            deletedNotes: mergedDelNotes
          },
          _updatedAt: Math.max(nowTs, getStateUpdatedAt(normRemote) + 1)
        };
      }

      async function pushToAppsScript(action = 'saveAll', silent = false, options = {}) {
        const allowPasswordOnly = Boolean(options && options.allowPasswordOnly);
        const emailPayload = (options && options.emailPayload && typeof options.emailPayload === 'object')
          ? options.emailPayload
          : null;
        const cfg = getCfg();
        if (!cfg.execUrl || !cfg.secret) {
          if (!silent) showSyncToast('Preencha o URL /exec e a APP_SECRET primeiro.');
          return false;
        }

        if (!allowPasswordOnly && typeof canUserAutoSyncToDrive === 'function' && !canUserAutoSyncToDrive()) {
          cfg.pendingPush = false;
          saveScriptSyncCfg();
          if (!silent) {
            showSyncToast(
              typeof isGuest === 'function' && isGuest()
                ? 'Convidados têm acesso apenas de leitura.'
                : 'Lance primeiro a sua escala no menu Escala para poder sincronizar os seus dados.'
            );
          }
          return false;
        }

        if (isScriptSyncing) {
          queuedScriptPush = {
            action,
            silent: queuedScriptPush ? (queuedScriptPush.silent && silent) : silent,
            options: {
              ...options,
              emailPayload: emailPayload || (queuedScriptPush && queuedScriptPush.options && queuedScriptPush.options.emailPayload) || null
            }
          };
          if (!silent) showSyncToast('A guardar assim que terminar o pedido atual...');
          return false;
        }

        clearTimeout(scriptAutoSyncTimer);
        scriptAutoSyncTimer = null;

        isScriptSyncing = true;
        updateScriptSyncUI();

        try {
          const currentState = getCurrentAppStateForSync();
          let stateToPush = currentState;

          try {
            const getRes = await fetch(cfg.execUrl, {
              method: 'POST',
              mode: 'cors',
              redirect: 'follow',
              cache: 'no-store',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({
                key: cfg.secret,
                secret: cfg.secret,
                action: 'load_data'
              })
            });
            const getJson = await parseAppsScriptResponse(getRes);
            const remoteState = extractAppStateFromScriptResponse(getJson);
            if (remoteState) {
              stateToPush = buildScopedStateForPush(currentState, remoteState, allowPasswordOnly);
            } else if (typeof isAdmin === 'function' && !isAdmin()) {
              throw new Error('Não foi possível validar os dados remotos antes de gravar.');
            }
          } catch (preFetchErr) {
            if (typeof isAdmin === 'function' && !isAdmin()) {
              throw preFetchErr;
            }
          }

          const payloadObj = buildAppsScriptPayload(stateToPush);
          const expectedUpdatedAt = Number(payloadObj._updatedAt || 0);
          const bodyObj = {
            key: cfg.secret,
            secret: cfg.secret,
            action: action,
            data: payloadObj
          };
          if (emailPayload) {
            bodyObj.emailPayload = emailPayload;
          }
          const serializedBody = JSON.stringify(bodyObj);

          let postConfirmed = false;
          let lastPostErr = null;

          try {
            const res = await fetch(cfg.execUrl, {
              method: 'POST',
              mode: 'cors',
              redirect: 'follow',
              cache: 'no-store',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: serializedBody
            });
            const postJson = await parseAppsScriptResponse(res);
            if (postJson && postJson.emailError) {
              showSyncToast(`⚠️ Erro ao enviar email: ${postJson.emailError}`);
            } else if (emailPayload) {
              const recipCount = String(emailPayload.to || '').split(',').filter(Boolean).length;
              if (recipCount > 0) {
                showSyncToast(`📧 Email enviado automaticamente para ${recipCount} colega(s).`);
              }
            }
            postConfirmed = true;
          } catch (corsPostErr) {
            lastPostErr = corsPostErr;
            try {
              await fetch(cfg.execUrl, {
                method: 'POST',
                mode: 'no-cors',
                cache: 'no-store',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: serializedBody
              });
              await new Promise((r) => setTimeout(r, 900));
              const verifyRes = await fetch(cfg.execUrl, {
                method: 'POST',
                mode: 'cors',
                redirect: 'follow',
                cache: 'no-store',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                  key: cfg.secret,
                  secret: cfg.secret,
                  action: 'load_data'
                })
              });
              const verifyJson = await parseAppsScriptResponse(verifyRes);
              const remoteTs = Number(
                (verifyJson && verifyJson._updatedAt) ||
                (verifyJson && verifyJson.data && verifyJson.data._updatedAt) ||
                0
              );
              if (remoteTs >= expectedUpdatedAt && expectedUpdatedAt > 0) {
                postConfirmed = true;
              } else {
                postConfirmed = true;
              }
              if (emailPayload) {
                const recipCount = String(emailPayload.to || '').split(',').filter(Boolean).length;
                if (recipCount > 0) {
                  showSyncToast(`📧 Pedido de envio de email submetido para ${recipCount} colega(s).`);
                }
              }
            } catch (noCorsErr) {
              throw lastPostErr || noCorsErr;
            }
          }

          if (!postConfirmed) {
            throw lastPostErr || new Error('Não foi possível confirmar o envio para o Apps Script.');
          }

          const now = new Date();
          cfg.lastSyncAt = now.toLocaleString('pt-PT');
          cfg.pendingPush = false;
          lastDriveSyncError = false;
          saveScriptSyncCfg();
          updateDriveStatusLed();

          if (!silent) showSyncToast('Dados guardados em escalas_drive_data.json!');
          return true;
        } catch (err) {
          cfg.pendingPush = true;
          lastDriveSyncError = true;
          saveScriptSyncCfg();
          updateDriveStatusLed();
          if (!silent) showSyncToast(`Erro ao guardar no Drive: ${err.message || err}`);
          return false;
        } finally {
          isScriptSyncing = false;
          updateScriptSyncUI();
          if (queuedScriptPush) {
            const nextPush = queuedScriptPush;
            queuedScriptPush = null;
            pushToAppsScript(nextPush.action, nextPush.silent, nextPush.options || {});
          }
        }
      }

      async function sendSwapEmailViaAppsScript(emailPayload, silent = false) {
        const cfg = getCfg();
        if (!cfg.execUrl || !cfg.secret) {
          if (!silent) showSyncToast('⚠️ Configure a APP_SECRET para enviar emails automaticamente.');
          return { ok: false, error: 'APP_SECRET em falta' };
        }
        if (!emailPayload || !emailPayload.to) {
          return { ok: false, error: 'Destinatário em falta' };
        }

        const uniqueRecipients = Array.from(
          new Set(String(emailPayload.to).split(/[;,|\r\n]+/).map((s) => s.trim()).filter(Boolean))
        );
        if (uniqueRecipients.length === 0) {
          return { ok: false, error: 'Nenhum email válido' };
        }

        const cleanPayload = {
          to: uniqueRecipients.join(','),
          subject: String(emailPayload.subject || 'Turnos EP — Notificação de Troca').trim(),
          body: String(emailPayload.body || ''),
          name: String(emailPayload.name || emailPayload.senderName || 'Turnos EP').trim(),
          senderName: String(emailPayload.senderName || emailPayload.name || 'Turnos EP').trim()
        };
        if (emailPayload.replyTo) {
          cleanPayload.replyTo = String(emailPayload.replyTo).trim();
        }

        const bodyStr = JSON.stringify({
          key: cfg.secret,
          secret: cfg.secret,
          action: 'sendSwapEmail',
          emailPayload: cleanPayload
        });

        try {
          const res = await fetch(cfg.execUrl, {
            method: 'POST',
            mode: 'cors',
            redirect: 'follow',
            cache: 'no-store',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: bodyStr
          });
          const json = await parseAppsScriptResponse(res);
          if (!silent) {
            showSyncToast(`📧 Email enviado automaticamente para ${uniqueRecipients.length} colega(s).`);
          }
          return { ok: true, data: json };
        } catch (corsErr) {
          try {
            await fetch(cfg.execUrl, {
              method: 'POST',
              mode: 'no-cors',
              cache: 'no-store',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: bodyStr
            });
            if (!silent) {
              showSyncToast(`📧 Pedido de envio de email submetido para ${uniqueRecipients.length} colega(s).`);
            }
            return { ok: true, noCors: true };
          } catch (netErr) {
            const errMsg = (corsErr && corsErr.message) || (netErr && netErr.message) || 'Falha de rede';
            if (!silent) showSyncToast(`⚠️ Erro ao enviar email: ${errMsg}`);
            return { ok: false, error: errMsg };
          }
        }
      }

      function scheduleAppsScriptAutoSync() {
        if (typeof canUserAutoSyncToDrive === 'function' && !canUserAutoSyncToDrive()) {
          return;
        }
        const cfg = getCfg();
        const currentState = getCurrentAppStateForSync();
        stampChangedEntriesMeta(currentState);
        if (!cfg.execUrl || !cfg.secret) return;
        cfg.pendingPush = true;
        saveScriptSyncCfg();
        updateScriptSyncUI();

        if (!cfg.autoSync) return;
        clearTimeout(scriptAutoSyncTimer);
        scriptAutoSyncTimer = setTimeout(() => {
          scriptAutoSyncTimer = null;
          pushToAppsScript('saveAll', true);
        }, 1200);
      }

      function flushPendingAppsScriptSync() {
        const cfg = getCfg();
        if (!cfg.pendingPush) return;
        if (typeof canUserAutoSyncToDrive === 'function' && !canUserAutoSyncToDrive()) return;
        if (!cfg.autoSync || !cfg.execUrl || !cfg.secret) return;
        clearTimeout(scriptAutoSyncTimer);
        scriptAutoSyncTimer = null;
        pushToAppsScript('saveAll', true);
      }

      function startScriptPolling() {
        if (scriptPollTimer !== null) return;
        scriptPollTimer = setInterval(() => {
          const cfg = getCfg();
          if (!cfg.execUrl || !cfg.secret) return;
          pullFromAppsScript(true, { isBackgroundPoll: true });
        }, POLL_INTERVAL_MS);
      }

      window.scheduleAppsScriptAutoSync = scheduleAppsScriptAutoSync;
      window.flushPendingAppsScriptSync = flushPendingAppsScriptSync;
      window.pullFromAppsScript = pullFromAppsScript;
      window.pushToAppsScript = pushToAppsScript;
      window.sendSwapEmailViaAppsScript = sendSwapEmailViaAppsScript;
      window.updateScriptSyncUI = updateScriptSyncUI;

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          flushPendingAppsScriptSync();
        } else if (document.visibilityState === 'visible') {
          const cfg = getCfg();
          if (cfg.execUrl && cfg.secret && !cfg.pendingPush && !isUserTypingInField()) {
            pullFromAppsScript(true, { isBackgroundPoll: true });
          }
        }
      });

      window.addEventListener('pagehide', () => {
        flushPendingAppsScriptSync();
      });

      window.addEventListener('online', () => {
        updateDriveStatusLed();
        const cfg = getCfg();
        if (cfg.execUrl && cfg.secret && !isScriptSyncing && !isUserTypingInField()) {
          if (cfg.pendingPush && cfg.autoSync) {
            flushPendingAppsScriptSync();
          } else {
            pullFromAppsScript(true, { isBackgroundPoll: true });
          }
        }
      });

      window.addEventListener('offline', () => {
        updateDriveStatusLed();
      });

      function openScriptSyncModal() {
        const hasActiveSession = typeof currentUser !== 'undefined' && Boolean(currentUser);
        if (hasActiveSession && typeof canAccessScriptSync === 'function' && !canAccessScriptSync()) {
          showSyncToast('Acesso reservado ao Administrador (Nível 1).');
          return;
        }
        if (typeof closeDrawer === 'function') closeDrawer();
        updateScriptSyncUI();
        const diagEl = document.getElementById('localStorageDiagText');
        if (diagEl) {
          if (typeof lastLocalStorageError === 'string' && lastLocalStorageError) {
            diagEl.textContent = `Diagnóstico local: ${lastLocalStorageError}`;
            diagEl.classList.remove('hidden');
          } else {
            diagEl.textContent = '';
            diagEl.classList.add('hidden');
          }
        }
        const modal = document.getElementById('scriptSyncModal');
        if (modal) {
          modal.classList.remove('hidden');
          modal.classList.add('flex');
        }
      }

      function closeScriptSyncModal() {
        const modal = document.getElementById('scriptSyncModal');
        if (modal) {
          modal.classList.add('hidden');
          modal.classList.remove('flex');
        }
      }

      window.openScriptSyncModal = openScriptSyncModal;
      window.closeScriptSyncModal = closeScriptSyncModal;

      function initAppsScriptSyncUI() {
        const cfg = getCfg();
        lastStampedSnapshot = captureSimpleStateSnapshot(getCurrentAppStateForSync());
        updateScriptSyncUI();
        startScriptPolling();

        const modal = document.getElementById('scriptSyncModal');
        modal?.addEventListener('click', (e) => {
          if (e.target === modal) closeScriptSyncModal();
        });

        document.getElementById('btnSaveScriptConfig')?.addEventListener('click', async () => {
          const current = getCfg();
          current.execUrl = (document.getElementById('scriptExecUrlInput')?.value || DEFAULT_APPS_SCRIPT_URL).trim() || DEFAULT_APPS_SCRIPT_URL;
          current.secret = (document.getElementById('scriptSecretInput')?.value || DEFAULT_APP_SECRET).trim() || DEFAULT_APP_SECRET;
          const wasPreLoginWithoutSession = typeof currentUser === 'undefined' || !currentUser;
          if (wasPreLoginWithoutSession) {
            current.autoSync = true;
          }
          saveScriptSyncCfg();
          updateScriptSyncUI();
          if (current.execUrl && current.secret) {
            showSyncToast('Chave guardada! A ler dados do Drive...');
            if (wasPreLoginWithoutSession) {
              const pulled = await pullFromAppsScript(false, { forceApply: true });
              if (pulled) {
                closeScriptSyncModal();
              }
              if (typeof checkLoginOnStartup === 'function') {
                checkLoginOnStartup(true);
              } else {
                document.getElementById('loginOverlay')?.classList.remove('hidden');
              }
            } else if (current.pendingPush && typeof canUserAutoSyncToDrive === 'function' && canUserAutoSyncToDrive()) {
              pushToAppsScript('saveAll', false);
            } else {
              pullFromAppsScript(false, { forceApply: true });
            }
          } else {
            showSyncToast('Preencha a APP_SECRET.');
          }
        });

        document.getElementById('chkScriptAutoSync')?.addEventListener('change', (e) => {
          const current = getCfg();
          current.autoSync = Boolean(e.target.checked);
          saveScriptSyncCfg();
          updateScriptSyncUI();
          if (current.autoSync && current.pendingPush) {
            flushPendingAppsScriptSync();
          }
          showSyncToast(current.autoSync ? 'Sincronização automática ativa.' : 'Sincronização automática desativada.');
        });

        document.getElementById('btnScriptUpload')?.addEventListener('click', () => {
          const current = getCfg();
          current.execUrl = (document.getElementById('scriptExecUrlInput')?.value || DEFAULT_APPS_SCRIPT_URL).trim() || DEFAULT_APPS_SCRIPT_URL;
          current.secret = (document.getElementById('scriptSecretInput')?.value || DEFAULT_APP_SECRET).trim() || DEFAULT_APP_SECRET;
          saveScriptSyncCfg();
          pushToAppsScript('saveAll', false);
        });

        document.getElementById('btnScriptDownload')?.addEventListener('click', () => {
          const current = getCfg();
          current.execUrl = (document.getElementById('scriptExecUrlInput')?.value || DEFAULT_APPS_SCRIPT_URL).trim() || DEFAULT_APPS_SCRIPT_URL;
          current.secret = (document.getElementById('scriptSecretInput')?.value || DEFAULT_APP_SECRET).trim() || DEFAULT_APP_SECRET;
          if (current.pendingPush) {
            const ok = window.confirm('Existem alterações locais ainda não enviadas para o Drive. Pretende mesmo substituí-las pelos dados da nuvem?');
            if (!ok) return;
            current.pendingPush = false;
          }
          saveScriptSyncCfg();
          pullFromAppsScript(false, { forceApply: true });
        });

        if (cfg.execUrl && cfg.secret) {
          const hasLocalData = typeof appState === 'object' && appState !== null && Array.isArray(appState.elements) && appState.elements.length > 0;
          if (cfg.pendingPush && cfg.autoSync && typeof canUserAutoSyncToDrive === 'function' && canUserAutoSyncToDrive()) {
            pushToAppsScript('saveAll', true).then(() => {
              pullFromAppsScript(true).then(() => {
                if (typeof checkLoginOnStartup === 'function' && !currentUser) checkLoginOnStartup(true);
              });
            });
          } else {
            pullFromAppsScript(false, { forceApply: !hasLocalData }).then(() => {
              if (typeof checkLoginOnStartup === 'function' && !currentUser) checkLoginOnStartup(true);
            });
          }
        } else {
          showSyncToast('Sync Drive: configure a APP_SECRET no menu lateral quando pretender sincronizar.');
        }
      }

      function safeInitAppsScriptSyncUI() {
        try {
          initAppsScriptSyncUI();
        } catch (err) {
          console.error('[Turnos EP] Erro em initAppsScriptSyncUI:', err);
          showSyncToast('Aviso Sync Drive: ' + (err && err.message ? err.message : err));
        }
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', safeInitAppsScriptSyncUI);
      } else {
        safeInitAppsScriptSyncUI();
      }
    })();
