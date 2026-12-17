import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatRadioModule } from '@angular/material/radio';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmDialogComponent } from '@components/confirm-dialog/confirm-dialog.component';
import { CustomSnackbarComponent } from '@components/custom-snackbar/custom-snackbar.component';
import { LoadingService } from '@components/loading/loading.service';
import { Group } from '@models/group';
import { History } from '@models/history';
import { Member } from '@models/member';
import { Split, SplitDto } from '@models/split';
import { AnalyticsService } from '@services/analytics.service';
import { GuidedTourService } from '@services/guided-tour.service';
import { HistoryService } from '@services/history.service';
import { LocaleService } from '@services/locale.service';
import { SortingService } from '@services/sorting.service';
import { UserService } from '@services/user.service';
import { GroupEmailOutcome } from '@services/user.service.interface';
import { GroupCurrencyPipe } from '@shared/pipes/group-currency.pipe';
import { CategoryStore } from '@store/category.store';
import { GroupStore } from '@store/group.store';
import { HistoryStore } from '@store/history.store';
import { MemberStore } from '@store/member.store';
import { isGroupMailLimitRefusal } from '@utils/callable-error.util';
import { parseDate } from '@utils/date-utils';
import { DocumentReference, getDoc } from 'firebase/firestore';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  Signal,
} from '@angular/core';
import {
  HelpDialogComponent,
  HelpDialogData,
} from '@features/help/help-dialog/help-dialog.component';
import { buildHistoryDetailTourSteps } from './history-detail.tour';

/**
 * The unpay snackbar. Over the daily group-mail limit it says how many were
 * emailed before it (a later batch refused) or that no one was.
 */
function unpaidMessage(
  what: 'Payment' | 'Group settle',
  notices: GroupEmailOutcome
): string {
  if (!notices.limitReached) return `${what} marked as unpaid`;
  const { sent } = notices;
  return sent === 0
    ? `${what} marked as unpaid. No one was emailed: that would go over today's limit for group emails.`
    : `${what} marked as unpaid. Sent ${sent} ${sent === 1 ? 'email' : 'emails'}; the rest would go over today's limit for group emails.`;
}

