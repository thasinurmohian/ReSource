const express = require('express');
const { pool } = require('../config/db');
const authenticateUser = require('../middleware/authMiddleware');

const router = express.Router();

const ALLOWED_CATEGORIES = [
  'Bricks',
  'Cement',
  'Steel',
  'Timber',
  'Tiles',
  'Sand',
  'Aggregate',
  'Doors and windows',
  'Other',
];

const ALLOWED_CONDITIONS = [
  'New',
  'Like new',
  'Good',
  'Used',
  'Needs repair',
];

const LISTING_SELECT_SQL = `
  SELECT
    l.id,
    l.seller_id,
    l.title,
    l.description,
    l.category,
    l.quantity,
    l.unit,
    l.\`condition\`,
    l.price,
    l.is_free,
    l.address,
    l.created_at,
    l.updated_at,
    p.display_name AS seller_name
  FROM listings l
  INNER JOIN profiles p ON p.id = l.seller_id
`;

function sendError(res, statusCode, message, code) {
  return res.status(statusCode).json({
    error: {
      message,
      code,
    },
  });
}

function parsePositiveIntId(rawId) {
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) {
    return null;
  }
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function formatListingRow(row) {
  return {
    id: row.id,
    seller_id: row.seller_id,
    title: row.title,
    description: row.description,
    category: row.category,
    quantity: Number(row.quantity),
    unit: row.unit,
    condition: row.condition,
    price: Number(row.price),
    is_free: Boolean(row.is_free),
    address: row.address,
    seller_name: row.seller_name,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function isValidDecimal(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function validateTitle(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 160) return null;
  return trimmed;
}

function validateDescription(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 5000) return null;
  return trimmed;
}

function validateUnit(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 50) return null;
  return trimmed;
}

function validateAddress(value) {
  if (value === undefined) return { provided: false, value: null };
  if (value === null || value === '') return { provided: true, value: null };
  if (typeof value !== 'string') return { error: 'Address must be a string.' };
  const trimmed = value.trim();
  if (trimmed.length > 500) {
    return { error: 'Address must be at most 500 characters.' };
  }
  return { provided: true, value: trimmed || null };
}

async function getAuthenticatedProfile(firebaseUid) {
  const [rows] = await pool.execute(
    'SELECT id, role FROM profiles WHERE firebase_uid = ? LIMIT 1',
    [firebaseUid]
  );
  return rows[0] || null;
}

