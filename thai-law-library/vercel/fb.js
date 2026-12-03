/* Firebase ของเว็บไซต์คลังกฎหมาย (Firebase JS SDK แบบ modular จาก CDN ทางการของ Google)
   - ค่าตั้งค่าเป็นข้อมูลสาธารณะของหน้าเว็บ (ไม่ใช่คีย์ลับ)
   - Analytics เริ่มเฉพาะในเบราว์เซอร์ที่รองรับ (isSupported) จึงไม่มีผลกับการ build/deploy
   - สถานะการเข้าสู่ระบบด้วย Google จำไว้ในเบราว์เซอร์ (browserLocalPersistence) รีเฟรชแล้วยังอยู่ */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAnalytics, isSupported } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

export const firebaseConfig = {
  apiKey: 'AIzaSyCuWj5Smmy2cS7m7awcyOqSdx9Be4xRgbU',
  authDomain: 'thailawlibrary-df560.firebaseapp.com',
  projectId: 'thailawlibrary-df560',
  storageBucket: 'thailawlibrary-df560.firebasestorage.app',
  messagingSenderId: '508574472517',
  appId: '1:508574472517:web:0df9101e4472ded03d862c',
  measurementId: 'G-9NZKT9730Y'
};

export const app = initializeApp(firebaseConfig);
export let analytics = null;
if (typeof window !== 'undefined') {
  isSupported().then(function (ok) { if (ok) analytics = getAnalytics(app); }).catch(function () {});
}

export const auth = getAuth(app);
auth.languageCode = 'th';
export const ready = setPersistence(auth, browserLocalPersistence).catch(function () {});
export { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged };
