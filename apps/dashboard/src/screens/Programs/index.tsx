import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Program } from '@btnsg/shared';
import { programApi } from '../../api/resourceApi';
import LoadingState from '../../components/LoadingState';
import Pagination from '../../components/Pagination';
import { usePagination } from '../../utils/usePagination';
import ProgramList from './components/ProgramList';
import PageHeader from '../../components/PageHeader';
import FormError from '../../components/FormError';

const ProgramsScreen = () => {
  // 1. State declarations
  const navigate = useNavigate();
  const [programList, setProgramList] = useState<Program[]>([]);
  const [isLoadingPrograms, setIsLoadingPrograms] = useState<boolean>(false);
  const [programListError, setProgramListError] = useState<string | null>(null);

  // 2. Logic functions
  const sortedPrograms = useMemo(() => [...programList].sort((a, b) => b.date.localeCompare(a.date)), [programList]);

  const pager = usePagination(sortedPrograms, 10);

  // 3. API call functions
  const fetchProgramList = async (): Promise<boolean> => {
    try {
      setIsLoadingPrograms(true);
      setProgramList(await programApi.getList());
      return true;
    } catch (error) {
      setProgramListError(error instanceof Error ? error.message : String(error));
      return false;
    } finally {
      setIsLoadingPrograms(false);
    }
  };

  // 4. Effects
  useEffect(() => {
    fetchProgramList();
  }, []);

  // 6. Render
  return (
    <div>
      <PageHeader
        title="Chương trình tuần"
        subtitle="Thứ tự buổi nhóm Chúa Nhật: bài hát, Kinh Thánh, phần đọc. Bấm Công bố thì phần mềm trình chiếu ở nhà thờ tự nhận chương trình."
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {sortedPrograms.length > 0 && (
              <button type="button" className="btn btn-outline" onClick={() => navigate(`/chuong-trinh/moi?copy=${sortedPrograms[0].id}`)}>
                Sao chép tuần gần nhất
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={() => navigate('/chuong-trinh/moi')}>
              + Chương trình mới
            </button>
          </div>
        }
      />

      <FormError message={programListError} style={{ marginBottom: 14 }} />
      {isLoadingPrograms && programList.length === 0 ? (
        <LoadingState />
      ) : (
        <>
          <ProgramList programs={pager.pageItems} onEdit={(program) => navigate(`/chuong-trinh/${program.id}`)} />
          <Pagination
            page={pager.page}
            totalPages={pager.totalPages}
            pageSize={pager.pageSize}
            total={pager.total}
            unit="chương trình"
            onPageChange={pager.setPage}
            onPageSizeChange={pager.setPageSize}
          />
        </>
      )}
    </div>
  );
};

export default ProgramsScreen;
