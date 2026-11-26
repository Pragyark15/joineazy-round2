import { useState } from 'react';
import { validate } from '../lib/validation.js';

// Form state with validate-on-blur, validate-on-submit and server field errors.
export function useForm(initial, schema, onSubmit) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const setValue = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => ({ ...e, [name]: '' }));
  };

  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e) => setValue(name, e.target.value),
    onBlur: () => {
      const message = schema[name]?.(values[name] ?? '');
      if (message && values[name]) setErrors((x) => ({ ...x, [name]: message }));
    },
  });

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const found = validate(values, schema);
    setErrors(found);
    if (Object.keys(found).length) {
      e.target.querySelector(`[name="${Object.keys(found)[0]}"]`)?.focus();
      return;
    }
    setBusy(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setErrors(err.fields || {});
      setFormError(err.message);
      setBusy(false);
      return;
    }
    setBusy(false);
  };

  return { values, setValue, setValues, field, submit, busy, formError };
}
