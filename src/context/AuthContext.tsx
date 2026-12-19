import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  cleanString,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { FIELD_LIMITS, MAIN_ADMIN_EMAIL, PreviewLens, UserProfile, UserRole } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  authError: string | null;
  effectiveRole: UserRole;
  effectiveDepartmentId: string;
  effectiveFacultyMemberId: string;
  isMainAdmin: boolean;
  previewLens: PreviewLens | null;
  setPreviewLens: (lens: PreviewLens | null) => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [previewLens, setPreviewLens] = useState<PreviewLens | null>(null);

  useEffect(() => {
    void testConnection();
  }, []);

  async function resolveOrCreateUserProfile(user: User): Promise<UserProfile> {
    const email = (user.email || '').trim().toLowerCase();
    const isAdminEmail = email === MAIN_ADMIN_EMAIL && user.emailVerified;
    const userRef = doc(db, 'users', user.uid);

    let existingSnap;
    try {
      existingSnap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
    }

    if (existingSnap && existingSnap.exists()) {
      const data = existingSnap.data() as UserProfile;
      // Ensure main admin email always reflects admin role in local session
      if (isAdminEmail && data.role !== 'admin') {
        try {
          await updateDoc(userRef, {
            role: 'admin',
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
        }
        return { ...data, role: 'admin' };
      }
      return data;
    }

    // Check if this email was pre-registered by Main Admin in facultyMembers
    let matchedMemberId = '';
    let matchedDeptId = '';
    let matchedRole: UserRole = isAdminEmail ? 'admin' : 'faculty';
    let matchedDesignation = isAdminEmail ? 'Main Administrator' : 'Faculty Member';
    let matchedEmployeeId = isAdminEmail ? 'ADMIN-001' : '';

    if (!isAdminEmail && email) {
      try {
        const mq = query(
          collection(db, 'facultyMembers'),
          where('email', '==', email),
          limit(1)
        );
        const mSnap = await getDocs(mq);
        if (!mSnap.empty) {
          const mDoc = mSnap.docs[0];
          const mData = mDoc.data();
          matchedMemberId = mDoc.id;
          matchedDeptId = mData.departmentId || '';
          matchedRole = mData.role === 'dept_head' ? 'dept_head' : 'faculty';
          matchedDesignation = mData.designation || 'Faculty Member';
          matchedEmployeeId = mData.employeeId || '';

          // Link UID on the facultyMember record
          if (!mData.linkedUid) {
            try {
              await updateDoc(doc(db, 'facultyMembers', mDoc.id), {
                linkedUid: user.uid,
                updatedAt: serverTimestamp(),
              });
            } catch {
              // Non-fatal if rule denies
            }
          }
        }
      } catch {
        // User may not yet have matching record
      }
    }

    const newProfile: Record<string, unknown> = {
      uid: user.uid,
      email,
      displayName: cleanString(user.displayName || email.split('@')[0] || 'User', FIELD_LIMITS.name),
      role: matchedRole,
      departmentId: matchedDeptId,
      facultyMemberId: matchedMemberId,
      designation: cleanString(matchedDesignation, FIELD_LIMITS.designation),
      employeeId: cleanString(matchedEmployeeId, FIELD_LIMITS.employeeId),
      photoURL: cleanString(user.photoURL || '', 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, newProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
    }

    return {
      uid: user.uid,
      email,
      displayName: String(newProfile.displayName),
      role: matchedRole,
      departmentId: matchedDeptId,
      facultyMemberId: matchedMemberId,
      designation: String(newProfile.designation),
      employeeId: String(newProfile.employeeId),
      photoURL: String(newProfile.photoURL),
    };
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (user) {
        try {
          const prof = await resolveOrCreateUserProfile(user);
          setProfile(prof);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Could not load your account profile.');
          setProfile(null);
        }
      } else {
        setProfile(null);
        setPreviewLens(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  async function signInWithGoogle() {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in was cancelled or blocked.';
      setAuthError(msg);
    }
  }

  async function signOut() {
    setPreviewLens(null);
    await firebaseSignOut(auth);
  }

  async function refreshProfile() {
    if (!firebaseUser) return;
    const prof = await resolveOrCreateUserProfile(firebaseUser);
    setProfile(prof);
  }

  const isMainAdmin = profile?.role === 'admin' || (firebaseUser?.email?.toLowerCase() === MAIN_ADMIN_EMAIL && Boolean(firebaseUser?.emailVerified));
  const activeLens = isMainAdmin ? previewLens : null;
  const effectiveRole: UserRole = activeLens?.role || profile?.role || 'faculty';
  const effectiveDepartmentId = activeLens ? activeLens.departmentId : (profile?.departmentId || '');
  const effectiveFacultyMemberId = activeLens ? activeLens.facultyMemberId : (profile?.facultyMemberId || profile?.uid || '');

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        authError,
        effectiveRole,
        effectiveDepartmentId,
        effectiveFacultyMemberId,
        isMainAdmin,
        previewLens: activeLens,
        setPreviewLens,
        signInWithGoogle,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
