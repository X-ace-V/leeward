import { useId, type ComponentProps } from "react";

type FieldProps = ComponentProps<"input"> & {
  label: string;
  /** For screen readers, when the field only shows this in short. */
  hint?: string;
  error?: string;
};

/** The input comes before its messages, so that a message never moves it. */
export function Field({ label, hint, error, children, ...inputProps }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-control">
        <input
          {...inputProps}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={
            [error && errorId, hint && hintId].filter(Boolean).join(" ") || undefined
          }
        />
        {children}
      </div>
      {error && (
        <p id={errorId} className="error">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="visually-hidden">
          {hint}
        </p>
      )}
    </div>
  );
}
