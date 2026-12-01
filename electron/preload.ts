import { contextBridge, ipcRenderer } from 'electron';
import type { CentralHubAPI } from '../src/types/hub';

const api: CentralHubAPI = {
  getPreferences: () => ipcRenderer.invoke('prefs:get'),
  savePreferences: prefs => ipcRenderer.invoke('prefs:save', prefs),

  getAuthStatus: () => ipcRenderer.invoke('auth:status'),
  saveGoogleCredentials: creds =>
    ipcRenderer.invoke('auth:saveCredentials', creds),
  importGoogleCredentialsFile: () =>
    ipcRenderer.invoke('auth:importCredentialsFile'),
  signInGoogle: () => ipcRenderer.invoke('auth:signIn'),
  signOutGoogle: () => ipcRenderer.invoke('auth:signOut'),

  listEmails: params => ipcRenderer.invoke('gmail:list', params),
  getThread: threadId => ipcRenderer.invoke('gmail:getThread', threadId),
  modifyEmail: params => ipcRenderer.invoke('gmail:modify', params),
  sendEmail: payload => ipcRenderer.invoke('gmail:send', payload),

  listCalendars: () => ipcRenderer.invoke('calendar:listCalendars'),
  listCalendarEvents: params => ipcRenderer.invoke('calendar:listEvents', params),
  createCalendarEvent: payload =>
    ipcRenderer.invoke('calendar:createEvent', payload),
  rsvpCalendarEvent: params => ipcRenderer.invoke('calendar:rsvp', params),

  openExternal: url => ipcRenderer.invoke('shell:openExternal', url),
  getAppVersion: () => ipcRenderer.invoke('app:version'),
};

contextBridge.exposeInMainWorld('centralHub', api);
