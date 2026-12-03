import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

function createAuthInstance(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const db = createFirestoreInstance();
export const auth = createAuthInstance();
auth.languageCode = 'id';

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error || '');
  const combined = `${code} ${msg}`;

  if (combined.includes('popup-closed-by-user')) {
    return 'Jendela masuk Google ditutup sebelum proses selesai.';
  }
  if (combined.includes('popup-blocked')) {
    return 'Pop-up browser diblokir. Izinkan pop-up untuk situs ini pada pengaturan browser lalu coba lagi.';
  }
  if (combined.includes('cancelled-popup-request')) {
    return 'Permintaan masuk sebelumnya dibatalkan karena ada jendela masuk baru.';
  }
  if (combined.includes('unauthorized-domain')) {
    return 'Domain aplikasi ini belum terdaftar di Authorized Domains Firebase Console > Authentication > Settings.';
  }
  if (combined.includes('operation-not-allowed')) {
    return 'Metode Email/Password belum diaktifkan di Firebase Console. Gunakan "Masuk dengan Google", atau aktifkan Email/Password di Firebase Console > Authentication > Sign-in method.';
  }
  if (
    combined.includes('invalid-credential') ||
    combined.includes('wrong-password') ||
    combined.includes('user-not-found')
  ) {
    return 'Email atau kata sandi tidak sesuai. Periksa kembali atau gunakan fitur Lupa Kata Sandi.';
  }
  if (combined.includes('invalid-email')) {
    return 'Format alamat email tidak valid.';
  }
  if (combined.includes('email-already-in-use')) {
    return 'Alamat email ini sudah terdaftar. Silakan masuk melalui tab Masuk atau gunakan Google.';
  }
  if (combined.includes('weak-password')) {
    return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter dengan kombinasi huruf dan angka.';
  }
  if (combined.includes('too-many-requests')) {
    return 'Terlalu banyak percobaan masuk. Tunggu beberapa saat sebelum mencoba lagi.';
  }
  if (combined.includes('network-request-failed')) {
    return 'Koneksi jaringan terputus. Periksa koneksi internet Anda lalu coba kembali.';
  }
  if (combined.includes('requires-recent-login')) {
    return 'Demi keamanan, silakan verifikasi ulang identitas Anda sebelum melakukan tindakan ini.';
  }
  if (combined.includes('credential-already-in-use') || combined.includes('provider-already-linked')) {
    return 'Akun Google ini sudah terhubung dengan akun lain.';
  }
  return msg || 'Terjadi kendala saat autentikasi Firebase.';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function formatReadableFirestoreError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  let inner = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      inner = parsed.error;
    }
  } catch {
    // raw message
  }
  const lower = inner.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'Akses data ditolak oleh aturan keamanan. Pastikan akun Anda sudah terverifikasi dan memiliki izin yang sesuai.';
  }
  if (lower.includes('unavailable') || lower.includes('client is offline') || lower.includes('network')) {
    return 'Koneksi ke database sedang terputus. Perubahan akan disinkronkan saat koneksi kembali stabil.';
  }
  if (lower.includes('quota exceeded')) {
    return 'Batas kuota harian Firestore telah tercapai. Silakan coba kembali esok hari.';
  }
  return inner || 'Terjadi kendala saat memproses data Firestore.';
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

void testConnection();
