/* Drop-in hook para ligar hasPermission() aos módulos existentes do Turnos EP */
(function () {
  'use strict';
  if (typeof window.hasPermission !== 'function') return;

  const _origCanAccessScriptSync = window.canAccessScriptSync;
  window.canAccessScriptSync = function () {
    if (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin()) return true;
    return window.hasPermission('script_sync_access');
  };

  const _origCanCreateCustomShifts = window.canCreateCustomShifts;
  window.canCreateCustomShifts = function () {
    if (typeof window.isGuest === 'function' && window.isGuest()) return false;
    return window.hasPermission('custom_shifts_create');
  };

  const _origCanUseEscaladorPc = window.canUseEscaladorPcLayout;
  window.canUseEscaladorPcLayout = function () {
    if (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin()) return true;
    return window.hasPermission('pc_escalador_view');
  };

  const _origCanViewEscNotes = window.canViewEscaladorNotes;
  window.canViewEscaladorNotes = function () {
    if (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin()) return true;
    return window.hasPermission('escalador_notes');
  };

  document.addEventListener('DOMContentLoaded', () => {
    const navBtn = document.querySelector('[data-nav="permissions"]');
    if (navBtn && typeof window.canManagePermissions === 'function') {
      navBtn.classList.toggle('hidden', !window.canManagePermissions());
      navBtn.addEventListener('click', () => {
        if (typeof window.closeDrawer === 'function') window.closeDrawer();
        if (typeof window.openPermissionsModal === 'function') window.openPermissionsModal();
      });
    }
  });
})();
