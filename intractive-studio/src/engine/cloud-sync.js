/**
 * Cloud Persistence Client (Zero localStorage / localhost storage).
 * Saves and loads shared team state directly from ClimbFit's HTTPS Google Apps Script cloud endpoint
 * so both internal team members persist routes, custom walls, animations, and game settings online.
 */

export const DEFAULT_CLOUD_ENDPOINT =
  'https://script.google.com/macros/s/AKfycbwzqQ5hj04VmRedyJKDirngzdf1zesG5DvIyIgEKPxdFqGhdyr9GJcIcOEymXZ-WNT5/exec';
export const DEFAULT_CLOUD_ROOM = 'climbfit_team_v1';

export class StudioCloudSync {
  constructor(endpoint = DEFAULT_CLOUD_ENDPOINT, room = DEFAULT_CLOUD_ROOM) {
    this.endpoint = endpoint;
    this.room = room;
    this.status = 'connecting'; // 'connecting' | 'synced' | 'saving' | 'needs_deploy' | 'offline'
    this.lastSyncedAt = '';
    this.error = '';
    this.onStatusChange = null;
    this._saveTimer = null;
    this._pendingPayload = null;
  }

  subscribe(fn) {
    this.onStatusChange = fn;
  }

  _emit() {
    if (this.onStatusChange) {
      this.onStatusChange({ status: this.status, lastSyncedAt: this.lastSyncedAt, error: this.error });
    }
  }

  async loadCloudState() {
    this.status = 'connecting';
    this.error = '';
    this._emit();
    try {
      const url = `${this.endpoint}?action=studio_load&room=${encodeURIComponent(this.room)}&_ts=${Date.now()}`;
      const res = await fetch(url, { method: 'GET', cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json || json.ok !== true || !('payload' in json)) {
        this.status = 'needs_deploy';
        this.error = 'Apps Script needs studio_load update.';
        this._emit();
        return null;
      }
      this.status = 'synced';
      this.lastSyncedAt = json.updatedAt || new Date().toISOString();
      this._emit();
      if (!json.payload) return null;
      return typeof json.payload === 'string' ? JSON.parse(json.payload) : json.payload;
    } catch (err) {
      this.status = 'offline';
      this.error = String(err?.message || err);
      this._emit();
      return null;
    }
  }

  queueSave(stateObj, immediate = false) {
    this._pendingPayload = JSON.stringify(stateObj);
    if (this._saveTimer) clearTimeout(this._saveTimer);
    if (immediate) return this._flushSave();
    this.status = 'saving';
    this._emit();
    this._saveTimer = setTimeout(() => {
      this._flushSave();
    }, 450);
  }

  async _flushSave() {
    if (!this._pendingPayload) return;
    const payload = this._pendingPayload;
    this.status = 'saving';
    this._emit();
    try {
      const res = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          formType: 'studio_save',
          room: this.room,
          payload
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json || json.ok !== true || !json.room) {
        this.status = 'needs_deploy';
        this.error = 'Re-deploy scripts/contact-apps-script.gs to enable cloud save.';
        this._emit();
        return false;
      }
      this.status = 'synced';
      this.lastSyncedAt = json.updatedAt || new Date().toISOString();
      this.error = '';
      this._emit();
      return true;
    } catch (err) {
      this.status = 'offline';
      this.error = String(err?.message || err);
      this._emit();
      return false;
    }
  }
}
