export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Splits a search query into whitespace tokens and requires every token
 * to match at least one of the provided document fields (case-insensitive).
 */
export function buildTokenSearchFilter(query, fields) {
  const terms = String(query || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (terms.length === 0) return null;

  if (terms.length === 1) {
    const regex = new RegExp(escapeRegex(terms[0]), 'i');
    return { $or: fields.map((field) => ({ [field]: regex })) };
  }

  return {
    $and: terms.map((term) => {
      const regex = new RegExp(escapeRegex(term), 'i');
      return { $or: fields.map((field) => ({ [field]: regex })) };
    }),
  };
}
