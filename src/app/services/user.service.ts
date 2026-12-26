import { MatSnackBar } from '@angular/material/snack-bar';
import { afterNextRender, inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { CustomSnackbarComponent } from '@components/custom-snackbar/custom-snackbar.component';
import { LoadingService } from '@components/loading/loading.service';
import { ROUTE_PATHS } from '@constants/routes.constants';
import { requiresSignIn } from '@features/auth/guards.guard';
import { Member } from '@models/member';
import { PaymentMethods } from '@models/payment-methods';
import { User } from '@models/user';
import { AnalyticsService } from '@services/analytics.service';
import { AppCheckErrorHandlerService } from '@services/app-check-error-handler.service';
import { MemberLinkService } from '@services/member-link.service';
import { CategoryStore } from '@store/category.store';
import { ExpenseStore } from '@store/expense.store';
import { GroupStore } from '@store/group.store';
import { HistoryStore } from '@store/history.store';
import { MemberStore } from '@store/member.store';
import { MemorizedStore } from '@store/memorized.store';
import { SplitStore } from '@store/split.store';
import { UserStore } from '@store/user.store';
import { isGroupMailLimitRefusal } from '@utils/callable-error.util';
import { toIsoFormat } from '@utils/date-utils';
import { isSingleEmailAddress } from '@utils/email-validation';
import { FirebaseError } from 'firebase/app';
import { User as FirebaseUser, getAuth } from 'firebase/auth';
import {
  doc,
  DocumentReference,
  DocumentSnapshot,
  FirestoreError,
  getDoc,
  getFirestore,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { appCheckTokenReady } from '../app-check';
import { GroupService } from './group.service';
import {
  GroupEmailOutcome,
  IUserService,
  PaymentRequestResult,
} from './user.service.interface';

// Total attempts (initial + retries) for the login-time Firestore sequence
// below, and the fixed delay between them - short, bounded, and only ever
// invoked for the transient error codes checked by isTransientFirestoreError.
const LOGIN_SEQUENCE_MAX_ATTEMPTS = 3;
const LOGIN_SEQUENCE_RETRY_DELAY_MS = 2000;

// How long to wait for createUserProfileOnSignUp (see
// functions/src/user-onboarding.ts) to create a brand-new user's
// Firestore doc before falling back to creating it client-side.
const SERVER_USER_PROFILE_WAIT_TIMEOUT_MS = 8000;

// Auth errors meaning the session's tokens were revoked (e.g. by an email
// change), as opposed to a real failure.
const REVOKED_SESSION_CODES = new Set([
  'auth/user-token-expired',
  'auth/user-not-found',
  'auth/user-disabled',
  'auth/invalid-user-token',
]);

// logout() writes the time to this localStorage key just before signing out.
// Signing out ends the session in every open tab of the app; a tab whose
// session ends within SIGN_OUT_MARKER_MAX_AGE_MS of that time was signed out
// in another tab, so it says so instead of "Your session has expired". The
// marker goes into the same storage Firebase signs out through, before it, so
// it is there when the other tabs hear of the sign-out; the age limit stops
// an old marker from hiding a real session loss later.
const SIGN_OUT_MARKER_KEY = 'signedOutAt';
const SIGN_OUT_MARKER_MAX_AGE_MS = 30_000;

function isRevokedSessionError(error: unknown): boolean {
  return error instanceof FirebaseError && REVOKED_SESSION_CODES.has(error.code);
}

// The most requests or member ids one group-email callable accepts
// (functions/src/group-emails.ts MAX_BATCH); must not exceed it.
const GROUP_EMAIL_BATCH = 25;

/** `items` in order, split into lists of at most GROUP_EMAIL_BATCH. */
function inBatches<T>(items: T[]): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += GROUP_EMAIL_BATCH) {
    batches.push(items.slice(i, i + GROUP_EMAIL_BATCH));
  }
  return batches;
}

/**
 * Sends `items` in batches, ONE AFTER ANOTHER, and returns each batch's
 * result in order. Each call is all-or-nothing on the server, but the
 * user's action is several calls; sending them in turn makes what went out
 * before a refusal a known prefix (in parallel, any subset could commit).
 * When a batch after the first is refused by the caller's daily group-mail
 * limit (functions/src/mail-allowance.ts), the rest are not tried and
 * `limitReached` is set; any other failure, or a refusal of the first
 * batch, is thrown.
 */
