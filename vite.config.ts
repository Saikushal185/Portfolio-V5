import { defineConfig, loadEnv, type ViteDevServer, type PreviewServer } from "vite";
import { handler } from "./api/portfolio.js";

function mountApi(server: ViteDevServer | PreviewServer) {
    const env = loadEnv(server.config.mode, process.cwd(), ["PORTFOLIO_", "VITE_SUPABASE_"]);
    server.middlewares.use("/api/portfolio",handler({...env, LOCAL_PREVIEW:"1"}));
}
import react from "@vitejs/plugin-react";
import compression from "vite-plugin-compression";
import path from "path";

export default defineConfig({
    plugins: [
        {
            name: "portfolio-api",
            config(_, { mode }) {
                const env = loadEnv(mode, process.cwd(), ["PORTFOLIO_", "VITE_SUPABASE_"]);
                const enabled = env.VITE_SUPABASE_URL && (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY)
                    && env.PORTFOLIO_OWNER_ID && env.PORTFOLIO_SERVER_KEY;
                return { define: { "import.meta.env.VITE_INBOX_READY": JSON.stringify(enabled ? "yes" : "no") } };
            },
            configureServer: mountApi, configurePreviewServer: mountApi,
        },
        react(),
        compression({ algorithm: "gzip", ext: ".gz" }),
    ],
    resolve: {
        alias: { "@": path.resolve(__dirname, "./src") },
    },
    build: {
        rollupOptions: {
            output: {
                // Vendor code is split off so it downloads in parallel with the
                // app chunk and survives a deploy in the browser cache — these
                // change on a dependency bump, the app changes every push.
                manualChunks: {
                    react: ["react", "react-dom", "react-router-dom"],
                    motion: ["motion"],
                    icons: ["lucide-react"],
                },
            },
        },
    },
});
