import { useCallback, useEffect, useState } from 'react';
import { fetchStorageUsage, usesR2, type StorageUsage } from '../../lib/images';
import { supabase } from '../../lib/supabase';
import SubNav, { STATS_SUBNAV } from '../../components/SubNav';
import LoadingState from '../../components/LoadingState';
import FormError from '../../components/FormError';
import PageHeader from '../../components/PageHeader';
import OrphanCleanup from './components/OrphanCleanup';
import { ContentCard, InboxCard, R2Card, StatsHealthBanner, SupabaseCard } from './components/StatsCards';
import { StatsFootnote } from './components/StatsWidgets';
import { DB_LIMIT, SUPABASE_STORAGE_LIMIT, levelOf, worst, type AdminUsage, type Level } from './statsModel';

const StatsScreen = () => {
  const [r2, setR2] = useState<StorageUsage | null>(null);
  const [admin, setAdmin] = useState<AdminUsage | null>(null);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setR2(await fetchStorageUsage());
    if (supabase) {
      const { data, error: rpcError, status } = await supabase.rpc('admin_usage');
      if (rpcError) {
        const missing = rpcError.code === 'PGRST202' || status === 404;
        setNeedsMigration(missing);
        setAdmin(null);
        if (!missing) setError(rpcError.message);
      } else {
        setNeedsMigration(false);
        setAdmin(data as AdminUsage);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const c = admin?.counts;
  const storageTotal = admin ? Object.values(admin.storage).reduce((sum, b) => sum + b.bytes, 0) : 0;

  const r2Level: Level | null = r2
    ? r2.bytes >= r2.blockBytes || r2.writes >= r2.writeBlock
      ? 'stop'
      : levelOf(Math.max(r2.bytes / r2.limitBytes, r2.writes / r2.writeLimit))
    : null;
  const supabaseLevel: Level | null = admin
    ? worst([levelOf(admin.db_bytes / DB_LIMIT), levelOf(storageTotal / SUPABASE_STORAGE_LIMIT)])
    : null;
  const overall = worst([r2Level, supabaseLevel].filter((l): l is Level => l !== null));

  return (
    <div className="stx">
      <PageHeader
        title="Dung lượng & dọn kho"
        subtitle={r2?.measuredAt ? `Kho ảnh đếm lại lúc ${new Date(r2.measuredAt).toLocaleString('vi-VN')}` : 'Dung lượng đã dùng, số bài và tin nhắn của website.'}
        actions={
          <button type="button" className="btn btn-outline" onClick={load} disabled={loading}>
            {loading ? 'Đang tải…' : 'Làm mới'}
          </button>
        }
      />

      <SubNav items={STATS_SUBNAV} />

      {loading && !r2 && !admin && <LoadingState />}
      <FormError message={error} />

      {(r2 || admin) && <StatsHealthBanner overall={overall} counts={c} showCleanup={usesR2} />}

      <div className="stx-bento">
        {usesR2 && <R2Card r2={r2} level={r2Level} />}
        <SupabaseCard admin={admin} level={supabaseLevel} storageTotal={storageTotal} needsMigration={needsMigration} wide={!usesR2} />
        {c && (
          <>
            <ContentCard counts={c} />
            <InboxCard counts={c} />
          </>
        )}
        {usesR2 && (
          <div className="stx-span-6" id="don-kho">
            <OrphanCleanup onDeleted={load} />
          </div>
        )}
      </div>

      <StatsFootnote />
    </div>
  );
};

export default StatsScreen;
