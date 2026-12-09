// Nhạc & giao diện Đố Kinh Thánh: mặc định cho mọi bộ đề (quiz_settings) hoặc riêng từng bộ (quiz_sets.theme).
// Xem trước bằng chính màn chiếu (Stage) với dữ liệu mẫu. Áp dụng từ lần mở phòng tiếp theo.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import { quizApi, resultsOf, type QuizSet, type QuizTheme } from '../../api/quizApi';
import { storedPath, uploadAudio, uploadSiteImage } from '../../lib/images';
import { useDialog } from '../../components/DialogProvider';
import LoadingState from '../../components/LoadingState';
import type { StageView } from './components/Stage';
import { AccentCard, BackgroundCard, MusicCard, ResultsCard, ThemePreviewPanel, ThemeTargetCard, type PreviewPhase, type Slot } from './components/ThemeCards';
import './quiz.css';
import PageHeader from '../../components/PageHeader';
import FormError from '../../components/FormError';


const SAMPLE_NAMES = ['Minh Anh', 'Gia Bảo', 'Thảo Vy', 'Hoàng Long', 'Ngọc Hân', 'Đức Huy', 'Khánh Linh', 'Quốc Bảo', 'Mai Phương', 'Tuấn Kiệt'];
const sampleView = (phase: PreviewPhase, theme: QuizTheme): StageView => ({
  phase: phase === 'podium' ? 'final' : phase,
  title: 'Đố Kinh Thánh — Chúa Nhật',
  total: 12,
  receivedAt: Date.now(),
  podium: phase === 'podium',
  names: SAMPLE_NAMES,
  answered: 8,
  theme,
  top: SAMPLE_NAMES.map((name, i) => ({ name, correct: 12 - Math.ceil(i / 2), time: 61_000 + i * 7_300, score: 11_800 - i * 640 })),
  q:
    phase === 'reveal'
      ? {
          index: 2,
          round: 0,
          roundTitle: 'Cựu Ước',
          type: 'choice',
          prompt: 'Ai đã đóng tàu theo lời Đức Chúa Trời?',
          options: ['Nô-ê', 'Môi-se', 'Áp-ra-ham', 'Đa-vít'],
          correct: 0,
          counts: [14, 3, 2, 1],
          scripture: 'Sáng Thế Ký 6:14',
          time: 20,
          points: 1000,
          remainingMs: 0,
        }
      : undefined,
});

export default function QuizThemeScreen() {
  const { notify, confirm } = useDialog();
  const [sets, setSets] = useState<QuizSet[]>([]);
  const [defaults, setDefaults] = useState<QuizTheme>({});
  const [target, setTarget] = useState<string>('default'); // 'default' | id bộ đề
  const [draft, setDraft] = useState<QuizTheme | null>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewPhase>('reveal');

  useEffect(() => {
    Promise.all([quizApi.listSets(), quizApi.getSettings()])
      .then(([list, settings]) => {
        setSets(list);
        setDefaults(settings);
        setDraft(settings);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, []);

  const set = sets.find((s) => s.id === target);
  const pick = (id: string) => {
    setTarget(id);
    setDraft(id === 'default' ? defaults : sets.find((s) => s.id === id)?.theme ?? null);
  };
  const theme = draft ?? defaults; // bộ đề chưa có giao diện riêng → xem trước bằng mặc định
  const update = (patch: Partial<QuizTheme>) => setDraft({ ...theme, ...patch });
  const results = resultsOf(theme);
  const setResults = (patch: Partial<typeof results>) => update({ results: { ...results, ...patch } });
  const view = useMemo(() => sampleView(preview, theme), [preview, theme]);

  const run = async (label: string, task: () => Promise<void>) => {
    try {
      setBusy(label);
      setError('');
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const uploadBg = (file: File) =>
    run('bg', async () => {
      const path = storedPath(await uploadSiteImage(file));
      if (!path) throw new Error('Không lấy được đường dẫn ảnh vừa tải.');
      update({ background: path, dim: theme.dim ?? 0.55 });
    });

  const uploadTrack = (slot: Slot, file: File) =>
    run(slot, async () => {
      const path = storedPath(await uploadAudio(file));
      if (!path) throw new Error('Không lấy được đường dẫn nhạc vừa tải.');
      update({ music: { ...theme.music, [slot]: path } });
    });

  const save = () =>
    run('save', async () => {
      if (target === 'default') {
        await quizApi.saveSettings(theme);
        setDefaults(theme);
      } else {
        await quizApi.saveSetTheme(target, theme);
        setSets((list) => list.map((s) => (s.id === target ? { ...s, theme } : s)));
      }
      notify('Đã lưu — áp dụng từ lần mở phòng tiếp theo.');
    });

  const useDefault = async () => {
    if (!set) return;
    const ok = await confirm({
      title: 'Dùng giao diện mặc định',
      message: `Bộ "${set.title}" sẽ bỏ giao diện riêng và dùng nhạc & giao diện mặc định.`,
      confirmLabel: 'Dùng mặc định',
    });
    if (!ok) return;
    run('reset', async () => {
      await quizApi.saveSetTheme(set.id, null);
      setSets((list) => list.map((s) => (s.id === set.id ? { ...s, theme: null } : s)));
      setDraft(null);
      notify('Bộ đề đã dùng lại giao diện mặc định.');
    });
  };

  if (loading) return <LoadingState label="Đang tải cài đặt…" />;

  const ownTheme = target === 'default' || draft !== null;
  return (
    <div>
      <PageHeader
        title={"Nhạc & giao diện"}
        subtitle="Màu, ảnh nền, nhạc nền và cách hiện kết quả trên màn chiếu. Áp dụng từ lần mở phòng tiếp theo."
        actions={
          <Link className="btn btn-outline" to="/do-kinh-thanh">
            <FiArrowLeft /> Bộ đề
          </Link>
        }
      />

      <FormError message={error} style={{ marginBottom: 14 }} />

      <div className="qt-layout">
        <div className="qt-form">
          <ThemeTargetCard
            sets={sets}
            target={target}
            set={set}
            ownTheme={ownTheme}
            busy={Boolean(busy)}
            onPick={pick}
            onUseDefault={useDefault}
            onCreateOwn={() => setDraft({ ...defaults })}
          />
          <fieldset className="qt-fields" disabled={!ownTheme}>
            <AccentCard theme={theme} onUpdate={update} />
            <BackgroundCard theme={theme} uploading={busy === 'bg'} onUpload={uploadBg} onUpdate={update} />
            <MusicCard theme={theme} busy={busy} onUpload={uploadTrack} onUpdate={update} />
            <ResultsCard title={theme.results?.title ?? ''} results={results} onChange={setResults} />
          </fieldset>
        </div>
        <ThemePreviewPanel
          preview={preview}
          view={view}
          saveLabel={busy === 'save' ? 'Đang lưu…' : target === 'default' ? 'Lưu mặc định' : 'Lưu cho bộ đề này'}
          canSave={ownTheme && !busy}
          onPreview={setPreview}
          onSave={save}
        />
      </div>
    </div>
  );
}
