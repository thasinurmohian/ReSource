
const { auth } = require('../config/firebase');

/**
 * Verify Firebase ID token and authenticate the request.
 */
async function authenticateUser(req, res, next) {
  try {
    const authorization = req.headers.authorization;

    if (
      typeof authorization !== 'string' ||
      !authorization.startsWith('Bearer ')
    ) {
      return res.status(401).json({
        error: {
          message: 'Authentication token is required.',
          code: 'AUTH_TOKEN_MISSING',
        },
      });
    }

    const idToken = authorization.slice(7).trim();

    if (!idToken) {
      return res.status(401).json({
        error: {
          message: 'Authentication token is required.',
          code: 'AUTH_TOKEN_MISSING',
        },
      });
    }

    const decodedToken = await auth.verifyIdToken(idToken);

    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email || null,
      emailVerified: Boolean(decodedToken.email_verified),
    };

    next();
  } catch (error) {
    console.error(
      'Authentication verification failed:',
      error.code || 'UNKNOWN'
    );

    return res.status(401).json({
      error: {
        message: 'Invalid or expired authentication token.',
        code: 'AUTH_TOKEN_INVALID',
      },
    });
  }
}

module.exports = authenticateUser;
