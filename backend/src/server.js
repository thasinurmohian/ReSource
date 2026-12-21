const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const app = require('./app');
const { pool, checkDatabaseConnection } = require('./config/db');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  const dbConnected = await checkDatabaseConnection();
  if (dbConnected) {
    console.log('MySQL connection pool is ready.');
  } else {
    console.warn('Server starting without an active MySQL connection. Check backend/.env and MySQL 8.0.');
  }

  const server = app.listen(PORT, () => {
    console.log(`ReSource backend listening on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    console.log('Shutting down backend server...');
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer();
