import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import {
  HelpContentService,
  HelpSection,
} from '@services/help-content.service';
import { articlePath } from '../articles/article.model';
import { topicForSection } from '../articles/articles';

export interface HelpDialogData {
  sectionId: string;
  title?: string; // Optional override for the title
  /**
   * Show a link to this section on its help topic page. Only list and summary
   * screens pass it: following the link leaves the screen, and a form screen
   * would lose whatever was entered (there is no unsaved-changes guard).
   */
  showTopicLink?: boolean;
}

@Component({
  selector: 'app-help-dialog',
  imports: [MatIconModule, MatDialogModule, MatButtonModule, RouterLink],
  templateUrl: './help-dialog.component.html',
  styleUrl: './help-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpDialogComponent {
  protected readonly helpContentService = inject(HelpContentService);
  protected readonly data: HelpDialogData = inject(MAT_DIALOG_DATA);

  readonly helpSection: HelpSection | undefined =
    this.helpContentService.getHelpSection(this.data.sectionId);
  readonly displayTitle: string =
    this.data.title || this.helpSection?.title || 'Help';

  /** The section's help topic page, when the caller asked for the link. */
  protected readonly topicPath: string | undefined = (() => {
    if (!this.data.showTopicLink) return undefined;
    const topic = topicForSection(this.data.sectionId);
    return topic ? articlePath(topic) : undefined;
  })();
}
