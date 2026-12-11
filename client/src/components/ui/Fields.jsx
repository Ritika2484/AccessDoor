import { useId } from 'react';
import { ChevronDown } from 'lucide-react';

function Field({ label, id, hint, error, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

function describeField(id, hint, error) {
  return (
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') ||
    undefined
  );
}

export function Input({
  label,
  hint,
  error,
  id,
  multiline = false,
  trailing,
  ...props
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const Control = multiline ? 'textarea' : 'input';

  const control = (
    <Control
      id={fieldId}
      className="field-control"
      aria-invalid={error ? true : undefined}
      aria-describedby={describeField(fieldId, hint, error)}
      {...props}
    />
  );

  return (
    <Field label={label} hint={hint} error={error} id={fieldId}>
      {trailing ? (
        <div className="field-with-trailing">
          {control}
          {trailing}
        </div>
      ) : (
        control
      )}
    </Field>
  );
}

export function Select({ label, hint, error, id, children, ...props }) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <Field label={label} hint={hint} error={error} id={fieldId}>
      <div className="select-wrap">
        <select
          id={fieldId}
          className="field-control"
          aria-invalid={error ? true : undefined}
          aria-describedby={describeField(fieldId, hint, error)}
          {...props}
        >
          {children}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </div>
    </Field>
  );
}
