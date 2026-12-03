import { useEffect, useMemo, useRef, useState } from 'react';
import { Typography, Row, Col, Card, theme, Spin, Empty } from 'antd';
import Highcharts from 'highcharts';
import { Monitor, ShoppingCart, Building2, Users } from 'lucide-react';
import { RecentActivities } from '@/shared/components/dashboard/RecentActivities';
import { useTheme } from '@/context/ThemeContext';
import { getClientBranding } from '@/config/client-branding';
import { fetchDashboardData } from './services/dashboard.service';
import type { DashboardData, DashboardStatusCount } from './types/dashboard.types';

const { Title, Text } = Typography;

type HighchartsOptions = Highcharts.Options;

const createChart = (
  containerRef: React.RefObject<HTMLDivElement | null>,
  options: HighchartsOptions,
) => {
  if (!containerRef.current) return;
  const chart = Highcharts.chart(containerRef.current, options);
  return () => chart.destroy();
};

const PIE_COLORS = ['#1677ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2', '#eb2f96'];

const ChartCard = ({
  title,
  extra,
  description,
  children,
}: {
  title: string;
  extra?: React.ReactNode;
  description?: string;
  children: React.ReactNode;
}) => (
  <Card
    title={title}
    extra={extra}
    style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
    styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 } }}
  >
    <div style={{ flex: 1, minHeight: 260 }}>{children}</div>
    {description && (
      <Text type="secondary" style={{ fontSize: 13, marginTop: 8, display: 'block', lineHeight: 1.5 }}>
        {description}
      </Text>
    )}
  </Card>
);

const StatusPieChart = ({
  data,
  unit = 'device',
}: {
  data: DashboardStatusCount[];
  unit?: string;
}) => {
  const { token } = theme.useToken();
  const ref = useRef<HTMLDivElement>(null);
  const axisColor = token.colorText;

  const options = useMemo<HighchartsOptions>(
    () => ({
      chart: { type: 'pie', height: 260, backgroundColor: 'transparent' },
      title: { text: undefined },
      legend: { enabled: true, itemWidth: 14, itemHeight: 9, itemStyle: { color: axisColor } },
      tooltip: {
        formatter: function (this: any) {
          return `${this.name}: <b>${this.y}</b> ${unit}${this.y === 1 ? '' : 's'}`;
        },
      },
      series: [
        {
          type: 'pie',
          name: `By status`,
          data: data.map((d, i) => ({
            name: d.name,
            y: d.count,
            color: d.color || PIE_COLORS[i % PIE_COLORS.length],
          })),
          dataLabels: { enabled: false },
        },
      ],
      credits: { enabled: false },
    }),
    [axisColor, data, unit],
  );

  useEffect(() => createChart(ref, options), [options]);

  if (!data.length) {
    return <div className="flex h-full items-center justify-center"><Empty description="No data" /></div>;
  }

  return <div ref={ref} style={{ width: '100%', height: '100%', minHeight: 260 }} />;
};

const TrendChart = ({
  data,
  isDark,
}: {
  data: { period: string; purchases: number }[];
  isDark: boolean;
}) => {
  const { token } = theme.useToken();
  const ref = useRef<HTMLDivElement | null>(null);
  const axisColor = token.colorText;
  const gridColor = isDark ? '#333' : '#e6e6e6';

  const options = useMemo<HighchartsOptions>(
    () => ({
      chart: { type: 'line', height: 260, backgroundColor: 'transparent' },
      title: { text: undefined },
      xAxis: {
        categories: data.map((d) => d.period),
        labels: { style: { color: axisColor } },
        lineColor: gridColor,
        tickColor: gridColor,
      },
      yAxis: {
        title: { text: 'Purchases', style: { color: axisColor } },
        labels: { style: { color: axisColor } },
        gridLineColor: gridColor,
        min: 0,
        allowDecimals: false,
      },
      tooltip: { shared: true, valueSuffix: ' purchases' },
      legend: { enabled: false },
      series: [
        {
          type: 'line',
          name: 'Purchases',
          data: data.map((d) => d.purchases),
          color: '#1677ff',
          marker: { enabled: true },
          lineWidth: 2,
        },
      ],
      credits: { enabled: false },
    }),
    [axisColor, gridColor, data],
  );

  useEffect(() => createChart(ref, options), [options]);

  if (!data.length) {
    return <div className="flex h-full items-center justify-center"><Empty description="No data" /></div>;
  }

  return <div ref={ref} style={{ width: '100%', height: '100%', minHeight: 260 }} />;
};

