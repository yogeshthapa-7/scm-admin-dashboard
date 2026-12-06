import { fetchClientInfo } from '@/features/client-info/services/client-info.service';
import type { ClientInfoItem } from '@/features/client-info/types/client-info.types';
import { fetchDevices } from '@/features/devices/device-info/services/device.service';
import { fetchPurchases } from '@/features/purchases/services/purchase-master.service';
import type { Purchase } from '@/features/purchases/types/purchase.types';
import api from '@/interceptors/interceptors';
import { apiUrl, getApiMessage, isApiResponseFailed, toNumberId } from '@/shared/utils/api.utils';
import type {
  DeviceClientMapMasterItem,
  DeviceClientMapSavePayload,
  DeviceOption,
} from '../types/device-client-map.types';

const DEVICE_CLIENT_MAP_URL = apiUrl('/DeviceClientMapMaster');
const LIST_URL = `${DEVICE_CLIENT_MAP_URL}/GetAllDeviceClientMapMaster`;
const GET_BY_ID_URL = `${DEVICE_CLIENT_MAP_URL}/GetDeviceClientMapMasterById`;
const CREATE_URL = `${DEVICE_CLIENT_MAP_URL}/CreateDeviceClientMapMaster`;
const DELETE_URL = `${DEVICE_CLIENT_MAP_URL}/DeleteDeviceClientMapMaster`;

type ApiRecord = Record<string, unknown>;

const asRecord = (value: unknown): ApiRecord =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as ApiRecord : {};

const field = (record: ApiRecord, ...keys: string[]): unknown => {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key];
  }
  return undefined;
};

const unwrapData = (payload: unknown): unknown => {
  const record = asRecord(payload);
  return field(record, 'data', 'Data', 'result', 'Result') ?? payload;
};

function extractItems(payload: unknown): unknown[] {
  const root = asRecord(payload);
  const data = asRecord(unwrapData(payload));
  const candidates = [
    payload,
    field(root, 'data', 'Data', 'items', 'Items', 'result', 'Result', 'records', 'Records'),
    field(data, 'data', 'Data', 'items', 'Items', 'result', 'Result', 'records', 'Records'),
  ];
  return candidates.find(Array.isArray) as unknown[] | undefined ?? [];
}

function toDeviceClientMap(rawValue: unknown): DeviceClientMapMasterItem {
  const raw = asRecord(rawValue);
  const master = asRecord(field(raw, 'deviceClientMapMaster', 'DeviceClientMapMaster') ?? raw);
  const details = field(
    raw,
    'deviceClientMapDetail',
    'DeviceClientMapDetail',
    'details',
    'Details',
  ) ?? field(master, 'deviceClientMapDetail', 'DeviceClientMapDetail', 'details', 'Details');
  const firstDetail = Array.isArray(details) ? asRecord(details[0]) : {};
  const client = asRecord(field(raw, 'clientInfo', 'ClientInfo'));
  const rawPurchaseMasterId = field(master, 'purchaseMasterId', 'PurchaseMasterId')
    ?? field(raw, 'purchaseMasterId', 'PurchaseMasterId')
    ?? field(firstDetail, 'purchaseMasterId', 'PurchaseMasterId');
  const rawStatus = field(master, 'status', 'Status');
  const normalizedStatus = typeof rawStatus === 'string'
    ? ({ active: 0, delete: 1, deleted: 1, approve: 2, approved: 2 } as Record<string, number>)[rawStatus.toLowerCase()]
    : Number(rawStatus);
  const deviceDetails = Array.isArray(details)
    ? details.map((detail) => {
        const detailRecord = asRecord(detail);
        const deviceInfoId = toNumberId(field(detailRecord, 'deviceInfoId', 'DeviceInfoId'));
        const serialNo = String(field(detailRecord, 'serialNo', 'SerialNo') ?? '').trim();
        return {
          id: deviceInfoId,
          serialNo,
          modelName: String(
            field(detailRecord, 'modelName', 'ModelName', 'deviceModelName', 'DeviceModelName') ?? '',
          ),
          ...(serialNo ? {} : { lookupError: `Serial number was not returned for device ${deviceInfoId}` }),
        };
      })
    : [];
  const deviceInfoIds = deviceDetails.map((device) => device.id);
  const deviceInfoIdsFromMaster = field(master, 'deviceInfoIds', 'DeviceInfoIds');

  return {
    id: toNumberId(field(master, 'id', 'Id')),
    clientInfoId: toNumberId(field(master, 'clientInfoId', 'ClientInfoId')),
    clientName: String(
      field(raw, 'clientName', 'ClientName', 'clientInfoName', 'ClientInfoName', 'fullName', 'FullName')
      ?? field(client, 'fullName', 'FullName', 'clientName', 'ClientName')
      ?? '',
    ),
    clientType: String(
      field(raw, 'clientType', 'ClientType')
      ?? field(client, 'clientType', 'ClientType')
      ?? '',
    ),
    status: (Number.isFinite(normalizedStatus) ? normalizedStatus : 0) as DeviceClientMapMasterItem['status'],
    transDate: String(field(master, 'transDate', 'TransDate') ?? ''),
    remarks: String(field(master, 'remarks', 'Remarks') ?? ''),
    purchaseMasterId: rawPurchaseMasterId == null ? undefined : toNumberId(rawPurchaseMasterId),
    deviceCount: Array.isArray(details)
      ? details.length
      : Array.isArray(deviceInfoIdsFromMaster)
        ? deviceInfoIdsFromMaster.length
        : Number(field(raw, 'deviceCount', 'DeviceCount') ?? 0),
    deviceInfoIds: deviceInfoIds.length
      ? deviceInfoIds
      : Array.isArray(deviceInfoIdsFromMaster)
        ? deviceInfoIdsFromMaster.map(toNumberId)
        : [],
    deviceDetails,
  };
}

