import { createBrowserRouter, Navigate } from 'react-router-dom';
import { DashboardLayout } from '@/shared/components/layout/DashboardLayout';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DeviceStatus } from '@/features/devices/device-status/DeviceStatus';
import { DeviceModel } from '@/features/devices/device-modal/DeviceModel';
import { DeviceInfo } from '@/features/devices/device-info/DeviceInfo';
import { DeviceStatusChangeRecord } from '@/features/devices/device-status-change-record/DeviceStatusChangeRecord';
import { DeviceClientMap } from '@/features/device-client-map/DeviceClientMap';
import { PurchaseRecord } from '@/features/purchases/PurchaseRecord';
import { CompanyInfo } from '@/features/companies/CompanyInfo';
import { ClientInfo } from '@/features/client-info/ClientInfo';
import { ReportsPage } from '@/features/reports/ReportsPage';
import LoginPage from "@/auth/loginpage";
import { ProfilePage } from '@/features/profile/ProfilePage';
import { ProtectedRoute } from './ProtectedRoute';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/login" replace />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    element: (
      <ProtectedRoute>
        <DashboardLayout />
      </ProtectedRoute>
    ),
    children: [
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'device-status', element: <DeviceStatus /> },
      { path: 'device-modal', element: <DeviceModel /> },
      { path: 'company-info', element: <CompanyInfo /> },
      { path: 'client-info', element: <ClientInfo /> },
      { path: 'purchase', element: <PurchaseRecord /> },
      { path: 'device', element: <DeviceInfo /> },
      { path: 'device-status-change-record', element: <DeviceStatusChangeRecord /> },
      { path: 'device-client-map', element: <DeviceClientMap /> },
      // { path: 'users', element: <Users /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'profile', element: <ProfilePage /> },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/login" replace />,
  },
]);
