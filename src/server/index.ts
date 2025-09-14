// src/server/index.ts
import express from "express";
import bodyParser from "body-parser";
import { Pool } from "pg";

const app = express();
const port = 3000;

// Middleware
app.use(bodyParser.json());

// PostgreSQL connection pool
const pool = new Pool({
  user: "asterisk_user",
  host: "127.0.0.1",
  database: "call_logs",
  password: "usman!@#$1235",
  port: 5432,
});

// Root endpoint
app.get("/", (_req, res) => {
  res.send("Sodies API is running!");
});

// Get all call logs
app.get("/calls", async (_req, res) => {
  try {
    const result = await pool.query("SELECT * FROM call_logs ORDER BY start_time DESC");
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching call logs:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Start server
app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});

