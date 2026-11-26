import Icon from './Icon.jsx';
import { useToast } from '../../context/ToastContext.jsx';

// A shareable code (course enrolment or group join) with one-click copy.
export default function CopyCode({ code, label }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Copy failed. Select the code and copy it manually.');
    }
  };
  return (
    <button type="button" onClick={copy} title={`Copy ${label.toLowerCase()}`}
      className="inline-flex items-center gap-2 rounded-xl border border-dashed border-brand-200 bg-brand-50 px-3.5 py-2 text-brand-700 transition hover:border-brand-500">
      <span className="text-xs font-medium">{label}</span>
      <code data-testid="code" className="text-sm font-bold tracking-widest">{code}</code>
      <Icon name="copy" className="h-4 w-4" />
    </button>
  );
}
