// The Big Fish's belly: secrets you copied in private mode.
// They are saved only in encrypted form (Windows protects the key). If encryption is not available,
// they are kept in memory only and forgotten when the app closes. A secret is never written as plain text.
// Uses Electron's newer async encryption when it exists, and the older call otherwise.
const fs = require('fs');

class Vault {
  constructor(file, safe) {
    this.file = file;
    this.safe = safe;
    this.items = [];
    this.nextId = 1;
    this.persistent = false;
    this.writing = Promise.resolve();
    this.ready = this.init();
  }
  async init() {
    try {
      const s = this.safe;
      this.useAsync = typeof s.encryptStringAsync === 'function' && typeof s.isAsyncEncryptionAvailable === 'function';
      this.persistent = this.useAsync ? Boolean(await s.isAsyncEncryptionAvailable()) : Boolean(s.isEncryptionAvailable());
      if (!this.persistent || !fs.existsSync(this.file)) return;
      const raw = fs.readFileSync(this.file);
      try {
        const text = this.useAsync ? (await s.decryptStringAsync(raw)).result : s.decryptString(raw);
        const data = JSON.parse(text);
        this.items = data.items || [];
        this.nextId = data.nextId || this.items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
      } catch {                                   // cannot be opened (for example another Windows user): keep the file, start empty
        fs.renameSync(this.file, this.file + '.unreadable');
      }
    } catch { this.persistent = false; }
  }
  save() {                                        // saves are queued so two quick changes never overwrite each other
    if (!this.persistent) return this.writing;
    const json = JSON.stringify({ items: this.items, nextId: this.nextId });
    this.writing = this.writing.then(async () => {
      const buffer = this.useAsync ? await this.safe.encryptStringAsync(json) : this.safe.encryptString(json);
      fs.writeFileSync(this.file, buffer);
    }).catch(() => {});
    return this.writing;
  }
  list() { return this.items.map(({ id, keyword, date }) => ({ id, keyword, date })); }   // never the text
  add(keyword, text) {
    const item = { id: this.nextId++, keyword: String(keyword || '').trim().slice(0, 40) || `secret ${this.items.length + 1}`, text, date: new Date().toISOString().slice(0, 10) };
    this.items.push(item);
    this.save();
    return item.id;
  }
  get(id) { const item = this.items.find((i) => i.id === id); return item ? item.text : null; }
  remove(id) { this.items = this.items.filter((i) => i.id !== id); this.save(); }
}

module.exports = { Vault };