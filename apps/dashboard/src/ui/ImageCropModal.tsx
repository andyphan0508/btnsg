import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { FiCheck, FiCrop, FiRotateCcw, FiZoomIn, FiZoomOut } from 'react-icons/fi';
import Modal from './Modal';

type AspectPreset = {
  id: string;
  label: string;
  ratio: number;
};

const ASPECT_PRESETS: AspectPreset[] = [
  { id: '16:10', label: '16:10 (Hero / Thẻ)', ratio: 16 / 10 },
  { id: '16:9', label: '16:9 (Rộng)', ratio: 16 / 9 },
  { id: '4:3', label: '4:3 (Chuẩn)', ratio: 4 / 3 },
  { id: '1:1', label: '1:1 (Vuông)', ratio: 1 },
  { id: '3:4', label: '3:4 (Chân dung)', ratio: 3 / 4 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '21:9', label: '21:9 (Banner)', ratio: 21 / 9 },
];

type ImageCropModalProps = {
  isOpen: boolean;
  imageSrc: string | null;
  initialAspect?: number;
  /** Khoá tỉ lệ ở initialAspect (ảnh chân dung phải cùng một khung). */
  lockAspect?: boolean;
  fileName?: string;
  onClose: () => void;
  onConfirm: (croppedFile: File) => Promise<void> | void;
};

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

