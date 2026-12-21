const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'resource_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  allowPublicKeyRetrieval: true,
});

/**
 * Execute a parameterized SQL query using the shared MySQL pool.
 * @param {string} sql - SQL statement with ? placeholders.
 * @param {Array} [params=[]] - Values bound safely to the placeholders.
 * @returns {Promise<Array>} Query result rows.
 */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Verify MySQL connectivity with a lightweight parameterized check.
 * @returns {Promise<boolean>} True if the database responds, false otherwise.
 */
async function checkDatabaseConnection() {
  try {
    await pool.execute('SELECT 1 AS ok');
    return true;
  } catch (error) {
    console.error('MySQL connection check failed:', error.message);
    return false;
  }
}

module.exports = {
  pool,
  query,
  checkDatabaseConnection,
};
