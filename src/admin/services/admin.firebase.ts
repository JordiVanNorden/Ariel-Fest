import {
  getApp,
  getApps,
  initializeApp,
} from "firebase/app";

import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore/lite";

import { auth } from "../../config/firebase";

const ADMIN_APP_NAME = "ariel-fest-admin";

const adminApp = getApps().some(
  (app) => app.name === ADMIN_APP_NAME
)
  ? getApp(ADMIN_APP_NAME)
  : initializeApp(
      auth.app.options,
      ADMIN_APP_NAME
    );

export const adminAuth = getAuth(adminApp);
export const adminDb = getFirestore(adminApp);