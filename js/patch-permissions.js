/* Drop-in hook para ligar hasPermission() aos módulos existentes do Turnos EP */
(function () {
  'use strict';

  function syncPermissionsNavButton() {
    const navBtn = document.querySelector('[data-nav="permissions"]');
    if (!navBtn) return;
    const allowed = typeof window.canManagePermissions === 'function'
      ? window.canManagePermissions()
      : (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin());
    navBtn.classList.toggle('hidden', !allowed);
  }

  if (typeof window.hasPermission === 'function') {
    window.canAccessScriptSync = function () {
      if (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin()) return true;
      return Boolean(window.hasPermission('script_sync_access'));
    };

    window.canCreateCustomShifts = function () {
      if (typeof window.isGuest === 'function' && window.isGuest()) return false;
      return Boolean(window.hasPermission('custom_shifts_create'));
    };

    window.canUseEscaladorPcLayout = function () {
      if (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin()) return true;
      return (typeof window.isAdmin === 'function' && window.isAdmin()) || Boolean(window.hasPermission('pc_escalador_view'));
    };

    window.canViewEscaladorNotes = function () {
      if (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin()) return true;
      return (typeof window.isLevel1a === 'function' && window.isLevel1a()) || (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin()) || Boolean(window.hasPermission('escalador_notes'));
    };
  }

  function wrapApplyRoleRestrictions() {
    if (typeof window.applyRoleRestrictionsUI !== 'function' || window.applyRoleRestrictionsUI.__permWrapped) return;
    const orig = window.applyRoleRestrictionsUI;
    const wrapped = function (...args) {
      const res = orig.apply(this, args);
      syncPermissionsNavButton();
      return res;
    };
    wrapped.__permWrapped = true;
    window.applyRoleRestrictionsUI = wrapped;
  }

  document.addEventListener('DOMContentLoaded', () => {
    wrapApplyRoleRestrictions();
    syncPermissionsNavButton();
    const navBtn = document.querySelector('[data-nav="permissions"]');
    if (navBtn && navBtn.dataset.permBound !== '1') {
      navBtn.dataset.permBound = '1';
      navBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof window.closeDrawer === 'function') window.closeDrawer();
        if (typeof window.openPermissionsModal === 'function') window.openPermissionsModal();
      });
    }
  });

  window.addEventListener('load', () => {
    wrapApplyRoleRestrictions();
    syncPermissionsNavButton();
  });
})();