async function sendInTurn<T, R>(
  items: T[],
  send: (batch: T[]) => Promise<R>
): Promise<{ results: R[]; limitReached: boolean }> {
  const results: R[] = [];
  for (const batch of inBatches(items)) {
    try {
      results.push(await send(batch));
    } catch (error) {
      if (results.length > 0 && isGroupMailLimitRefusal(error)) {
        return { results, limitReached: true };
      }
      throw error;
    }
  }
  return { results, limitReached: false };
}

/** The sign-in address once verified, else '' (see #syncProfileEmail). */
function verifiedEmail(firebaseUser: FirebaseUser): string {
  return firebaseUser.emailVerified ? (firebaseUser.email ?? '') : '';
}

@Injectable({
  providedIn: 'root',
})
export class UserService implements IUserService {
  protected readonly fs = inject(getFirestore);
  protected readonly auth = inject(getAuth);
  protected readonly analytics = inject(AnalyticsService);
  protected readonly router = inject(Router);
  protected readonly userStore = inject(UserStore);
  protected readonly expenseStore = inject(ExpenseStore);
  protected readonly groupService = inject(GroupService);
  protected readonly groupStore = inject(GroupStore);
  protected readonly categoryStore = inject(CategoryStore);
  protected readonly memberStore = inject(MemberStore);
  protected readonly memorizedStore = inject(MemorizedStore);
  protected readonly historyStore = inject(HistoryStore);
  protected readonly splitStore = inject(SplitStore);
  protected readonly memberLinkService = inject(MemberLinkService);
  protected readonly functions = inject(getFunctions);
  protected readonly snackbar = inject(MatSnackBar);
  protected readonly loading = inject(LoadingService);
  protected readonly appCheckErrorHandler = inject(AppCheckErrorHandlerService);

  // The last change offered (uid, old and new address, lower-cased): both the
  // session start and the account-action page can record the same login
  // email change, and it must be offered once.
  #lastOfferedChange = '';

  #intentionalLogout = false;
  #handlingSessionExpiry = false;
  // Set by account-action around a confirmed email change or recovery:
  // production Firebase revokes the session then, and that sign-out is
  // expected (the page itself says to sign in with the new address), so it
  // must not be reported as "Your session has expired".
  #expectingSignOut = false;

  constructor() {
    afterNextRender(() => this.initializeAuth());
  }

  // See #expectingSignOut. Cleared when the sign-out arrives, or by the
  // caller when the session survived.
  expectSignOut(expected: boolean): void {
    this.#expectingSignOut = expected;
  }

  private handleSessionExpired(): void {
    if (this.#expectingSignOut) {
      // Clear the signed-in state quietly: no snackbar, no redirect away
      // from the page that explains what happened.
      this.groupService.logout();
      this.userStore.clearUser();
      return;
    }
    if (this.#handlingSessionExpiry) return;
    this.#handlingSessionExpiry = true;
    this.groupService.logout();
    this.userStore.clearUser();
    this.snackbar.openFromComponent(CustomSnackbarComponent, {
      data: { message: 'Your session has expired. Please sign in again.' },
    });
    this.router.navigate([ROUTE_PATHS.AUTH_LOGIN]);
  }

  #markSignOut(): void {
    try {
      localStorage.setItem(SIGN_OUT_MARKER_KEY, String(Date.now()));
    } catch {
      // No storage: the other tabs report an expired session, as before.
    }
  }

  #signedOutInAnotherTab(): boolean {
    try {
      const markedAt = Number(localStorage.getItem(SIGN_OUT_MARKER_KEY));
      const age = Date.now() - markedAt;
      return markedAt > 0 && age >= 0 && age < SIGN_OUT_MARKER_MAX_AGE_MS;
    } catch {
      return false;
    }
  }

  // The user signed out in another tab (see SIGN_OUT_MARKER_KEY). Like that
  // tab, this one ends up signed out and leaves the signed-in pages for Home
  // (not login: nobody asked to sign in); a public page, such as a guide,
  // stays open.
  #handleSignOutInAnotherTab(): void {
    this.groupService.logout();
    this.userStore.clearUser();
    this.snackbar.openFromComponent(CustomSnackbarComponent, {
      data: { message: 'You signed out in another tab.' },
    });
    if (requiresSignIn(this.router.routerState.snapshot)) {
      this.router.navigate([ROUTE_PATHS.HOME]);
    }
  }

  // 'unavailable' and 'deadline-exceeded' are Firestore's own codes for a
  // transient network condition (Firestore's docs describe 'unavailable'
  // specifically as "most likely...corrected by retrying with a backoff")
  // - a dropped signal or a WiFi/cellular handoff lasting a few seconds,
  // nothing to do with App Check. 'permission-denied' is deliberately
  // excluded: neither a rules denial nor an App Check refusal (the SDK
  // throttles for ~24h) changes on an immediate retry, so retrying would only
  // delay showing the message the user needs to see.
  private isTransientFirestoreError(error: unknown): boolean {
    return (
      error instanceof FirebaseError &&
      (error.code === 'unavailable' || error.code === 'deadline-exceeded')
    );
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // When initializeAuth() throws, GroupService.getUserGroups() never runs,
  // so nothing would otherwise clear the loading overlay or explain why
  // the app looks stuck - the user is left staring at a spinner with no
  // way out. A refusal that looks like App Check (see isLikelyAppCheckError)
  // gets the App Check help dialog; anything else gets the retry message.
  private handleInitializeAuthFailure(error: unknown): void {
    this.loading.loadingOff();
    this.appCheckErrorHandler.handle(
      error,
      'Something went wrong loading your account. Please try again.'
    );
  }

  #requireUserId(): string {
    const userId = this.auth.currentUser?.uid;
    if (!userId) {
      this.handleSessionExpired();
      throw new Error('Your session has expired. Please sign in again.');
    }
    return userId;
  }

  // Retries only the transient Firestore codes (see
  // isTransientFirestoreError) up to LOGIN_SEQUENCE_MAX_ATTEMPTS times, a
  // fixed LOGIN_SEQUENCE_RETRY_DELAY_MS apart - short and bounded, since
  // the user is waiting for the app to load. createUserIfNotExists() is
  // safe to re-run on retry: it checks for an existing doc first, so a
  // partial success on an earlier attempt (e.g. the doc got created but
  // getUserGroups() then failed) just finds that doc on the next attempt
  // instead of erroring on a duplicate create.
  private async initializeUserSession(
    firebaseUser: FirebaseUser
  ): Promise<void> {
    // Checked once per session rather than once per retry below: a
    // per-attempt check would double-count the app_check_status event and
    // repeat the "proceeding without" log on every transient-error retry.
    const tokenCheck = appCheckTokenReady().then((tokenResult) => {
      void this.analytics.logAppCheckStatus(tokenResult);
      if (!tokenResult.ready) {
        this.analytics.logError(
          'User Service',
          'initializeAuth',
          'Proceeding without confirmed App Check token',
          tokenResult.detail
            ? `${tokenResult.reason}: ${tokenResult.detail}`
            : tokenResult.reason
        );
      }
    });

    for (let attempt = 1; attempt <= LOGIN_SEQUENCE_MAX_ATTEMPTS; attempt++) {
      try {
        // Clear any group data left in the stores from a previous session
        this.groupStore.clearAllUserGroups();
        this.expenseStore.clearGroupExpenses();
        this.categoryStore.clearGroupCategories();
        this.memberStore.clearGroupMembers();
        this.memorizedStore.clearMemorizedExpenses();
        this.historyStore.clearHistory();
        this.splitStore.clearSplits();

        // No Firestore call before this: once Firestore enforces App Check, a
        // request sent before the first token exists is rejected (the
        // cold-boot race in .claude/app-check-enforcement-followup.md). It
        // comes after the store clearing above so the wait, up to
        // appCheckTokenReady()'s 10s timeout, never shows the last session's
        // data. A session without a token still tries: the read is what
        // reports the failure to the user.
        await tokenCheck;
        const existingUser = await this.getUserDetails(firebaseUser.uid);

        // Brand-new account: createUserProfileOnSignUp (Cloud Function, see
        // functions/src/user-onboarding.ts) creates the doc server-side as
        // soon as the Auth account exists, independent of whether this tab
        // stays open. Wait for it via a live listener rather than creating
        // it here ourselves - client-side creation raced tab-close/
        // backgrounding and left accounts with no profile doc (see
        // .claude/orphaned-registrations-investigation.md). Falls back to
        // client-side creation only if the trigger doesn't complete within
        // the wait (rare - function outage or a slow cold start).
        const profile =
          existingUser ??
          (await this.waitForServerCreatedUser(firebaseUser.uid)) ??
          (await this.createUserIfNotExists(firebaseUser.uid));

        // Every path stores the address the same way: from a refreshed
        // token, once verified (a profile created above starts at '').
        const email = await this.#syncProfileEmail(firebaseUser, profile.email);
        const userData =
          email === profile.email ? profile : new User({ ...profile, email });

        const user = new User({
          ...userData,
          id: firebaseUser.uid,
        });
        this.userStore.initUser(
          user,
          firebaseUser.providerData[0]?.providerId === 'google.com',
          !!firebaseUser.emailVerified
        );
        await this.groupService.getUserGroups(user);
        this.#handlingSessionExpiry = false;
        return;
      } catch (error) {
        const willRetry =
          attempt < LOGIN_SEQUENCE_MAX_ATTEMPTS &&
          this.isTransientFirestoreError(error);
        if (willRetry) {
          await this.delay(LOGIN_SEQUENCE_RETRY_DELAY_MS);
          continue;
        }
        // A confirmed email change revoked the session mid-start (the
        // account-action page expects that and explains it): nothing failed
        // that the generic error would help with.
        if (this.#expectingSignOut && isRevokedSessionError(error)) {
          this.loading.loadingOff();
          return;
        }
        this.analytics.logError(
          'User Service',
          'initializeAuth',
          'Failed to initialize user',
          error instanceof Error ? error.message : 'Unknown error'
        );
        this.handleInitializeAuthFailure(error);
        return;
      }
    }
  }

  // The profile stores the sign-in address only once it is verified (Google
  // sign-ins are): invited members are linked to accounts by the profile
  // email (users.emailLower), and firestore.rules accepts a non-empty value
  // only when it is the caller's verified ID-token address. Writes that
  // address when it differs from `profileEmail`, and returns what the
  // profile now holds.
  //
  // The address written comes from a freshly refreshed ID token, not from
  // the User object captured when the session started: on the
  // account-action page the user is reloaded onto a just-confirmed address
  // mid-load, so a captured address (or a cached token) can be stale, and
  // writing it would put the old address back (seen in e2e; the rules
  // refused it). The refresh costs a request only when the live user's
  // verified address differs from the profile.
  //
  // A profile email is never worth failing a sign-in over (final review I1):
  //  - an address that is not one valid address (a legacy Auth account, e.g.
  //    an underscore in the domain) is not written at all, since the rules
  //    (isValidEmailOrEmpty) would refuse it on every sign-in;
  //  - any other failure (a refused or failed write, a failed refresh) is
  //    logged and the session continues with the stored profile email. The
  //    next sign-in tries again.
  // Only a revoked session is rethrown: the session start can't go on, and
  // initializeUserSession handles an expected revocation (email change).
  async #syncProfileEmail(
    firebaseUser: FirebaseUser,
    profileEmail: string
  ): Promise<string> {
    const liveEmail = verifiedEmail(firebaseUser);
    if (!liveEmail || liveEmail === profileEmail) return profileEmail;

    try {
      const { claims } = await firebaseUser.getIdTokenResult(true);
      const tokenEmail =
        claims['email_verified'] === true && typeof claims['email'] === 'string'
          ? claims['email']
          : '';
      if (!tokenEmail || tokenEmail === profileEmail) return profileEmail;
      if (!isSingleEmailAddress(tokenEmail)) return profileEmail;

      const docRef = doc(this.fs, `users/${firebaseUser.uid}`);
      await setDoc(docRef, { email: tokenEmail }, { merge: true });
      this.#offerGroupEmailUpdate(firebaseUser.uid, profileEmail, tokenEmail);
      return tokenEmail;
    } catch (error) {
      if (isRevokedSessionError(error)) throw error;
      this.analytics.logError(
        'User Service',
        'syncProfileEmail',
        'Failed to store the verified email in the profile',
        error instanceof Error ? error.message : 'Unknown error'
      );
      return profileEmail;
    }
  }

  // The profile email just changed from `oldEmail` to `newEmail`: record it
  // so the app shell can offer to move the user's group member emails too
  // (they stay on the old address otherwise, unless the user finds Account >
  // Profile > Sync). A blank old address is a legacy profile being filled
  // in, not a change, and a case-only difference is the same address.
  #offerGroupEmailUpdate(uid: string, oldEmail: string, newEmail: string): void {
    if (!oldEmail || !newEmail) return;
    if (oldEmail.toLowerCase() === newEmail.toLowerCase()) return;
    const change = [uid, oldEmail, newEmail].join('|').toLowerCase();
    if (change === this.#lastOfferedChange) return;
    this.#lastOfferedChange = change;
    this.userStore.setGroupEmailPrompt({ uid, oldEmail, newEmail });
  }

  // The persistence is fixed when Auth is created (app.config.ts) and never
  // changed here: a setPersistence() call on each page load moved the
  // session between stores, which signed every other open tab out and back
  // in.
  private initializeAuth(): void {
    this.auth.onAuthStateChanged(async (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        await this.initializeUserSession(firebaseUser);
      } else {
        // Firebase transitioned to a logged-out state. Distinguish a
        // logout() in this tab, one in another tab, and an involuntary
        // session loss (revoked token, evicted persistence). A sign-out the
        // account-action page expects stays quiet (handleSessionExpired).
        if (!this.#intentionalLogout && this.userStore.isLoggedIn()) {
          if (!this.#expectingSignOut && this.#signedOutInAnotherTab()) {
            this.#handleSignOutInAnotherTab();
          } else {
            this.handleSessionExpired();
          }
        }
        this.#intentionalLogout = false;
        this.#expectingSignOut = false;
      }
    });
  }

  // Resolves as soon as createUserProfileOnSignUp's server-side write
  // lands (near-instant push via the listener, not polling), or null
  // after timeoutMs if it never does. Callers fall back to creating the
  // doc themselves on null.
  private waitForServerCreatedUser(
    userId: string,
    timeoutMs = SERVER_USER_PROFILE_WAIT_TIMEOUT_MS
  ): Promise<User | null> {
    return new Promise((resolve) => {
      const docRef = doc(this.fs, `users/${userId}`);
      let settled = false;
      let unsubscribe: () => void = () => {};
      // Declared before the onSnapshot() call below and left possibly
      // undefined - a mocked (or otherwise synchronous) onSnapshot could
      // invoke onNext before returning, calling settle() before this
      // would otherwise be assigned.
      let timer: ReturnType<typeof setTimeout> | undefined;

      const settle = (user: User | null) => {
        if (settled) return;
        settled = true;
        if (timer !== undefined) clearTimeout(timer);
        unsubscribe();
        resolve(user);
      };

      unsubscribe = onSnapshot(
        docRef,
        (snap: DocumentSnapshot<any>) => {
          if (snap.exists()) {
            settle(
              new User({
                id: snap.id,
                ...snap.data(),
                ref: docRef as DocumentReference<User>, // NOSONAR
              })
            );
          }
        },
        (error: FirestoreError) => {
          this.analytics.logSnapshotError(
            'User Service',
            'waitForServerCreatedUser',
            'Failed to listen for server-created user profile',
            error instanceof Error ? error.message : 'Unknown error'
          );
          settle(null);
        }
      );

      if (!settled) {
        timer = setTimeout(() => settle(null), timeoutMs);
      }
    });
  }

  async getUserDetails(userId: string): Promise<User | null> {
    try {
      const docRef = doc(this.fs, `users/${userId}`);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return new User({
          id: docSnap.id,
          ...docSnap.data(),
          ref: docRef as DocumentReference<User>, // NOSONAR
        });
      }
      return null;
    } catch (error) {
      this.analytics.logError(
        'User Service',
        'getUserDetails',
        'Failed to get user details',
        error instanceof Error ? error.message : 'Unknown error'
      );
      throw error;
    }
  }

  // The fallback when createUserProfileOnSignUp hasn't created the profile.
  // It never writes an address: the doc starts at '' (always accepted by
  // the rules), and the caller then stores the verified address through
  // #syncProfileEmail, which refreshes the ID token first. Writing the
  // address here under a cached token failed for a user who had verified
  // elsewhere since signing in (the token still said unverified).
  async createUserIfNotExists(userId: string): Promise<User> {
    try {
      const existingUser = await this.getUserDetails(userId);
      if (existingUser) return existingUser;

      const docRef = doc(this.fs, `users/${userId}`);
      const defaultUserData = {
        email: '',
        defaultGroupRef: null,
        receiptPolicy: false,
        emailOptOut: false,
        venmoId: '',
        paypalId: '',
        cashAppId: '',
        zelleId: '',
      };

      await setDoc(docRef, defaultUserData);
      const userDocRef = docRef as DocumentReference<User>; // NOSONAR

      // Any invited-member records for this email get linked on the
      // Groups page's own load, not here - this runs at the exact
      // cold-boot moment most likely to race App Check's first token
      // fetch (see GroupsComponent), and groupGuard/getUserGroups
      // guarantee a groupless user lands on Groups regardless.

      return new User({
        id: userId,
        ...defaultUserData,
        ref: userDocRef,
      });
    } catch (error) {
      this.analytics.logError(
        'User Service',
        'createUserIfNotExists',
        'Failed to create user',
        error instanceof Error ? error.message : 'Unknown error'
      );
      throw error;
    }
  }

  async updateUser(changes: Partial<User>): Promise<void> {
    try {
      const userId = this.#requireUserId();
      const docRef = doc(this.fs, `users/${userId}`);
      await setDoc(docRef, changes, { merge: true });
      this.userStore.updateUser(changes);
    } catch (error) {
      this.analytics.logError(
        'User Service',
        'updateUser',
        'Failed to update user',
        error instanceof Error ? error.message : 'Unknown error'
      );
      throw error;
    }
  }

  async #storedProfileEmail(
    userDocRef: DocumentReference<User>
  ): Promise<string> {
    try {
      const snap = await getDoc(userDocRef);
      return snap.exists() ? (snap.data()?.email ?? '') : '';
    } catch {
      return '';
    }
  }

  // Called once `newEmail` has just been verified (or verified and made the
  // sign-in address). The cached ID token still carries the old claims, so
  // it is refreshed first: the rules accept the profile email only when it
  // matches a verified token email, and linkInvitedMembers links by the
  // token's address.
  async updateUserEmailAndLinkMembers(newEmail: string): Promise<void> {
    const userId = this.#requireUserId();
    await this.auth.currentUser!.getIdToken(true);
    // prettier-ignore
    const userDocRef = doc( // NOSONAR
      this.fs,
      `users/${userId}`
    ) as DocumentReference<User>;

    // Update the email on the user document. An address that is not one
    // valid address (a legacy Auth account) is never stored: the rules would
    // refuse it (see #syncProfileEmail). Linking below still runs.
    if (isSingleEmailAddress(newEmail)) {
      // The address being replaced comes from the stored profile, read just
      // before the write: the in-memory store may not be filled yet when the
      // action page loads, and a missed read only skips the offer.
      const oldEmail = await this.#storedProfileEmail(userDocRef);
      await setDoc(userDocRef, { email: newEmail }, { merge: true });
      this.userStore.updateUser({ email: newEmail });
      this.#offerGroupEmailUpdate(userId, oldEmail, newEmail);
    }

    // Link any unlinked member records with the verified address
    const membersLinked = await this.memberLinkService.linkInvitedMembers();
    if (membersLinked !== null) {
      this.analytics.logEvent('email_verified_members_linked', {
        email: newEmail,
        membersLinked,
      });
    }
  }

  // The account-action page verified this session's address. A session that
  // started unverified skipped group loading (getUserGroups returns early for
  // it), so nothing would load the groups until the next sign-in: start it
  // now. A session still starting has not stored its user yet; it reads the
  // reloaded emailVerified when it does, and loads the groups itself.
  async confirmEmailVerified(): Promise<void> {
    const wasValidUser = this.userStore.isValidUser();
    this.userStore.setIsEmailConfirmed(true);
    const user = this.userStore.user();
    if (!wasValidUser && user) await this.groupService.getUserGroups(user);
  }

  // The payee's handles come from a callable that checks the caller is an
  // active member of the group: a client can read only its own users doc.
  // Failures are not logged here: the caller treats the daily-limit refusal
  // as an outcome and logs any other failure itself.
  async getPaymentMethods(
    memberRef: DocumentReference<Member>
  ): Promise<PaymentMethods> {
    const fn = httpsCallable<
      { groupId: string; memberId: string },
      PaymentMethods
    >(this.functions, 'getMemberPaymentMethods');
    const { data } = await fn({
      groupId: memberRef.parent.parent!.id,
      memberId: memberRef.id,
    });
    return data;
  }

  // Group emails are built and addressed server-side (functions/src/
  // group-emails.ts): the client sends only member ids and amounts, and the
  // server mails each recipient's linked account at its verified profile
  // address. The server takes at most GROUP_EMAIL_BATCH requests or member
  // ids per call, so longer lists go out as several calls.

  async #callSendPaymentRequests(
    groupId: string,
    requests: {
      owedByMemberRef: DocumentReference<Member>;
      owedToMemberRef: DocumentReference<Member>;
      amount: number;
    }[]
  ): Promise<PaymentRequestResult[]> {
    const fn = httpsCallable<
      {
        groupId: string;
        requests: {
          owedByMemberId: string;
          owedToMemberId: string;
          amount: number;
        }[];
      },
      { results: PaymentRequestResult[] }
    >(this.functions, 'sendPaymentRequests');
    const { data } = await fn({
      groupId,
      requests: requests.map((r) => ({
        owedByMemberId: r.owedByMemberRef.id,
        owedToMemberId: r.owedToMemberRef.id,
        amount: r.amount,
      })),
    });
    return data.results;
  }

  async sendPaymentRequestEmail(
    groupId: string,
    owedByMemberRef: DocumentReference<Member>,
    owedToMemberRef: DocumentReference<Member>,
    amount: number
  ): Promise<PaymentRequestResult> {
    const [result] = await this.#callSendPaymentRequests(groupId, [
      { owedByMemberRef, owedToMemberRef, amount },
    ]);
    return result!;
  }

  async sendGroupPaymentRequestEmails(
    groupId: string,
    transfers: {
      owedByMemberRef: DocumentReference<Member>;
      owedToMemberRef: DocumentReference<Member>;
      amount: number;
    }[]
  ): Promise<GroupEmailOutcome & { skipped: number }> {
    const { results, limitReached } = await sendInTurn(transfers, (batch) =>
      this.#callSendPaymentRequests(groupId, batch)
    );
    const all = results.flat();
    const sent = all.filter((r) => r === 'sent').length;
    return { sent, skipped: all.length - sent, limitReached };
  }

  async sendMemberPaymentUnpayEmails(
    groupId: string,
    paidByMemberRef: DocumentReference<Member>,
    paidToMemberRef: DocumentReference<Member>,
    amount: number,
    splitCount: number
  ): Promise<void> {
    const fn = httpsCallable<
      {
        groupId: string;
        paidByMemberId: string;
        paidToMemberId: string;
        amount: number;
        splitCount: number;
      },
      { sent: number }
    >(this.functions, 'sendPaymentReversalEmails');
    await fn({
      groupId,
      paidByMemberId: paidByMemberRef.id,
      paidToMemberId: paidToMemberRef.id,
      amount,
      splitCount,
    });
  }

  async sendGroupSettleUnpayEmails(
    groupId: string,
    memberRefs: DocumentReference<Member>[],
    settleDate: Date
  ): Promise<GroupEmailOutcome> {
    if (memberRefs.length === 0) {
      return { sent: 0, limitReached: false };
    }
    const fn = httpsCallable<
      { groupId: string; memberIds: string[]; settleDate: string },
      { sent: number }
    >(this.functions, 'sendSettleReversalEmails');
    const { results, limitReached } = await sendInTurn(
      memberRefs,
      async (batch) =>
        (
          await fn({
            groupId,
            memberIds: batch.map((ref) => ref.id),
            settleDate: toIsoFormat(settleDate),
          })
        ).data.sent
    );
    return { sent: results.reduce((a, b) => a + b, 0), limitReached };
  }

  async logout(redirect: boolean = true): Promise<void> {
    this.#intentionalLogout = true;
    this.groupService.logout();
    this.#markSignOut();
    await this.auth.signOut();
    this.userStore.clearUser();
    if (redirect) {
      this.router.navigate([ROUTE_PATHS.HOME]);
    }
  }
}
