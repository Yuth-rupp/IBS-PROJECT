import DOMPurify from 'dompurify';

const SAFE_URI_REGEXP =
  /^(?:(?:https?|mailto):|#|data:image\/(?:png|jpeg|jpg|webp|gif);base64,)/i;

const NOTEBOOK_ALLOWED_TAGS = [
  'a',
  'b',
  'blockquote',
  'br',
  'caption',
  'code',
  'col',
  'colgroup',
  'dd',
  'del',
  'details',
  'div',
  'dl',
  'dt',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'i',
  'img',
  'li',
  'mark',
  'ol',
  'p',
  'pre',
  's',
  'small',
  'span',
  'strong',
  'sub',
  'summary',
  'sup',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'tr',
  'u',
  'ul',
];

const NOTEBOOK_ALLOWED_ATTR = [
  'alt',
  'class',
  'colspan',
  'href',
  'open',
  'rel',
  'rowspan',
  'scope',
  'src',
  'target',
  'title',
];

/**
 * Strict XSS sanitization using DOMPurify for any notebook HTML fragments,
 * Markdown inline HTML (e.g., <details>, alerts), and Pandas _repr_html_() tables.
 */
export function sanitizeNotebookHtml(dirtyHtml: string): string {
  if (!dirtyHtml) return '';
  return DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS: NOTEBOOK_ALLOWED_TAGS,
    ALLOWED_ATTR: NOTEBOOK_ALLOWED_ATTR,
    ALLOWED_URI_REGEXP: SAFE_URI_REGEXP,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'svg', 'math'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
  });
}

/**
 * Strip all unsafe markup from a Pandas HTML table before parsing cells or displaying.
 */
export function sanitizePandasTableHtml(dirtyHtml: string): string {
  if (!dirtyHtml) return '';
  return DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS: ['table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption'],
    ALLOWED_ATTR: ['colspan', 'rowspan', 'scope'],
  });
}

/**
 * Clean a single text fragment that might contain accidental inline HTML tags.
 */
export function stripUnsafeHtmlToText(dirty: string): string {
  if (!dirty) return '';
  return DOMPurify.sanitize(dirty, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim();
}
