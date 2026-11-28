const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (s) => ipcRenderer.invoke('settings:save', s),
  pickImage: () => ipcRenderer.invoke('dialog:image'),
  onSettings: (cb) => ipcRenderer.on('settings:changed', (_e, s) => cb(s)),
  widgetDrag: (id, dx, dy) => ipcRenderer.send('widget:drag', id, dx, dy),
  widgetMenu: (id) => ipcRenderer.send('widget:menu', id),
  remList: () => ipcRenderer.invoke('rem:list'),
  remAdd: (r) => ipcRenderer.invoke('rem:add', r),
  remUpdate: (id, p) => ipcRenderer.invoke('rem:update', id, p),
  remDelete: (id) => ipcRenderer.invoke('rem:delete', id),
  remClearPast: () => ipcRenderer.invoke('rem:clearPast'),
  remTest: () => ipcRenderer.send('rem:test'),
  onReminders: (cb) => ipcRenderer.on('reminders:changed', (_e, l) => cb(l)),
  onOpenDate: (cb) => ipcRenderer.on('open:date', (_e, d) => cb(d)),
  feedbackShould: () => ipcRenderer.invoke('feedback:should'),
  feedbackAnswer: (a) => ipcRenderer.invoke('feedback:answer', a),
  rendererReady: () => ipcRenderer.send('app:ready'),
  openExternal: (url) => ipcRenderer.send('open:external', url),
});
