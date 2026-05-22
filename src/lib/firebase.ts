import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithEmailAndPassword as realSignIn, 
  signOut as realSignOut, 
  onAuthStateChanged as realOnAuthStateChanged, 
  signInWithPopup as realSignInWithPopup,
  GoogleAuthProvider as RealGoogleAuthProvider
} from 'firebase/auth';
import { 
  getFirestore, 
  collection as realCollection, 
  query as realQuery, 
  orderBy as realOrderBy, 
  onSnapshot as realOnSnapshot, 
  updateDoc as realUpdateDoc, 
  doc as realDoc, 
  deleteDoc as realDeleteDoc, 
  addDoc as realAddDoc, 
  serverTimestamp as realServerTimestamp 
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Detect if we should use local fallback (user declined or placeholder config detected)
const isLocalStorageFallback = 
  !firebaseConfig.projectId || 
  firebaseConfig.projectId === 'remixed-project-id' || 
  !firebaseConfig.apiKey || 
  firebaseConfig.apiKey.includes('remixed');

// ----------------------------------------------------
// Core Real Firebase setup
// ----------------------------------------------------
let realApp: any;
let realDb: any;
let realAuth: any;

if (!isLocalStorageFallback) {
  try {
    realApp = initializeApp(firebaseConfig);
    realDb = getFirestore(realApp, firebaseConfig.firestoreDatabaseId);
    realAuth = getAuth(realApp);
  } catch (e) {
    console.warn("Firebase initialization failed, using local storage fallback:", e);
  }
}

export const db = isLocalStorageFallback ? null : realDb;
export const auth = isLocalStorageFallback ? null : realAuth;

// Export typescript User helper type compatibility
export type User = any;

// ----------------------------------------------------
// Mock / LocalStorage Implementation
// ----------------------------------------------------

// In-memory subscribers for live reactivity matching onSnapshot
const subscribers = new Map<string, Array<() => void>>();

function notifySubscribers(collectionName: string) {
  const subs = subscribers.get(collectionName);
  if (subs) {
    subs.forEach(cb => cb());
  }
}

// Prepopulate initial sample appointments/doctors/gallery in localStorage
if (typeof window !== 'undefined' && isLocalStorageFallback) {
  if (!localStorage.getItem('shristi_appointments')) {
    localStorage.setItem('shristi_appointments', JSON.stringify([
      {
        id: 'apt-001',
        name: 'Raman Kumar',
        phone: '9031800801',
        email: 'raman@example.com',
        department: 'Cardiology',
        date: '2026-05-24',
        timeSlot: 'Morning (9AM - 1PM)',
        message: 'Regular chest discomfort and high blood pressure checkup.',
        createdAt: new Date().toISOString(),
        status: 'pending'
      },
      {
        id: 'apt-002',
        name: 'Preeti Kumari',
        phone: '9876543210',
        email: 'preeti@example.com',
        department: 'Obs & Gynae',
        date: '2026-05-25',
        timeSlot: 'Afternoon (2PM - 5PM)',
        message: 'Routine pre-natal consultation.',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
        status: 'confirmed'
      }
    ]));
  }
  if (!localStorage.getItem('shristi_gallery')) {
    localStorage.setItem('shristi_gallery', JSON.stringify([]));
  }
  if (!localStorage.getItem('shristi_doctors')) {
    localStorage.setItem('shristi_doctors', JSON.stringify([]));
  }
  if (!localStorage.getItem('shristi_auth_user')) {
    localStorage.setItem('shristi_auth_user', 'null');
  }
}

// Helpers for localStorage
function getLocalCollection(name: string): any[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem(`shristi_${name}`);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    return [];
  }
}

