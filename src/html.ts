import DOMPurify from 'dompurify';

/** Sanitizes GitHub's rendered Markdown and drops the parts that the app shows itself. */
export function cleanHtml(html: string): string {
  const root = DOMPurify.sanitize(html, {
    RETURN_DOM: true,
    FORBID_TAGS: ['style', 'form', 'button', 'img', 'picture', 'video', 'audio', 'svg', 'math'],
    FORBID_ATTR: ['style', 'id', 'class', 'name'],
  });
  if (!root) return '';
  const first = root.firstElementChild;
  const opening = first?.textContent?.trim() ?? '';
  if (/^Claude (finished|encountered)/.test(opening)) {
    const rule = root.querySelector(':scope > hr');
    while (rule && root.firstChild !== rule) root.firstChild?.remove();
    (rule ?? first)?.remove();
  } else if (/^(@(claude|copilot)\s*)+$/.test(opening) || opening === 'Copilot') {
    first?.remove();
  }
  for (const link of root.querySelectorAll('a')) {
    link.target = '_blank';
    link.rel = 'noreferrer';
  }
  return root.innerHTML;
}
