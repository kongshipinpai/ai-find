'use strict';
/**
 * 孔爱-AI观测站 · 预加载桥
 * 渲染进程保持隔离，只暴露"打开本地文件/目录"这一个最小能力。
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kongai', {
  openPath: (p) => ipcRenderer.invoke('kongai:open-path', String(p || '')),
  // 原生目录选择对话框，返回 UTF-8 路径，中文文件夹名不乱码
  pickDir: () => ipcRenderer.invoke('kongai:pick-dir'),
});