function setLocalCollection(name: string, data: any[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(`shristi_${name}`, JSON.stringify(data));
  notifySubscribers(name);
}

// Custom mock types mimicking Firebase objects
export class MockQuery {
  collectionName: string;
  constructor(collectionName: string) {
    this.collectionName = collectionName;
  }
}

export class MockDoc {
  collectionName: string;
  docId: string;
  constructor(collectionName: string, docId: string) {
    this.collectionName = collectionName;
    this.docId = docId;
  }
}

// Exportable wrapper methods that swap dynamically based on fallback flag:

export function collection(database: any, name: string) {
  if (!isLocalStorageFallback && database) return realCollection(database, name);
  return new MockQuery(name);
}

export function query(baseQuery: any, ...queryParams: any[]) {
  if (!isLocalStorageFallback) return realQuery(baseQuery, ...queryParams);
  return baseQuery; // Mock query matches base
}

export function orderBy(field: string, direction: 'asc' | 'desc' = 'asc') {
  if (!isLocalStorageFallback) return realOrderBy(field, direction);
  return { type: 'orderBy', field, direction };
}

export function doc(database: any, collectionName: string, id?: string) {
  if (!isLocalStorageFallback && database) return realDoc(database, collectionName, id!);
  return new MockDoc(collectionName, id || '');
}

export function serverTimestamp() {
  if (!isLocalStorageFallback) return realServerTimestamp();
  return new Date().toISOString();
}

export async function addDoc(collectionRef: any, data: any) {
  if (!isLocalStorageFallback && db) {
    return realAddDoc(collectionRef, data);
  }
  const name = collectionRef.collectionName;
  const list = getLocalCollection(name);
  const newId = name + '_' + Math.random().toString(36).substr(2, 9);
  
  const payload = {
    id: newId,
    ...data,
    createdAt: data.createdAt || new Date().toISOString()
  };
  list.unshift(payload);
  setLocalCollection(name, list);
  return { id: newId };
}

export async function updateDoc(docRef: any, data: any) {
  if (!isLocalStorageFallback && db) {
    return realUpdateDoc(docRef, data);
  }
  const name = docRef.collectionName;
  const id = docRef.docId;
  const list = getLocalCollection(name);
  const index = list.findIndex(item => item.id === id);
  if (index !== -1) {
    list[index] = { ...list[index], ...data, updatedAt: new Date().toISOString() };
    setLocalCollection(name, list);
  }
}

export async function deleteDoc(docRef: any) {
  if (!isLocalStorageFallback && db) {
    return realDeleteDoc(docRef);
  }
  const name = docRef.collectionName;
  const id = docRef.docId;
  const list = getLocalCollection(name);
  const filtered = list.filter(item => item.id !== id);
  setLocalCollection(name, filtered);
}

export function onSnapshot(
  queryRef: any, 
  onNext: (snapshot: any) => void, 
  onError?: (error: any) => void
) {
  if (!isLocalStorageFallback && db) {
    return realOnSnapshot(queryRef, onNext, onError);
  }
  
  const name = queryRef.collectionName;
  
  const trigger = () => {
    const list = getLocalCollection(name);
    const snapshot = {
      docs: list.map(item => ({
        id: item.id,
        data: () => item
      }))
    };
    onNext(snapshot);
  };
  
  // Register subscriber
  if (!subscribers.has(name)) {
    subscribers.set(name, []);
  }
  subscribers.get(name)!.push(trigger);
  
  // Initial fire
  trigger();
  
  // Return unsubscribe function
  return () => {
    const list = subscribers.get(name) || [];
    const index = list.indexOf(trigger);
    if (index !== -1) {
      list.splice(index, 1);
    }
  };
}

// Auth methods mapping / Mock implementation
export async function signInWithEmailAndPassword(authInstance: any, email: string, pass: string) {
  if (!isLocalStorageFallback && authInstance) {
    return realSignIn(authInstance, email, pass);
  }
  
  // Basic Mock Auth: Check username same as AdminPage config
  if (email.toLowerCase() === 'shristijeevanhospital@gmail.com' && pass === 'Shristi@2026') {
    const userPayload = {
      uid: 'admin-local',
      email: 'shristijeevanhospital@gmail.com',
      emailVerified: true,
      displayName: 'Hospital Admin'
    };
    localStorage.setItem('shristi_auth_user', JSON.stringify(userPayload));
    triggerAuthListeners();
    return { user: userPayload };
  } else {
    throw new Error("Invalid admin credentials. Please enter Admin / Shristi@2026");
  }
}

export async function signInWithPopup(authInstance: any, provider: any) {
  if (!isLocalStorageFallback && authInstance) {
    return realSignInWithPopup(authInstance, provider);
  }
  // Google sign in on mock mode: instantly logins as Admin for seamless user experience
  const userPayload = {
    uid: 'admin-local-google',
    email: 'shristijeevanhospital@gmail.com',
    emailVerified: true,
    displayName: 'Hospital Admin (Google)'
  };
  localStorage.setItem('shristi_auth_user', JSON.stringify(userPayload));
  triggerAuthListeners();
  return { user: userPayload };
}

export async function signOut(authInstance: any) {
  if (!isLocalStorageFallback && authInstance) {
    return realSignOut(authInstance);
  }
  localStorage.setItem('shristi_auth_user', 'null');
  triggerAuthListeners();
}

const authListeners = new Set<(user: any) => void>();

export function onAuthStateChanged(authInstance: any, callback: (user: any) => void) {
  if (!isLocalStorageFallback && authInstance) {
    return realOnAuthStateChanged(authInstance, callback);
  }
  
  authListeners.add(callback);
  
  const raw = localStorage.getItem('shristi_auth_user');
  const user = raw && raw !== 'null' ? JSON.parse(raw) : null;
  callback(user);
  
  return () => {
    authListeners.delete(callback);
  };
}

function triggerAuthListeners() {
  const raw = localStorage.getItem('shristi_auth_user');
  const user = raw && raw !== 'null' ? JSON.parse(raw) : null;
  authListeners.forEach(cb => cb(user));
}

export class GoogleAuthProvider {
  static r = 'GoogleAuthProvider';
}
