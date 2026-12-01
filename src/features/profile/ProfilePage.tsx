import { useState } from 'react';
import { Avatar, Button, Card, Form, Input, Space, Typography, Upload, message } from 'antd';
import { Camera, KeyRound, User } from 'lucide-react';
import { getAuthUser } from '@/auth/services/login.service';
import { PageHeaderCard } from '@/shared/components/common/PageHeaderCard';
import { useTheme } from '@/context/ThemeContext';

export const ProfilePage = () => {
  const { mode } = useTheme();
  const isDark = mode === 'dark';
  const user = getAuthUser();
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>();
  const [newPassword, setNewPassword] = useState('');
  const [passwordForm] = Form.useForm();

  const beforeUpload = (file: File) => {
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowed.includes(file.type)) { message.error('Only JPG, PNG, GIF, WEBP images are allowed'); return false; }
    if (file.size / 1024 / 1024 > 2) { message.error('Image must be <= 2MB'); return false; }
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(reader.result as string);
    reader.readAsDataURL(file);
    return false;
  };

  const onPasswordChange = (v: any) => {
    if (v.newPassword !== v.confirmPassword) { message.error('Passwords do not match'); return; }
    message.success('Password changed (frontend only)');
    passwordForm.resetFields();
  };

  return (
    <div>
      <PageHeaderCard title="My Profile" description="Manage your account details and security." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1 text-center" style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.15)', backgroundColor: isDark ? '#1e2538' : '#f5f5f5', color: isDark ? '#e8e8e8' : '#000' }}>
          <Avatar size={120} src={avatarUrl} style={{ background: '#1677ff' }}>
            {(user?.name || user?.username || 'U').charAt(0).toUpperCase()}
          </Avatar>
          <div className="mt-4">
            <Upload showUploadList={false} beforeUpload={beforeUpload} accept="image/jpeg,image/png,image/gif,image/webp">
              <Button icon={<Camera size={16} />}>Upload Photo</Button>
            </Upload>
          </div>
          <Typography.Title level={4} className="mt-4 mb-1">{user?.name}</Typography.Title>
          {/* <Typography.Text type="secondary" className="block">{user?.role} · {user?.department}</Typography.Text> */}
          <div className="mt-6 text-left space-y-3">
            <div><Typography.Text type="secondary">Username</Typography.Text><div className="font-medium">{user?.username}</div></div>
            <div><Typography.Text type="secondary">Email</Typography.Text><div className="font-medium">{user?.email}</div></div>
            {/* <div><Typography.Text type="secondary">Department</Typography.Text><div className="font-medium">{user?.department}</div></div> */}
            <div><Typography.Text type="secondary">Status</Typography.Text><div className="font-medium">{user?.status}</div></div>
          </div>
        </Card>
        <div className="lg:col-span-2">
          <Card title={<Space><KeyRound size={16} className='h-20'/> Change Password</Space>} style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.15)', backgroundColor: isDark ? '#1e2538' : '#f5f5f5', color: isDark ? '#e8e8e8' : '#000' }}>
            <Form form={passwordForm} layout="vertical" onFinish={onPasswordChange}>
              <Form.Item name="currentPassword" label="Current Password" rules={[{ required: true, message: 'Please enter current password' }]}>
                <Input.Password placeholder="Enter current password" />
              </Form.Item>
              <Form.Item name="newPassword" label="New Password" rules={[{ required: true, message: 'Please enter new password' }]}>
                <Input.Password placeholder="Enter new password" onChange={(e) => setNewPassword(e.target.value)} />
              </Form.Item>
              {newPassword && (
                <div className="mb-4 -mt-2 space-y-1 text-xs">
                  {[
                    { ok: newPassword.length >= 8, text: 'At least 8 characters' },
                    { ok: /[A-Z]/.test(newPassword), text: 'One uppercase letter' },
                    { ok: /[^A-Za-z0-9]/.test(newPassword), text: 'One special character' },
                  ].filter((r) => !r.ok).map((r) => (
                    <div key={r.text} className="text-red-500">• {r.text}</div>
                  ))}
                </div>
              )}
              <Form.Item name="confirmPassword" label="Confirm Password" rules={[{ required: true, message: 'Please confirm password' }, { validator: (_, value) => value && value !== newPassword ? Promise.reject('Passwords do not match') : Promise.resolve() }]}>
                <Input.Password placeholder="Confirm new password" />
              </Form.Item>
              <Button type="primary" htmlType="submit" className="bg-blue-600 hover:bg-blue-700">Update Password</Button>
            </Form>
          </Card>
        </div>
      </div>
    </div>
  );
};
