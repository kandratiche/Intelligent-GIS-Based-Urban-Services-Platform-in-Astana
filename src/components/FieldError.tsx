/** The text under a field that says what to correct. */
export function FieldError({ id, errors }: { id: string; errors: Record<string, string> }) {
  if (!errors[id]) return null;
  return <p className="field-error" id={`error-${id}`} role="alert">{errors[id]}</p>;
}
