import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { form, FormField, maxLength, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CustomSnackbarComponent } from '@components/custom-snackbar/custom-snackbar.component';
import { LoadingService } from '@components/loading/loading.service';
import { AnalyticsService } from '@services/analytics.service';
import {
  HelpContentService,
  HelpSection,
} from '@services/help-content.service';
import { HelpService } from '@services/help.service';
import { DefaultButtonDirective } from '@directives/default-button.directive';
import { callableError } from '@utils/callable-error.util';
import { singleEmail } from '@utils/email-validation';

interface IssueForm {
  title: string;
  body: string;
  email: string;
}

@Component({
  selector: 'app-help',
  templateUrl: './help.component.html',
  styleUrl: './help.component.scss',
  imports: [
    DefaultButtonDirective,
    FormField,
    MatExpansionModule,
    MatDialogModule,
    MatFormFieldModule,
    MatButtonModule,
    MatInputModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpComponent {
  protected readonly helpService = inject(HelpService);
  protected readonly helpContentService = inject(HelpContentService);
  protected readonly loading = inject(LoadingService);
  protected readonly snackbar = inject(MatSnackBar);
  protected readonly analytics = inject(AnalyticsService);

  readonly helpSections: HelpSection[] =
    this.helpContentService.getAllHelpSections();

  protected readonly issueModel = signal<IssueForm>({
    title: '',
    body: '',
    email: '',
  });
  protected readonly hasFormContent = computed(() => {
    const f = this.issueModel();
    return f.title !== '' || f.body !== '' || f.email !== '';
  });

  protected readonly issueForm = form(this.issueModel, (p) => {
    // The title and body limits match the server's
    // (functions/src/submit-issue.ts), which checks them again.
    required(p.title, { message: '*Required' });
    maxLength(p.title, 200, { message: 'Maximum 200 characters' });
    required(p.body, { message: '*Required' });
    maxLength(p.body, 2000, { message: 'Maximum 2000 characters' });
    singleEmail(p.email, { message: '*Invalid email address' });
  });

  clearForm(): void {
    this.issueForm().reset({ title: '', body: '', email: '' });
  }

  async onSubmit(): Promise<void> {
    this.loading.loadingOn();
    const f = this.issueForm().value();

    try {
      await this.helpService.submitIssue(f.title, f.body, f.email);
      this.clearForm();
      this.snackbar.openFromComponent(CustomSnackbarComponent, {
        data: { message: 'Issue submitted. Thank you!' },
      });
      this.analytics.logEvent('issue_created', {
        action: 'submit_issue',
      });
    } catch (error) {
      // The daily limit's message says when to try again; any other failure
      // gets the generic message.
      const { code, message } = callableError(error);
      this.snackbar.openFromComponent(CustomSnackbarComponent, {
        data: {
          message:
            code === 'functions/resource-exhausted'
              ? message
              : 'Error creating issue',
        },
      });
      this.analytics.logEvent('issue_create_failed', {
        action: 'submit_issue',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      this.loading.loadingOff();
    }
  }
}
