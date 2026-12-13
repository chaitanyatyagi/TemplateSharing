import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider} from "firebase/auth"

const firebaseConfig = {
  apiKey: "AIzaSyBTC7ymTTIcXxVqRM4ZT7sxrqHwqbiooSc",
  authDomain: "smarttemp-23c82.firebaseapp.com",
  projectId: "smarttemp-23c82",
  storageBucket: "smarttemp-23c82.firebasestorage.app",
  messagingSenderId: "191593381101",
  appId: "1:191593381101:web:729d750647fc446566a0e4",
  measurementId: "G-QGMMBDCEEF"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const googleProvider = new GoogleAuthProvider()
export const auth = getAuth(app)