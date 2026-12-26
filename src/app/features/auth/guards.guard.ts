import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { ROUTE_PATHS } from '@constants/routes.constants';
import { environment } from '@env/environment';
import { GroupStore } from '@store/group.store';
import { RETURN_URL_PARAM } from '@utils/return-url.util';
import { Auth, getAuth, User } from 'firebase/auth';

// AdSense crawler user email - this user should bypass group requirements
const ADSENSE_CRAWLER_EMAIL = 'adsensecrawler@google.com';

// App owner email - pulled from environment for prod/emulator flexibility
export const APP_OWNER_EMAIL = environment.appOwnerEmail;

// Helper function to wait for initial auth state to be determined
// This resolves immediately once Firebase has loaded the persisted auth state
// (also used by the unguarded account-action page).
export function waitForAuthInit(auth: Auth): Promise<User | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      resolve(auth.currentUser);
    };
    // Firebase Auth's persistence layer can occasionally stall during init -
    // seen while the session was kept in IndexedDB (until December 2026, see
    // app.config.ts), when the browser tore down its IndexedDB connection
    // mid-load - leaving auth state undetermined forever. Without this bound,
    // authStateReady() never resolves, so every guard awaiting this promise
    // hangs navigation indefinitely with the loading overlay stuck on.
    // Falling back to the current (likely null) user lets navigation proceed
    // as unauthenticated instead of hanging.
    const timeoutId = setTimeout(finish, 5000);
    auth.authStateReady().then(finish);
  });
}

export const groupGuard: CanActivateFn = () => {
  const router = inject(Router);
  const groupStore = inject(GroupStore);
  const auth = inject(getAuth);

  // Allow AdSense crawler to bypass group requirement
  if (auth.currentUser?.email === ADSENSE_CRAWLER_EMAIL) {
    return true;
  }

  if (groupStore.loaded() && !groupStore.currentGroup()) {
    return router.createUrlTree([ROUTE_PATHS.ADMIN_GROUPS]);
  }
  return true;
};

// The login page, remembering the page the visitor was after so signing in
// can return them there (see safeReturnUrl). A one-time link's query string
// (e.g. a group email confirmation token) stays in the stored URL until the
// page it belongs to reads it. The bare home page is not worth remembering.
function loginTreeFor(router: Router, attemptedUrl: string) {
  const returnable = attemptedUrl !== '' && attemptedUrl !== '/';
  return router.createUrlTree([ROUTE_PATHS.AUTH_LOGIN], {
    queryParams: returnable ? { [RETURN_URL_PARAM]: attemptedUrl } : undefined,
  });
}

export const authGuard: CanActivateFn = async (_route, state) => {
  const router = inject(Router);
  const auth = inject(getAuth);

  // Wait for Firebase to determine initial auth state (handles page refresh)
  // This only waits for the first state determination, not future changes
  const user = await waitForAuthInit(auth);

  if (user) {
    const isGoogleUser = user.providerData[0]?.providerId === 'google.com';
    const isEmailConfirmed = user.emailVerified;

    if (isGoogleUser || isEmailConfirmed) {
      return true;
    } else {
      return router.createUrlTree([ROUTE_PATHS.AUTH_ACCOUNT]);
    }
  } else {
    // Don't redirect if we're on the delete account page
    // This prevents interrupting the deletion confirmation message
    if (router.url.includes('/auth/delete-account')) {
      return false;
    }
    return loginTreeFor(router, state.url);
  }
};

export const basicAuthGuard: CanActivateFn = async (_route, state) => {
  const router = inject(Router);
  const auth = inject(getAuth);

  // Wait for Firebase to determine initial auth state (handles page refresh)
  // This only waits for the first state determination, not future changes
  const user = await waitForAuthInit(auth);

  if (user) {
    return true;
  } else {
    // Don't redirect if we're on the delete account page
    // This prevents interrupting the deletion confirmation message
    if (router.url.includes('/auth/delete-account')) {
      return false;
    }
    return loginTreeFor(router, state.url);
  }
};

export const loggedInGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const auth = inject(getAuth);

  // Wait for Firebase to determine initial auth state (handles page refresh)
  // This only waits for the first state determination, not future changes
  const user = await waitForAuthInit(auth);

  if (user) {
    const isGoogleUser = user.providerData[0]?.providerId === 'google.com';
    const isEmailConfirmed = user.emailVerified;

    // Logged-out-only pages (login, register, password reset) have nothing
    // to offer an authenticated user: validated users go to expenses,
    // unvalidated users go to account.
    if (isGoogleUser || isEmailConfirmed) {
      return router.createUrlTree([ROUTE_PATHS.EXPENSES_ROOT]);
    }
    return router.createUrlTree([ROUTE_PATHS.AUTH_ACCOUNT]);
  } else {
    return true;
  }
};

export const noCrawlerGuard: CanActivateFn = () => {
  const router = inject(Router);
  const auth = inject(getAuth);

  // Block AdSense crawler from accessing add/edit routes
  if (auth.currentUser?.email === ADSENSE_CRAWLER_EMAIL) {
    return router.createUrlTree([ROUTE_PATHS.HOME]);
  }
  return true;
};

export const adminGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const auth = inject(getAuth);

  const user = await waitForAuthInit(auth);

  // Redirect by returning a UrlTree, not by calling router.navigate(): this
  // route also runs authGuard, and a navigate() here superseded authGuard's
  // redirect, so a signed-out visitor landed on Home instead of login.
  if (!user) {
    return router.createUrlTree([ROUTE_PATHS.AUTH_LOGIN]);
  }
  return user.email === APP_OWNER_EMAIL
    ? true
    : router.createUrlTree([ROUTE_PATHS.HOME]);
};

// The guards that keep a signed-out visitor off a page.
const SIGNED_IN_GUARDS: unknown[] = [authGuard, basicAuthGuard];

/**
 * Whether the page `state` shows is for signed-in users only: a route on its
 * path (the page's own or a parent's, such as /expenses) has authGuard or
 * basicAuthGuard. A tab whose user signs out elsewhere leaves only such pages.
 */
export function requiresSignIn(state: RouterStateSnapshot): boolean {
  for (
    let route: ActivatedRouteSnapshot | null = state.root;
    route;
    route = route.firstChild
  ) {
    if (
      route.routeConfig?.canActivate?.some((g) => SIGNED_IN_GUARDS.includes(g))
    ) {
      return true;
    }
  }
  return false;
}
