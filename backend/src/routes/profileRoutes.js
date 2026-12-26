
const express = require('express');
const { pool } = require('../config/db');
const authenticateUser = require('../middleware/authMiddleware');

const router = express.Router();

// All profile routes require Firebase authentication.
router.use(authenticateUser);

/**
 * GET /api/profiles/me
 * Retrieve the authenticated user's profile.
 */
router.get('/me', async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
        id,
        display_name AS displayName,
        email,
        phone,
        avatar_url AS avatarUrl,
        role,
        created_at AS createdAt,
        updated_at AS updatedAt
       FROM profiles
       WHERE firebase_uid = ?
       LIMIT 1`,
      [req.user.uid]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        error: {
          message: 'Profile not found.',
          code: 'PROFILE_NOT_FOUND',
        },
      });
    }

    return res.status(200).json({ data: rows[0] });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/profiles/me
 * Create or update the authenticated user's profile.
 */
router.patch('/me', async (req, res, next) => {
  try {
    const {
      displayName,
      phone,
      avatarUrl,
      role,
    } = req.body;

    // Validate display name.
    if (
      typeof displayName !== 'string' ||
      displayName.trim().length < 2 ||
      displayName.trim().length > 100
    ) {
      return res.status(400).json({
        error: {
          message: 'Display name must be between 2 and 100 characters.',
          code: 'INVALID_DISPLAY_NAME',
        },
      });
    }

    // Validate role.
    if (!['buyer', 'seller', 'both'].includes(role)) {
      return res.status(400).json({
        error: {
          message: 'Role must be buyer, seller, or both.',
          code: 'INVALID_ROLE',
        },
      });
    }

    // Validate optional phone number.
    if (phone !== undefined && phone !== null && phone !== '') {
      const phoneDigits = typeof phone === 'string'
        ? phone.replace(/\D/g, '')
        : '';

      if (
        typeof phone !== 'string' ||
        !/^[+\d\s()-]{7,20}$/.test(phone) ||
        phoneDigits.length < 7 ||
        phoneDigits.length > 15
      ) {
        return res.status(400).json({
          error: {
            message: 'Please provide a valid phone number.',
            code: 'INVALID_PHONE',
          },
        });
      }
    }

    // Validate optional avatar URL.
    if (avatarUrl !== undefined && avatarUrl !== null && avatarUrl !== '') {
      let validUrl = false;

      if (typeof avatarUrl === 'string' && avatarUrl.length <= 500) {
        try {
          const parsedUrl = new URL(avatarUrl);
          validUrl = ['http:', 'https:'].includes(parsedUrl.protocol);
        } catch {
          validUrl = false;
        }
      }

      if (!validUrl) {
        return res.status(400).json({
          error: {
            message: 'Avatar URL must be a valid HTTP or HTTPS URL.',
            code: 'INVALID_AVATAR_URL',
          },
        });
      }
    }

    // Build the insert values using verified Firebase identity.
    const values = [
      req.user.uid,
      displayName.trim(),
      req.user.email,
      phone || null,
      avatarUrl || null,
      role,
    ];

    // Preserve optional fields when they are omitted from an update.
    await pool.execute(
      `INSERT INTO profiles
        (firebase_uid, display_name, email, phone, avatar_url, role)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        display_name = VALUES(display_name),
        email = VALUES(email),
        phone = IF(?, VALUES(phone), phone),
        avatar_url = IF(?, VALUES(avatar_url), avatar_url),
        role = VALUES(role)`,
      [
        ...values,
        phone !== undefined,
        avatarUrl !== undefined,
      ]
    );

    // Retrieve the updated profile.
    const [rows] = await pool.execute(
      `SELECT
        id,
        display_name AS displayName,
        email,
        phone,
        avatar_url AS avatarUrl,
        role,
        created_at AS createdAt,
        updated_at AS updatedAt
       FROM profiles
       WHERE firebase_uid = ?
       LIMIT 1`,
      [req.user.uid]
    );

    return res.status(200).json({ data: rows[0] });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
