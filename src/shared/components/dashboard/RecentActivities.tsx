import { List, Typography } from 'antd';
import type { DashboardRecentActivity } from '@/features/dashboard/types/dashboard.types';

interface RecentActivitiesProps {
  activities?: DashboardRecentActivity[];
  loading?: boolean;
}

export const RecentActivities = ({ activities = [], loading = false }: RecentActivitiesProps) => {
  return (
    <List
      loading={loading}
      dataSource={activities}
      locale={{ emptyText: 'No recent activities found' }}
      renderItem={(item) => (
        <List.Item>
          <List.Item.Meta
            title={<Typography.Text>{item.text}</Typography.Text>}
            description={<Typography.Text type="secondary" style={{ fontSize: 12 }}>{item.time}</Typography.Text>}
          />
        </List.Item>
      )}
    />
  );
};
