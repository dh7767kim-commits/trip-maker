const { contextBridge, ipcRenderer: R } = require('electron'); let n = 0;
contextBridge.exposeInMainWorld('desktop', {
  status: p => R.invoke('status', p), login: p => R.invoke('login', p), install: p => R.invoke('install', p), version: () => R.invoke('version'), update: () => R.invoke('update'), book: t => R.invoke('book', t), bookSay: t => R.invoke('booksay', t), bookAns: (id, ok) => R.invoke('bookans', id, ok), bookEnd: () => R.invoke('bookend'), onBook: f => R.on('booked', (_, o) => f(o)), link: () => R.invoke('link'), site: u => R.invoke('site', u), onLink: f => R.on('link', (_, d) => f(String(d))), updState: () => R.invoke('updstate'), check: () => R.invoke('check'), onUpd: f => R.on('upd', (_, o) => f(o)),
  ask: (prompt, o, on) => { const id = `${Date.now()}-${++n}`, f = (_, m) => on(m); R.on('ask:' + id, f); return { stop: () => R.invoke('stop', id), done: R.invoke('ask', id, prompt, o).finally(() => R.removeListener('ask:' + id, f)) }; }
});
