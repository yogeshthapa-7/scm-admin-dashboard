import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Descriptions, Modal, Space, Table, message } from 'antd';
import { CheckCircle2, Plus } from 'lucide-react';
import { todayEnglish, formatDisplayDate } from '@/utils/dateConverter';
import { useTheme } from '@/context/ThemeContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { AppDrawer, AppTable, StatusBadge, PageHeaderCard, PageToolbarCard } from '@/shared/components/common';
import type { ClientInfoItem } from '@/features/client-info/types/client-info.types';
import type { Purchase } from '@/features/purchases/types/purchase.types';
import { DeviceClientMapForm } from './DeviceClientMapForm';
import {
  deleteDeviceClientMap,
  fetchDeviceClientMapById,
  fetchDeviceClientMapClients,
  fetchDeviceClientMapPurchases,
  fetchDeviceClientMapDevicesByPurchase,
  fetchDeviceClientMapAssignedDeviceIds,
  fetchDeviceClientMapRecords,
  saveDeviceClientMap,
} from './services/device-client-map.service';
import {
  DEVICE_CLIENT_MAP_STATUS_COLORS,
  DEVICE_CLIENT_MAP_STATUS_LABELS,
  type DeviceClientMapMasterItem,
  type DeviceClientMapStatus,
  type DeleteTargetId,
  type DeviceOption,
} from './types/device-client-map.types';

const getErrorMessage = (error: unknown, fallback: string): string => {
  const value = error as { response?: { data?: { message?: string; Message?: string } }; message?: string };
  return value?.response?.data?.message
    || value?.response?.data?.Message
    || value?.message
    || fallback;
};

