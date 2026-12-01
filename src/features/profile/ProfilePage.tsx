import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  Button,
  Card,
  Divider,
  Form,
  Input,
  Space,
  Spin,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import {
  Camera,
  KeyRound,
  Mail,
  Pencil,
  // Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { getAuthUser } from '@/auth/services/login.service';
import { PageHeaderCard } from '@/shared/components/common/PageHeaderCard';
import { useTheme } from '@/context/ThemeContext';
import { profileService } from './services/profile.service';
import type {
  ChangePasswordPayload,
  UpdateProfilePayload,
  UserProfile,
} from './types/profile.types';

function getInitialProfile(): UserProfile {
  const authUser = getAuthUser();
  const [firstName = '', ...rest] = (authUser?.name ?? '').split(' ');
  return {
    id: authUser?.id,
    firstName,
    lastName: rest.join(' '),
    email: authUser?.email ?? '',
    userName: authUser?.username ?? '',
    // phoneNumber: '',
    role: authUser?.role ?? '',
    department: authUser?.department ?? '',
    status: authUser?.status ?? 'Active',
  };
}

export const ProfilePage = () => {
  const { mode } = useTheme();
  const isDark = mode === 'dark';
  const navigate = useNavigate();

  const [profile, setProfile] = useState<UserProfile>(getInitialProfile);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [avatarUrl, setAvatarUrl] = useState<string | undefined>();
  const [newPassword, setNewPassword] = useState('');

  const [profileForm] = Form.useForm<UpdateProfilePayload>();
  const [passwordForm] = Form.useForm<ChangePasswordPayload>();

  useEffect(() => {
    const controller = new AbortController();

    const loadProfile = async () => {
      const res = await profileService.getProfile(controller.signal);
      if (controller.signal.aborted) return;

      if (res.success && res.data) {
        setProfile(res.data);
      } else {
        // Keep fallback auth user data if profile endpoint fails
        message.warning(res.message || 'Could not load latest profile details.');
      }
      setLoadingProfile(false);
    };

    void loadProfile();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (isEditing) {
      profileForm.setFieldsValue({
        firstName: profile.firstName,
        lastName: profile.lastName,
        email: profile.email,
        userName: profile.userName,
        // phoneNumber: profile.phoneNumber,
      });
    }
  }, [isEditing, profile, profileForm]);

  const handleToggleEdit = () => {
    setIsEditing((prev) => {
      const next = !prev;
      if (!next) {
        passwordForm.resetFields();
        setNewPassword('');
      }
      return next;
    });
  };

  const beforeUpload = (file: File) => {
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowed.includes(file.type)) {
      message.error('Only JPG, PNG, GIF, WEBP images are allowed');
      return false;
    }
    if (file.size / 1024 / 1024 > 2) {
      message.error('Image must be <= 2MB');
      return false;
    }
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(reader.result as string);
    reader.readAsDataURL(file);
    return false;
  };

  const onProfileUpdate = async (values: UpdateProfilePayload) => {
    setSavingProfile(true);
    try {
      const res = await profileService.updateProfile(values);
      if (res.success) {
        setProfile((prev) => ({
          ...prev,
          ...(res.data ?? values),
        }));
        message.success(res.message);
      } else {
        message.error(res.message);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const onPasswordChange = async (values: ChangePasswordPayload) => {
    if (values.newPassword !== values.confirmPassword) {
      message.error('Passwords do not match');
      return;
    }

    setChangingPassword(true);
    try {
      const res = await profileService.changePassword(values);
      if (res.success) {
        passwordForm.resetFields();
        setNewPassword('');
        const text = /sign in|log in/i.test(res.message)
          ? res.message
          : `${res.message} Please sign in again.`;
        message.success(text);
        navigate('/login', { replace: true });
      } else {
        message.error(res.message);
      }
    } finally {
      setChangingPassword(false);
    }
  };

  const fullName =
    `${profile.firstName} ${profile.lastName}`.trim() ||
    profile.userName ||
    'User';

  const cardStyle: React.CSSProperties = {
    boxShadow: isDark
      ? '0 14px 30px -6px rgba(0, 0, 0, 0.58), 0 4px 12px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08), inset 0 -2px 8px rgba(0, 0, 0, 0.35)'
      : '0 12px 26px -6px rgba(15, 36, 68, 0.22), 0 4px 10px -2px rgba(15, 36, 68, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.85), inset 0 -2px 6px rgba(148, 163, 184, 0.25)',
    background: isDark
      ? 'linear-gradient(145deg, #273046 0%, #1c2335 100%)'
      : 'linear-gradient(145deg, #f0f2f6 0%, #e3e7ee 100%)',
    borderColor: isDark ? '#384461' : '#cfd7e3',
    color: isDark ? '#e8e8e8' : '#0f172a',
    borderRadius: 16,
  };

  const cardSectionStyles = {
    header: {
      padding: '10px 18px',
      minHeight: 44,
      borderBottom: isDark
        ? '1px solid rgba(255, 255, 255, 0.08)'
        : '1px solid rgba(15, 36, 68, 0.08)',
    },
    body: {
      padding: '14px 18px',
    },
  };

  const passwordRules = [
    { ok: newPassword.length >= 8, text: 'At least 8 characters' },
    { ok: /[A-Z]/.test(newPassword), text: 'One uppercase letter' },
    { ok: /[^A-Za-z0-9]/.test(newPassword), text: 'One special character' },
  ];

  return (
    <div>
      <PageHeaderCard
        title="My Profile"
        description="Manage your account details and security."
      />

      <div className="grid gap-5 lg:grid-cols-3 items-start">
        <Card
          className="lg:col-span-1 w-full transition-all duration-300"
          style={cardStyle}
          styles={cardSectionStyles}
          title={
            <Space>
              <User size={17} />
              <span>User Profile</span>
            </Space>
          }
          extra={
            <Button
              type={isEditing ? 'default' : 'primary'}
              size="small"
              icon={isEditing ? <X size={14} /> : <Pencil size={14} />}
              onClick={handleToggleEdit}
              className={
                isEditing ? '' : 'bg-blue-600 hover:bg-blue-700 border-0'
              }
            >
              {isEditing ? 'Close' : 'Edit Profile'}
            </Button>
          }
        >
          <Spin spinning={loadingProfile}>
            <div className="flex flex-col items-center text-center pt-1">
              <Avatar
                size={80}
                src={avatarUrl}
                style={{
                  background: '#1677ff',
                  fontSize: 30,
                  fontWeight: 600,
                  boxShadow: '0 6px 14px rgba(22, 119, 255, 0.28)',
                }}
              >
                {fullName.charAt(0).toUpperCase()}
              </Avatar>

              <div className="mt-2.5">
                <Upload
                  showUploadList={false}
                  beforeUpload={beforeUpload}
                  accept="image/jpeg,image/png,image/gif,image/webp"
                >
                  <Button size="small" icon={<Camera size={14} />}>
                    Upload Photo
                  </Button>
                </Upload>
              </div>

              <Typography.Title level={5} className="!mt-2.5 !mb-0.5">
                {fullName}
              </Typography.Title>
              {profile.role && (
                <Typography.Text type="secondary" className="text-xs">
                  {profile.role}
                </Typography.Text>
              )}
            </div>

            <Divider className="!my-3" />

            <div className="space-y-2.5 text-left">
              <div className="flex items-start gap-2.5">
                <User
                  size={15}
                  className="mt-0.5 shrink-0 text-slate-500 dark:text-slate-400"
                />
                <div className="min-w-0 flex-1">
                  <Typography.Text type="secondary" className="text-xs block">
                    Username
                  </Typography.Text>
                  <div className="text-sm font-medium break-all">
                    {profile.userName || '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail
                  size={15}
                  className="mt-0.5 shrink-0 text-slate-500 dark:text-slate-400"
                />
                <div className="min-w-0 flex-1">
                  <Typography.Text type="secondary" className="text-xs block">
                    Email
                  </Typography.Text>
                  <div className="text-sm font-medium break-all">
                    {profile.email || '—'}
                  </div>
                </div>
              </div>

              {/* <div className="flex items-start gap-2.5">
                <Phone
                  size={15}
                  className="mt-0.5 shrink-0 text-slate-500 dark:text-slate-400"
                />
                <div className="min-w-0 flex-1">
                  <Typography.Text type="secondary" className="text-xs block">
                    Phone Number
                  </Typography.Text>
                  <div className="text-sm font-medium break-all">
                    {profile.phoneNumber || '—'}
                  </div>
                </div>
              </div> */}

              {profile.status && (
                <div className="flex items-start gap-2.5">
                  <ShieldCheck
                    size={15}
                    className="mt-0.5 shrink-0 text-slate-500 dark:text-slate-400"
                  />
                  <div className="min-w-0 flex-1">
                    <Typography.Text type="secondary" className="text-xs block">
                      Status
                    </Typography.Text>
                    <div className="mt-0.5">
                      <Tag
                        color={
                          profile.status.toLowerCase() === 'active'
                            ? 'success'
                            : 'default'
                        }
                      >
                        {profile.status}
                      </Tag>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Spin>
        </Card>

        <div
          aria-hidden={!isEditing}
          inert={!isEditing}
          className={`lg:col-span-2 grid transition-all duration-500 ease-in-out ${
            isEditing
              ? 'grid-rows-[1fr] opacity-100 translate-x-0 scale-100 pointer-events-auto'
              : 'grid-rows-[0fr] opacity-0 -translate-x-4 scale-[0.98] pointer-events-none'
          }`}
        >
          <div className="overflow-hidden p-3 -m-3">
            <div className="flex flex-col gap-5">
              <Card
                title={
                  <Space>
                    <KeyRound size={17} />
                    <span>Change Password</span>
                  </Space>
                }
                style={cardStyle}
                styles={cardSectionStyles}
              >
                <Form
                  form={passwordForm}
                  layout="vertical"
                  onFinish={onPasswordChange}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                    <Form.Item
                      name="currentPassword"
                      label="Current Password"
                      className="!mb-3"
                      rules={[
                        { required: true, message: 'Please enter current password' },
                      ]}
                    >
                      <Input.Password placeholder="Enter current password" />
                    </Form.Item>
                    <div className="hidden sm:block" />

                    <Form.Item
                      name="newPassword"
                      label="New Password"
                      className="!mb-3"
                      rules={[
                        { required: true, message: 'Please enter new password' },
                      ]}
                    >
                      <Input.Password
                        placeholder="Enter new password"
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </Form.Item>

                    <Form.Item
                      name="confirmPassword"
                      label="Confirm Password"
                      className="!mb-3"
                      dependencies={['newPassword']}
                      rules={[
                        { required: true, message: 'Please confirm password' },
                        ({ getFieldValue }) => ({
                          validator(_, value) {
                            if (!value || getFieldValue('newPassword') === value) {
                              return Promise.resolve();
                            }
                            return Promise.reject(
                              new Error('Passwords do not match'),
                            );
                          },
                        }),
                      ]}
                    >
                      <Input.Password placeholder="Confirm new password" />
                    </Form.Item>
                  </div>

                  {newPassword && (
                    <div className="mb-3 -mt-1 space-y-1 text-xs">
                      {passwordRules
                        .filter((r) => !r.ok)
                        .map((r) => (
                          <div key={r.text} className="text-red-500">
                            • {r.text}
                          </div>
                        ))}
                    </div>
                  )}

                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={changingPassword}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    Update Password
                  </Button>
                </Form>
              </Card>

              <Card
                title={
                  <Space>
                    <Pencil size={17} />
                    <span>Edit Profile Details</span>
                  </Space>
                }
                style={cardStyle}
                styles={cardSectionStyles}
              >
                <Form
                  form={profileForm}
                  layout="vertical"
                  onFinish={onProfileUpdate}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                    <Form.Item
                      name="firstName"
                      label="First Name"
                      className="!mb-3"
                      rules={[
                        { required: true, message: 'Please enter first name' },
                      ]}
                    >
                      <Input placeholder="Enter first name" />
                    </Form.Item>

                    <Form.Item
                      name="lastName"
                      label="Last Name"
                      className="!mb-3"
                      rules={[
                        { required: true, message: 'Please enter last name' },
                      ]}
                    >
                      <Input placeholder="Enter last name" />
                    </Form.Item>

                    <Form.Item
                      name="userName"
                      label="Username"
                      className="!mb-3"
                      rules={[
                        { required: true, message: 'Please enter username' },
                      ]}
                    >
                      <Input placeholder="Enter username" />
                    </Form.Item>

                    <Form.Item
                      name="email"
                      label="Email"
                      className="!mb-3"
                      rules={[
                        { required: true, message: 'Please enter email' },
                        { type: 'email', message: 'Please enter a valid email' },
                      ]}
                    >
                      <Input placeholder="Enter email" />
                    </Form.Item>

                    {/* <Form.Item
                      name="phoneNumber"
                      label="Phone Number"
                      className="sm:col-span-2 !mb-3"
                    >
                      <Input placeholder="Enter phone number" />
                    </Form.Item> */}
                  </div>

                  <div className="flex items-center gap-3">
                    <Button
                      type="primary"
                      htmlType="submit"
                      loading={savingProfile}
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      Save Profile
                    </Button>
                    <Button onClick={handleToggleEdit}>Cancel</Button>
                  </div>
                </Form>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
