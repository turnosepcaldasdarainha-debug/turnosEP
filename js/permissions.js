/* Turnos EP — Menu Permissões (Overrides individuais por elemento sobre os Níveis 1, 1a, 1b, 2, 3 e 4) */
(function () {
  'use strict';

  const PERMISSION_CATALOG = [
    { key: 'calendar_view_all', label: 'Ver modos El.Trocas e Todos', group: 'Calendário', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': true, '3': true, '4': false } },
    { key: 'pc_escalador_view', label: 'Vista PC Escalador', group: 'Calendário', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': false, '3': false, '4': false } },
    { key: 'quick_edit_shifts', label: 'Alterar/adicionar turnos (clique prolongado)', group: 'Calendário', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': true, '3': true, '4': false } },
    { key: 'custom_shifts_create', label: 'Criar/gerir turnos personalizados', group: 'Calendário', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': true, '3': true, '4': false } },
    { key: 'swaps_manage', label: 'Gerir/pedir Trocas (Normais e Certas)', group: 'Trocas', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': true, '3': true, '4': false } },
    { key: 'swaps_no_notif', label: 'Aplicar trocas sem notificação (auto-autorizadas)', group: 'Trocas', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': false, '3': false, '4': false } },
    { key: 'swaps_validate_escalador', label: 'Validar/recusar trocas (Escalador)', group: 'Trocas', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': false, '3': false, '4': false } },
    { key: 'swaps_force_delete', label: 'Apagar trocas / reverter escala', group: 'Trocas', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': false, '3': false, '4': false } },
    { key: 'schedule_manage', label: 'Menu Escala (ciclos e períodos)', group: 'Gestão', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': false, '3': false, '4': false } },
    { key: 'elements_manage', label: 'Criar/editar/remover Elementos', group: 'Gestão', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': false, '3': false, '4': false } },
    { key: 'guests_manage', label: 'Gerir Convidados (Nível 4)', group: 'Gestão', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': false, '3': false, '4': false } },
    { key: 'hours_view', label: 'Consultar Mapa de Horas (leitura)', group: 'Consulta', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': true, '3': true, '4': false } },
    { key: 'escalador_notes', label: 'Notas privadas do Escalador', group: 'Gestão', defaultByLevel: { '1': true, '1a': true, '1b': false, '2': false, '3': false, '4': false } },
    { key: 'notifications_access', label: 'Notificações e Histórico', group: 'Consulta', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': true, '3': true, '4': false } },
    { key: 'backup_access', label: 'Menu Backup (.json / limpar)', group: 'Sistema', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': false, '3': false, '4': false } },
    { key: 'script_sync_access', label: 'Sync Drive (Script)', group: 'Sistema', defaultByLevel: { '1': true, '1a': false, '1b': false, '2': false, '3': false, '4': false } },
    { key: 'pdf_export', label: 'Exportar PDF (Elementos / Trocas)', group: 'Exportação', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': true, '3': true, '4': false } },
    { key: 'csv_export', label: 'Exportar CSV mensal (PC Escalador)', group: 'Exportação', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': false, '3': false, '4': false } },
    { key: 'send_emails', label: 'Enviar emails automáticos', group: 'Comunicação', defaultByLevel: { '1': true, '1a': true, '1b': true, '2': true, '3': true, '4': false } }
  ];

  function getLevelDefaultPermission(level, permKey) {
    const norm = typeof normalizeAccessLevel === 'function' ? normalizeAccessLevel(level) : String(level || '3');
    const meta = PERMISSION_CATALOG.find((p) => p.key === permKey);
    if (!meta) return false;
    return Boolean(meta.defaultByLevel[norm]);
  }

  function getElementPermissionOverride(elementId, permKey) {
    if (!elementId || !appState || !appState.userPermissions) return undefined;
    const map = appState.userPermissions[String(Number(elementId))];
    if (!map || typeof map !== 'object') return undefined;
    return typeof map[permKey] === 'boolean' ? map[permKey] : undefined;
  }

  function hasPermission(permKey, elementId = null) {
    if (!currentUser) return false;
    const guest = typeof isGuest === 'function' && isGuest();
    const uid = elementId !== null ? Number(elementId) : (guest ? null : (typeof getCurrentUserId === 'function' ? getCurrentUserId() : null));
    const el = uid ? (typeof getElementById === 'function' ? getElementById(uid) : null) : null;
    const level = guest ? '4' : ((el && el.level) || currentUser.level || '3');
    const baseDefault = getLevelDefaultPermission(level, permKey);

    if (guest || !uid) return baseDefault;
    const ov = getElementPermissionOverride(uid, permKey);
    return ov !== undefined ? ov : baseDefault;
  }

  function canManagePermissions() {
    return typeof isSuperAdmin === 'function' && isSuperAdmin();
  }

  let selectedPermElementId = null;
  let permSearchQuery = '';

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function openPermissionsModal() {
    if (!canManagePermissions()) {
      if (typeof showToast === 'function') showToast('Acesso reservado ao Administrador (Nível 1).');
      return;
    }
    const modal = document.getElementById('permissionsModal');
    if (!modal) return;

    const ordered = typeof getAllOrderedElements === 'function' ? getAllOrderedElements() : (appState.elements || []);
    if (!selectedPermElementId && ordered.length > 0) {
      selectedPermElementId = Number(ordered[0].id);
    }
    renderPermissionsModal();
    modal.classList.remove('hidden');
  }

  function closePermissionsModal() {
    const modal = document.getElementById('permissionsModal');
    if (modal) modal.classList.add('hidden');
  }

  function renderPermissionsModal() {
    const sel = document.getElementById('permElementSelect');
    const body = document.getElementById('permissionsModalBody');
    const levelInfo = document.getElementById('permElementLevelBadge');
    if (!sel || !body) return;

    const ordered = typeof getAllOrderedElements === 'function' ? getAllOrderedElements() : (appState.elements || []);
    const q = String(permSearchQuery || '').trim().toLowerCase();
    const filteredEls = q
      ? ordered.filter((el) => `${el.scaleNum || ''} ${el.name || ''} ${el.usualName || ''} ${el.email || ''}`.toLowerCase().includes(q))
      : ordered;

    sel.innerHTML = filteredEls.map((el) => {
      const lbl = typeof formatElementShortLabel === 'function' ? formatElementShortLabel(el) : (el.name || `El.${el.id}`);
      const lvl = typeof normalizeAccessLevel === 'function' ? normalizeAccessLevel(el.level || '3') : (el.level || '3');
      return `<option value="${el.id}">Nível ${lvl} • ${escHtml(lbl)}</option>`;
    }).join('');

    if (filteredEls.length === 0) {
      body.innerHTML = `<p class="text-slate-400 text-center py-6">Nenhum elemento encontrado.</p>`;
      if (levelInfo) levelInfo.textContent = '';
      return;
    }

    if (!filteredEls.some((el) => Number(el.id) === Number(selectedPermElementId))) {
      selectedPermElementId = Number(filteredEls[0].id);
    }
    sel.value = String(selectedPermElementId);

    const elObj = filteredEls.find((el) => Number(el.id) === Number(selectedPermElementId));
    const elLevel = typeof normalizeAccessLevel === 'function' ? normalizeAccessLevel((elObj && elObj.level) || '3') : '3';
    if (levelInfo) {
      levelInfo.textContent = typeof getAccessLevelLabel === 'function' ? getAccessLevelLabel(elLevel, false) : `Nível ${elLevel}`;
    }

    const overrides = (appState.userPermissions && appState.userPermissions[String(selectedPermElementId)]) || {};
    const groups = Array.from(new Set(PERMISSION_CATALOG.map((p) => p.group)));

    body.innerHTML = groups.map((grp) => {
      const items = PERMISSION_CATALOG.filter((p) => p.group === grp);
      const rows = items.map((p) => {
        const defVal = getLevelDefaultPermission(elLevel, p.key);
        const hasOv = typeof overrides[p.key] === 'boolean';
        const effectiveVal = hasOv ? overrides[p.key] : defVal;
        return `
          <label class="flex items-center justify-between gap-3 bg-slate-950/75 border ${hasOv ? 'border-amber-400/60' : 'border-slate-800'} rounded-xl px-3 py-2 cursor-pointer hover:bg-slate-900 transition">
            <div class="min-w-0">
              <div class="text-xs font-bold text-white flex items-center gap-2 flex-wrap">
                <span>${escHtml(p.label)}</span>
                ${hasOv ? '<span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 font-extrabold uppercase">Override</span>' : ''}
              </div>
              <div class="text-[10px] text-slate-400">Padrão do Nível ${elLevel}: <strong class="${defVal ? 'text-emerald-300' : 'text-rose-300'}">${defVal ? 'Permitido' : 'Bloqueado'}</strong></div>
            </div>
            <input type="checkbox" data-perm-key="${p.key}" ${effectiveVal ? 'checked' : ''} class="perm-toggle-chk w-4 h-4 rounded accent-emerald-400 shrink-0 cursor-pointer" />
          </label>
        `;
      }).join('');

      return `
        <div class="space-y-1.5">
          <div class="text-[10px] font-extrabold uppercase tracking-wider text-sky-300 px-1">${escHtml(grp)}</div>
          <div class="space-y-1.5">${rows}</div>
        </div>
      `;
    }).join('');
  }

  function savePermissionsForSelectedElement() {
    if (!canManagePermissions() || !selectedPermElementId) return;
    const elObj = typeof getElementById === 'function' ? getElementById(selectedPermElementId) : null;
    const elLevel = typeof normalizeAccessLevel === 'function' ? normalizeAccessLevel((elObj && elObj.level) || '3') : '3';
    const body = document.getElementById('permissionsModalBody');
    if (!body) return;

    const nextMap = {};
    body.querySelectorAll('.perm-toggle-chk').forEach((chk) => {
      const key = chk.dataset.permKey;
      if (!key) return;
      const checked = Boolean(chk.checked);
      const defVal = getLevelDefaultPermission(elLevel, key);
      if (checked !== defVal) {
        nextMap[key] = checked;
      }
    });

    if (!appState.userPermissions || typeof appState.userPermissions !== 'object') {
      appState.userPermissions = {};
    }
    if (Object.keys(nextMap).length > 0) {
      appState.userPermissions[String(selectedPermElementId)] = nextMap;
    } else {
      delete appState.userPermissions[String(selectedPermElementId)];
    }

    if (typeof saveState === 'function') saveState();
    if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
    if (typeof applyRoleRestrictionsUI === 'function') applyRoleRestrictionsUI();
    if (typeof syncControlsUI === 'function') syncControlsUI();
    if (typeof renderActiveView === 'function') renderActiveView();
    renderPermissionsModal();
    if (typeof showToast === 'function') showToast('Permissões guardadas e sincronizadas.');
  }

  function resetPermissionsForSelectedElement() {
    if (!canManagePermissions() || !selectedPermElementId) return;
    if (appState.userPermissions && typeof appState.userPermissions === 'object') {
      delete appState.userPermissions[String(selectedPermElementId)];
    }
    if (typeof saveState === 'function') saveState();
    if (typeof flushPendingAppsScriptSync === 'function') flushPendingAppsScriptSync();
    if (typeof applyRoleRestrictionsUI === 'function') applyRoleRestrictionsUI();
    if (typeof syncControlsUI === 'function') syncControlsUI();
    if (typeof renderActiveView === 'function') renderActiveView();
    renderPermissionsModal();
    if (typeof showToast === 'function') showToast('Permissões repostas para o padrão do nível.');
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnClosePermissionsModal')?.addEventListener('click', closePermissionsModal);
    document.getElementById('btnSavePermissions')?.addEventListener('click', savePermissionsForSelectedElement);
    document.getElementById('btnResetPermissions')?.addEventListener('click', resetPermissionsForSelectedElement);
    document.getElementById('permElementSelect')?.addEventListener('change', (e) => {
      selectedPermElementId = Number(e.target.value) || null;
      renderPermissionsModal();
    });
    document.getElementById('permSearchInput')?.addEventListener('input', (e) => {
      permSearchQuery = e.target.value || '';
      renderPermissionsModal();
    });
    document.getElementById('permissionsModal')?.addEventListener('click', (e) => {
      if (e.target && e.target.id === 'permissionsModal') closePermissionsModal();
    });
  });

  window.PERMISSION_CATALOG = PERMISSION_CATALOG;
  window.getLevelDefaultPermission = getLevelDefaultPermission;
  window.hasPermission = hasPermission;
  window.canManagePermissions = canManagePermissions;
  window.openPermissionsModal = openPermissionsModal;
  window.closePermissionsModal = closePermissionsModal;
})();