const ImageCropModal = ({
  isOpen,
  imageSrc,
  initialAspect = 16 / 10,
  lockAspect = false,
  fileName = 'cropped-image.webp',
  onClose,
  onConfirm,
}: ImageCropModalProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(
    null,
  );

  const [aspect, setAspect] = useState<number>(initialAspect);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [natSize, setNatSize] = useState<{ w: number; h: number } | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 620, h: 388 });
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [cropError, setCropError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAspect(initialAspect);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setNatSize(null);
    setCropError(null);
  }, [isOpen, imageSrc, initialAspect]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const measure = () => {
      const el = stageRef.current;
      if (!el) return;
      // clientWidth: vùng trong viền (ảnh định vị theo đó) và không bị co theo hiệu ứng scale lúc mở modal.
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setStageSize({ w: el.clientWidth, h: el.clientHeight });
      }
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && stageRef.current) ro.observe(stageRef.current);
    return () => {
      ro?.disconnect();
    };
  }, [isOpen, aspect]);

  const layout = useMemo(() => {
    if (!natSize) return null;
    const baseScale = Math.max(stageSize.w / natSize.w, stageSize.h / natSize.h);
    const scale = baseScale * zoom;
    const dispW = natSize.w * scale;
    const dispH = natSize.h * scale;
    const maxPanX = Math.max(0, (dispW - stageSize.w) / 2);
    const maxPanY = Math.max(0, (dispH - stageSize.h) / 2);
    const cx = clamp(pan.x, -maxPanX, maxPanX);
    const cy = clamp(pan.y, -maxPanY, maxPanY);
    const left = stageSize.w / 2 - dispW / 2 + cx;
    const top = stageSize.h / 2 - dispH / 2 + cy;
    return { scale, dispW, dispH, maxPanX, maxPanY, cx, cy, left, top };
  }, [natSize, stageSize, zoom, pan]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!layout) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: layout.cx,
      originY: layout.cy,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !layout) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setPan({
      x: clamp(drag.originX + dx, -layout.maxPanX, layout.maxPanX),
      y: clamp(drag.originY + dy, -layout.maxPanY, layout.maxPanY),
    });
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleApplyCrop = async () => {
    const img = imgRef.current;
    if (!img || !layout || !natSize) return;
    try {
      setIsExporting(true);
      setCropError(null);
      // Vùng cắt luôn đúng tỉ lệ đích (lấy theo bề ngang khung, cắt quanh tâm khung) — không bao giờ kéo giãn ảnh,
      // kể cả khi khung hiển thị lệch tỉ lệ vài px.
      const fit = Math.min(1, natSize.w / (stageSize.w / layout.scale), natSize.h / (stageSize.w / layout.scale / aspect));
      const srcW = (stageSize.w / layout.scale) * fit;
      const srcH = srcW / aspect;
      const centerX = (stageSize.w / 2 - layout.left) / layout.scale;
      const centerY = (stageSize.h / 2 - layout.top) / layout.scale;
      const srcX = clamp(centerX - srcW / 2, 0, natSize.w - srcW);
      const srcY = clamp(centerY - srcH / 2, 0, natSize.h - srcH);

      // Ảnh dọc: tối đa 900x1200 (~150-250KB WebP) cho thẻ chân dung.
      const outW = Math.max(320, Math.min(aspect < 1 ? 900 : 1800, Math.round(srcW)));
      const outH = Math.max(180, Math.round(outW / aspect));

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý khung hình Canvas.');
      ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error('Không xuất được ảnh đã cắt.'));
          },
          'image/webp',
          0.92,
        );
      });

      const baseName = fileName.replace(/\.[^/.]+$/, '') || 'cropped';
      const outFile = new File([blob], `${baseName}.webp`, { type: 'image/webp' });
      await onConfirm(outFile);
      onClose();
    } catch {
      setCropError(
        'Trình duyệt không thể cắt trực tiếp ảnh từ đường dẫn ngoài do giới hạn bảo mật CORS — hãy tải file ảnh về máy rồi dùng "Tải ảnh & Crop".',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const isLocal = Boolean(imageSrc && (imageSrc.startsWith('blob:') || imageSrc.startsWith('data:')));

  return (
    <Modal
      size="lg"
      isOpen={isOpen}
      onClose={onClose}
      title="Cắt & căn khung hình ảnh"
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Hủy
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!layout || isExporting}
            onClick={handleApplyCrop}
          >
            <FiCheck /> {isExporting ? 'Đang xử lý & tải lên…' : 'Áp dụng & Tải ảnh'}
          </button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="crop-aspect-row">
          <span className="cell-muted" style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <FiCrop /> Tỉ lệ khung:
          </span>
          {ASPECT_PRESETS.filter((preset) => !lockAspect || Math.abs(initialAspect - preset.ratio) < 0.02).map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`btn btn-sm ${Math.abs(aspect - preset.ratio) < 0.02 ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => {
                setAspect(preset.ratio);
                setPan({ x: 0, y: 0 });
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="crop-stage-wrap">
          <div
            ref={stageRef}
            className="crop-stage"
            // Khung phải đúng tỉ lệ đã chọn: CSS giới hạn cao 400px → khung dọc thì thu hẹp bề ngang theo.
            style={{ aspectRatio: String(aspect), width: `min(100%, ${Math.round(400 * aspect)}px)` }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {imageSrc && (
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Khung cắt ảnh"
                crossOrigin={isLocal ? undefined : 'anonymous'}
                draggable={false}
                onLoad={(e) => {
                  const target = e.currentTarget;
                  setNatSize({ w: target.naturalWidth, h: target.naturalHeight });
                  setCropError(null);
                }}
                onError={() => {
                  setNatSize(null);
                  setCropError(
                    'Không nạp được ảnh để cắt (ảnh từ domain ngoài chặn CORS). Hãy tải ảnh từ máy tính để crop trực tiếp.',
                  );
                }}
                style={
                  layout
                    ? {
                        position: 'absolute',
                        width: layout.dispW,
                        height: layout.dispH,
                        left: layout.left,
                        top: layout.top,
                        maxWidth: 'none',
                        userSelect: 'none',
                        pointerEvents: 'none',
                      }
                    : { opacity: 0, position: 'absolute' }
                }
              />
            )}
            <div className="crop-grid-lines" aria-hidden="true">
              <span className="crop-grid-v1" />
              <span className="crop-grid-v2" />
              <span className="crop-grid-h1" />
              <span className="crop-grid-h2" />
            </div>
          </div>
        </div>

        <div className="crop-controls">
          <FiZoomOut size={16} />
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            aria-label="Phóng to thu nhỏ ảnh"
            onChange={(e) => setZoom(Number(e.target.value))}
            style={{ flex: 1 }}
          />
          <FiZoomIn size={16} />
          <span className="cell-muted" style={{ fontSize: '0.82rem', minWidth: 44, textAlign: 'right' }}>
            {zoom.toFixed(1)}×
          </span>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleReset}>
            <FiRotateCcw /> Đặt lại
          </button>
        </div>

        <span className="cell-muted" style={{ fontSize: '0.8rem' }}>
          Mẹo: Kéo ảnh trực tiếp trong khung để chọn góc lấy nét đẹp nhất (nhân vật, sân khấu, banner).
        </span>

        {cropError && <div className="form-error">{cropError}</div>}
      </div>
    </Modal>
  );
};

export default ImageCropModal;
