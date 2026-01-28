// src/server/index.ts
import express from "express";
import bodyParser from "body-parser";
import apiRouter from "@/server/routes/api";

const app = express();
const port = Number(process.env.PORT) || 3000;

// Middleware
app.use(bodyParser.json());

// Root endpoint
app.get("/", (_req, res) => {
  res.send("Sodies API is running!");
});

app.use("/api", apiRouter);

// Start server
const server = app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});

server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. Set PORT to another port.`);
  } else {
    console.error("Failed to start API server:", error);
  }
  process.exit(1);
});

