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
  // Full history of taken + missed schedules from past days (for CaretakerDashboard)
  getHistory: (patientId, limit = 100) =>
    api.get(`/medications/history/${patientId}`, { params: { limit } }),
};

// ── Notification APIs ──
export const notificationAPI = {
  // Today's PENDING medication schedules shown in the patient Notification tab.
  // Auto-empties as meds are marked taken or go missed (status filter on backend).
  getByPatient: (patientId) => api.get(`/notifications/${patientId}`),
  // Permanent missed_alert / caretaker_alert records (for CaretakerDashboard)
  getAlerts: (patientId, limit = 50) =>
    api.get(`/notifications/${patientId}/alerts`, { params: { limit } }),
  snooze: (notificationId, minutes = 5) =>
    api.post('/notifications/snooze', { notification_id: notificationId, snooze_minutes: minutes }),
  updateSettings: (patientId, enabled) =>
    api.put(`/notifications/settings/${patientId}`, { notifications_enabled: enabled }),
};

// ── AI APIs ──
export const aiAPI = {
  chatQuery: (patientId, query, imageUri = null) => {
    if (imageUri) {
      const formData = new FormData();
      formData.append('patient_id', patientId.toString());
      formData.append('query', query);
      
      const filename = imageUri.split('/').pop();
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : `image`;
      
      formData.append('image', {
        uri: imageUri,
        name: filename,
        type: type,
      });
      
      return axios.post(`${API_BASE_URL}/ai/query`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    }
    
    // Fallback to simple JSON for text-only (or keep it as FormData for consistency)
    const formData = new FormData();
    formData.append('patient_id', patientId.toString());
    formData.append('query', query);
    return axios.post(`${API_BASE_URL}/ai/query`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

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
