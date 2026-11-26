export type FieldErrors = Partial<Record<string, string>>;

// The parts of a Zod error we need (kept structural so the web app doesn't import zod directly).
type ValidationIssue = { path: readonly PropertyKey[]; message: string };

// First message per field, e.g. { email: "Invalid email address" }.
export function toFieldErrors(issues: readonly ValidationIssue[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return errors;
}
