const express = require("express");

async function createServer() {
    const { createServer: createViteServer } = await import("vite");
    const app = express();
    const port = Number(process.env.VITE_DEV_PORT) || 5173;

    const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa'
    });

    app.use(vite.middlewares);

    app.use('*', (req, res) => {
        res.sendFile('index.html');
    });

    const server = app.listen(port, () => {
        console.log(`Vite dev server running at http://localhost:${port}`);
    });

    server.on("error", (error) => {
        if (error.code === "EADDRINUSE") {
            console.error(`Port ${port} is already in use. Set VITE_DEV_PORT to another port.`);
        } else {
            console.error("Failed to start dev server:", error);
        }
        process.exit(1);
    });
}

createServer();