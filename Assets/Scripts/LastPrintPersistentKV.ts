// The Last Print - core KV over Lens persistent storage.
// Owns: get/set of string values in global.persistentStorageSystem.store ('' maps to null).
// Expects: no @inputs (plain class, constructed by LastPrintMain). Must not: hold loop logic.
import type { KV } from './core/loop';

export class LastPrintPersistentKV implements KV {
  private readonly store: GeneralDataStore | null;
  private readonly memory: { [key: string]: string } = {};

  constructor() {
    let s: GeneralDataStore | null = null;
    try {
      s = global.persistentStorageSystem ? global.persistentStorageSystem.store : null;
    } catch (e) {
      print('[LastPrint] persistent storage unavailable, using memory: ' + e);
    }
    this.store = s;
  }

  get(key: string): string | null {
    if (!this.store) return this.memory[key] !== undefined && this.memory[key] !== '' ? this.memory[key] : null;
    const v = this.store.has(key) ? this.store.getString(key) : '';
    return v === '' ? null : v;
  }

  set(key: string, val: string): void {
    if (!this.store) {
      this.memory[key] = val;
      return;
    }
    this.store.putString(key, val);
  }
}