async function getListingById(id) {
  const [rows] = await pool.execute(
    `${LISTING_SELECT_SQL} WHERE l.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * GET /api/listings
 * Public endpoint to list materials with optional parameterized ?q= search.
 */
router.get('/', async (req, res, next) => {
  try {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    let rows;
    if (rawQuery) {
      const searchPattern = `%${rawQuery}%`;
      [rows] = await pool.execute(
        `${LISTING_SELECT_SQL}
         WHERE l.title LIKE ?
            OR l.description LIKE ?
            OR l.category LIKE ?
            OR l.address LIKE ?
         ORDER BY l.created_at DESC, l.id DESC`,
        [searchPattern, searchPattern, searchPattern, searchPattern]
      );
    } else {
      [rows] = await pool.execute(
        `${LISTING_SELECT_SQL}
         ORDER BY l.created_at DESC, l.id DESC`
      );
    }

    return res.status(200).json({ data: rows.map(formatListingRow) });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/listings/:id
 * Public endpoint to retrieve a single listing by ID.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return sendError(res, 400, 'Invalid listing ID.', 'INVALID_LISTING_ID');
    }

    const row = await getListingById(id);
    if (!row) {
      return sendError(res, 404, 'Listing not found.', 'LISTING_NOT_FOUND');
    }

    return res.status(200).json({ data: formatListingRow(row) });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/listings
 * Create a listing owned by the authenticated seller/both user.
 */
router.post('/', authenticateUser, async (req, res, next) => {
  try {
    const profile = await getAuthenticatedProfile(req.user.uid);
    if (!profile) {
      return sendError(
        res,
        403,
        'Please create your profile before publishing a listing.',
        'PROFILE_REQUIRED'
      );
    }

    if (!['seller', 'both'].includes(profile.role)) {
      return sendError(
        res,
        403,
        'Only seller or both accounts can create listings.',
        'SELLER_ROLE_REQUIRED'
      );
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};

    const title = validateTitle(body.title);
    if (!title) {
      return sendError(res, 400, 'Title is required and must be at most 160 characters.', 'INVALID_TITLE');
    }

    const description = validateDescription(body.description);
    if (!description) {
      return sendError(res, 400, 'Description is required and must be at most 5000 characters.', 'INVALID_DESCRIPTION');
    }

    if (!ALLOWED_CATEGORIES.includes(body.category)) {
      return sendError(res, 400, 'Invalid listing category.', 'INVALID_CATEGORY');
    }

    if (!ALLOWED_CONDITIONS.includes(body.condition)) {
      return sendError(res, 400, 'Invalid listing condition.', 'INVALID_CONDITION');
    }

    if (!isValidDecimal(body.quantity) || body.quantity < 0.001) {
      return sendError(res, 400, 'Quantity must be a number of at least 0.001.', 'INVALID_QUANTITY');
    }

    const unit = validateUnit(body.unit);
    if (!unit) {
      return sendError(res, 400, 'Unit is required and must be at most 50 characters.', 'INVALID_UNIT');
    }

    if (typeof body.isFree !== 'boolean') {
      return sendError(res, 400, 'isFree must be a boolean.', 'INVALID_IS_FREE');
    }

    let price;
    if (body.isFree) {
      if (body.price !== undefined && (!isValidDecimal(body.price) || body.price !== 0)) {
        return sendError(res, 400, 'Free listings must have a price of 0.', 'INVALID_FREE_PRICE');
      }
      price = 0;
    } else {
      if (!isValidDecimal(body.price) || body.price < 0) {
        return sendError(res, 400, 'Price must be a non-negative number.', 'INVALID_PRICE');
      }
      price = body.price;
    }

    const addressResult = validateAddress(body.address);
    if (addressResult.error) {
      return sendError(res, 400, addressResult.error, 'INVALID_ADDRESS');
    }

    const [result] = await pool.execute(
      `INSERT INTO listings
        (seller_id, title, description, category, quantity, unit, \`condition\`, price, is_free, address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        profile.id,
        title,
        description,
        body.category,
        body.quantity,
        unit,
        body.condition,
        price,
        body.isFree,
        addressResult.value,
      ]
    );

    const created = await getListingById(result.insertId);
    return res.status(201).json({ data: formatListingRow(created) });
  } catch (error) {
    return next(error);
  }
});

/**
 * PATCH /api/listings/:id
 * Partially update a listing owned by the authenticated user.
 */
router.patch('/:id', authenticateUser, async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return sendError(res, 400, 'Invalid listing ID.', 'INVALID_LISTING_ID');
    }

    const profile = await getAuthenticatedProfile(req.user.uid);
    if (!profile) {
      return sendError(res, 403, 'Profile not found for authenticated user.', 'PROFILE_REQUIRED');
    }

    const existing = await getListingById(id);
    if (!existing) {
      return sendError(res, 404, 'Listing not found.', 'LISTING_NOT_FOUND');
    }

    if (Number(existing.seller_id) !== Number(profile.id)) {
      return sendError(res, 403, 'You do not have permission to modify this listing.', 'FORBIDDEN');
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};

    let title = existing.title;
    if (body.title !== undefined) {
      const validated = validateTitle(body.title);
      if (!validated) {
        return sendError(res, 400, 'Title must be between 1 and 160 characters.', 'INVALID_TITLE');
      }
      title = validated;
    }

    let description = existing.description;
    if (body.description !== undefined) {
      const validated = validateDescription(body.description);
      if (!validated) {
        return sendError(res, 400, 'Description must be between 1 and 5000 characters.', 'INVALID_DESCRIPTION');
      }
      description = validated;
    }

    let category = existing.category;
    if (body.category !== undefined) {
      if (!ALLOWED_CATEGORIES.includes(body.category)) {
        return sendError(res, 400, 'Invalid listing category.', 'INVALID_CATEGORY');
      }
      category = body.category;
    }

    let condition = existing.condition;
    if (body.condition !== undefined) {
      if (!ALLOWED_CONDITIONS.includes(body.condition)) {
        return sendError(res, 400, 'Invalid listing condition.', 'INVALID_CONDITION');
      }
      condition = body.condition;
    }

    let quantity = Number(existing.quantity);
    if (body.quantity !== undefined) {
      if (!isValidDecimal(body.quantity) || body.quantity < 0.001) {
        return sendError(res, 400, 'Quantity must be a number of at least 0.001.', 'INVALID_QUANTITY');
      }
      quantity = body.quantity;
    }

    let unit = existing.unit;
    if (body.unit !== undefined) {
      const validated = validateUnit(body.unit);
      if (!validated) {
        return sendError(res, 400, 'Unit must be between 1 and 50 characters.', 'INVALID_UNIT');
      }
      unit = validated;
    }

    let isFree = Boolean(existing.is_free);
    if (body.isFree !== undefined) {
      if (typeof body.isFree !== 'boolean') {
        return sendError(res, 400, 'isFree must be a boolean.', 'INVALID_IS_FREE');
      }
      isFree = body.isFree;
    }

    let price = Number(existing.price);
    if (body.price !== undefined) {
      if (!isValidDecimal(body.price) || body.price < 0) {
        return sendError(res, 400, 'Price must be a non-negative number.', 'INVALID_PRICE');
      }
      price = body.price;
    }

    if (isFree) {
      if (body.price !== undefined && body.price !== 0) {
        return sendError(res, 400, 'Free listings must have a price of 0.', 'INVALID_FREE_PRICE');
      }
      price = 0;
    }

    let address = existing.address;
    if (body.address !== undefined) {
      const addressResult = validateAddress(body.address);
      if (addressResult.error) {
        return sendError(res, 400, addressResult.error, 'INVALID_ADDRESS');
      }
      address = addressResult.value;
    }

    await pool.execute(
      `UPDATE listings
       SET title = ?,
           description = ?,
           category = ?,
           quantity = ?,
           unit = ?,
           \`condition\` = ?,
           price = ?,
           is_free = ?,
           address = ?
       WHERE id = ? AND seller_id = ?`,
      [
        title,
        description,
        category,
        quantity,
        unit,
        condition,
        price,
        isFree,
        address,
        id,
        profile.id,
      ]
    );

    const updated = await getListingById(id);
    return res.status(200).json({ data: formatListingRow(updated) });
  } catch (error) {
    return next(error);
  }
});

/**
 * DELETE /api/listings/:id
 * Delete a listing owned by the authenticated user. Returns 204 with no body.
 */
router.delete('/:id', authenticateUser, async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return sendError(res, 400, 'Invalid listing ID.', 'INVALID_LISTING_ID');
    }

    const profile = await getAuthenticatedProfile(req.user.uid);
    if (!profile) {
      return sendError(res, 403, 'Profile not found for authenticated user.', 'PROFILE_REQUIRED');
    }

    const existing = await getListingById(id);
    if (!existing) {
      return sendError(res, 404, 'Listing not found.', 'LISTING_NOT_FOUND');
    }

    if (Number(existing.seller_id) !== Number(profile.id)) {
      return sendError(res, 403, 'You do not have permission to delete this listing.', 'FORBIDDEN');
    }

    await pool.execute(
      'DELETE FROM listings WHERE id = ? AND seller_id = ?',
      [id, profile.id]
    );

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
