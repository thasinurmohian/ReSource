const express = require('express');
const { checkDatabaseConnection } = require('../config/db');

const router = express.Router();

/**
 * GET /api/health
 * Returns API liveness and current MySQL connection status.
 */
router.get('/', async (req, res, next) => {
  try {
    const dbConnected = await checkDatabaseConnection();

    res.status(200).json({
      status: 'ok',
      service: 'resource-backend',
      database: dbConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
