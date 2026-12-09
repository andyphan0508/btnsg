import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { fillDays, groupReferrers, vnDay } from '../../lib/analytics';
import SubNav, { STATS_SUBNAV } from '../../components/SubNav';
import LoadingState from '../../components/LoadingState';
import FormError from '../../components/FormError';
import PageHeader from '../../components/PageHeader';
import Card from '../../components/StatCard';
import { Bars, DailyChart } from './components/charts';
import CloudflarePanel from './components/CloudflarePanel';
import AnalyticsTools from './components/AnalyticsTools';
import { AnalyticsKpis, AnalyticsNotice, DevicesCard, TopPagesCard } from './components/AnalyticsCards';
import { BUCKETS, RANGES, type Summary } from './analyticsModel';

const KEY = 'btnsg-analytics-days';
const readDays = () => {
  try {
    const v = Number(localStorage.getItem(KEY));
    return RANGES.includes(v) ? v : 30;
  } catch {
    return 30;
  }
};

const AnalyticsScreen = () => {
  const [days, setDays] = useState(readDays);
  const [data, setData] = useState<Summary | null>(null);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data: res, error: rpcError, status } = await supabase.rpc('analytics_summary', { days });
    if (rpcError) {
      const missing = rpcError.code === 'PGRST202' || status === 404;
      setNeedsMigration(missing);
      setData(null);
      if (!missing) setError(rpcError.message);
    } else {
      setNeedsMigration(false);
      setData(res as Summary);
    }
    setLoading(false);
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const pick = (n: number) => {
    setDays(n);
    try {
      localStorage.setItem(KEY, String(n));
    } catch {
      /* bỏ qua */
    }
  };

  const today = vnDay(new Date());
  const filled = useMemo(() => (data ? fillDays(data.daily ?? [], days, today) : []), [data, days, today]);
  const refs = useMemo(() => (data ? groupReferrers(data.referrers ?? []) : []), [data]);
  const t = data?.totals;
  const bucketViews = BUCKETS.map((_, i) => data?.leave_buckets?.find((b) => b.ord === i + 1)?.views ?? 0);
  const bucketTotal = bucketViews.reduce((a, b) => a + b, 0) || 1;
  const refTotal = refs.reduce((a, r) => a + r.sessions, 0) || 1;

  return (
    <div className="stx anx">
      <PageHeader
        title="Lượt xem"
        subtitle="Người xem vào trang nào, ở lại bao lâu, rời đi lúc nào. Không dùng cookie, không lưu IP."
        actions={<AnalyticsTools days={days} loading={loading} onPick={pick} onRefresh={load} />}
      />

      <SubNav items={STATS_SUBNAV} />

      {loading && !data && <LoadingState />}
      <FormError message={error} />
      {needsMigration && (
        <AnalyticsNotice>Chạy migration supabase/migrations/0014_page_views.sql trong Supabase SQL Editor để bật thống kê truy cập.</AnalyticsNotice>
      )}

      {data && t && (
        t.views === 0 ? (
          <AnalyticsNotice>Chưa có lượt xem nào trong khoảng này — số liệu xuất hiện sau khi có người vào website.</AnalyticsNotice>
        ) : (
          <div className="stx-bento">
            <AnalyticsKpis totals={t} />

            <Card title="Lượt xem mỗi ngày" className="stx-span-6">
              <DailyChart rows={filled} today={today} />
              <p className="cell-muted anx-legend"><i className="anx-key bar" /> Lượt xem <i className="anx-key dot" /> Lượt truy cập</p>
            </Card>

            <TopPagesCard pages={data.pages} />

            <Card title="Ở lại bao lâu trước khi rời" className="stx-span-3">
              <Bars items={BUCKETS.map((name, i) => ({ name, value: bucketViews[i], share: bucketViews[i] / bucketTotal }))} />
            </Card>

            <Card title="Đến từ đâu" className="stx-span-3">
              <Bars items={refs.slice(0, 8).map((r) => ({ name: r.host, value: r.sessions, share: r.sessions / refTotal }))} />
            </Card>

            <DevicesCard devices={data.devices ?? []} />
          </div>
        )
      )}

      <CloudflarePanel days={days} today={today} />
    </div>
  );
};

export default AnalyticsScreen;