export const DeviceClientMap = () => {
  const { mode } = useTheme();
  const isDark = mode === 'dark';

  const [records, setRecords] = useState<DeviceClientMapMasterItem[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const debouncedSearch = useDebouncedValue(searchDraft, 300);
  const [deleteTargetId, setDeleteTargetId] = useState<DeleteTargetId>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
  const [approveLoading, setApproveLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSession, setDrawerSession] = useState(0);
  const [drawerMode, setDrawerMode] = useState<'create' | 'view'>('create');
  const [viewRecord, setViewRecord] = useState<DeviceClientMapMasterItem | null>(null);
  const [viewDevices, setViewDevices] = useState<DeviceOption[]>([]);
  const [viewDeviceErrors, setViewDeviceErrors] = useState<string[]>([]);
  const [viewLoading, setViewLoading] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<(number | string)[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const [clients, setClients] = useState<ClientInfoItem[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [purchasesLoading, setPurchasesLoading] = useState(false);
  const [purchasesError, setPurchasesError] = useState<string | null>(null);
  const [devices, setDevices] = useState<DeviceOption[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [devicesError, setDevicesError] = useState<string | null>(null);
  const [loadedPurchaseId, setLoadedPurchaseId] = useState<number | string | null>(null);
  const deviceRequestId = useRef(0);
  const viewRequestId = useRef(0);
  const searchRef = useRef(search);
  searchRef.current = search;

  const loadRecords = useCallback(async (searchQuery: string = searchRef.current) => {
    setRecordsLoading(true);
    try {
      const result = await fetchDeviceClientMapRecords(searchQuery);
      setRecords(result);
      setTotal(result.length);
    } catch (error) {
      message.error(getErrorMessage(error, 'Failed to load device client mappings'));
    } finally {
      setRecordsLoading(false);
    }
  }, []);

  useEffect(() => {
    setSearch(debouncedSearch);
    setPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    void loadRecords(debouncedSearch);
  }, [loadRecords, debouncedSearch, page, pageSize]);

  useEffect(() => {
    let active = true;
    const loadClients = async () => {
      try {
        setClientsLoading(true);
        const items = await fetchDeviceClientMapClients();
        if (active) setClients(items);
      } catch (error) {
        const e = error as { response?: { data?: { message?: string } }; message?: string };
        message.error(e?.response?.data?.message || e?.message || 'Failed to load clients');
      } finally {
        if (active) setClientsLoading(false);
      }
    };
    const loadPurchases = async () => {
      try {
        setPurchasesLoading(true);
        setPurchasesError(null);
        const items = await fetchDeviceClientMapPurchases();
        if (active) setPurchases(items);
      } catch (error) {
        if (active) setPurchasesError(getErrorMessage(error, 'Failed to load purchases'));
      } finally {
        if (active) setPurchasesLoading(false);
      }
    };
    void loadClients();
    void loadPurchases();
    return () => {
      active = false;
    };
  }, []);

  const loadDevicesForPurchase = async (purchaseMasterId: number | string) => {
    const requestId = ++deviceRequestId.current;
    try {
      setDevicesLoading(true);
      setDevicesError(null);
      const [items, assignedDeviceIds] = await Promise.all([
        fetchDeviceClientMapDevicesByPurchase(purchaseMasterId),
        fetchDeviceClientMapAssignedDeviceIds(),
      ]);
      if (requestId === deviceRequestId.current) {
        setDevices(items.filter((device) => !assignedDeviceIds.has(String(device.id))));
        setLoadedPurchaseId(purchaseMasterId);
      }
    } catch (error) {
      if (requestId === deviceRequestId.current) {
        setDevices([]);
        setDevicesError(getErrorMessage(error, 'Failed to load devices for this purchase'));
      }
    } finally {
      if (requestId === deviceRequestId.current) setDevicesLoading(false);
    }
  };

  const handlePurchaseChange = () => {
    deviceRequestId.current += 1;
    setDevices([]);
    setDevicesLoading(false);
    setDevicesError(null);
    setLoadedPurchaseId(null);
    setSelectedRowKeys([]);
  };

  const enrichedRecords = useMemo(() => {
    return records.map((record) => {
      const client = clients.find((item) => String(item.id) === String(record.clientInfoId));
      return {
        ...record,
        clientName: record.clientName || client?.fullName || 'Unknown',
        clientType: record.clientType || client?.clientType || '',
      };
    });
  }, [records, clients]);

  const closeDrawer = () => {
    deviceRequestId.current += 1;
    viewRequestId.current += 1;
    setDrawerOpen(false);
    setDrawerMode('create');
    setViewRecord(null);
    setViewDevices([]);
    setViewDeviceErrors([]);
    setViewLoading(false);
    setApproveConfirmOpen(false);
    setSelectedRowKeys([]);
    setDevices([]);
    setDevicesError(null);
    setLoadedPurchaseId(null);
    setDevicesLoading(false);
  };

  const loadViewRecord = async (record: DeviceClientMapMasterItem, requestId: number) => {
    try {
      const fullRecord = await fetchDeviceClientMapById(record.id);
      if (requestId !== viewRequestId.current) return;
      const client = clients.find((item) => String(item.id) === String(fullRecord.clientInfoId));
      const enrichedRecord = {
        ...record,
        ...fullRecord,
        clientName: fullRecord.clientName || client?.fullName || record.clientName,
        clientType: client?.clientType || fullRecord.clientType || record.clientType,
      };
      setViewRecord(enrichedRecord);
      const items = fullRecord.deviceDetails ?? [];
      if (requestId !== viewRequestId.current) return;
      setViewDevices(items);
      setViewDeviceErrors(
        items.flatMap((device) => device.lookupError ? [device.lookupError] : []),
      );
    } catch (error) {
      if (requestId === viewRequestId.current) {
        setViewDeviceErrors([getErrorMessage(error, 'Failed to load mapping details')]);
      }
    } finally {
      if (requestId === viewRequestId.current) setViewLoading(false);
    }
  };

  const handleApproveConfirmed = async () => {
    if (!viewRecord || viewRecord.status !== 2) return;
    try {
      setApproveLoading(true);
      const fullRecord = await fetchDeviceClientMapById(viewRecord.id);
      if (fullRecord.status !== 2) {
      setApproveConfirmOpen(false);
      setViewRecord((current) => current ? { ...current, status: fullRecord.status } : current);
      await loadRecords(search);
      return;
    }

      const result = await saveDeviceClientMap({
        id: fullRecord.id,
        clientInfoId: fullRecord.clientInfoId,
        transDate: fullRecord.transDate,
        status: DEVICE_CLIENT_MAP_STATUS_LABELS[0],
        remarks: fullRecord.remarks,
        details: (fullRecord.deviceInfoIds ?? []).map((deviceInfoId) => ({ deviceInfoId })),
      });

      setApproveConfirmOpen(false);
      try {
        await loadRecords(search);
      } catch {
        message.error('Mapping approved, but the records list could not be refreshed');
      }
      setRecords((current) =>
        current.map((record) => record.id === fullRecord.id ? { ...record, status: 0 } : record),
      );
      setViewRecord((current) => current ? { ...current, status: 0 } : current);
      message.success(result.message || 'Device client mapping approved');
    } catch (error) {
      message.error(getErrorMessage(error, 'Failed to approve device client mapping'));
    } finally {
      setApproveLoading(false);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (deleteTargetId === null) return;
    try {
      setDeleteLoading(true);
      await deleteDeviceClientMap(deleteTargetId);
      await loadRecords(search);
      setDeleteConfirmOpen(false);
      setDeleteTargetId(null);
      message.success('Mapping deleted');
    } catch (error) {
      message.error(getErrorMessage(error, 'Failed to delete mapping'));
    } finally {
      setDeleteLoading(false);
    }
  };

  const openAddDrawer = () => {
    deviceRequestId.current += 1;
    viewRequestId.current += 1;
    setDrawerMode('create');
    setDrawerSession((session) => session + 1);
    setViewRecord(null);
    setViewDevices([]);
    setViewDeviceErrors([]);
    setSelectedRowKeys([]);
    setDevices([]);
    setDevicesError(null);
    setLoadedPurchaseId(null);
    setDrawerOpen(true);
  };

  const openViewDrawer = (record: DeviceClientMapMasterItem) => {
    const requestId = ++viewRequestId.current;
    setDrawerMode('view');
    setViewRecord(record);
    setViewDevices([]);
    setViewDeviceErrors([]);
    setViewLoading(true);
    setDrawerOpen(true);
    void loadViewRecord(record, requestId);
  };

  const handleSaveMapping = async (values: Record<string, unknown>) => {
    const clientInfoId = values.clientInfoId as number | string;
    const transDate = values.transDate as string | undefined;
    const remarks = values.remarks as string | undefined;
    const unresolvedDevices = selectedRowKeys.filter((id) =>
      !devices.some((device) =>
        String(device.id) === String(id) && Boolean(device.serialNo.trim()) && !device.lookupError,
      ),
    );
    if (unresolvedDevices.length > 0) {
      const errorMessage = 'Reload the selected purchase to resolve every device serial number before saving';
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
    try {
      const result = await saveDeviceClientMap({
        clientInfoId,
        transDate,
        status: DEVICE_CLIENT_MAP_STATUS_LABELS[0],
        remarks,
        details: selectedRowKeys.map((deviceInfoId) => ({ deviceInfoId })),
      });
      await loadRecords(search);
      message.success(result.message || 'Mapping created');
      setDrawerOpen(false);
      setSelectedRowKeys([]);
      setDevices([]);
      setLoadedPurchaseId(null);
    } catch (error) {
      message.error(getErrorMessage(error, 'Failed to save mapping'));
    }
  };

  const columns = [
    {
      title: 'Client Name',
      dataIndex: 'clientName',
      key: 'clientName',
      width: 220,
      render: (text: string) => (
        <span className="font-semibold text-black dark:text-slate-100">{text}</span>
      ),
    },
    {
      title: 'Client Type',
      dataIndex: 'clientType',
      key: 'clientType',
      width: 140,
      render: (text: string) => (
        <span className="text-black dark:text-slate-100 font-medium">{text}</span>
      ),
    },
    {
      title: 'Devices Qty.',
      dataIndex: 'deviceCount',
      key: 'deviceCount',
      width: 110,
      align: 'center' as const,
      render: (count: number) => (
        <span className="text-black dark:text-slate-100 font-medium">{count}</span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (status: DeviceClientMapStatus) => (
        <StatusBadge
          label={DEVICE_CLIENT_MAP_STATUS_LABELS[status]}
          colorCode={DEVICE_CLIENT_MAP_STATUS_COLORS[status]}
        />
      ),
    },
    {
      title: 'Remarks',
      dataIndex: 'remarks',
      key: 'remarks',
      render: (text?: string) => (
        <span className="text-black dark:text-slate-100">{text || '-'}</span>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 170,
      align: 'center' as const,
      fixed: 'right' as const,
      render: (_: unknown, record: DeviceClientMapMasterItem) => (
        <Space size="middle" wrap={false}>
          <Button
            type="link"
            size="small"
            onClick={() => openViewDrawer(record)}
            className="font-medium"
          >
            View
          </Button>
          <Button
            danger
            size="small"
            onClick={() => {
              setDeleteTargetId(record.id);
              setDeleteConfirmOpen(true);
            }}
            className="font-medium px-3.5 py-1 rounded-md text-xs"
          >
            Delete
          </Button>
        </Space>
      ),
    },
  ];

const viewDeviceColumns = [
    {
      title: 'Serial Number',
      dataIndex: 'serialNo',
      key: 'serialNo',
      align: 'center' as const,
      render: (serialNo: string, device: DeviceOption) => (
        <span className={device.lookupError
          ? 'font-medium text-red-600 dark:text-red-400'
          : 'font-medium text-slate-800 dark:text-slate-100'}
        >
          {device.lookupError ? 'Serial number unavailable' : serialNo}
        </span>
      ),
    },
  ];

  return (
    <div className={`company-page ${isDark ? 'company-page-dark' : ''}`}>
      <PageHeaderCard
        title="Device Client Map"
        description="Track which devices are assigned to which client organization."
        actions={
          <Button
            onClick={openAddDrawer}
            icon={<Plus size={16} className="text-[#092347]" />}
            className="bg-white hover:bg-slate-100 text-[#092347] font-semibold px-4 py-2 h-10 rounded-lg text-sm border-0 shadow-sm flex items-center gap-2 cursor-pointer"
          >
            Add Mapping
          </Button>
        }
      />

      <PageToolbarCard
        searchPlaceholder="Search client, type, or remarks..."
        searchValue={searchDraft}
        onSearchChange={(val) => { setSearchDraft(val); setSelectedRowKeys([]); }}
        onSearch={() => {
          // Search is handled via debouncedSearch effect
        }}
        showFilterButton={false}
      />

      <AppTable<DeviceClientMapMasterItem>
        sectionTitle="Device Client Mapping Records"
        className="company-table"
        columns={columns}
        dataSource={enrichedRecords}
        rowKey="id"
        loading={recordsLoading}
        emptyDescription="No device client mappings found. Click Add Mapping to create one."
        pagination={false}
        serverPagination={{
          current: page,
          pageSize,
          total: total,
          onChange: (p, ps) => { setPage(p); setPageSize(ps); },
        }}
        scroll={{ x: 'max-content' }}
      />

      <AppDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={drawerMode === 'view' ? 'Device Client Mapping Details' : 'Add Device Client Mapping'}
        confirmText="Save Mapping"
        width={drawerMode === 'view' ? 'min(720px, 96vw)' : 'min(920px, 96vw)'}
        rootClassName={drawerMode === 'create' ? 'device-client-map-drawer' : undefined}
        onSave={drawerMode === 'create' ? handleSaveMapping : async () => undefined}
        initialValues={drawerMode === 'create' ? { transDate: todayEnglish() } : undefined}
        hideFormActions={drawerMode === 'view'}
      >
        {drawerMode === 'create' ? (
          <DeviceClientMapForm
            key={drawerSession}
            clients={clients}
            clientsLoading={clientsLoading}
            purchases={purchases}
            purchasesLoading={purchasesLoading}
            purchasesError={purchasesError}
            devices={devices}
            devicesLoading={devicesLoading}
            devicesError={devicesError}
            loadedPurchaseId={loadedPurchaseId}
            onPurchaseChange={handlePurchaseChange}
            onLoadDevices={loadDevicesForPurchase}
            selectedRowKeys={selectedRowKeys}
            onSelectedChange={setSelectedRowKeys}
          />
        ) : (
          <div className="space-y-5">
            {viewRecord?.status === 2 && (
              <div className="flex justify-start">
                <Button
                  type="primary"
                  icon={<CheckCircle2 size={15} />}
                  onClick={() => setApproveConfirmOpen(true)}
                  disabled={viewLoading}
                  className="bg-green-600 hover:!bg-green-700"
                >
                  Approve
                </Button>
              </div>
            )}
            {viewDeviceErrors.length > 0 && (
              <Alert
                type="error"
                showIcon
                message="Some device details could not be resolved"
                description={viewDeviceErrors.join('; ')}
              />
            )}
            {viewLoading && !viewRecord ? (
              <div className="py-8 text-center text-slate-500">Loading mapping details…</div>
            ) : viewRecord ? (
              <>
                <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
                  <Descriptions.Item label="Client">{viewRecord.clientName || 'Unknown'}</Descriptions.Item>
                  <Descriptions.Item label="Client Type">{viewRecord.clientType || '—'}</Descriptions.Item>
                  <Descriptions.Item label="Status">
                    <StatusBadge
                      label={DEVICE_CLIENT_MAP_STATUS_LABELS[viewRecord.status]}
                      colorCode={DEVICE_CLIENT_MAP_STATUS_COLORS[viewRecord.status]}
                    />
                  </Descriptions.Item>
                  <Descriptions.Item label="Transaction Date">{formatDisplayDate(viewRecord.transDate || '') || '—'}</Descriptions.Item>
                  <Descriptions.Item label="Remarks" span={2}>{viewRecord.remarks || '—'}</Descriptions.Item>
                </Descriptions>
                <section aria-label="Mapped device serial numbers">
                  <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Devices ({viewDevices.length})
                  </h3>
                  <Table<DeviceOption>
                    size="small"
                    rowKey="id"
                    columns={viewDeviceColumns}
                    dataSource={viewDevices}
                    loading={viewLoading}
                    pagination={false}
                    locale={{ emptyText: 'No devices are assigned to this mapping.' }}
                  />
                </section>
              </>
            ) : null}
          </div>
        )}
      </AppDrawer>

      <Modal
        open={approveConfirmOpen}
        title={`Approve Device Client Mapping ${viewRecord?.id ?? ''}?`}
        onCancel={() => {
          if (!approveLoading) setApproveConfirmOpen(false);
        }}
        width={500}
        zIndex={1100}
        closable={!approveLoading}
        footer={[
          <Button
            key="cancel"
            disabled={approveLoading}
            onClick={() => setApproveConfirmOpen(false)}
            style={{ height: 38, borderRadius: 8, border: '1.5px solid #e5e7eb', background: '#fff', color: '#4b5563', fontWeight: 500 }}
          >
            Cancel
          </Button>,
          <Button
            key="confirm"
            loading={approveLoading}
            onClick={handleApproveConfirmed}
            style={{ height: 38, borderRadius: 8, border: '1.5px solid #52c41a', background: '#52c41a', color: '#fff', fontWeight: 600, boxShadow: '0 4px 8px rgba(82,196,26,0.2)' }}
          >
            Confirm Approve
          </Button>,
        ]}
      >
        Approve this device client mapping? Its status will change to Active.
      </Modal>

      <Modal
        open={deleteConfirmOpen}
        title="Delete Device Client Mapping"
        onOk={handleDeleteConfirmed}
        onCancel={() => {
          setDeleteTargetId(null);
          setDeleteConfirmOpen(false);
        }}
        width={500}
        zIndex={1100}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setDeleteTargetId(null);
              setDeleteConfirmOpen(false);
            }}
            style={{ height: 38, borderRadius: 8, border: '1.5px solid #e5e7eb', background: '#fff', color: '#4b5563', fontWeight: 500 }}
          >
            Cancel
          </Button>,
          <Button
            key="confirm"
            loading={deleteLoading}
            onClick={handleDeleteConfirmed}
            style={{ height: 38, borderRadius: 8, border: '1.5px solid #f5222d', background: '#f5222d', color: '#fff', fontWeight: 600, boxShadow: '0 4px 8px rgba(245,34,45,0.2)' }}
          >
            Confirm Delete
          </Button>,
        ]}
      >
        Are you sure you want to delete this mapping? This cannot be undone.
      </Modal>
    </div>
  );
};
