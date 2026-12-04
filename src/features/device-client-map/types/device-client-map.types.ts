import type { ClientType } from '@/features/client-info/types/client-info.types';

export type DeviceClientMapStatus = 0 | 1 | 2;

export type DeleteTargetId = string | number | null;

export const DEVICE_CLIENT_MAP_STATUS_LABELS: Record<DeviceClientMapStatus, string> = {
  0: 'Active',
  1: 'Delete',
  2: 'Approve',
};

export const DEVICE_CLIENT_MAP_STATUS_COLORS: Record<DeviceClientMapStatus, string> = {
  0: '#16A34A',
  1: '#EF4444',
  2: '#EA580C',
};

export const DEVICE_CLIENT_MAP_STATUS_OPTIONS = (
  Object.keys(DEVICE_CLIENT_MAP_STATUS_LABELS) as unknown as DeviceClientMapStatus[]
).map((value) => ({
  label: DEVICE_CLIENT_MAP_STATUS_LABELS[value],
  value: Number(value) as DeviceClientMapStatus,
}));

export interface DeviceClientMapDetailItem {
  id: number | string;
  masterId: number | string;
  deviceInfoId: number | string;
  serialNo?: string;
  modelName?: string;
}

export interface DeviceClientMapMasterItem {
  id: number | string;
  clientInfoId: number | string;
  clientName: string;
  clientType: ClientType | string;
  status: DeviceClientMapStatus;
  transDate?: string;
  remarks?: string;
  purchaseMasterId?: number | string;
  deviceCount: number;
  deviceInfoIds?: (number | string)[];
  deviceDetails?: DeviceOption[];
}

export interface DeviceOption {
  id: number | string;
  serialNo: string;
  modelName: string;
  statusName?: string;
  lookupError?: string;
}

export interface DeviceClientMapSavePayload {
  id?: number | string;
  clientInfoId: number | string;
  transDate?: string;
  status: string;
  remarks?: string;
  details: { deviceInfoId: number | string }[];
}