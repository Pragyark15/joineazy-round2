import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { rules } from '../../lib/validation.js';
import { Alert, Button, Field, Modal } from '../ui/index.jsx';

export default function CourseFormModal({ course, onClose, onSaved }) {
  const toast = useToast();
  const form = useForm(
    { code: course?.code || '', title: course?.title || '', description: course?.description || '' },
    { code: rules.required('Enter a course code'), title: rules.required('Enter a title') },
    async (values) => {
      if (course) await api.updateCourse(course.id, values);
      else await api.createCourse(values);
      toast.success(course ? 'Course updated' : 'Course created');
      onSaved();
    }
  );
  return (
    <Modal title={course ? 'Edit course' : 'New course'} onClose={onClose}>
      <form onSubmit={form.submit} noValidate className="space-y-4">
        <Alert>{form.formError}</Alert>
        <Field label="Course code" placeholder="CS301" {...form.field('code')} />
        <Field label="Title" placeholder="Database Systems" {...form.field('title')} />
        <Field label="Description (optional)" as="textarea" rows={3} {...form.field('description')} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={form.busy}>{course ? 'Save changes' : 'Create course'}</Button>
        </div>
      </form>
    </Modal>
  );
}
