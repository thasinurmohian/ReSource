const fs = require('fs');
const path = require('path');
const { initializeApp, getApps, getApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const BACKEND_DIR = path.resolve(__dirname, '../..');
const DEFAULT_SERVICE_ACCOUNT_PATH = 'secrets/firebase-service-account.json';

/**
 * Resolve the Firebase service-account JSON path relative to the backend directory.
 * @returns {string} Absolute path to the credential file.
 */
function resolveServiceAccountPath() {
  const configuredPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim();
  const targetPath = configuredPath || DEFAULT_SERVICE_ACCOUNT_PATH;

  return path.isAbsolute(targetPath)
    ? targetPath
    : path.resolve(BACKEND_DIR, targetPath);
}

/**
 * Load and parse the Firebase service-account JSON file without logging its contents.
 * @param {string} serviceAccountPath - Absolute path to the service-account JSON file.
 * @returns {object} Parsed service-account credential object.
 */
function loadServiceAccount(serviceAccountPath) {
  if (!fs.existsSync(serviceAccountPath)) {
    throw new Error(
      `Firebase service-account file not found at: ${serviceAccountPath}. ` +
      'Set FIREBASE_SERVICE_ACCOUNT_PATH in backend/.env or place the file at backend/secrets/firebase-service-account.json.'
    );
  }

  try {
    const rawContent = fs.readFileSync(serviceAccountPath, 'utf8');
    return JSON.parse(rawContent);
  } catch (error) {
    throw new Error(
      `Failed to read or parse Firebase service-account JSON at: ${serviceAccountPath}`
    );
  }
}

/**
 * Initialize Firebase Admin once and reuse the existing app on subsequent imports.
 */
function initializeFirebaseApp() {
  if (getApps().length > 0) {
    return getApp();
  }

  const serviceAccountPath = resolveServiceAccountPath();
  const serviceAccount = loadServiceAccount(serviceAccountPath);

  if (
    typeof serviceAccount.project_id !== 'string' ||
    serviceAccount.project_id.trim().length === 0
  ) {
    throw new Error(
      `Firebase service-account JSON at ${serviceAccountPath} is missing a valid project_id.`
    );
  }

  return initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.project_id,
  });
}

const firebaseApp = initializeFirebaseApp();
const auth = getAuth(firebaseApp);

module.exports = {
  firebaseApp,
  auth,
};
