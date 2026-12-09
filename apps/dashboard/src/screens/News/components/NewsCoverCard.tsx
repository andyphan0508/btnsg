import { useRef } from 'react';
import { FiImage } from 'react-icons/fi';
import { STORAGE_BLOCKED_TIP } from '../../../components/StorageBanner';
import Card from '../../../components/Card';

type NewsCoverCardProps = {
  coverUrl: string;
  uploadBlocked: boolean;
  onUpload: (files: FileList | null) => void;
  onPickFromMoments: () => void;
  onRemove: () => void;
};

/** Khối "Ảnh đại diện (Bìa)": tải ảnh mới, chọn từ mục Ảnh hoặc gỡ bìa. */
const NewsCoverCard = ({ coverUrl, uploadBlocked, onUpload, onPickFromMoments, onRemove }: NewsCoverCardProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadButton = (label: string) => (
    <button
      type="button"
      className="btn btn-outline btn-sm"
      disabled={uploadBlocked}
      title={uploadBlocked ? STORAGE_BLOCKED_TIP : undefined}
      onClick={() => fileInputRef.current?.click()}
    >
      {label}
    </button>
  );

  return (
    <Card title="Ảnh đại diện (Bìa)">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          onUpload(e.target.files);
          e.target.value = '';
        }}
      />
      {coverUrl ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <img src={coverUrl} alt="Ảnh bìa" className="wp-cover-thumb" />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {uploadButton('Đổi ảnh')}
            <button type="button" className="btn btn-outline btn-sm" onClick={onPickFromMoments}>
              Từ mục Ảnh
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRemove}>
              Gỡ bìa
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {uploadButton('+ Tải ảnh bìa')}
          <button type="button" className="btn btn-outline btn-sm" onClick={onPickFromMoments}>
            <FiImage /> Chọn từ mục Ảnh
          </button>
        </div>
      )}
    </Card>
  );
};

export default NewsCoverCard;
