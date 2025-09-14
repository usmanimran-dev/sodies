import { createServer as createViteServer } from 'vite';
import express from 'express';

async function createServer() {
    const app = express();

    const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa'
    });

    app.use(vite.middlewares);

    app.use('*', (req, res) => {
        res.sendFile('index.html');
    });

    app.listen(5173);
}

createServer();