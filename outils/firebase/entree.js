export { initializeApp } from 'firebase/app';
export { initializeAuth, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
export { getFirestore, collection, doc, query, where, orderBy, limit, startAfter, getDocs, runTransaction, serverTimestamp, Timestamp } from 'firebase/firestore/lite';
