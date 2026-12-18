import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { InlineSegment, RichText } from './article.model';

interface Segment {
  kind: 'text' | 'strong' | 'code' | 'link';
  text: string;
  /** The router path of a link; empty for every other kind. */
  path: string;
}

const toSegment = (segment: InlineSegment): Segment => {
  if (typeof segment === 'string') {
    return { kind: 'text', text: segment, path: '' };
  }
  if ('strong' in segment) {
    return { kind: 'strong', text: segment.strong, path: '' };
  }
  if ('code' in segment) {
    return { kind: 'code', text: segment.code, path: '' };
  }
  return { kind: 'link', text: segment.link, path: segment.path };
};

/**
 * One run of article text, inline: plain text, bold, code and links. The
 * template is kept on one line on purpose: Angular turns template whitespace
 * into spaces, and any space it added would show in the text (a space before
 * a closing bracket, or underlined inside a link). The segments carry their
 * own spaces.
 */
@Component({
  selector: 'app-article-text',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // prettier-ignore
  template: `@for (segment of segments(); track $index) {@switch (segment.kind) {@case ('strong') {<strong [textContent]="segment.text"></strong>}@case ('code') {<code [textContent]="segment.text"></code>}@case ('link') {<a [routerLink]="segment.path" [textContent]="segment.text"></a>}@default {<ng-container>{{ segment.text }}</ng-container>}}}`,
})
export class ArticleTextComponent {
  readonly text = input.required<RichText>();

  protected readonly segments = computed((): Segment[] => {
    const text = this.text();
    return typeof text === 'string'
      ? [toSegment(text)]
      : text.map(toSegment);
  });
}
