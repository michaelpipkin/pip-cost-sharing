import type { Locator } from '@playwright/test';

/**
 * The headings, paragraphs, lists and asides directly inside `container`
 * (a help page's .article column) whose left edge is not the text column's,
 * the first paragraph's or list's, each as "<data-testid or tag> at <x>, not
 * <x>". Empty when they all line up. The page's .container centres a block
 * that is narrower than the column, so a short heading or list drifts right
 * unless it spans the text column.
 */
export function textBlocksOffEdge(container: Locator): Promise<string[]> {
  return container.evaluate((el) => {
    const column = el.querySelector(':scope > :is(p, ul, ol)');
    if (!column) {
      throw new Error('textBlocksOffEdge: no paragraph or list to line up with');
    }
    const edge = column.getBoundingClientRect().left;
    return [...el.querySelectorAll(':scope > :is(h2, p, ul, ol, aside)')]
      .map((block) => ({
        name: block.getAttribute('data-testid') ?? block.tagName,
        left: block.getBoundingClientRect().left,
      }))
      .filter(({ left }) => Math.abs(left - edge) > 0.5)
      .map(
        ({ name, left }) =>
          `${name} at ${Math.round(left)}, not ${Math.round(edge)}`
      );
  });
}
