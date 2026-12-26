import { DecimalPipe } from '@angular/common';
import {
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import {
  ApplicationConfig,
  importProvidersFrom,
  provideZonelessChangeDetection,
} from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { DateAdapter, MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import {
  MAT_DIALOG_DEFAULT_OPTIONS,
  MatDialogConfig,
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import {
  MAT_SNACK_BAR_DEFAULT_OPTIONS,
  MatSnackBarConfig,
} from '@angular/material/snack-bar';
import { provideRouter, TitleStrategy } from '@angular/router';
import { LoadingService } from '@components/loading/loading.service';
import { environment } from '@env/environment';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { PageTitleStrategyService } from '@services/page-title-strategy.service';
import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  getAuth,
  initializeAuth,
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { initAppCheck } from './app-check';
import { appRoutes } from './app.routes';
import { resolveFirebaseOptions } from './firebase-options';
import { CustomDateAdapter } from './utilities/custom-date-adapter.service';

const useEmulators = environment.useEmulators;

// Initialize Firebase app
const app = initializeApp(
  resolveFirebaseOptions(environment.emulators.projectId)
);

// This module also executes during SSR/prerender (app.config.server.ts merges
// appConfig, and angular.json uses outputMode: "static"), where neither
// `window` nor `grecaptcha` exist. App Check must register on the FirebaseApp
// before any other service issues its first request, so this has to happen
// here at module scope rather than in a DI initializer. Skipped under
// emulators: there's no App Check emulator and none of the emulated services
// verify tokens, so initializing would only fail attestation calls against
// the live App Check backend.
const isBrowser = typeof window !== 'undefined';
if (isBrowser && !useEmulators) {
  initAppCheck(app);
}

// Initialize Firebase services.
// The session is kept in localStorage, and only there. getAuth() lists
// IndexedDB first, so every page load moved the session out of localStorage
// into IndexedDB, and a later setPersistence() moved it back: every other open
// tab saw it disappear in between, was signed out ("Your session has
// expired") and straight back in. With one store there is nothing to move.
// The popup resolver is what getAuth() would add, for Google sign-in by
// popup. The server build (prerender) has no browser storage or popups, and
// its resolver is only an error placeholder, so it keeps getAuth().
const auth = isBrowser
  ? initializeAuth(app, {
      persistence: browserLocalPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    })
  : getAuth(app);
const firestore = getFirestore(app);
const storage = getStorage(app);
const functions = getFunctions(app);

// Connect to emulators if in development mode
if (useEmulators) {
  const ports = environment.emulators;
  connectAuthEmulator(auth, `http://localhost:${ports.auth}`);
  connectFirestoreEmulator(firestore, 'localhost', ports.firestore);
  connectStorageEmulator(storage, 'localhost', ports.storage);
  connectFunctionsEmulator(functions, 'localhost', ports.functions);
}

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: getAuth, useValue: auth },
    { provide: getFirestore, useValue: firestore },
    { provide: getStorage, useValue: storage },
    { provide: getFunctions, useValue: functions },
    provideZonelessChangeDetection(),
    provideHttpClient(withInterceptorsFromDi()),
    importProvidersFrom(
      FormsModule,
      ReactiveFormsModule,
      MatNativeDateModule,
      MatDatepickerModule,
      MatIconModule
    ),
    provideRouter(appRoutes),
    provideTranslateService({
      fallbackLang: 'en',
    }),
    provideTranslateHttpLoader({
      prefix: './assets/i18n/',
      suffix: '.json',
    }),
    { provide: TitleStrategy, useClass: PageTitleStrategyService },
    { provide: DateAdapter, useClass: CustomDateAdapter },
    { provide: MAT_DIALOG_DEFAULT_OPTIONS, useValue: new MatDialogConfig() },
    {
      provide: MAT_SNACK_BAR_DEFAULT_OPTIONS,
      useValue: {
        verticalPosition: 'top',
        duration: 4000,
      } as MatSnackBarConfig,
    },
    LoadingService,
    DecimalPipe,
  ],
};
