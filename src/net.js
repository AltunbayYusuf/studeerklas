// Alles wat via internet gaat: inloggen, je voortgang bewaren en zien wie er studeert.
import { firebaseConfig, emulator } from './config.js';
import { cleanLook, cleanHome } from './items.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1';
export const online = Boolean(firebaseConfig) && !globalThis.claude?.use;
export const CODE = /^[A-HJ-NP-Z2-9]{6}$/;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const domain = `@speler.${firebaseConfig?.authDomain}`;
export const NAME = /^[a-z0-9_-]{3,16}$/i;

const MESSAGES = {
  'invalid-credential': 'Deze naam of dit wachtwoord klopt niet.', 'wrong-password': 'Deze naam of dit wachtwoord klopt niet.', 'user-not-found': 'Deze naam of dit wachtwoord klopt niet.',
  'email-already-in-use': 'Deze naam is al bezet. Is het jouw account, kies dan Inloggen.',
  'weak-password': 'Kies een wachtwoord van minstens 6 tekens.', 'missing-password': 'Vul ook een wachtwoord in.',
  'too-many-requests': 'Te vaak geprobeerd. Wacht even en probeer het opnieuw.',
  'network-request-failed': 'Geen verbinding. Kijk of je internet hebt.',
  PERMISSION_DENIED: 'De database laat dit nog niet toe. De eigenaar moet de nieuwste regels in Firebase zetten.',
  'no-class': 'Er is geen klas met deze code.',
};
export const message = (error) => MESSAGES[String(error?.code ?? '').replace('auth/', '')] ?? `Dat lukte niet. Probeer het opnieuw. (${error?.code ?? error?.name ?? 'onbekend'})`;

let fire = null, offset = 0, stop = null, code = null, last = null, connected = false;
export let uid = null;
export const now = () => Date.now() + offset;

export async function connect(onChange) {
  const [app, auth, database] = await Promise.all(['app', 'auth', 'database'].map((name) => import(`${SDK}/firebase-${name}.js`)));
  const project = app.initializeApp(firebaseConfig);
  const login = auth.getAuth(project), db = database.getDatabase(project);
  if (emulator) {
    auth.connectAuthEmulator(login, 'http://127.0.0.1:9099', { disableWarnings: true });
    database.connectDatabaseEmulator(db, '127.0.0.1', 9000);
  }
  fire = { ...database, db, auth, login, at: (path) => database.ref(db, `studeer/${path}`) };
  database.onValue(database.ref(db, '.info/serverTimeOffset'), (snap) => { offset = snap.val() ?? 0; });
  database.onValue(database.ref(db, '.info/connected'), (snap) => { connected = snap.val() === true; if (connected && last) publish(last); });
  await login.authStateReady();
  uid = login.currentUser?.uid ?? null;
  onChange();
}
export async function signIn(name, password, fresh) {
  const { auth, login } = fire;
  const work = fresh ? auth.createUserWithEmailAndPassword : auth.signInWithEmailAndPassword;
  uid = (await work(login, name.toLowerCase() + domain, password)).user.uid;
}
export const accountName = () => fire?.login.currentUser?.email?.split('@')[0] ?? '';
export async function signOut() {
  stop?.();
  if (code) await fire.remove(fire.at(`people/${code}/${uid}/on`)); // je blijft in de ranglijst staan
  stop = code = last = null;
  await fire.auth.signOut(fire.login);
  uid = null;
}

// Je eigen voortgang, alleen voor jou te lezen. Op claude.ai staat die bij je Claude-account.
let shelf = null;
async function claudeShelf() {
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const id = db && await user?.id();
  return id ? db.doc(`data/users/${id}/save`) : null;
}
export async function loadSave() {
  if (online) return (await fire.get(fire.at(`saves/${uid}`))).val();
  if (!globalThis.claude?.use) return null;
  shelf = await claudeShelf();
  const snap = await shelf?.get();
  return snap?.exists ? snap.data().text : null;
}
export async function writeSave(text) {
  if (online) return uid && fire.set(fire.at(`saves/${uid}`), text);
  return shelf?.set({ text });
}

