/**
 * API service — centralized HTTP client for backend communication.
 */
import axios from 'axios';
import { API_BASE_URL } from '../utils/constants';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ── Patient APIs ──
export const patientAPI = {
  create: (data) => api.post('/patients', data),
  getAll: () => api.get('/patients'),
  getById: (id) => api.get(`/patients/${id}`),
  update: (id, data) => api.put(`/patients/${id}`, data),
  delete: (id) => api.delete(`/patients/${id}`),
};

// ── Visit APIs ──
export const visitAPI = {
  create: (data) => api.post('/visits', data),
  getByPatient: (patientId) => api.get(`/visits/${patientId}`),
};

// ── Prescription APIs ──
export const prescriptionAPI = {
  create: (data) => api.post('/prescriptions', data),
  getByPatient: (patientId) => api.get(`/prescriptions/${patientId}`),
};

// ── Medication APIs ──
export const medicationAPI = {
  getTodaySchedule: (patientId) => api.get(`/medications/today/${patientId}`),
  markTaken: (scheduleId) => api.post('/medications/mark-taken', { schedule_id: scheduleId }),
  getMissed: (patientId) => api.get(`/medications/missed/${patientId}`),
};

// ── Notification APIs ──
export const notificationAPI = {
  getByPatient: (patientId, isCaretaker = false) => 
    api.get(`/notifications/${patientId}`, { params: { is_caretaker: isCaretaker } }),
  snooze: (notificationId, minutes = 5) =>
    api.post('/notifications/snooze', { notification_id: notificationId, snooze_minutes: minutes }),
  updateSettings: (patientId, enabled) =>
    api.put(`/notifications/settings/${patientId}`, { notifications_enabled: enabled }),
};

// ── AI APIs ──
export const aiAPI = {
  chatQuery: (patientId, query) =>
    api.post('/ai/query', { patient_id: patientId, query }),

  voiceQuery: async (patientId, audioUri) => {
    const formData = new FormData();
    formData.append('patient_id', patientId.toString());
    formData.append('audio', {
      uri: audioUri,
      type: 'audio/wav',
      name: 'voice_query.wav',
    });
    return api.post('/ai/voice-query', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
  },
};

export default api;
