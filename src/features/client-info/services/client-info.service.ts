/* eslint-disable @typescript-eslint/no-explicit-any */
import api from '@/interceptors/interceptors';
import type {
  ClientInfoItem,
  ClientInfoSavePayload,
  ClientInfoServerSearchRequest,
  ApiListResponse,
  FetchClientInfoParams,
  FetchClientInfoResult,
  SelectListItem,
} from '../types/client-info.types';
import { CLIENT_TYPE_LABELS } from '../types/client-info.types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';
export const RESOURCE_PATH = '/ClientInfo';
export const API_URL = `${API_BASE_URL}${RESOURCE_PATH}/GetAllClientInfo`;
export const GET_BY_ID_URL = `${API_BASE_URL}${RESOURCE_PATH}/GetClientInfoById`;
export const CREATE_URL = `${API_BASE_URL}${RESOURCE_PATH}/CreateClientInfo`;
export const UPDATE_URL = `${API_BASE_URL}${RESOURCE_PATH}/UpdateClientInfo`;
export const DELETE_URL = `${API_BASE_URL}${RESOURCE_PATH}/DeleteClientInfo`;

function normalizeClientType(value: unknown): string {
  if (typeof value === 'number') return CLIENT_TYPE_LABELS[value] ?? String(value);
  const str = String(value ?? '').trim();
  if (!str) return '';
  const asNum = Number(str);
  if (Number.isFinite(asNum) && CLIENT_TYPE_LABELS[asNum]) return CLIENT_TYPE_LABELS[asNum];
  return str;
}

function toItem(raw: any): ClientInfoItem {
  return {
    id: raw?.id ?? raw?.Id ?? 0,
    fullName: raw?.fullName ?? raw?.FullName ?? raw?.clientName ?? raw?.ClientName ?? raw?.name ?? raw?.Name ?? '',
    email: raw?.email ?? raw?.Email ?? '',
    address: raw?.address ?? raw?.Address ?? '',
    contactNo: raw?.contactNo ?? raw?.ContactNo ?? raw?.contactNumber ?? raw?.ContactNumber ?? '',
    focalPerson: raw?.focalPerson ?? raw?.FocalPerson ?? '',
    focalContactNo: raw?.focalContactNo ?? raw?.FocalContactNo ?? raw?.focalContactNumber ?? raw?.FocalContactNumber ?? '',
    clientType: normalizeClientType(raw?.clientType ?? raw?.ClientType ?? ''),
  };
}

function extractItems(payload: any): ClientInfoItem[] {
  const candidates = [payload, payload?.data, payload?.items, payload?.result, payload?.records, payload?.data?.data, payload?.data?.items];
  const list = candidates.find(Array.isArray);
  return Array.isArray(list) ? list.map(toItem) : list ? [toItem(list)] : [];
}

function extractMessage(payload: any, fallback: string): string {
  return payload?.message ?? payload?.Message ?? payload?.msg ?? payload?.error ?? fallback;
}

function responseFailed(payload: any): boolean {
  return Boolean(payload && (payload.success === false || payload.isSuccess === false || String(payload.responseType ?? '').toLowerCase().includes('fail') || String(payload.responseType ?? '').toLowerCase().includes('error')));
}

export async function fetchClientInfo(params: FetchClientInfoParams = {}): Promise<FetchClientInfoResult> {
  const res = await api.post(
    API_URL,
    {
      draw: 1,
      start: params.start ?? 0,
      length: params.length ?? 12,
      searchValue: params.search ?? '',
      sortColumn: '',
      sortDirection: '',
    },
    { signal: params.signal },
  );
  const data = res.data?.data ?? res.data?.items ?? res.data?.result ?? res.data?.records ?? res.data;
  const items = extractItems(data);
  return {
    items,
    total: data?.recordsTotal ?? data?.total ?? data?.totalCount ?? res.data?.recordsTotal ?? res.data?.total ?? items.length,
    filtered: data?.recordsFiltered ?? data?.filtered ?? data?.total ?? res.data?.recordsFiltered ?? res.data?.filtered ?? items.length,
  };
}

export async function fetchClientInfoById(id: number | string): Promise<ClientInfoItem | null> {
  const res = await api.get(`${GET_BY_ID_URL}/${id}`);
  const raw = res.data?.data ?? res.data?.result ?? res.data;
  if (!raw || Array.isArray(raw)) return null;
  return toItem(raw);
}

export async function fetchClientInfoSelectList(): Promise<SelectListItem[]> {
  const res = await api.post(API_URL, {});
  return extractItems(res.data).map((item) => ({ label: item.fullName, value: item.id }));
}

export async function saveClientInfo(payload: ClientInfoSavePayload): Promise<{ success: boolean; message?: string; data?: unknown }> {
  const id = payload.id;
  const isUpdate = id !== undefined && id !== null && id !== '' && Number(id) !== 0;
  const body = {
    ...(isUpdate ? { id: Number(id) } : { id: 0 }),
    fullName: payload.fullName,
    email: payload.email,
    address: payload.address,
    contactNo: payload.contactNo,
    focalPerson: payload.focalPerson,
    focalContactNo: payload.focalContactNo,
    clientType: payload.clientType,
  };
  const res = isUpdate
    ? await api.put(`${UPDATE_URL}/${id}?action=UpdateClientInfo`, body)
    : await api.post(CREATE_URL, body);
  const data = res.data;
  if (responseFailed(data)) return { success: false, message: extractMessage(data, 'Failed to save client info'), data };
  return { success: true, message: extractMessage(data, 'Client info saved successfully'), data };
}

export async function deleteClientInfo(id: number | string): Promise<{ success: boolean; message?: string; data?: unknown }> {
  const res = await api.delete(`${DELETE_URL}/${id}?action=DeleteClientInfo`);
  const data = res.data;
  if (responseFailed(data)) return { success: false, message: extractMessage(data, 'Failed to delete client info'), data };
  return { success: true, message: extractMessage(data, 'Client info deleted successfully'), data };
}

export const clientInfoService = {
  serverSearch: (body: ClientInfoServerSearchRequest, signal?: AbortSignal) => api.post<ApiListResponse<ClientInfoItem>>(API_URL, body, { signal }),
  save: saveClientInfo,
  delete: deleteClientInfo,
  getById: (id: number | string) => api.get(`${GET_BY_ID_URL}/${id}`),
  selectList: () => api.post(API_URL, {}),
  fetchClientInfo,
  fetchClientInfoById,
  fetchClientInfoSelectList,
  saveClientInfo,
  deleteClientInfo,
};
