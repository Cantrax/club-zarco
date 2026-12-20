// Configuración del proyecto de Firebase "Club Zarco" (club-zarco-app).
// Estos datos no son secretos: identifican el proyecto. La seguridad la dan las reglas de firestore.rules.
export const firebaseConfig = {
  apiKey: "AIzaSyC1LfW74_sFUSbg9wA43uh-Q9qyoKriAsA",
  authDomain: "club-zarco-app.firebaseapp.com",
  projectId: "club-zarco-app",
  storageBucket: "club-zarco-app.firebasestorage.app",
  messagingSenderId: "355882275332",
  appId: "1:355882275332:web:27462b3ac6ce94b7b75b51"
};

// Cuenta con permisos de administrador. Tiene que coincidir con esAdmin() en firestore.rules.
export const adminUid = "kJvLaC0dsSfgyCa27Hy0o5ID8zK2";

// Avisos rápidos: dirección del servicio de Cloudflare (servidor/cloudflare/worker.js). Vacía: los avisos salen cada 15 minutos.
export const avisosUrl = "https://avisos-zarco.clubzarco.workers.dev/";
