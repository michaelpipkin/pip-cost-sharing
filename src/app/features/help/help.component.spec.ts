import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { LoadingService } from '@components/loading/loading.service';
import { AnalyticsService } from '@services/analytics.service';
import {
  HelpContentService,
  HelpSection,
} from '@services/help-content.service';
import { HelpService } from '@services/help.service';
import {
  createMockAnalyticsService,
  createMockLoadingService,
  createMockSnackBar,
} from '@testing/test-helpers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HelpComponent } from './help.component';
import { expectEnterEndsOnSave } from '@testing/default-button';

describe('HelpComponent', () => {
  let fixture: ComponentFixture<HelpComponent>;
  let component: HelpComponent;
  let el: HTMLElement;
  let mockHelpService: {
    submitIssue: ReturnType<typeof vi.fn>;
  };
  let mockHelpContentService: {
    getAllHelpSections: ReturnType<typeof vi.fn>;
  };
  let mockSnackBar: ReturnType<typeof createMockSnackBar>;
  let mockLoadingService: ReturnType<typeof createMockLoadingService>;

  const mockSections: HelpSection[] = [
    {
      id: 'groups',
      title: 'Groups',
      content: ['What is a group? A group is a set of people sharing costs.'],
    },
  ];

  beforeEach(async () => {
    mockSnackBar = createMockSnackBar();
    mockLoadingService = createMockLoadingService();
    mockHelpService = {
      submitIssue: vi.fn().mockResolvedValue({
        number: 42,
        url: 'https://github.com/michaelpipkin/pip-cost-sharing/issues/42',
      }),
    };
    mockHelpContentService = {
      getAllHelpSections: vi.fn().mockReturnValue(mockSections),
    };

    await TestBed.configureTestingModule({
      imports: [HelpComponent],
      providers: [
        { provide: HelpService, useValue: mockHelpService },
        { provide: HelpContentService, useValue: mockHelpContentService },
        { provide: LoadingService, useValue: mockLoadingService },
        { provide: MatSnackBar, useValue: mockSnackBar },
        { provide: AnalyticsService, useValue: createMockAnalyticsService() },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HelpComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function query(testId: string): HTMLElement | null {
    return el.querySelector(`[data-testid="${testId}"]`);
  }

  function setInputValue(testId: string, value: string): void {
    const input = el.querySelector(
      `[data-testid="${testId}"]`
    ) as HTMLInputElement | HTMLTextAreaElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load help sections from HelpContentService on init', () => {
    expect(mockHelpContentService.getAllHelpSections).toHaveBeenCalled();
    expect(component.helpSections).toEqual(mockSections);
  });

  describe('issueForm', () => {
    it('should disable submit button when form is empty', () => {
      expect((query('submit-issue-button') as HTMLButtonElement).disabled).toBe(
        true
      );
    });

    it('should enable submit button when title and body are filled', async () => {
      setInputValue('issue-title-input', 'Test Issue');
      setInputValue('issue-body-input', 'Issue body text');
      await fixture.whenStable();
      fixture.detectChanges();
      expect((query('submit-issue-button') as HTMLButtonElement).disabled).toBe(
        false
      );
    });

    it('should disable submit button when title is missing', async () => {
      setInputValue('issue-body-input', 'Body text');
      await fixture.whenStable();
      fixture.detectChanges();
      expect((query('submit-issue-button') as HTMLButtonElement).disabled).toBe(
        true
      );
    });

    it('should disable submit button when body is missing', async () => {
      setInputValue('issue-title-input', 'Title');
      await fixture.whenStable();
      fixture.detectChanges();
      expect((query('submit-issue-button') as HTMLButtonElement).disabled).toBe(
        true
      );
    });

    // a@b passed Angular's built-in email validator; the app now requires one
    // address with a dotted domain (utilities/email-validation.ts).
    it.each(['not-an-email', 'a@b', 'user@example.com,other@example.com'])(
      'should show email error for %s',
      async (email) => {
        setInputValue('issue-email-input', email);
        await fixture.whenStable();
        fixture.detectChanges();
        expect(query('issue-email-error-0')?.textContent).toContain(
          'Invalid email address'
        );
      }
    );

    it('should not show email error for valid format', async () => {
      setInputValue('issue-email-input', 'user@example.com');
      await fixture.whenStable();
      fixture.detectChanges();
      expect(query('issue-email-error-0')).toBeNull();
    });

    // The server refuses a longer title (functions/src/submit-issue.ts).
    it('should show an error and disable submit for a 201-character title', async () => {
      setInputValue('issue-title-input', 'x'.repeat(201));
      setInputValue('issue-body-input', 'Issue body text');
      await fixture.whenStable();
      fixture.detectChanges();
      expect(query('issue-title-error-0')?.textContent).toContain(
        'Maximum 200 characters'
      );
      expect((query('submit-issue-button') as HTMLButtonElement).disabled).toBe(
        true
      );
    });

    it('should accept a 200-character title', async () => {
      setInputValue('issue-title-input', 'x'.repeat(200));
      setInputValue('issue-body-input', 'Issue body text');
      await fixture.whenStable();
      fixture.detectChanges();
      expect(query('issue-title-error-0')).toBeNull();
      expect((query('submit-issue-button') as HTMLButtonElement).disabled).toBe(
        false
      );
    });
  });

  describe('clearForm', () => {
    it('should reset form values to empty', async () => {
      setInputValue('issue-title-input', 'Title');
      setInputValue('issue-body-input', 'Body');
      await fixture.whenStable();
      component.clearForm();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(
        (el.querySelector('[data-testid="issue-title-input"]') as HTMLInputElement).value
      ).toBe('');
      expect(
        (el.querySelector('[data-testid="issue-body-input"]') as HTMLTextAreaElement).value
      ).toBe('');
    });

    it('should not show required errors on the now-blank fields after clearing a touched form', async () => {
      setInputValue('issue-title-input', 'Title');
      setInputValue('issue-body-input', 'Body');
      await fixture.whenStable();
      component.clearForm();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(query('issue-title-error-0')).toBeNull();
      expect(query('issue-body-error-0')).toBeNull();
    });

    it('should enable clear button when form has content and disable after clearing', async () => {
      expect((query('clear-issue-button') as HTMLButtonElement).disabled).toBe(
        true
      );
      setInputValue('issue-title-input', 'Title');
      await fixture.whenStable();
      fixture.detectChanges();
      expect((query('clear-issue-button') as HTMLButtonElement).disabled).toBe(
        false
      );
      component.clearForm();
      await fixture.whenStable();
      fixture.detectChanges();
      expect((query('clear-issue-button') as HTMLButtonElement).disabled).toBe(
        true
      );
    });
  });

  describe('onSubmit', () => {
    beforeEach(async () => {
      setInputValue('issue-title-input', 'Test Issue');
      setInputValue('issue-body-input', 'Issue body text');
      await fixture.whenStable();
    });

    it('should submit the title, body and an empty email', async () => {
      await component.onSubmit();
      expect(mockHelpService.submitIssue).toHaveBeenCalledWith(
        'Test Issue',
        'Issue body text',
        ''
      );
    });

    it('should pass the email separately, leaving the body as typed', async () => {
      setInputValue('issue-email-input', 'user@example.com');
      await fixture.whenStable();
      await component.onSubmit();
      expect(mockHelpService.submitIssue).toHaveBeenCalledWith(
        'Test Issue',
        'Issue body text',
        'user@example.com'
      );
    });

    it('should clear form on success', async () => {
      await component.onSubmit();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(
        (el.querySelector('[data-testid="issue-title-input"]') as HTMLInputElement).value
      ).toBe('');
    });

    it('should not show required errors after a successful submission clears the form', async () => {
      await component.onSubmit();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(query('issue-title-error-0')).toBeNull();
      expect(query('issue-body-error-0')).toBeNull();
    });

    it('should show success snackbar on success', async () => {
      await component.onSubmit();
      expect(mockSnackBar.openFromComponent).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ data: { message: 'Issue submitted. Thank you!' } })
      );
    });

    it('should show a generic error snackbar on failure', async () => {
      mockHelpService.submitIssue.mockRejectedValue(new Error('API error'));
      await component.onSubmit();
      expect(mockSnackBar.openFromComponent).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ data: { message: 'Error creating issue' } })
      );
    });

    it('should keep the form contents when the submission fails', async () => {
      mockHelpService.submitIssue.mockRejectedValue(new Error('API error'));
      await component.onSubmit();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(
        (el.querySelector('[data-testid="issue-title-input"]') as HTMLInputElement).value
      ).toBe('Test Issue');
    });

    it("should show the server's message when the daily limit is reached", async () => {
      const limitReached =
        'Too many reports have been submitted today. Please try again tomorrow.';
      // The Functions SDK appends the HTTP status to a server refusal.
      mockHelpService.submitIssue.mockRejectedValue(
        Object.assign(new Error(`${limitReached} [429]`), {
          code: 'functions/resource-exhausted',
        })
      );
      await component.onSubmit();
      expect(mockSnackBar.openFromComponent).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ data: { message: limitReached } })
      );
    });

    it('should show the generic error for any other resource-exhausted failure', async () => {
      mockHelpService.submitIssue.mockRejectedValue(
        Object.assign(new Error('resource-exhausted [429]'), {
          code: 'functions/resource-exhausted',
        })
      );
      await component.onSubmit();
      expect(mockSnackBar.openFromComponent).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ data: { message: 'Error creating issue' } })
      );
    });

    it('should call loadingOn and loadingOff', async () => {
      await component.onSubmit();
      expect(mockLoadingService.loadingOn).toHaveBeenCalled();
      expect(mockLoadingService.loadingOff).toHaveBeenCalled();
    });
  });

  it("should end the form's Enter order on Save", () => {
    expectEnterEndsOnSave(fixture);
  });
});
