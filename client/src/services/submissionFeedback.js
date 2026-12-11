export function submissionFieldErrors(error) {
  const fields = {};
  for (const { path, message } of error.details ?? []) {
    if (Array.isArray(path) && path[0] === 'body' && path.length > 1) {
      fields[path.slice(1).join('.')] ??= message;
    }
  }
  return fields;
}
