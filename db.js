const { Pool } = require("pg");

let pool;

function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("The database is not configured (DATABASE_URL is missing)");
  }

  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
    pool.on("error", (error) => {
      console.error("Unexpected PostgreSQL pool error:", error.code || error.name);
    });
  }

  return pool;
}

module.exports = {
  query: (...args) => getPool().query(...args),
};
