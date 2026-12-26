import { useId, type ComponentProps } from "react";

type FieldProps = ComponentProps<"input"> & { label: string; error?: string };

export function Field({ label, error, ...inputProps }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {error && (
        <p id={errorId} className="error">
          {error}
        </p>
      )}
      <input
        {...inputProps}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
    </div>
  );
}
