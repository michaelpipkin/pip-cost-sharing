import { getFirestore } from 'firebase-admin/firestore';
import * as functionsV1 from 'firebase-functions/v1';
import { profileEmail } from './email-identity';
import { upsertVerifiedEmail } from './verified-emails';

// Creates the Firestore users/{uid} profile doc as soon as a Firebase Auth
// account exists, server-side - independent of whether the client's tab
// stays open long enough to do it itself. The client (UserService in the
// Angular app) used to create this doc on first login, but that raced
// tab-close/backgrounding and left some accounts with no profile doc (see
// .claude/orphaned-registrations-investigation.md); the client's own
// creation logic is now only a fallback for the rare case this trigger
// doesn't complete in time.
//
// v1, not v2: the v2 equivalent (onUserCreated in
// firebase-functions/v2/identity) is still in Preview as of 2026-12-23, and
// this runs on every sign-up. Mixing v1 and v2 exports from one codebase is
// fully supported by the Firebase CLI - but v1 triggers deploy as GCF Gen1,
// which doesn't support any Node runtime newer than 22. This is the only
// Gen1 function, and the reason engines.node in functions/package.json is
// pinned to 22: don't raise it until this trigger is on v2 (or removed).
//
// Google deprecates Node 22 on 2027-04-30 and decommissions it on
// 2027-10-31 (https://docs.cloud.google.com/functions/docs/runtime-support),
// so move this to v2 before then. A Gen1 function can't be upgraded to Gen2
// in place: deploy the v2 trigger under a new name, then delete this one.
// Both can run for the same sign-up in between (see the transaction below).
//
// Gen1 also runs as a different service account from the v2 functions: the
// App Engine default account (pip-cost-sharing@appspot.gserviceaccount.com),
// not the Compute default one. It needs roles/datastore.user; without it
// every run failed with "7 PERMISSION_DENIED: Missing or insufficient
// permissions." (an IAM denial - the Admin SDK skips rules) from 2026-08-25
// until 2026-10-24, hidden by the client fallback (see
// .claude/orphaned-registrations-investigation.md).
//
// The profile email is written only when the Auth address is verified
// (Google sign-ups are; email/password registrations are not yet; see
// profileEmail in email-identity.ts). Verifying writes it later
// (account-action -> UserService.updateUserEmailAndLinkMembers).
export const createUserProfileOnSignUp = functionsV1.auth
  .user()
  .onCreate(async (user) => {
    const db = getFirestore();
    const docRef = db.doc(`users/${user.uid}`);
    const defaults: Record<string, unknown> = {
      email: profileEmail(user),
      defaultGroupRef: null,
      receiptPolicy: false,
      emailOptOut: false,
      venmoId: '',
      paypalId: '',
      cashAppId: '',
      zelleId: '',
    };

    // Fills in only the fields the doc lacks, rather than create() or a
    // blind merge: stays idempotent if this ever runs more than once for the
    // same uid (a duplicate delivery, or the client's own fallback path
    // already created it first), and a late run can't reset what was written
    // since - in particular the email that verification writes, which this
    // trigger's snapshot (taken at sign-up, unverified) would otherwise
    // blank.
    try {
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        const existing = snap.data() ?? {};
        const missing = Object.fromEntries(
          Object.entries(defaults).filter(([field]) => !(field in existing))
        );
        if (Object.keys(missing).length > 0) {
          tx.set(docRef, missing, { merge: true });
        }
      });
    } catch (error) {
      console.error(`Error creating user profile for ${user.uid}:`, error);
      throw error;
    }

    // A verified address is one the account has proven, so invites under it
    // can link through the index. Best-effort: this trigger is never retried
    // (no failurePolicy), so the Groups page's linkInvitedMembers call is the
    // backstop that writes the entry again if this misses.
    if (user.emailVerified && user.email) {
      try {
        await upsertVerifiedEmail(db, user.email, user.uid, 'login');
      } catch (error) {
        console.error(
          `Error indexing the verified address for ${user.uid}:`,
          error
        );
      }
    }
  });