export const DashboardPage = () => {
  const { mode } = useTheme();
  const isDark = mode === 'dark';
  const branding = getClientBranding();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchDashboardData()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  })();

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const statCards = [
    { label: 'Total Devices', value: data?.totalDevices ?? 0, icon: <Monitor size={18} />, color: '#1677ff' },
    { label: 'Total Purchases', value: data?.totalPurchases ?? 0, icon: <ShoppingCart size={18} />, color: '#52c41a' },
    { label: 'Total Companies', value: data?.totalCompanies ?? 0, icon: <Building2 size={18} />, color: '#faad14' },
    { label: 'Total Clients', value: data?.totalClients ?? 0, icon: <Users size={18} />, color: '#722ed1' },
  ];

  return (
    <div>
      <Card
        style={{
          marginBottom: 24,
          background: isDark
            ? 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)'
            : 'linear-gradient(135deg, #0d3b7a 0%, #1a4d8f 60%, #2563a8 100%)',
          border: 'none',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img src={branding.logo} alt={branding.code || 'Logo'} style={{ height: 40, width: 40, objectFit: 'contain' }} />
            <div>
              <Title level={1} style={{ color: '#fff', margin: 0, fontSize: 24 }}>
                {branding.title}
              </Title>
              <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 14 }}>
                {greeting} — {today}
              </Text>
            </div>
          </div>
        </div>
      </Card>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 14,
          marginBottom: 24,
        }}
      >
        {statCards.map((card) => (
          <Card
            key={card.label}
            hoverable
            size="small"
            style={{
              background: isDark
                ? 'linear-gradient(135deg, #2a2a2a 0%, #1e1e1e 100%)'
                : 'linear-gradient(135deg, #f8f9fb 0%, #eef2f7 100%)',
              borderColor: isDark ? '#333' : '#dce3ee',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: `${card.color}14`,
                  color: card.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {card.icon}
              </div>
              <div style={{ minWidth: 0 }}>
                <Text
                  type="secondary"
                  style={{
                    display: 'block',
                    fontSize: 12,
                    lineHeight: 1.3,
                    color: isDark ? 'rgba(255,255,255,0.6)' : '#64748b',
                  }}
                >
                  {card.label}
                </Text>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 700,
                    lineHeight: 1.2,
                    color: isDark ? '#f1f5f9' : '#0f172a',
                  }}
                >
                  {loading ? '—' : card.value}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={12}>
          <ChartCard
            title="Recent Activities"
            extra={<Text type="secondary">Latest device status changes</Text>}
            description="Most recent device status changes recorded across the system."
          >
            {loading ? (
              <div className="flex h-full items-center justify-center"><Spin /></div>
            ) : (
              <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                <RecentActivities activities={data?.recentActivities ?? []} loading={loading} />
              </div>
            )}
          </ChartCard>
        </Col>
        <Col xs={24} lg={12}>
          <ChartCard
            title="Purchases by Status"
            extra={<Text type="secondary">Live distribution from purchase records</Text>}
            description="Purchase counts grouped by status."
          >
            {loading ? (
              <div className="flex h-full items-center justify-center"><Spin /></div>
            ) : (
              <StatusPieChart unit="purchase" data={data?.purchasesByStatus ?? []} />
            )}
          </ChartCard>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={24}>
          <ChartCard
            title="Purchase Trend"
            extra={<Text type="secondary">Purchases per month</Text>}
            description="Purchases counted per month from purchase records."
          >
            {loading ? (
              <div className="flex h-full items-center justify-center"><Spin /></div>
            ) : (
              <TrendChart isDark={isDark} data={data?.purchaseTrend ?? []} />
            )}
          </ChartCard>
        </Col>
      </Row>
    </div>
  );
};
