const { contextBridge, ipcRenderer: R } = require('electron'); let n = 0;
contextBridge.exposeInMainWorld('desktop', {
  status: () => R.invoke('status'), login: () => R.invoke('login'), install: () => R.invoke('install'), version: () => R.invoke('version'), update: () => R.invoke('update'), onUpdate: f => R.on('updated', (_, v) => f(String(v))),
  ask: (prompt, o, on) => { const id = `${Date.now()}-${++n}`, f = (_, m) => on(m); R.on('ask:' + id, f); return { stop: () => R.invoke('stop', id), done: R.invoke('ask', id, prompt, o).finally(() => R.removeListener('ask:' + id, f)) }; }
});