@Component({
  selector: 'app-history-detail',
  templateUrl: './history-detail.component.html',
  styleUrl: './history-detail.component.scss',
  imports: [
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatRadioModule,
    MatSortModule,
    MatTableModule,
    MatTooltipModule,
    GroupCurrencyPipe,
    DatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryDetailComponent {
  protected readonly route = inject(ActivatedRoute);
  protected readonly router = inject(Router);
  protected readonly groupStore = inject(GroupStore);
  protected readonly memberStore = inject(MemberStore);
  protected readonly historyStore = inject(HistoryStore);
  protected readonly categoryStore = inject(CategoryStore);
  protected readonly historyService = inject(HistoryService);
  protected readonly loading = inject(LoadingService);
  protected readonly sorter = inject(SortingService);
  protected readonly dialog = inject(MatDialog);
  protected readonly snackbar = inject(MatSnackBar);
  protected readonly analytics = inject(AnalyticsService);
  protected readonly localeService = inject(LocaleService);
  protected readonly userService = inject(UserService);
  protected readonly guidedTour = inject(GuidedTourService);

  currentGroup: Signal<Group | null> = this.groupStore.currentGroup;
  currentMember: Signal<Member | null> = this.memberStore.currentMember;

  history = signal<History | null>(null);
  paidSplits = signal<Split[]>([]);

  sortField = signal<string>('date');
  sortAsc = signal<boolean>(true);

  viewMode = signal<'summary' | 'details'>('details');

  sortedPaidSplits = computed(() => {
    let splits = [...this.paidSplits()];
    if (splits.length > 0) {
      splits = this.sorter.sort(
        splits,
        this.sortField(),
        this.sortAsc(),
        this.sortField() === 'category' ? 'name' : ''
      );
    }
    return splits;
  });

  isAdmin = computed(() => this.currentMember()?.groupAdmin ?? false);
  isGroupSettle = computed(() => !!this.history()?.batchId);

  batchTransfers = computed<History[]>(() => {
    const batchId = this.history()?.batchId;
    if (!batchId) return [];
    return this.historyStore
      .groupHistory()
      .filter((h) => h.batchId === batchId)
      .sort((a, b) =>
        (a.paidByMember?.displayName ?? '').localeCompare(
          b.paidByMember?.displayName ?? ''
        )
      );
  });

  categoryTotals = computed<{ category: string; amount: number }[]>(() => {
    const h = this.history();
    if (!h) return [];
    const totalsMap = new Map<string, number>();
    for (const split of this.paidSplits()) {
      const category = this.categoryStore.getCategoryByRef(split.categoryRef);
      const categoryName = category?.name ?? 'Unknown';
      const contribution =
        this.isGroupSettle() || split.owedByMemberRef.eq(h.paidByMemberRef)
          ? split.allocatedAmount
          : -split.allocatedAmount;
      totalsMap.set(
        categoryName,
        (totalsMap.get(categoryName) ?? 0) + contribution
      );
    }
    return [...totalsMap.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => a.category.localeCompare(b.category));
  });

  splitsColumnsToDisplay = computed<string[]>(() =>
    this.isAdmin() && !this.isGroupSettle()
      ? ['date', 'category', 'amount', 'unpay']
      : ['date', 'category', 'amount']
  );

  categoryColumnsToDisplay = ['category', 'amount'];

  constructor() {
    // Leaving the page mid-tour ends it (and puts back what it changed)
    inject(DestroyRef).onDestroy(() => this.guidedTour.stop('closed'));

    afterNextRender(() => {
      const historyId = this.route.snapshot.paramMap.get('id')!;
      const foundHistory = this.historyStore
        .groupHistory()
        .find((h) => h.id === historyId);
      if (!foundHistory) {
        this.router.navigate(['/analysis/history']);
        return;
      }
      this.history.set(foundHistory);
      if (foundHistory.splitsPaid && foundHistory.splitsPaid.length > 0) {
        this.loadSplits(foundHistory.splitsPaid);
      }
    });
  }

  private async loadSplits(
    splitRefs: DocumentReference<Split>[]
  ): Promise<void> {
    this.loading.loadingOn();
    try {
      const splitDocs = await Promise.all(splitRefs.map((ref) => getDoc(ref)));
      const splits = splitDocs
        .filter((doc) => doc.exists())
        .map((doc) => {
          const data = doc.data() as unknown as SplitDto;
          return new Split({
            ...data,
            id: doc.id,
            date: parseDate(data.date),
            category: this.categoryStore.getCategoryByRef(data.categoryRef),
            ref: doc.ref,
          });
        });
      this.paidSplits.set(splits);
    } catch (error) {
      this.analytics.logError(
        'History Detail Component',
        'load_splits',
        error instanceof Error ? error.message : 'Unknown error'
      );
      this.snackbar.openFromComponent(CustomSnackbarComponent, {
        data: { message: 'Failed to load split details' },
      });
    } finally {
      this.loading.loadingOff();
    }
  }

  getSplitDirectedAmount(split: Split): number {
    if (this.isGroupSettle()) return split.allocatedAmount;
    const h = this.history()!;
    return split.owedByMemberRef.eq(h.paidByMemberRef)
      ? split.allocatedAmount
      : -split.allocatedAmount;
  }

  sortHistory(e: { active: string; direction: string }): void {
    this.sortField.set(e.active);
    this.sortAsc.set(e.direction === 'asc');
  }

  goBack(): void {
    this.router.navigate(['/analysis/history']);
  }

  showHelp(): void {
    const dialogConfig: MatDialogConfig<HelpDialogData> = {
      disableClose: false,
      maxWidth: '80vw',
      data: { sectionId: 'history-detail', showTopicLink: true },
    };
    this.dialog.open(HelpDialogComponent, dialogConfig);
  }

  /**
   * Starts the guided tour. It switches between the split and category
   * views to show each, and puts the view back when it ends.
   */
  startTour(): void {
    const previousView = this.viewMode();
    this.guidedTour.start({
      id: 'history-detail',
      steps: buildHistoryDetailTourSteps({
        isGroupSettle: () => this.isGroupSettle(),
        hasBreakdown: () =>
          !this.isGroupSettle() ||
          (this.history()?.splitsPaid?.length ?? 0) > 0,
        isAdmin: () => this.isAdmin(),
        showView: (view) => this.viewMode.set(view),
      }),
      onEnd: () => this.viewMode.set(previousView),
      fullHelp: () => this.showHelp(),
    });
  }

  onRowClick(split: Split): void {
    this.router.navigate(['/expenses', split.expenseRef.id]);
  }

  onUnpayAll(): void {
    const h = this.history()!;
    const splitCount = h.splitsPaid?.length ?? 0;
    const dialogConfig: MatDialogConfig = {
      data: {
        dialogTitle: 'Confirm Unpay',
        confirmationText: `This will mark all ${splitCount} split${splitCount === 1 ? '' : 's'} in this payment as unpaid and delete this history record. All associated expenses will also be marked as unpaid. This cannot be undone.`,
        confirmButtonText: 'Unpay',
        cancelButtonText: 'Cancel',
      },
    };
    const dialogRef = this.dialog.open(ConfirmDialogComponent, dialogConfig);
    dialogRef.afterClosed().subscribe(async (confirm) => {
      if (confirm) {
        this.loading.loadingOn();
        const notices = await this.notifyUnpay(() =>
          this.notifyMemberPaymentUnpay(h)
        );
        try {
          await this.historyService.unpayHistory(h);
          this.snackbar.openFromComponent(CustomSnackbarComponent, {
            data: { message: unpaidMessage('Payment', notices) },
          });
          this.goBack();
        } catch (error) {
          if (error instanceof Error) {
            this.snackbar.openFromComponent(CustomSnackbarComponent, {
              data: { message: error.message },
            });
            this.analytics.logError(
              'History Detail Component',
              'unpay_history',
              error.message
            );
          } else {
            this.snackbar.openFromComponent(CustomSnackbarComponent, {
              data: {
                message: 'Something went wrong - could not unpay payment',
              },
            });
          }
        } finally {
          this.loading.loadingOff();
        }
      }
    });
  }

  onUnpayGroupSettle(): void {
    const h = this.history()!;
    const batchSize = h.batchSize ?? 1;
    const dialogConfig: MatDialogConfig = {
      data: {
        dialogTitle: 'Confirm Unpay Group Settle',
        confirmationText: `This will mark all splits in this group settle as unpaid and delete all ${batchSize} associated history record${batchSize === 1 ? '' : 's'}. All associated expenses will also be marked as unpaid. This cannot be undone.`,
        confirmButtonText: 'Unpay',
        cancelButtonText: 'Cancel',
      },
    };
    const dialogRef = this.dialog.open(ConfirmDialogComponent, dialogConfig);
    dialogRef.afterClosed().subscribe(async (confirm) => {
      if (confirm) {
        this.loading.loadingOn();
        const notices = await this.notifyUnpay(() =>
          this.notifyGroupSettleUnpay(h)
        );
        try {
          await this.historyService.unpayGroupSettle(
            this.currentGroup()!.id,
            h.batchId!
          );
          this.snackbar.openFromComponent(CustomSnackbarComponent, {
            data: { message: unpaidMessage('Group settle', notices) },
          });
          this.goBack();
        } catch (error) {
          if (error instanceof Error) {
            this.snackbar.openFromComponent(CustomSnackbarComponent, {
              data: { message: error.message },
            });
            this.analytics.logError(
              'History Detail Component',
              'unpay_group_settle',
              error.message
            );
          } else {
            this.snackbar.openFromComponent(CustomSnackbarComponent, {
              data: {
                message: 'Something went wrong - could not unpay group settle',
              },
            });
          }
        } finally {
          this.loading.loadingOff();
        }
      }
    });
  }

  onUnpaySplit(split: Split): void {
    const h = this.history()!;
    const isLastSplit = (h.splitsPaid?.length ?? 0) === 1;
    const dialogConfig: MatDialogConfig = {
      data: {
        dialogTitle: 'Confirm Unpay Split',
        confirmationText: isLastSplit
          ? 'This will mark this split as unpaid. Since it is the last split in this payment record, the history record will also be deleted.'
          : "This will mark this split as unpaid and remove it from this payment record. The payment's total will be updated accordingly.",
        confirmButtonText: 'Unpay',
        cancelButtonText: 'Cancel',
      },
    };
    const dialogRef = this.dialog.open(ConfirmDialogComponent, dialogConfig);
    dialogRef.afterClosed().subscribe(async (confirm) => {
      if (!confirm) return;
      this.loading.loadingOn();
      try {
        if (!split.ref) return;
        const isPositiveDirection = split.owedByMemberRef.eq(h.paidByMemberRef);
        await this.historyService.unpaySingleSplitFromHistory(
          split.ref,
          split.expenseRef,
          h,
          split.allocatedAmount,
          isPositiveDirection
        );
        this.snackbar.openFromComponent(CustomSnackbarComponent, {
          data: { message: 'Split marked as unpaid' },
        });
        if (isLastSplit) {
          this.goBack();
        } else {
          // Refresh the splits list and history record
          const updatedHistory = this.historyStore
            .groupHistory()
            .find((rec) => rec.id === h.id);
          if (updatedHistory) {
            this.history.set(updatedHistory);
            await this.loadSplits(updatedHistory.splitsPaid ?? []);
          } else {
            this.goBack();
          }
        }
      } catch (error) {
        if (error instanceof Error) {
          this.snackbar.openFromComponent(CustomSnackbarComponent, {
            data: { message: error.message },
          });
          this.analytics.logError(
            'History Detail Component',
            'unpay_split',
            error.message
          );
        } else {
          this.snackbar.openFromComponent(CustomSnackbarComponent, {
            data: { message: 'Something went wrong - could not unpay split' },
          });
        }
      } finally {
        this.loading.loadingOff();
      }
    });
  }

  /**
   * Sends the unpay notices. A failure never blocks the unpay itself; the
   * one the user is told about is the daily group-mail limit (functions/
   * src/mail-allowance.ts): refused outright (no one emailed), or after
   * earlier batches went out (the outcome `send` returns).
   */
  private async notifyUnpay(
    send: () => Promise<GroupEmailOutcome | void>
  ): Promise<GroupEmailOutcome> {
    try {
      return (await send()) ?? { sent: 0, limitReached: false };
    } catch (error) {
      return { sent: 0, limitReached: isGroupMailLimitRefusal(error) };
    }
  }

  private async notifyMemberPaymentUnpay(h: History): Promise<void> {
    await this.userService.sendMemberPaymentUnpayEmails(
      this.currentGroup()!.id,
      h.paidByMemberRef,
      h.paidToMemberRef,
      h.totalPaid,
      h.splitsPaid?.length ?? 0
    );
  }

  private async notifyGroupSettleUnpay(
    h: History
  ): Promise<GroupEmailOutcome> {
    // Only members still known to the store: the server rejects an unknown
    // member id, which would drop every other member's notice.
    const memberRefs = new Map<string, DocumentReference<Member>>();
    for (const transfer of this.batchTransfers()) {
      if (transfer.paidByMember) {
        memberRefs.set(transfer.paidByMemberRef.path, transfer.paidByMemberRef);
      }
      if (transfer.paidToMember) {
        memberRefs.set(transfer.paidToMemberRef.path, transfer.paidToMemberRef);
      }
    }
    return this.userService.sendGroupSettleUnpayEmails(
      this.currentGroup()!.id,
      [...memberRefs.values()],
      h.date
    );
  }

  async copyToClipboard(): Promise<void> {
    const summaryText = this.generateSummaryText();
    try {
      await navigator.clipboard.writeText(summaryText);
      this.snackbar.openFromComponent(CustomSnackbarComponent, {
        data: { message: 'Payment summary copied to clipboard' },
      });
    } catch (error) {
      if (error instanceof Error) {
        this.snackbar.openFromComponent(CustomSnackbarComponent, {
          data: { message: error.message },
        });
        this.analytics.logError(
          'History Detail Component',
          'copy_to_clipboard',
          error.message
        );
      } else {
        this.snackbar.openFromComponent(CustomSnackbarComponent, {
          data: { message: 'Failed to copy payment summary' },
        });
      }
    }
  }

  private generateSummaryText(): string {
    const h = this.history()!;
    const paidBy = h.paidByMember?.displayName ?? 'Unknown';
    const paidTo = h.paidToMember?.displayName ?? 'Unknown';
    const date = h.date.toLocaleDateString();
    let summaryText = `Payment Summary\n`;
    summaryText += `${paidBy} paid ${paidTo} ${this.localeService.formatCurrency(h.totalPaid)} on ${date}\n\n`;

    const totals = this.categoryTotals();
    if (totals.length > 0) {
      summaryText += `Breakdown by Category:\n`;
      let maxLineLength = 0;
      const lines: { name: string; amount: string }[] = [];
      totals.forEach((item) => {
        const formattedAmount = this.localeService.formatCurrency(item.amount);
        const lineLength = item.category.length + 2 + formattedAmount.length;
        maxLineLength = Math.max(maxLineLength, lineLength);
        lines.push({ name: item.category, amount: formattedAmount });
      });
      summaryText += `${'='.repeat(maxLineLength + 1)}\n`;
      lines.forEach((line) => {
        const spacesNeeded =
          maxLineLength - line.name.length - line.amount.length;
        const padding = ' '.repeat(spacesNeeded);
        summaryText += `${line.name}:${padding}${line.amount}\n`;
      });
    }

    return summaryText.trim();
  }
}
