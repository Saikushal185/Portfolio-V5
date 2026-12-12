import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";

const routes = [...readFileSync("dist/sitemap.xml", "utf8").matchAll(/<loc>(.*?)<\/loc>/g)].map(m => new URL(m[1]).pathname);
const sizes = [[320,568],[360,800],[390,844],[430,932],[667,375],[768,1024],[820,1180],[1024,768],[1280,720],[1440,900],[1920,1080]];
for (const kind of ["main","projects","blog"]) {
    test("responsive " + kind, async ({page}) => {
        const errors = [];
        page.on("pageerror", e => errors.push(e.message));
        const paths = [...routes,"/porch-inbox-7k4m","/admin","/oops","/blog/unknown","/projects/unknown"];
        for (const path of paths.filter(p => (p.startsWith("/projects/") ? "projects" : p.startsWith("/blog/") ? "blog" : "main") === kind)) {
            const response = await page.goto(path, {waitUntil:"domcontentloaded"});
            const missing = path.includes("unknown") || path === "/oops" || path === "/admin";
            expect(response.status(), path).toBe(missing ? 404 : 200);
            await page.locator("main").waitFor();
            if (missing) await page.getByText("Stay here").click();
            if (routes.includes(path)) {
                await expect(page.locator("main h1"),path).toHaveCount(1);
                const url = "https://cozy.saikushal.live" + path;
                expect(await response.text()).toContain('rel="canonical" href="' + url + '"');
                await expect(page.locator('link[rel=canonical]')).toHaveAttribute("href",url);
                await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content",url);
            }
            await page.evaluate(() => document.fonts.ready);
            for (const [width,height] of sizes) {
                await page.setViewportSize({width,height});
                const overflow = await page.evaluate(() => {
                    const bad = [...document.querySelectorAll("body > #root header a,footer a,main a,main button,main h1,main h2,main p,main textarea")]
                        .filter(e => {const r=e.getBoundingClientRect(); return r.width && (r.left < -2 || r.right > innerWidth + 2);});
                    return [document.documentElement.scrollWidth - innerWidth, ...bad.slice(0,3).map(e=>e.textContent.slice(0,45))];
                });
                expect.soft(overflow,path+" at "+width).toEqual([0]);
            }
        }
        expect(errors).toEqual([]);
    });
}

test("contrast", async ({page}) => {
    for (const path of ["/","/projects","/contact","/blog","/coding","/credentials","/skills","/about","/projects/ab-testing-analytics","/porch-inbox-7k4m","/oops"]) {
        await page.goto(path,{waitUntil:"domcontentloaded"});
        await page.locator("main").waitFor();
        for (let i=0;i<2;i++) {
            const report = await new AxeBuilder({page}).withRules(["color-contrast"]).analyze();
            expect.soft(report.violations.map(v=>[v.id,v.nodes[0].failureSummary,v.nodes[0].target]),path).toEqual([]);
            await page.locator('button[aria-label^="Switch"]').click();
        }
    }
});
