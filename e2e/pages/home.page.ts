import { Locator, Page } from '@playwright/test';
import { BasePage } from './base.page';

export class HomePage extends BasePage {
  readonly title: Locator;
  readonly navigationToolbar: Locator;
  /** The toolbar's app title: one per breakpoint, never both at once. */
  readonly desktopAppTitle: Locator;
  readonly mobileAppTitle: Locator;
  readonly themeToggleButton: Locator;
  readonly splitPageLink: Locator;
  readonly featureTourButton: Locator;
  readonly featureTourDialog: Locator;
  readonly featureTourLastDot: Locator;
  readonly featureTourText: Locator;
  readonly featureTourHelp: Locator;
  readonly featureTourHelpLink: Locator;

  constructor(page: Page) {
    super(page);
    this.title = this.getByTestId('welcome-title');
    this.navigationToolbar = this.getByTestId('main-toolbar');
    this.desktopAppTitle = this.getByTestId('app-title-desktop');
    this.mobileAppTitle = this.getByTestId('app-title-mobile');
    this.themeToggleButton = this.getByTestId('theme-toggle-desktop');
    this.splitPageLink = this.getByTestId('split-expense-button');
    // "See what PipSplit can do" - opens the feature-tour screenshot
    // carousel dialog. Visible whether logged in or out.
    this.featureTourButton = this.getByTestId('feature-tour-button');
    this.featureTourDialog = this.page.locator('mat-dialog-container');
    this.featureTourLastDot = this.featureTourDialog
      .getByRole('group', { name: 'Feature slides' })
      .getByRole('button')
      .last();
    this.featureTourText = this.getByTestId('feature-tour-text');
    // On the last slide only: "Visit the Help page for more information..."
    this.featureTourHelp = this.getByTestId('feature-tour-help');
    this.featureTourHelpLink = this.getByTestId('feature-tour-help-link');
  }

  /**
   * Open the feature-tour dialog from the home page
   */
  async openFeatureTour() {
    await this.featureTourButton.click();
    await this.featureTourDialog.waitFor({ state: 'visible' });
  }

  /**
   * Navigate to the home page
   */
  async goto() {
    await super.goto('/');
    await this.waitForLoad();
  }

  /**
   * Toggle the theme
   */
  async toggleTheme() {
    await this.themeToggleButton.click();
  }

  /**
   * Navigate to split page
   */
  async goToSplitPage() {
    await this.splitPageLink.click();
    await this.waitForLoadingComplete();
  }

  /** Resizes the window; the toolbar re-renders for the new breakpoint. */
  async setViewport(width: number, height: number) {
    await this.page.setViewportSize({ width, height });
  }
}