function assertSuccessfulResponse(data: unknown, fallback: string): void {
  const record = asRecord(data);
  const responseType = String(field(record, 'responseType', 'ResponseType') ?? '').toLowerCase();
  const failed = field(record, 'success', 'Success') === false
    || field(record, 'isSuccess', 'IsSuccess') === false
    || responseType.includes('fail')
    || responseType.includes('error');
  if (isApiResponseFailed(data) || failed) throw new Error(getApiMessage(data, fallback));
}

export async function fetchDeviceClientMapRecords(searchValue: string = ''): Promise<DeviceClientMapMasterItem[]> {
  const pageSize = 100;
  const recordsById = new Map<string, DeviceClientMapMasterItem>();
  let start = 0;

  while (true) {
    const response = await api.post(LIST_URL, {
      draw: 1,
      start,
      length: pageSize,
      searchValue: searchValue.trim(),
      sortColumn: '',
      sortDirection: '',
    });
    assertSuccessfulResponse(response.data, 'Failed to load device client mappings');
    const page = extractItems(response.data).map(toDeviceClientMap);

    if (page.length === 0) break;

    let addedCount = 0;
    for (const record of page) {
      const id = String(record.id);
      if (!recordsById.has(id)) {
        recordsById.set(id, record);
        addedCount += 1;
      }
    }

    if (addedCount === 0) {
      throw new Error('Device client mapping pagination did not return any new records.');
    }

    if (page.length < pageSize) break;
    start += pageSize;
  }

  return [...recordsById.values()];
}

export async function fetchDeviceClientMapById(id: number | string): Promise<DeviceClientMapMasterItem> {
  const response = await api.get(`${GET_BY_ID_URL}/${id}`);
  assertSuccessfulResponse(response.data, 'Failed to load device client mapping');
  const raw = unwrapData(response.data);
  if (!raw || Array.isArray(raw)) throw new Error('Device client mapping was not found');
  return toDeviceClientMap(raw);
}

export async function fetchDeviceClientMapAssignedDeviceIds(): Promise<Set<string>> {
  const records = await fetchDeviceClientMapRecords();
  const assignedDeviceIds = new Set<string>();
  const recordsNeedingDetails: DeviceClientMapMasterItem[] = [];

  const addDeviceIds = (record: DeviceClientMapMasterItem) => {
    const ids = [
      ...(record.deviceInfoIds ?? []),
      ...(record.deviceDetails ?? []).map((device) => device.id),
    ];
    ids.forEach((id) => assignedDeviceIds.add(String(id)));
    return ids.length;
  };

  for (const record of records) {
    if (record.status === 1) continue;

    const deviceCount = addDeviceIds(record);
    if (record.deviceCount > deviceCount && record.deviceCount > 0) {
      recordsNeedingDetails.push(record);
    }
  }

  const detailedRecords = await Promise.all(
    recordsNeedingDetails.map((record) => fetchDeviceClientMapById(record.id)),
  );

  detailedRecords.forEach((record) => {
    const deviceCount = addDeviceIds(record);
    if (record.deviceCount > deviceCount && record.deviceCount > 0) {
      throw new Error(`Could not verify every device assigned in mapping ${record.id}.`);
    }
  });

  return assignedDeviceIds;
}

export async function saveDeviceClientMap(
  payload: DeviceClientMapSavePayload,
): Promise<{ success: boolean; message: string }> {
  const response = await api.post(CREATE_URL, {
    deviceClientMapMaster: {
      id: payload.id ?? 0,
      clientInfoId: Number(payload.clientInfoId),
      transDate: payload.transDate
        ? (payload.transDate.length === 10 ? `${payload.transDate}T00:00:00.000Z` : payload.transDate)
        : new Date().toISOString(),
      status: payload.status,
      remarks: payload.remarks ?? '',
    },
    deviceClientMapDetail: payload.details.map((detail) => ({
      deviceInfoId: Number(detail.deviceInfoId),
    })),
  });
  assertSuccessfulResponse(response.data, 'Failed to save device client mapping');
  return {
    success: true,
    message: getApiMessage(response.data, 'Device client mapping saved successfully'),
  };
}

export async function deleteDeviceClientMap(id: number | string): Promise<void> {
  const response = await api.delete(`${DELETE_URL}/${id}`);
  assertSuccessfulResponse(response.data, 'Failed to delete device client mapping');
}

export const fetchDeviceClientMapClients = async (): Promise<ClientInfoItem[]> => {
  const res = await fetchClientInfo({ start: 0, length: 1000 });
  return res.items;
};

export const fetchDeviceClientMapPurchases = async (): Promise<Purchase[]> => {
  const res = await fetchPurchases({ start: 0, length: 1000 });
  return res.items;
};

export const fetchDeviceClientMapDevicesByPurchase = async (
  purchaseMasterId: number | string,
): Promise<DeviceOption[]> => {
  const pageSize = 100;
  const devicesById = new Map<string, DeviceOption>();
  let start = 0;

  while (true) {
    const result = await fetchDevices({
      start,
      length: pageSize,
      purchaseMasterId,
    });

    if (result.items.length === 0) break;

    let addedCount = 0;
    for (const device of result.items) {
      const id = String(device.id);
      if (!devicesById.has(id)) {
        devicesById.set(id, {
          id: device.id,
          serialNo: device.serialNo,
          modelName: device.modelName ?? '',
          statusName: device.statusName,
        });
        addedCount += 1;
      }
    }

    if (addedCount === 0) {
      throw new Error('Device list pagination did not return any new devices.');
    }

    if (result.items.length < pageSize) break;
    start += pageSize;
  }

  return [...devicesById.values()];
};

