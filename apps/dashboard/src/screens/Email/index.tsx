import { useEffect, useMemo, useState } from 'react';
import {
  extractTemplateFields,
  fillTemplate,
  type EmailTemplate,
  type Member,
} from '@btnsg/shared';
import { emailApi, emailTemplateApi, memberApi } from '../../api/resourceApi';
import LoadingState from '../../components/LoadingState';
import { useDialog } from '../../components/DialogProvider';
import TemplateFormModal, { type TemplateFormValues } from './components/TemplateFormModal';
import { FiSend } from 'react-icons/fi';
import { fieldLabel, EmailDemoNote, EmailFieldsCard, EmailPreviewCard, EmailRecipientsCard, EmailSuccess, EmailTemplatePicker } from './components/EmailCards';
import FormError from '../../components/FormError';
import PageHeader from '../../components/PageHeader';

/** Placeholder đặc biệt: tự thay bằng tên từng người nhận khi gửi. */
const RECIPIENT_NAME_FIELD = 'ten_nguoi_nhan';

const EmailScreen = () => {
  const { confirm } = useDialog();
  // 1. State
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<Set<string>>(new Set());

  const [isSending, setIsSending] = useState<boolean>(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState<string | null>(null);

  const [isTemplateFormOpen, setIsTemplateFormOpen] = useState<boolean>(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [isSavingTemplate, setIsSavingTemplate] = useState<boolean>(false);
  const [templateError, setTemplateError] = useState<string | null>(null);

  // 2. Derived
  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId) ?? null;

  const templateFields = useMemo(() => {
    if (!selectedTemplate) return [];
    return extractTemplateFields(selectedTemplate).filter((field) => field !== RECIPIENT_NAME_FIELD);
  }, [selectedTemplate]);

  const boardRecipients = useMemo(
    () => members.filter((m) => m.role === 'leader' && m.status === 'active'),
    [members],
  );
  const recipientsWithEmail = useMemo(() => boardRecipients.filter((m) => m.email), [boardRecipients]);
  const recipientsWithoutEmail = useMemo(() => boardRecipients.filter((m) => !m.email), [boardRecipients]);

  const previewSubject = selectedTemplate ? fillTemplate(selectedTemplate.subject, fieldValues) : '';
  const previewBody = selectedTemplate ? fillTemplate(selectedTemplate.body, fieldValues) : '';

  const selectedRecipients = recipientsWithEmail.filter((m) => selectedRecipientIds.has(m.id));

  // 3. API calls
  const fetchAll = async (): Promise<void> => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const [templateList, memberList] = await Promise.all([emailTemplateApi.getList(), memberApi.getList()]);
      setTemplates(templateList);
      setMembers(memberList);
      if (templateList.length > 0) {
        setSelectedTemplateId((current) => current || templateList[0].id);
      }
      // Mặc định chọn hết BĐH có email
      setSelectedRecipientIds(
        new Set(memberList.filter((m) => m.role === 'leader' && m.status === 'active' && m.email).map((m) => m.id)),
      );
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsLoading(false);
    }
  };

  const sendEmails = async (): Promise<void> => {
    if (!selectedTemplate) return;
    setSendError(null);
    setSendSuccess(null);

    const missingFields = templateFields.filter((field) => !fieldValues[field]?.trim());
    if (missingFields.length > 0) {
      setSendError(`Vui lòng điền: ${missingFields.map(fieldLabel).join(', ')}.`);
      return;
    }
    if (selectedRecipients.length === 0) {
      setSendError('Chọn ít nhất một người nhận trong BĐH.');
      return;
    }

    try {
      setIsSending(true);
      const result = await emailApi.sendBulk({
        subject: previewSubject,
        body: previewBody,
        recipients: selectedRecipients.map((m) => ({ name: m.name, email: m.email! })),
      });
      setSendSuccess(
        result.demo
          ? `(Chế độ demo) Đã mô phỏng gửi ${result.sent} email — cấu hình VITE_APPS_SCRIPT_URL để gửi thật.`
          : `Đã gửi ${result.sent} email cho Ban Điều Hành.`,
      );
    } catch (error) {
      setSendError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsSending(false);
    }
  };

  const submitTemplateForm = async (values: TemplateFormValues): Promise<void> => {
    if (!values.name.trim() || !values.subject.trim() || !values.body.trim()) {
      setTemplateError('Vui lòng nhập đủ tên, tiêu đề và nội dung template.');
      return;
    }
    try {
      setIsSavingTemplate(true);
      setTemplateError(null);
      if (editingTemplate) {
        await emailTemplateApi.update(editingTemplate.id, values);
      } else {
        const created = await emailTemplateApi.create(values);
        setSelectedTemplateId(created.id);
      }
      setIsTemplateFormOpen(false);
      const templateList = await emailTemplateApi.getList();
      setTemplates(templateList);
    } catch (error) {
      setTemplateError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const deleteTemplate = async (template: EmailTemplate): Promise<void> => {
    const confirmed = await confirm({
      title: 'Xóa mẫu email',
      message: `Xóa template "${template.name}"?`,
      confirmLabel: 'Xóa',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await emailTemplateApi.remove(template.id);
      const templateList = await emailTemplateApi.getList();
      setTemplates(templateList);
      if (selectedTemplateId === template.id) {
        setSelectedTemplateId(templateList[0]?.id ?? '');
        setFieldValues({});
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    }
  };

  // 4. Effects
  useEffect(() => {
    fetchAll();
  }, []);

  useEffect(() => {
    // Đổi template → reset giá trị các trường
    setFieldValues({});
    setSendError(null);
    setSendSuccess(null);
  }, [selectedTemplateId]);

  // 5. Handlers
  const toggleRecipient = (id: string) => {
    setSelectedRecipientIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllRecipients = () => {
    setSelectedRecipientIds((prev) =>
      prev.size === recipientsWithEmail.length ? new Set() : new Set(recipientsWithEmail.map((m) => m.id)),
    );
  };

  const openTemplateForm = (template: EmailTemplate | null) => {
    setEditingTemplate(template);
    setTemplateError(null);
    setIsTemplateFormOpen(true);
  };

  // 6. Render
  if (isLoading) return <LoadingState />;

  return (
    <div>
      <PageHeader
        eyebrow="Liên lạc"
        title="Gửi email Ban Điều Hành"
        subtitle="Chọn template, điền các trường — nội dung tự động điền vào template và gửi hàng loạt cho BĐH."
        actions={
          <button className="btn btn-outline" onClick={() => openTemplateForm(null)}>
            + Template mới
          </button>
        }
      />

      <FormError message={loadError} style={{ marginBottom: 14 }} />
      {!emailApi.isConfigured() && <EmailDemoNote />}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div style={column}>
          <EmailTemplatePicker
            templates={templates}
            selectedId={selectedTemplateId}
            onSelect={setSelectedTemplateId}
            onEdit={openTemplateForm}
            onDelete={deleteTemplate}
          />
          {selectedTemplate && (
            <EmailFieldsCard
              fields={templateFields}
              values={fieldValues}
              onChange={(field, value) => setFieldValues((prev) => ({ ...prev, [field]: value }))}
            />
          )}
          <EmailRecipientsCard
            withEmail={recipientsWithEmail}
            withoutEmail={recipientsWithoutEmail}
            selectedIds={selectedRecipientIds}
            onToggle={toggleRecipient}
            onToggleAll={toggleAllRecipients}
          />
        </div>

        <div style={column}>
          <EmailPreviewCard subject={previewSubject} body={previewBody} hasTemplate={Boolean(selectedTemplate)} />
          <FormError message={sendError} />
          <EmailSuccess message={sendSuccess} />
          <button className="btn btn-primary" disabled={isSending || !selectedTemplate} onClick={sendEmails} style={{ width: '100%' }}>
            {isSending ? 'Đang gửi…' : <><FiSend /> Gửi cho {selectedRecipients.length} người trong BĐH</>}
          </button>
        </div>
      </div>

      <TemplateFormModal
        isOpen={isTemplateFormOpen}
        editingTemplate={editingTemplate}
        isSaving={isSavingTemplate}
        saveError={templateError}
        onClose={() => setIsTemplateFormOpen(false)}
        onSubmit={submitTemplateForm}
      />
    </div>
  );
};

export default EmailScreen;

const column = { display: 'flex', flexDirection: 'column' as const, gap: 16 };
