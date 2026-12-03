import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Modal, Space, message } from 'antd';
import { Plus } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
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
  const [deleteTargetId, setDeleteTargetId] = useState<DeleteTargetId>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSession, setDrawerSession] = useState(0);
  const [editingRecord, setEditingRecord] = useState<DeviceClientMapMasterItem | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<(number | string)[]>([]);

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

  const refreshRecords = useCallback(async () => {
    setRecords(await fetchDeviceClientMapRecords());
  }, []);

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

  useEffect(() => {
    let active = true;
    const loadRecords = async () => {
      try {
        setRecordsLoading(true);
        const items = await fetchDeviceClientMapRecords();
        if (active) setRecords(items);
      } catch (error) {
        if (active) message.error(getErrorMessage(error, 'Failed to load device client mappings'));
      } finally {
        if (active) setRecordsLoading(false);
      }
    };
    void loadRecords();
    return () => {
      active = false;
    };
  }, []);

  const loadDevicesForPurchase = async (purchaseMasterId: number | string) => {
    const requestId = ++deviceRequestId.current;
    try {
      setDevicesLoading(true);
      setDevicesError(null);
      const items = await fetchDeviceClientMapDevicesByPurchase(purchaseMasterId);
      if (requestId === deviceRequestId.current) {
        setDevices(items);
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

  const closeDrawer = () => {
    deviceRequestId.current += 1;
    setDrawerOpen(false);
    setEditingRecord(null);
    setSelectedRowKeys([]);
    setDevices([]);
    setDevicesError(null);
    setLoadedPurchaseId(null);
    setDevicesLoading(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const recordsWithClientDetails = records.map((record) => {
      const client = clients.find((item) => String(item.id) === String(record.clientInfoId));
      return {
        ...record,
        clientName: record.clientName || client?.fullName || 'Unknown',
        clientType: record.clientType || client?.clientType || '',
      };
    });
    if (!q) return recordsWithClientDetails;
    return recordsWithClientDetails.filter((r) =>
      [r.clientName, r.clientType, r.remarks ?? '']
        .some((v) => v.toLowerCase().includes(q)),
    );
  }, [records, search, clients]);

  const drawerInitialValues = useMemo(
    () => editingRecord
      ? {
          clientInfoId: editingRecord.clientInfoId,
          status: editingRecord.status,
          remarks: editingRecord.remarks,
        }
      : { status: 0 },
    [editingRecord],
  );

  const handleApprove = async (record: DeviceClientMapMasterItem) => {
    try {
      const fullRecord = await fetchDeviceClientMapById(record.id);
      const result = await saveDeviceClientMap({
        id: fullRecord.id,
        clientInfoId: fullRecord.clientInfoId,
        transDate: fullRecord.transDate,
        status: DEVICE_CLIENT_MAP_STATUS_LABELS[0],
        remarks: fullRecord.remarks,
        details: (fullRecord.deviceInfoIds ?? []).map((deviceInfoId) => ({ deviceInfoId })),
      });
      await refreshRecords();
      message.success(result.message || `${record.clientName} approved`);
    } catch (error) {
      message.error(getErrorMessage(error, 'Failed to approve mapping'));
    }
  };

  const handleDeleteConfirmed = async () => {
    if (deleteTargetId === null) return;
    try {
      setDeleteLoading(true);
      await deleteDeviceClientMap(deleteTargetId);
      await refreshRecords();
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
    setDrawerSession((session) => session + 1);
    setEditingRecord(null);
    setSelectedRowKeys([]);
    setDevices([]);
    setDevicesError(null);
    setLoadedPurchaseId(null);
    setDrawerSession((session) => session + 1);
    setDrawerOpen(true);
  };

  const openEditDrawer = async (record: DeviceClientMapMasterItem) => {
    try {
      const fullRecord = await fetchDeviceClientMapById(record.id);
      const client = clients.find((item) => String(item.id) === String(fullRecord.clientInfoId));
      setEditingRecord({
        ...record,
        ...fullRecord,
        clientName: fullRecord.clientName || client?.fullName || record.clientName,
        clientType: fullRecord.clientType || client?.clientType || record.clientType,
      });
      setSelectedRowKeys(fullRecord.deviceInfoIds ?? []);
      setDevices([]);
      setDevicesError(null);
      setLoadedPurchaseId(null);
      setDrawerOpen(true);
      if (fullRecord.purchaseMasterId != null) {
        void loadDevicesForPurchase(fullRecord.purchaseMasterId);
      }
    } catch (error) {
      message.error(getErrorMessage(error, 'Failed to load mapping details'));
    }
  };

  const handleSaveMapping = async (values: Record<string, unknown>) => {
    const clientInfoId = values.clientInfoId as number | string;
    const status = (values.status ?? 0) as DeviceClientMapStatus;
    const remarks = values.remarks as string | undefined;
    try {
      const result = await saveDeviceClientMap({
        ...(editingRecord ? { id: editingRecord.id } : {}),
        clientInfoId,
        transDate: editingRecord?.transDate,
        status: DEVICE_CLIENT_MAP_STATUS_LABELS[status],
        remarks,
        details: selectedRowKeys.map((deviceInfoId) => ({ deviceInfoId })),
      });
      await refreshRecords();
      message.success(result.message || (editingRecord ? 'Mapping updated' : 'Mapping created'));
      setDrawerOpen(false);
      setEditingRecord(null);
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
      sorter: (a: DeviceClientMapMasterItem, b: DeviceClientMapMasterItem) =>
        a.clientName.localeCompare(b.clientName),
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
      title: '# Devices',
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
      width: 220,
      align: 'center' as const,
      fixed: 'right' as const,
      render: (_: unknown, record: DeviceClientMapMasterItem) => (
        <Space size="middle" wrap={false}>
          <Button
            type="primary"
            size="small"
            onClick={() => openEditDrawer(record)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-3.5 py-1 rounded-md text-xs shadow-sm"
          >
            Edit
          </Button>
          <Button
            size="small"
            disabled={record.status !== 2}
            onClick={() => handleApprove(record)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-3.5 py-1 rounded-md text-xs shadow-sm disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed"
          >
            Approve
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
        onSearchChange={(val) => setSearchDraft(val)}
        onSearch={() => setSearch(searchDraft)}
        showFilterButton={false}
      />

      <AppTable<DeviceClientMapMasterItem>
        sectionTitle="Device Client Mapping Records"
        className="company-table"
        columns={columns}
        dataSource={filtered}
        rowKey="id"
        loading={recordsLoading}
        emptyDescription="No device client mappings found. Click Add Mapping to create one."
        pagination={false}
        scroll={{ x: 'max-content' }}
      />

      <AppDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={editingRecord ? 'Edit Device Client Mapping' : 'Add Device Client Mapping'}
        confirmText={editingRecord ? 'Update Mapping' : 'Save Mapping'}
        width="min(1180px, 96vw)"
        onSave={handleSaveMapping}
        initialValues={drawerInitialValues}
      >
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
          initialPurchaseId={editingRecord?.purchaseMasterId}
          onPurchaseChange={handlePurchaseChange}
          onLoadDevices={loadDevicesForPurchase}
          selectedRowKeys={selectedRowKeys}
          onSelectedChange={setSelectedRowKeys}
        />
      </AppDrawer>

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