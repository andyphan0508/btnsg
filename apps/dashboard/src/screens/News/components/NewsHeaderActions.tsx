import { FiArrowLeft, FiPlus } from 'react-icons/fi';
import ViewOnWeb from '../../../components/ViewOnWeb';

type NewsHeaderActionsProps = {
  editing: boolean;
  postCount: number;
  webPath: string;
  onBack: () => void;
  onNew: () => void;
};

/** Nút đầu trang Tin tức: danh sách → "Viết bài mới"; đang soạn → "Tất cả bài viết". */
const NewsHeaderActions = ({ editing, postCount, webPath, onBack, onNew }: NewsHeaderActionsProps) => (
  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
    {editing ? (
      <button type="button" className="btn btn-outline" onClick={onBack}>
        <FiArrowLeft /> Tất cả bài viết ({postCount})
      </button>
    ) : (
      <>
        <ViewOnWeb path={webPath} />
        <button type="button" className="btn btn-primary" onClick={onNew}>
          <FiPlus /> Viết bài mới
        </button>
      </>
    )}
  </div>
);

export default NewsHeaderActions;