// --- Klassen ---
export async function createClass(name) {
  const made = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => LETTERS[n % 32]).join('');
  await fire.set(fire.at(`classes/${made}`), { name, owner: uid });
  return { code: made, name };
}
export async function findClass(text) {
  const found = CODE.test(text) ? (await fire.get(fire.at(`classes/${text}`))).val() : null;
  if (!found) throw Object.assign(new Error('klas'), { code: 'no-class' });
  return { code: text, name: found.name };
}
export function enter(next, record, onPeople, onCheer, onChat) {
  stop?.();
  code = next;
  publish(record);
  const people = fire.onValue(fire.at(`people/${code}`), (snap) => {
    onPeople(Object.entries(snap.val() ?? {}).map(([id, entry]) => ({ ...entry, id, look: cleanLook(parse(entry.look)), home: cleanHome(parse(entry.home)) })));
  }, (error) => console.error(error));
  // Een aanmoediging komt binnen, wordt getoond en verdwijnt.
  const cheers = fire.onChildAdded(fire.at(`cheers/${code}/${uid}`), (snap) => {
    fire.remove(snap.ref).catch((error) => console.error(error));
    if (now() - snap.val().at < 120_000) onCheer(String(snap.val().name), snap.key);
  }, (error) => console.error(error));
  const chat = fire.onValue(fire.query(fire.at(`chat/${code}/messages`), fire.limitToLast(40)), (snap) => {
    const found = [];
    snap.forEach((child) => { const { uid: from, text, at } = child.val(); found.push({ id: child.key, from, text: String(text), at }); });
    onChat(found);
  }, (error) => console.error(error));
  stop = () => { people(); cheers(); chat(); };
}
// Het bericht en het tijdstip gaan samen, zodat de database de vijf minuten kan controleren.
export function sendChat(text) {
  const id = fire.push(fire.at(`chat/${code}/messages`)).key, at = fire.serverTimestamp();
  return fire.update(fire.at(`chat/${code}`), { [`messages/${id}`]: { uid, text, at }, [`last/${uid}`]: { id, at } });
}
export const cheer = (to) => fire.set(fire.at(`cheers/${code}/${to}/${uid}`), { name: last.name, at: fire.serverTimestamp() });

const prove = (password) => { const user = fire.login.currentUser; return fire.auth.reauthenticateWithCredential(user, fire.auth.EmailAuthProvider.credential(user.email, password)); };
export async function changePassword(old, next) {
  await prove(old);
  await fire.auth.updatePassword(fire.login.currentUser, next);
}
// Wist alles wat van jou op de server staat.
export async function removeAccount(password) {
  await prove(password);
  await leave();
  await fire.remove(fire.at(`saves/${uid}`));
  await fire.auth.deleteUser(fire.login.currentUser);
  uid = null;
}
export async function leave() {
  stop?.();
  const old = code;
  stop = code = last = null;
  if (old) {
    const mine = await fire.get(fire.query(fire.at(`chat/${old}/messages`), fire.orderByChild('uid'), fire.equalTo(uid)));
    await fire.update(fire.at(`chat/${old}/messages`), Object.fromEntries(Object.keys(mine.val() ?? {}).map((id) => [id, null])));
    fire.onDisconnect(fire.at(`people/${old}/${uid}/on`)).cancel(); 
    await fire.remove(fire.at(`people/${old}/${uid}`));
  }
}
// Zet je eigen kaartje klaar voor de anderen. Valt je verbinding weg, dan ben je vanzelf niet meer in de klas.
export function publish(record) {
  last = record;
  if (!code || !uid || !connected) return;
  const path = `people/${code}/${uid}`;
  fire.onDisconnect(fire.at(`${path}/on`)).remove();
  const { look, home, ...rest } = record;
  fire.set(fire.at(path), JSON.parse(JSON.stringify({ ...rest, look: JSON.stringify(look), home: JSON.stringify(home), seen: 0 }), (key, value) => (key === 'seen' ? fire.serverTimestamp() : value))).catch((error) => console.error(error));
}
function parse(text) {
  try { return JSON.parse(text); } catch { return null; }
}
