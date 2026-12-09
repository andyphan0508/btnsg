import { useEffect, useState } from 'react';
import type { Member, TaskItem, TaskPriority, TaskStatus } from '@btnsg/shared';
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from '@btnsg/shared';
import Modal from '../../../components/Modal';
import { FiCheck } from 'react-icons/fi';
import Field from '../../../components/Field';
import FormError from '../../../components/FormError';

export type TaskFormValues = {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  assigneeIds: string[];
};

const EMPTY_FORM: TaskFormValues = {
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
  dueDate: '',
  assigneeIds: [],
};

type TaskFormModalProps = {
  isOpen: boolean;
  editingTask: TaskItem | null;
  members: Member[];
  isSaving: boolean;
  saveError: string | null;
  onClose: () => void;
  onSubmit: (values: TaskFormValues) => void;
};

const TaskFormModal = ({ isOpen, editingTask, members, isSaving, saveError, onClose, onSubmit }: TaskFormModalProps) => {
  const [formValues, setFormValues] = useState<TaskFormValues>(EMPTY_FORM);

  useEffect(() => {
    if (!isOpen) return;
    if (!editingTask) {
      setFormValues(EMPTY_FORM);
      return;
    }
    setFormValues({
      title: editingTask.title,
      description: editingTask.description ?? '',
      status: editingTask.status,
      priority: editingTask.priority,
      dueDate: editingTask.dueDate ?? '',
      assigneeIds: editingTask.assigneeIds,
    });
  }, [isOpen, editingTask]);

  const setField = <K extends keyof TaskFormValues>(field: K, value: TaskFormValues[K]) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
  };

  const toggleAssignee = (memberId: string) => {
    setFormValues((prev) => ({
      ...prev,
      assigneeIds: prev.assigneeIds.includes(memberId)
        ? prev.assigneeIds.filter((id) => id !== memberId)
        : [...prev.assigneeIds, memberId],
    }));
  };

  const styles = createStyles();

  return (
    <Modal
      title={editingTask ? 'Cập nhật công việc' : 'Thêm công việc'}
      isOpen={isOpen}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button type="button" className="btn btn-primary" disabled={isSaving} onClick={() => onSubmit(formValues)}>
            {isSaving ? 'Đang lưu…' : 'Lưu công việc'}
          </button>
        </>
      }
    >
      <FormError message={saveError} />
      <div className="form-grid">
        <Field label="Tên công việc *" wide>
          <input className="input" value={formValues.title} onChange={(e) => setField('title', e.target.value)} />
        </Field>
        <Field label="Mô tả" wide>
          <textarea className="textarea" value={formValues.description} onChange={(e) => setField('description', e.target.value)} />
        </Field>
        <Field label="Trạng thái">
          <select className="select" value={formValues.status} onChange={(e) => setField('status', e.target.value as TaskStatus)}>
            {Object.entries(TASK_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </Field>
        <Field label="Ưu tiên">
          <select className="select" value={formValues.priority} onChange={(e) => setField('priority', e.target.value as TaskPriority)}>
            {Object.entries(TASK_PRIORITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </Field>
        <Field label="Hạn hoàn thành">
          <input type="date" className="input" value={formValues.dueDate} onChange={(e) => setField('dueDate', e.target.value)} />
        </Field>
        <Field label="Phân công cho" wide>
          <div style={styles.assigneeGrid}>
            {members.map((member) => {
              const isChecked = formValues.assigneeIds.includes(member.id);
              return (
                <label
                  key={member.id}
                  className={`check-item${isChecked ? ' done' : ''}`}
                  style={isChecked ? { ...styles.assignee, textDecoration: 'none', color: 'var(--brand-deep)' } : styles.assignee}
                >
                  <span className="check-box">{isChecked ? <FiCheck /> : null}</span>
                  <input type="checkbox" checked={isChecked} onChange={() => toggleAssignee(member.id)} style={styles.hiddenInput} />
                  {member.name}
                </label>
              );
            })}
          </div>
        </Field>
      </div>
    </Modal>
  );
};

export default TaskFormModal;

const createStyles = () => {
  return {
    assigneeGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
      gap: 4,
      maxHeight: 180,
      overflowY: 'auto' as const,
      border: '1px solid var(--line)',
      borderRadius: 10,
      padding: 8,
    },
    assignee: { fontSize: '0.84rem' },
    hiddenInput: { display: 'none' },
  };
};
