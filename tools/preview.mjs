import { preview } from "vite";
import { existsSync, readFileSync } from "node:fs";

// Mirror clean URLs and the custom 404 document during local review.
const server = await preview({
    appType: "mpa",
    preview: { host: "127.0.0.1", port: Number(process.env.PORT || 4173), strictPort: true },
    plugins: [{
        name: "local-clean-urls",
        configurePreviewServer(server) {
            server.middlewares.use((req, res, next) => {
                const path = new URL(req.url, "http://localhost").pathname;
                if (path.startsWith("/api/")) return next();
                if (!req.headers.accept?.includes("text/html")) return next();
                const file = path === "/" ? "dist/index.html" : "dist" + path.replace(/\/$/, "") + ".html";
                const found = /^\/[a-z0-9_/-]*$/.test(path) && existsSync(file);
                res.writeHead(found ? 200 : 404, {"Content-Type":"text/html; charset=utf-8"});
                res.end(readFileSync(found ? file : "dist/404.html"));
            });
        },
    }],
});
server.printUrls();
