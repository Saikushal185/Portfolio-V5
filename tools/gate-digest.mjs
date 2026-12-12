import { loadEnv } from "vite";
import { createHash, createHmac } from "node:crypto";
const key = loadEnv("production",process.cwd(),"PORTFOLIO_").PORTFOLIO_SERVER_KEY;
if (!/^[a-f0-9]{64}$/.test(key ?? "")) throw Error("Missing PORTFOLIO_SERVER_KEY");
const proof = createHmac("sha256",key).update("gate:v1").digest("hex");
console.log(createHash("sha256").update(proof).digest("hex"));
