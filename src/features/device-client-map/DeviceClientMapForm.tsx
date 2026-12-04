import { useMemo, useState } from 'react';
import { Alert, Button, Empty, Form, Input, Select, Table, Typography } from 'antd';
import NepaliDatePicker from '@/shared/components/common/nepaliDatePicker';
import { Search, X } from 'lucide-react';
import type { TableRowSelection } from 'antd/es/table/interface';
import type { ClientInfoItem } from '@/features/client-info/types/client-info.types';
import type { Purchase } from '@/features/purchases/types/purchase.types';
import type { DeviceOption } from './types/device-client-map.types';

const { Text } = Typography;

interface DeviceClientMapFormProps {
  clients: ClientInfoItem[];
  clientsLoading?: boolean;
  purchases: Purchase[];
  purchasesLoading?: boolean;
  purchasesError?: string | null;
  devices: DeviceOption[];
  devicesLoading?: boolean;
  devicesError?: string | null;
  loadedPurchaseId?: number | string | null;
  initialPurchaseId?: number | string;
  onPurchaseChange: (purchaseId: string | null) => void;
  onLoadDevices: (purchaseId: string) => void;
  selectedRowKeys: (number | string)[];
  onSelectedChange: (keys: (number | string)[]) => void;
}

export const DeviceClientMapForm = ({
  clients,
  clientsLoading = false,
  purchases,
  purchasesLoading = false,
  purchasesError,
  devices,
  devicesLoading = false,
  devicesError,
  loadedPurchaseId,
  initialPurchaseId,
  onPurchaseChange,
  onLoadDevices,
  selectedRowKeys,
  onSelectedChange,
}: DeviceClientMapFormProps) => {
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<string | null>(
    initialPurchaseId == null ? null : String(initialPurchaseId),
  );
  const [deviceSearch, setDeviceSearch] = useState('');

  const purchaseLoaded = selectedPurchaseId !== null
    && String(loadedPurchaseId ?? '') === selectedPurchaseId;
  const filteredDevices = useMemo(() => {
    const query = deviceSearch.trim().toLowerCase();
    return query
      ? devices.filter((device) => device.serialNo.toLowerCase().includes(query))
      : devices;
  }, [devices, deviceSearch]);

  const devicesById = useMemo(
    () => new Map(devices.map((device) => [String(device.id), device])),
    [devices],
  );
  const selectedDevices = useMemo(
    () => selectedRowKeys.map((id) => devicesById.get(String(id)) ?? ({
      id,
      serialNo: '',
      modelName: '',
      lookupError: 'Device details are unavailable. Reload the selected purchase.',
    })),
    [devicesById, selectedRowKeys],
  );

  const rowSelection: TableRowSelection<DeviceOption> = {
    preserveSelectedRowKeys: true,
    selectedRowKeys: devices
      .filter((device) => selectedRowKeys.some((key) => String(key) === String(device.id)))
      .map((device) => device.id),
    onChange: (keys) => {
      const availableIds = new Set(devices.map((device) => String(device.id)));
      const selectedFromOtherPurchases = selectedRowKeys.filter(
        (key) => !availableIds.has(String(key)),
      );
      onSelectedChange([
        ...selectedFromOtherPurchases,
        ...(keys as (number | string)[]),
      ]);
    },
  };

  const removeSelected = (id: number | string) => {
    onSelectedChange(selectedRowKeys.filter((key) => String(key) !== String(id)));
  };

  const availableColumns = [
    {
      title: 'Serial Number',
      dataIndex: 'serialNo',
      key: 'serialNo',
      render: (serialNo: string, record: DeviceOption) => (
        <span className={record.lookupError
          ? 'font-medium text-red-600 dark:text-red-400'
          : 'font-medium text-slate-800 dark:text-slate-100'}
        >
          {record.lookupError ? 'Serial number unavailable' : serialNo || '—'}
        </span>
      ),
    },
  ];

  const selectedColumns = [
    ...availableColumns,
    {
      title: '',
      key: 'remove',
      width: 48,
      align: 'center' as const,
      render: (_: unknown, record: DeviceOption) => (
        <Button
          type="text"
          size="small"
          aria-label={`Remove ${record.serialNo}`}
          icon={<X size={15} />}
          onClick={() => removeSelected(record.id)}
          className="text-slate-500 hover:text-red-600"
        />
      ),
    },
  ];

  const panelHeader = (title: string, count: number, detail: string) => (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div>
        <Text className="!text-sm !font-semibold !text-slate-800 dark:!text-slate-100">{title}</Text>
        <div className="text-xs text-slate-500 dark:text-slate-400">{detail}</div>
      </div>
      <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
        {count}
      </span>
    </div>
  );

  let emptyDescription = 'Choose a purchase, then load its devices.';
  if (devicesError) emptyDescription = 'Device list could not be loaded.';
  else if (purchaseLoaded && !devicesLoading) emptyDescription = 'No devices were found for this purchase.';

  return (
    <>
      <section aria-label="Mapping details" className="mb-5">
        <div className="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <Form.Item
            name="transDate"
            label="Transaction Date"
            rules={[{ required: true, message: 'Please select transaction date' }]}
            className="!mb-0"
          >
            <NepaliDatePicker
              returnEnglishDate
              className="w-full h-[38px] rounded-[8px] border-[1.5px] border-gray-300 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-600 dark:bg-[#202a3d] dark:text-slate-100 dark:placeholder:text-slate-400"
            />
          </Form.Item>

          <Form.Item
            name="clientInfoId"
            label="Client"
            rules={[{ required: true, message: 'Please select a client' }]}
            className="!mb-0"
          >
            <Select
              showSearch
              optionFilterProp="label"
              allowClear
              loading={clientsLoading}
              placeholder="Select client"
              options={clients.map((client) => ({ label: client.fullName, value: client.id }))}
              className="w-full"
            />
          </Form.Item>

          <div>
            <label htmlFor="mapping-purchase" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
              Purchase ID
            </label>
            <Select
              id="mapping-purchase"
              showSearch
              optionFilterProp="label"
              allowClear
              loading={purchasesLoading}
              value={selectedPurchaseId ?? undefined}
              placeholder="Select a purchase"
              options={purchases.map((purchase) => ({
                label: purchase.refNo?.trim()
                  ? `Ref: ${purchase.refNo.trim()} - Purchase ID: ${purchase.id}`
                  : `Purchase ID: ${purchase.id}`,
                value: String(purchase.id),
              }))}
              onChange={(value) => {
                const nextId = value == null ? null : String(value);
                setSelectedPurchaseId(nextId);
                setDeviceSearch('');
                onPurchaseChange(nextId);
              }}
              className="w-full"
            />
          </div>

          <Button
            type="primary"
            icon={<Search size={15} />}
            loading={devicesLoading}
            disabled={!selectedPurchaseId || purchasesLoading}
            onClick={() => selectedPurchaseId && onLoadDevices(selectedPurchaseId)}
            className="h-[38px] w-full md:w-auto"
          >
            Load devices
          </Button>
        </div>
        {purchasesError && (
          <Alert className="mt-3" type="error" showIcon message="Purchases unavailable" description={purchasesError} />
        )}
      </section>

      <section aria-label="Device selection">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <Text className="!text-base !font-semibold !text-slate-800 dark:!text-slate-100">Device selection</Text>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Select serial numbers to assign them to this client.
            </div>
          </div>
        </div>

        {devicesError && (
          <Alert
            className="mb-3"
            type="error"
            showIcon
            message="Unable to load devices"
            description={devicesError}
            action={selectedPurchaseId ? (
              <Button size="small" onClick={() => onLoadDevices(selectedPurchaseId)}>Retry</Button>
            ) : undefined}
          />
        )}
        {selectedDevices.some((device) => device.lookupError) && (
          <Alert
            className="mb-3"
            type="error"
            showIcon
            message="Some selected device serial numbers are unavailable"
            description="Reload the selected purchase before saving so every selected device can be identified."
          />
        )}

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
            {panelHeader(
              'Available Devices',
              purchaseLoaded ? devices.length : 0,
              selectedPurchaseId ? `Purchase ID: ${selectedPurchaseId}` : 'No purchase selected',
            )}
            {purchaseLoaded && (
              <Input
                allowClear
                value={deviceSearch}
                onChange={(event) => setDeviceSearch(event.target.value)}
                prefix={<Search size={14} className="text-slate-400" />}
                placeholder="Search serial number"
                className="mb-3"
                aria-label="Search available serial numbers"
              />
            )}
            <Table<DeviceOption>
              size="small"
              rowKey="id"
              columns={availableColumns}
              dataSource={purchaseLoaded ? filteredDevices : []}
              rowSelection={rowSelection}
              loading={devicesLoading}
              pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
              scroll={{ y: 400, x: 'max-content' }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={devicesError ? 'Try loading devices again.' : emptyDescription}
                  />
                ),
              }}
            />
          </div>

          <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
            {panelHeader('Selected Devices', selectedDevices.length, 'Included in this mapping')}
            <Table<DeviceOption>
              size="small"
              rowKey="id"
              columns={selectedColumns}
              dataSource={selectedDevices}
              pagination={{ pageSize: 6, showSizeChanger: false, hideOnSinglePage: true }}
              scroll={{ y: 316, x: 'max-content' }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Check devices in the available list to add them here."
                  />
                ),
              }}
            />
          </div>
        </div>

        <Form.Item name="remarks" label="Remarks" className="!mb-0 mt-4">
          <Input.TextArea rows={2} placeholder="Add any mapping notes..." />
        </Form.Item>
      </section>
    </>
  );
};
