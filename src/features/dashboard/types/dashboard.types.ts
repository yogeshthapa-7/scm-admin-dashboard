export interface DashboardStatusCount {
  name: string;
  count: number;
  color?: string;
}

export interface DashboardTrendPoint {
  period: string;
  purchases: number;
}

export interface DashboardRecentActivity {
  id: string | number;
  text: string;
  time: string;
  type: 'device' | 'purchase' | 'company' | 'client' | 'status-change';
}

export interface DashboardData {
  totalDevices: number;
  totalPurchases: number;
  totalCompanies: number;
  totalClients: number;
  purchasesByStatus: DashboardStatusCount[];
  purchaseTrend: DashboardTrendPoint[];
  recentActivities: DashboardRecentActivity[];
}
