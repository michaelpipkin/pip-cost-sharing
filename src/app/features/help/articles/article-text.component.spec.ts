import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ArticleTextComponent } from './article-text.component';
import { RichText } from './article.model';

async function render(text: RichText): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(ArticleTextComponent);
  fixture.componentRef.setInput('text', text);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

// The host's textContent is compared exactly, with no trim(): Angular turns
// template whitespace into spaces, and a stray one would show up in the page
// (a space before a closing bracket, or underlined inside a link).
describe('ArticleTextComponent', () => {
  it('renders a plain string as text', async () => {
    const el = await render('Plain words.');

    expect(el.textContent).toBe('Plain words.');
    expect(el.children).toHaveLength(0);
  });

  it('renders a bold lead-in without extra spaces', async () => {
    const el = await render([
      { strong: 'Split it evenly.' },
      ' Everyone pays the same share.',
    ]);

    expect(el.querySelector('strong')?.textContent).toBe('Split it evenly.');
    expect(el.textContent).toBe(
      'Split it evenly. Everyone pays the same share.'
    );
  });

  it('renders inline code with the punctuation that follows it', async () => {
    const el = await render(['you can type ', { code: '8.32+20.80' }, '), then']);

    expect(el.querySelector('code')?.textContent).toBe('8.32+20.80');
    expect(el.textContent).toBe('you can type 8.32+20.80), then');
  });

  it('renders an inline link to an app route', async () => {
    const el = await render([
      { link: 'Quick split', path: '/split' },
      ' has the same grid',
    ]);

    const link = el.querySelector('a');
    expect(link?.textContent).toBe('Quick split');
    expect(link?.getAttribute('href')).toBe('/split');
    expect(el.textContent).toBe('Quick split has the same grid');
  });
});
