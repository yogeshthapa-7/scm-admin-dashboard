import { useCallback, useEffect, useState } from 'react';
import { Button, Form, Input, Modal, Select, Space, message } from 'antd';
import { Plus } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { AppDrawer, AppTable, PageHeaderCard, PageToolbarCard } from '@/shared/components/common';
import { deleteClientInfo, fetchClientInfo, fetchClientInfoById, saveClientInfo } from './services/client-info.service';
import type { ClientInfoItem } from './types/client-info.types';
import { CLIENT_TYPE_OPTIONS } from './types/client-info.types';

export const ClientInfo = () => {
  const { mode } = useTheme();
  const isDark = mode === 'dark';

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | number | null>(null);
  const [editingClient, setEditingClient] = useState<ClientInfoItem | null>(null);
  const [clients, setClients] = useState<ClientInfoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [total, setTotal] = useState(0);

  const loadData = useCallback(async (targetPage: number, size: number, query: string) => {
    try {
      setLoading(true);
      const start = (targetPage - 1) * size;
      const res = await fetchClientInfo({ start, length: size, search: query });
      setClients(res.items);
      setTotal(res.total);
    } catch {
      message.error('Failed to load client info');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
    void loadData(page, pageSize, search);
  }, [loadData, page, pageSize, search]);

  const handleSaveClient = async (values: Record<string, unknown>) => {
    const payload: ClientInfoItem = {
      id: editingClient ? editingClient.id : 0,
      fullName: values.fullName as string,
      email: values.email as string,
      address: values.address as string,
      contactNo: values.contactNo as string,
      focalPerson: values.focalPerson as string,
      focalContactNo: values.focalContactNo as string,
      clientType: values.clientType as string,
    };

    try {
      const res = await saveClientInfo(payload);
      if (!res.success) {
        throw new Error(res.message || 'Failed to save client info');
      }
      message.success(res.message || (editingClient ? 'Client info updated' : 'Client info created'));
      setDrawerOpen(false);
      setEditingClient(null);
      await loadData(page, pageSize, search);
    } catch (error: any) {
      message.error(error?.response?.data?.message || error?.message || 'Failed to save client info');
      throw error;
    }
  };

  const handleEditClient = async (client: ClientInfoItem) => {
    try {
      setLoading(true);
      const detail = await fetchClientInfoById(client.id);
      setEditingClient(detail ?? client);
      setDrawerOpen(true);
    } catch (error: any) {
      message.error(error?.response?.data?.message || error?.message || 'Failed to load client info');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteConfirm = (id: string | number) => {
    setDeleteTargetId(id);
    setDeleteConfirmOpen(true);
  };

  const handleDeleteConfirmed = async () => {
    if (deleteTargetId === null) return;
    const res = await deleteClientInfo(deleteTargetId);
    if (res.success) {
      message.success(res.message || 'Client info deleted');
      setDeleteTargetId(null);
      setDeleteConfirmOpen(false);
      loadData(page, pageSize, search);
    } else {
      message.error(res.message || 'Failed to delete client info');
    }
  };

  const columns = [
    {
      title: 'Client Name',
      dataIndex: 'fullName',
      key: 'fullName',
      width: 200,
      sorter: (a: ClientInfoItem, b: ClientInfoItem) => String(a.fullName || '').localeCompare(String(b.fullName || '')),
      render: (text: string, record: ClientInfoItem) => (
        <span
          onClick={() => void handleEditClient(record)}
          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
        >
          {text}
        </span>
      ),
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      width: 200,
      sorter: (a: ClientInfoItem, b: ClientInfoItem) => String(a.email || '').localeCompare(String(b.email || '')),
      render: (text: string) => <span className="text-black dark:text-slate-100">{text}</span>,
    },
    {
      title: 'Contact No',
      dataIndex: 'contactNo',
      key: 'contactNo',
      width: 150,
      sorter: (a: ClientInfoItem, b: ClientInfoItem) => String(a.contactNo || '').localeCompare(String(b.contactNo || '')),
      render: (text: string) => <span className="text-black dark:text-slate-100">{text}</span>,
    },
    {
      title: 'Address',
      dataIndex: 'address',
      key: 'address',
      width: 180,
      sorter: (a: ClientInfoItem, b: ClientInfoItem) => String(a.address || '').localeCompare(String(b.address || '')),
      render: (text: string) => <span className="text-black dark:text-slate-100">{text}</span>,
    },
    {
      title: 'Focal Person',
      dataIndex: 'focalPerson',
      key: 'focalPerson',
      width: 160,
      sorter: (a: ClientInfoItem, b: ClientInfoItem) => String(a.focalPerson || '').localeCompare(String(b.focalPerson || '')),
      render: (text: string) => <span className="text-black dark:text-slate-100">{text}</span>,
    },
    {
      title: 'Focal Contact No',
      dataIndex: 'focalContactNo',
      key: 'focalContactNo',
      width: 160,
      sorter: (a: ClientInfoItem, b: ClientInfoItem) => String(a.focalContactNo || '').localeCompare(String(b.focalContactNo || '')),
      render: (text: string) => <span className="text-black dark:text-slate-100">{text}</span>,
    },
    {
      title: 'Client Type',
      dataIndex: 'clientType',
      key: 'clientType',
      width: 140,
      sorter: (a: ClientInfoItem, b: ClientInfoItem) => String(a.clientType || '').localeCompare(String(b.clientType || '')),
      render: (text: string) => <span className="text-black dark:text-slate-100 font-medium">{text}</span>,
    },
    {
      title: 'Actions',
      dataIndex: 'actions',
      key: 'actions',
      width: 160,
      align: 'center' as const,
      fixed: 'right' as const,
      render: (_: unknown, record: ClientInfoItem) => (
        <Space size="middle">
          <Button
            type="primary"
            size="small"
            onClick={() => void handleEditClient(record)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-3.5 py-1 rounded-md text-xs shadow-sm"
          >
            Edit
          </Button>
          <Button
            danger
            size="small"
            onClick={() => handleDeleteConfirm(record.id)}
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
        title="Client Information"
        description="Manage client details, contacts, and configuration."
        actions={
          <Button
            onClick={() => {
              setEditingClient(null);
              setDrawerOpen(true);
            }}
            icon={<Plus size={16} className="text-[#092347]" />}
            className="bg-white hover:bg-slate-100 text-[#092347] font-semibold px-4 py-2 h-10 rounded-lg text-sm border-0 shadow-sm flex items-center gap-2 cursor-pointer"
          >
            Add Client
          </Button>
        }
      />

      <PageToolbarCard
        searchPlaceholder="Search client name..."
        searchValue={searchDraft}
        onSearchChange={(val) => setSearchDraft(val)}
        onSearch={() => {
          setSearch(searchDraft);
          setPage(1);
        }}
        showFilterButton={false}
      />

      <AppTable<ClientInfoItem>
        sectionTitle="Client Records"
        className="company-table"
        columns={columns}
        dataSource={clients}
        rowKey="id"
        emptyDescription="No client records found. Click Add Client to create one."
        pagination={false}
        loading={loading}
        scroll={{ x: 'max-content' }}
        serverPagination={{
          current: page,
          pageSize: pageSize,
          total: total,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          },
        }}
      />

      <Modal
        open={deleteConfirmOpen}
        title="Delete Client Info"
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
            onClick={handleDeleteConfirmed}
            style={{ height: 38, borderRadius: 8, border: '1.5px solid #f5222d', background: '#f5222d', color: '#fff', fontWeight: 600, boxShadow: '0 4px 8px rgba(245,34,45,0.2)' }}
          >
            Confirm Delete
          </Button>,
        ]}
      >
        Are you sure you want to delete this client info? This cannot be undone.
      </Modal>

      <AppDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingClient(null);
        }}
        title={editingClient ? 'Edit Client' : 'Add Client'}
        confirmText={editingClient ? 'Update Client' : 'Add Client'}
        rootClassName="company-app-drawer"
        onSave={handleSaveClient}
        initialValues={editingClient ? { ...editingClient } : undefined}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Form.Item
            name="fullName"
            label="Client Name"
            rules={[{ required: true, message: 'Please enter client name' }]}
          >
            <Input placeholder="Enter client name" />
          </Form.Item>
          <Form.Item
            name="email"
            label="Email Address"
            rules={[
              { required: true, message: 'Please enter email' },
              { type: 'email', message: 'Please enter a valid email' },
            ]}
          >
            <Input placeholder="Enter email address" />
          </Form.Item>
          <Form.Item
            name="contactNo"
            label="Contact Number"
            rules={[{ required: true, message: 'Please enter contact number' }]}
          >
            <Input placeholder="Enter contact number" />
          </Form.Item>
          <Form.Item
            name="address"
            label="Address"
            rules={[{ required: true, message: 'Please enter address' }]}
          >
            <Input placeholder="Enter address" />
          </Form.Item>
          <Form.Item
            name="focalPerson"
            label="Focal Person"
            rules={[{ required: true, message: 'Please enter focal person' }]}
          >
            <Input placeholder="Enter focal person" />
          </Form.Item>
          <Form.Item
            name="focalContactNo"
            label="Focal Contact No"
            rules={[{ required: true, message: 'Please enter focal contact number' }]}
          >
            <Input placeholder="Enter focal contact number" />
          </Form.Item>
          <Form.Item
            name="clientType"
            label="Client Type"
            rules={[{ required: true, message: 'Please select client type' }]}
          >
            <Select placeholder="Select client type" options={CLIENT_TYPE_OPTIONS} />
          </Form.Item>
        </div>
      </AppDrawer>
    </div>
  );
};
