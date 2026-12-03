/* eslint-disable @typescript-eslint/no-explicit-any */
import { fetchDevices } from '@/features/devices/device-info/services/device.service';
import { fetchPurchases } from '@/features/purchases/services/purchase-master.service';
import { fetchCompanyInfo } from '@/features/companies/services/company-info.service';
import { fetchClientInfo } from '@/features/client-info/services/client-info.service';
import { fetchDeviceStatusChangeRecords } from '@/features/devices/device-status-change-record/services/device-status-change.service';
import type { Purchase } from '@/features/purchases/types/purchase.types';
import { STATUS_LABELS } from '@/features/purchases/types/purchase.types';
import type { DashboardData, DashboardRecentActivity, DashboardStatusCount, DashboardTrendPoint } from '../types/dashboard.types';

const MAX_TOTAL_ITEMS = 2000;
const MAX_CONCURRENCY = 5;

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type PageResult<T> = { items: T[]; total: number };

async function fetchAllPages<T>(
  fetchPage: (start: number, length: number) => Promise<PageResult<T>>,
): Promise<PageResult<T>> {
  // Ask for everything in one shot; if the server honours it we are done in a single call.
  const first = await fetchPage(0, MAX_TOTAL_ITEMS);
  const items = [...first.items];
  const total = first.total ?? items.length;
  if (items.length === 0 || items.length >= total) {
    return { items, total };
  }

  // Server capped the page size — detect it and fetch the rest in bounded parallel.
  const pageSize = items.length || MAX_TOTAL_ITEMS;
  const cappedTotal = Math.min(total, MAX_TOTAL_ITEMS);
  const starts: number[] = [];
  for (let start = pageSize; start < cappedTotal; start += pageSize) starts.push(start);

  for (let i = 0; i < starts.length; i += MAX_CONCURRENCY) {
    const batch = starts.slice(i, i + MAX_CONCURRENCY);
    const pages = await Promise.all(batch.map((start) => fetchPage(start, pageSize)));
    pages.forEach((page) => items.push(...page.items));
  }

  return { items, total };
}

function fetchAllPurchases(): Promise<PageResult<Purchase>> {
  return fetchAllPages((start, length) => fetchPurchases({ start, length }));
}

function aggregatePurchasesByStatus(purchases: Purchase[]): DashboardStatusCount[] {
  const counts = new Map<string, number>();
  purchases.forEach((purchase) => {
    const name = STATUS_LABELS[purchase.status] ?? 'Draft';
    counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function formatRelativeTime(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.max(0, Math.floor(diffMs / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
  return date.toLocaleDateString();
}

function mapActivity(record: any): DashboardRecentActivity {
  const status = record.targetStatusName ? ` to ${record.targetStatusName}` : '';
  const serial = record.deviceSerialNo ? `Device ${record.deviceSerialNo}` : `Device ${record.deviceInfoId}`;
  const by = record.changeBy ? ` by ${record.changeBy}` : '';
  return {
    id: record.id,
    text: `${serial} status changed${status}${by}`,
    time: formatRelativeTime(record.changeDate),
    type: 'status-change',
  };
}

function buildPurchaseTrend(purchases: Purchase[]): DashboardTrendPoint[] {
  const countsByMonth = new Map<string, number>();
  purchases.forEach((purchase) => {
    const month = (purchase.trnDate || '').slice(0, 7);
    if (!month) return;
    countsByMonth.set(month, (countsByMonth.get(month) ?? 0) + 1);
  });
  return Array.from(countsByMonth.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, count]) => {
      const [year, monthNum] = month.split('-');
      const short = MONTHS_SHORT[Number(monthNum) - 1] || monthNum;
      return { period: `${short} ${year}`, purchases: count };
    });
}

export async function fetchDashboardData(): Promise<DashboardData> {
  const [
    devicesTotal,
    purchasesResult,
    companiesResult,
    clientsResult,
    statusChangeResult,
  ] = await Promise.all([
    fetchDevices({ start: 0, length: 1 }).then((r) => r.total ?? 0),
    fetchAllPurchases(),
    fetchCompanyInfo({ start: 0, length: 1 }).then((r) => r.total ?? 0),
    fetchClientInfo({ start: 0, length: 1 }).then((r) => r.total ?? 0),
    fetchDeviceStatusChangeRecords({ start: 0, length: 8 }),
  ]);

  const purchases = purchasesResult.items;

  return {
    totalDevices: devicesTotal,
    totalPurchases: purchasesResult.total,
    totalCompanies: companiesResult,
    totalClients: clientsResult,
    purchasesByStatus: aggregatePurchasesByStatus(purchases),
    purchaseTrend: buildPurchaseTrend(purchases),
    recentActivities: (statusChangeResult.items || []).map(mapActivity),
  };
}
