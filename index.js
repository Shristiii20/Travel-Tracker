import { env } from "./config/environment.js";
import app from "./app.js";
import pool, { testConnection } from "./config/database.js";

async function start() {
  // 1. Verify the database BEFORE accepting traffic.
  try {
    const info = await testConnection();
    console.log(`Connected to PostgreSQL database "${info.db}"`);
  } catch (err) {
    console.error("Could not connect to PostgreSQL:", err.message);
    process.exit(1);
  }

  // 2. Start the HTTP server.
  const server = app.listen(env.port, () => {
    console.log(`Server running at http://localhost:${env.port} (${env.nodeEnv})`);
  });

  // 3. Graceful shutdown: stop taking requests, then close DB connections.
  const shutdown = (signal) => {
    console.log(`\n${signal} received. Shutting down...`);
    server.close(async () => {
      await pool.end();
      console.log("Shutdown complete.");
      process.exit(0);
    });
    server.closeIdleConnections?.();
  };

  process.on("SIGINT", () => shutdown("SIGINT")); // Ctrl + C
  process.on("SIGTERM", () => shutdown("SIGTERM")); // hosting platforms
}

start();