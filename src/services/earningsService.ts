import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  count,
  deleteDoc,
  doc,
  getAggregateFromServer,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  sum,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  fromScaledUnits,
  isValidDateString,
  MAX_AMOUNT_IQD,
  toScaledUnits,
} from '../lib/money';
import { EarningRecord } from '../types/earnings';

const EARNINGS_QUERY_LIMIT = 1000;

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  return Date.now();
}

export async function ensureUserWorkspace(user: User): Promise<void> {
  if (!user.emailVerified) {
    throw new Error('يجب التحقق من البريد الإلكتروني قبل إنشاء مساحة العمل.');
  }
  const userPath = `users/${user.uid}`;
  const profilePath = `users/${user.uid}/private/profile`;

  try {
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  try {
    const profileRef = doc(db, 'users', user.uid, 'private', 'profile');
    const profileSnap = await getDoc(profileRef);
    const email = (user.email ?? '').trim().slice(0, 254);
    const displayName = (user.displayName ?? '').trim().slice(0, 120);

    if (!email || email.length < 3) {
      return;
    }

    if (!profileSnap.exists()) {
      await setDoc(profileRef, {
        ownerId: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = profileSnap.data();
      if (existing.email !== email || (existing.displayName ?? '') !== displayName) {
        await updateDoc(profileRef, {
          email,
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export function subscribeToEarnings(
  uid: string,
  onData: (records: EarningRecord[], reachedLimit: boolean) => void,
  onSyncError?: (error: unknown) => void
): Unsubscribe {
  const path = `users/${uid}/earnings`;
  const earningsQuery = query(
    collection(db, 'users', uid, 'earnings'),
    where('ownerId', '==', uid),
    limit(EARNINGS_QUERY_LIMIT)
  );

  return onSnapshot(
    earningsQuery,
    (snapshot) => {
      const records: EarningRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const rawAmount = typeof data.amount === 'number' ? data.amount : 0;
        const safeAmount = fromScaledUnits(toScaledUnits(rawAmount));
        return {
          id: docSnap.id,
          ownerId: typeof data.ownerId === 'string' ? data.ownerId : uid,
          amount: safeAmount,
          date: typeof data.date === 'string' ? data.date : '',
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });

      records.sort((a, b) => {
        if (a.date !== b.date) {
          return b.date.localeCompare(a.date);
        }
        return b.createdAtMs - a.createdAtMs;
      });

      onData(records, snapshot.size >= EARNINGS_QUERY_LIMIT);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (formattedError) {
        if (onSyncError) {
          onSyncError(formattedError);
        }
      }
    }
  );
}

export async function fetchAggregateTotals(
  uid: string
): Promise<{ grandTotal: number; totalCount: number } | null> {
  const path = `users/${uid}/earnings`;
  try {
    const aggQuery = query(
      collection(db, 'users', uid, 'earnings'),
      where('ownerId', '==', uid)
    );
    const aggSnap = await getAggregateFromServer(aggQuery, {
      totalAmount: sum('amount'),
      totalCount: count(),
    });
    const data = aggSnap.data();
    return {
      grandTotal: fromScaledUnits(toScaledUnits(Number(data.totalAmount ?? 0))),
      totalCount: Number(data.totalCount ?? 0),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function validateEarningPayload(amount: number, date: string): { amount: number; date: string } {
  const safeAmount = fromScaledUnits(toScaledUnits(amount));
  if (!Number.isFinite(safeAmount) || safeAmount <= 0 || safeAmount > MAX_AMOUNT_IQD) {
    throw new Error('قيمة المبلغ غير صالحة. يجب أن تكون أكبر من صفر.');
  }
  if (!isValidDateString(date)) {
    throw new Error('صيغة التاريخ غير صالحة.');
  }
  return { amount: safeAmount, date };
}

export async function addEarning(uid: string, amount: number, date: string): Promise<string> {
  const validated = validateEarningPayload(amount, date);
  const path = `users/${uid}/earnings`;

  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'earnings'), {
      ownerId: uid,
      amount: validated.amount,
      date: validated.date,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEarning(
  uid: string,
  earningId: string,
  amount: number,
  date: string
): Promise<void> {
  const validated = validateEarningPayload(amount, date);
  const path = `users/${uid}/earnings/${earningId}`;

  try {
    await updateDoc(doc(db, 'users', uid, 'earnings', earningId), {
      amount: validated.amount,
      date: validated.date,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEarning(uid: string, earningId: string): Promise<void> {
  const path = `users/${uid}/earnings/${earningId}`;

  try {
    await deleteDoc(doc(db, 'users', uid, 'earnings', earningId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
