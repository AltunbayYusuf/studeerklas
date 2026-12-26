// Gegevens van het Firebase-project. Staat hier null, dan werkt de app zonder vrienden, met bots.
// Deze gegevens mogen openbaar zijn: de regels in database.rules.json bepalen wie wat mag.
export const firebaseConfig = {
  apiKey: 'AIzaSyBDAxjV-yECngEcN93HA9Hcx9vTXYyeLwM',
  authDomain: 'studeerklas.firebaseapp.com',
  databaseURL: 'https://studeerklas-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'studeerklas',
  storageBucket: 'studeerklas.firebasestorage.app',
  messagingSenderId: '278736329818',
  appId: '1:278736329818:web:5e71cb54aeaf2776af4c63',
};
export const emulator = false; // alleen voor testen op je eigen computer
