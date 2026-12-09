import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Program, ProgramItem, ProgramItemKind } from '@btnsg/shared';
import {
  cleanProgramItems,
  copyProgramItems,
  newProgramItem,
  nextFreeSunday,
  programTemplateItems,
} from '@btnsg/shared';
import { programApi } from '../../api/resourceApi';
import LoadingState from '../../components/LoadingState';
import { useDialog } from '../../components/DialogProvider';
import FormError from '../../components/FormError';
import { ProgramAside, ProgramHeader, ProgramItemList, ProgramSaveBar, type ProgramDraft, type ProgramMessage } from './components/ProgramParts';

type Draft = ProgramDraft;

const friendlyError = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  return /duplicate|unique/i.test(message) ? 'Ngày này đã có chương trình — mở chương trình đó để sửa.' : message;
};

/** Trang làm việc: /chuong-trinh/moi (tạo mới, ?copy=<id> để chép tuần trước) và /chuong-trinh/:id (sửa). */
const ProgramEditorScreen = () => {
  const { confirm, notify } = useDialog();
  // 1. State declarations
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [draft, setDraft] = useState<Draft | null>(null);
  const [savedProgram, setSavedProgram] = useState<Program | null>(null);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<ProgramMessage | null>(null);

  // 2. Logic functions
  const update = (patch: Partial<Draft>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    setIsDirty(true);
  };
  const setItems = (items: ProgramItem[]) => update({ items });
  const setItem = (index: number, item: ProgramItem) => setItems(draft!.items.map((x, i) => (i === index ? item : x)));
  const moveItem = (index: number, dir: -1 | 1) => {
    const items = [...draft!.items];
    [items[index], items[index + dir]] = [items[index + dir], items[index]];
    setItems(items);
  };
  const addItem = (kind: ProgramItemKind) => setItems([...draft!.items, newProgramItem(kind, kind === 'song' ? 'Tôn vinh Chúa' : '')]);

  // 3. API call functions
  const loadDraft = async (): Promise<void> => {
    try {
      if (id) {
        const program = await programApi.getById(id);
        setSavedProgram(program);
        setDraft({ date: program.date, title: program.title, items: program.items, published: program.published });
        return;
      }
      const programs = await programApi.getList();
      const source = programs.find((p) => p.id === searchParams.get('copy'));
      setDraft({
        date: nextFreeSunday(programs.map((p) => p.date)),
        title: '',
        items: source ? copyProgramItems(source.items) : programTemplateItems(),
        published: false,
      });
    } catch (error) {
      setLoadError(friendlyError(error));
    }
  };

  const save = async (published: boolean): Promise<boolean> => {
    if (!draft?.date) {
      setMessage({ ok: false, text: 'Vui lòng chọn ngày.' });
      return false;
    }
    try {
      setIsSaving(true);
      setMessage(null);
      const payload = { ...draft, published, items: cleanProgramItems(draft.items) };
      const saved = isNew ? await programApi.create(payload) : await programApi.update(id!, payload);
      setSavedProgram(saved);
      setDraft({ date: saved.date, title: saved.title, items: saved.items, published: saved.published });
      setIsDirty(false);
      const text = published ? 'Đã lưu & công bố — OpenPresenter tải được ngay.' : 'Đã lưu bản nháp.';
      setMessage({ ok: true, text });
      notify(text);
      if (isNew) navigate(`/chuong-trinh/${saved.id}`, { replace: true });
      return true;
    } catch (error) {
      setMessage({ ok: false, text: friendlyError(error) });
      notify(friendlyError(error), 'error');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async (): Promise<void> => {
    if (!id) return;
    const confirmed = await confirm({
      title: 'Xóa chương trình',
      message: 'Xóa chương trình này?',
      confirmLabel: 'Xóa',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await programApi.remove(id);
      notify('Đã xóa chương trình.');
      navigate('/chuong-trinh');
    } catch (error) {
      setMessage({ ok: false, text: friendlyError(error) });
      notify(friendlyError(error), 'error');
    }
  };

  // 4. Effects
  useEffect(() => {
    setDraft(null);
    setIsDirty(false);
    loadDraft();
  }, [id]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  // 6. Render
  if (loadError) return <FormError message={loadError} />;
  if (!draft) return <LoadingState />;

  return (
    <div>
      <ProgramHeader isNew={isNew} date={draft.date} published={!!savedProgram?.published} />
      <div className="program-workspace">
        <ProgramItemList
          items={draft.items}
          onChange={setItem}
          onMove={moveItem}
          onRemove={(index) => setItems(draft.items.filter((_, i) => i !== index))}
          onAdd={addItem}
        />
        <ProgramAside draft={draft} isNew={isNew} isDirty={isDirty} message={message} onUpdate={update} onRemove={remove} />
      </div>
      <ProgramSaveBar saving={isSaving} onSave={save} />
    </div>
  );
};

export default ProgramEditorScreen;
