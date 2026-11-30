import api from '@/interceptors/interceptors';
import type {
  DeviceStatusItem,
  DeviceStatusSavePayload,
  DeviceStatusServerSearchRequest,
  ApiListResponse,
  FetchDeviceStatusParams,
  FetchDeviceStatusResult,
  SelectListItem,
} from '../types/device-status.types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';
export const RESOURCE_PATH = '/DeviceStatus';
export const API_URL = `${API_BASE_URL}${RESOURCE_PATH}/GetAllDeviceStatus`;
export const GET_BY_ID_URL = `${API_BASE_URL}${RESOURCE_PATH}/GetDeviceStatusById`;
export const CREATE_URL = `${API_BASE_URL}${RESOURCE_PATH}/CreateDeviceStatus`;
export const UPDATE_URL = `${API_BASE_URL}${RESOURCE_PATH}/UpdateDeviceStatus`;
export const DELETE_URL = `${API_BASE_URL}${RESOURCE_PATH}/DeleteDeviceStatus`;

function toItem(raw: any): DeviceStatusItem {
  return {
    id: raw?.id ?? raw?.Id ?? raw?.deviceStatusId ?? raw?.DeviceStatusId ?? 0,
    statusName: raw?.statusName ?? raw?.StatusName ?? raw?.name ?? raw?.Name ?? '',
    code: raw?.code ?? raw?.Code ?? '',
    colorCode: raw?.colorCode ?? raw?.ColorCode ?? raw?.color ?? raw?.Color ?? '#52c41a',
    orderKey: Number(raw?.orderKey ?? raw?.OrderKey ?? raw?.order ?? raw?.Order ?? 0),
  };
}

function extractItems(payload: any): DeviceStatusItem[] {
  if (Array.isArray(payload)) return payload.map(toItem);
  if (Array.isArray(payload?.data)) return payload.data.map(toItem);
  if (Array.isArray(payload?.items)) return payload.items.map(toItem);
  if (Array.isArray(payload?.result)) return payload.result.map(toItem);
  if (Array.isArray(payload?.records)) return payload.records.map(toItem);
  if (Array.isArray(payload?.data?.data)) return payload.data.data.map(toItem);
  if (Array.isArray(payload?.data?.items)) return payload.data.items.map(toItem);
  return [];
}

function extractMessage(payload: any, fallback: string): string {
  const fieldErrors = payload?.data;
  if (fieldErrors && typeof fieldErrors === 'object' && !Array.isArray(fieldErrors)) {
    for (const key of Object.keys(fieldErrors)) {
      const val = fieldErrors[key];
      if (Array.isArray(val) && val.length > 0) {
        return String(val[0]);
      }
      if (typeof val === 'string' && val.length > 0) {
        return val;
      }
    }
  }

  return (
    payload?.message ??
    payload?.Message ??
    payload?.msg ??
    payload?.title ??
    payload?.error ??
    fallback
  );
}

export async function fetchDeviceStatus(
  params: FetchDeviceStatusParams
): Promise<FetchDeviceStatusResult> {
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

export async function fetchDeviceStatusSelectList(
): Promise<SelectListItem[]> {
  const res = await api.post(API_URL, {});
  return extractItems(res.data).map((item) => ({
    label: item.statusName,
    value: item.id,
  }));
}

export async function saveDeviceStatus(
  payload: DeviceStatusSavePayload
): Promise<{ success: boolean; message?: string; data?: unknown }> {
  const id = payload.id;
  const isUpdate = id !== undefined && id !== null && id !== '' && Number(id) !== 0;

  const orderKeyNum = Number(payload.orderKey);
  const orderKey = Number.isFinite(orderKeyNum) ? orderKeyNum : 0;

  const body: Record<string, unknown> = {
    statusName: String(payload.statusName ?? '').trim(),
    code: String(payload.code ?? '').trim(),
    colorCode: String(payload.colorCode ?? '#52c41a'),
    orderKey,
  };

    const existing = await fetchDeviceStatus({ length: 9999 });
  const duplicate = existing.items.find(
    (item) =>
      String(item.code).trim().toLowerCase() === String(body.code).trim().toLowerCase() &&
      String(item.id) !== String(id ?? ''),
  );
  if (duplicate) {
    return {
      success: false,
      message: `Device status code "${body.code}" already exists. Deleted statuses may still reserve their code.`,
    };
  }

  if (isUpdate) {
    const n = Number(id);
    const resolvedId = Number.isFinite(n) ? n : id;
    body.id = resolvedId;
    body.Id = resolvedId;
    body.deviceStatusId = resolvedId;
  }

  let res;
  try {
    res = isUpdate
      ? await api.put(`${UPDATE_URL}/${id}?action=UpdateDeviceStatus`, body)
      : await api.post(CREATE_URL, body);
  } catch (error: any) {
    if (!isUpdate && (error?.response?.status === 500 || error?.message === 'Network Error')) {
      throw new Error(
        `Device status code "${body.code}" already exists or is reserved by a deleted status.`,
      );
    }
    throw error;
  }

  const data = res.data;
  const failed =
    data &&
    (data.success === false ||
      data.isSuccess === false ||
      String(data.responseType || '').toLowerCase().includes('fail') ||
      String(data.responseType || '').toLowerCase().includes('error'));

  if (failed) {
    throw new Error(extractMessage(data, 'Save failed'));
  }

  return { success: true, message: extractMessage(data, 'Saved successfully'), data };
}

export async function deleteDeviceStatus(
  id: number | string
): Promise<{ success: boolean; message?: string; data?: unknown }> {
  const res = await api.delete(`${DELETE_URL}/${id}?action=DeleteDeviceStatus`);
  const data = res.data;
  const failed =
    data &&
    (data.success === false ||
      data.isSuccess === false ||
      String(data.responseType || '').toLowerCase().includes('fail') ||
      String(data.responseType || '').toLowerCase().includes('error'));

  if (failed) {
    throw new Error(extractMessage(data, 'Delete failed'));
  }

  return { success: true, message: extractMessage(data, 'Deleted successfully'), data };
}

export const deviceStatusService = {
  serverSearch: (body: DeviceStatusServerSearchRequest, signal?: AbortSignal) =>
    api.post<ApiListResponse<DeviceStatusItem>>(API_URL, body, { signal }),
  save: saveDeviceStatus,
  delete: deleteDeviceStatus,
  getById: (id: number | string) => api.get(`${GET_BY_ID_URL}/${id}`),
  selectList: (params?: Record<string, unknown>) => api.post(API_URL, params ?? {}),
  fetchDeviceStatus,
  fetchDeviceStatusSelectList,
  saveDeviceStatus,
  deleteDeviceStatus,
};
