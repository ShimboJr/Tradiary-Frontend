/**
 * api/analytics.js
 */
import axiosInstance from './axiosInstance';

export const apiGetAnalyticsSummary = (params) =>
  axiosInstance.get('/analytics/summary', { params });

export const apiSyncExcursions = (body = {}) =>
  axiosInstance.post('/analytics/sync-excursions', body);
