/* Drop-in hook para ligar hasPermission() mantendo coerência com Níveis 1, 1a e 1b */
(function () {
  'use strict';
  function syncPermissionsNavButton() {
    const navBtn = document.querySelector('[data-nav="permissions"]');
    if (!navBtn) return;
    const allowed = typeof window.canManagePermissions === 'function' ? window.canManagePermissions() : (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin());
    navBtn.classList.toggle('hidden', !allowed);
  }
  if (typeof window.hasPermission === 'function') {
    window.canAccessScriptSync = () => (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin()) || Boolean(window.hasPermission('script_sync_access'));
    window.canCreateCustomShifts = () => !(typeof window.isGuest === 'function' && window.isGuest()) && Boolean(window.hasPermission('custom_shifts_create'));
    window.canUseEscaladorPcLayout = () => (typeof window.isAdmin === 'function' && window.isAdmin()) || Boolean(window.hasPermission('pc_escalador_view'));
    window.canViewEscaladorNotes = () => (typeof window.isLevel1a === 'function' && window.isLevel1a()) || (typeof window.isSuperAdmin === 'function' && window.isSuperAdmin()) || Boolean(window.hasPermission('escalador_notes'));
  }
  function wrapApplyRoleRestrictions() {
    if (typeof window.applyRoleRestrictionsUI !== 'function' || window.applyRoleRestrictionsUI.__permWrapped) return;
    const orig = window.applyRoleRestrictionsUI;
    const wrapped = function (...args) { const res = orig.apply(this, args); syncPermissionsNavButton(); return res; };
    wrapped.__permWrapped = true;
    window.applyRoleRestrictionsUI = wrapped;
  }
  document.addEventListener('DOMContentLoaded', () => { wrapApplyRoleRestrictions(); syncPermissionsNavButton(); });
  window.addEventListener('load', () => { wrapApplyRoleRestrictions(); syncPermissionsNavButton(); });
})();
