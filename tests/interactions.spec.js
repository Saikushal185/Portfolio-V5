import {test, expect} from "@playwright/test";

test("theme tracks the OS until a manual choice", async ({page}) => {
    await page.goto("/");
    await page.locator("main").waitFor();
    const html = page.locator("html");
    for (const scheme of ["dark", "light"]) {
        await page.emulateMedia({colorScheme:scheme});
        await expect(html).toHaveAttribute("data-theme",scheme);
    }
    await page.getByLabel("Switch to moonlight").click();
    await page.reload();
    await expect(html).toHaveAttribute("data-theme","dark");
    await page.addInitScript(() => Object.defineProperty(window,"localStorage",{get(){throw new Error("blocked");}}));
    await page.reload();
    await page.getByLabel("Switch to moonlight").click();
    await expect(html).toHaveAttribute("data-theme","dark");
});

test("missing address returns home", async ({page}) => {
    await page.goto("/unknown");
    await expect(page.getByText("Stay here")).toBeVisible();
    await expect(page).toHaveURL(/4173\/$/, {timeout:21000});
});

test("keyboard opens and closes an accessible story", async ({page}) => {
    await page.goto("/projects");
    const trigger = page.locator("[aria-haspopup=dialog]").first();
    await trigger.press("Enter");
    const dialog = page.getByRole("dialog",{name:"Data Analytics Academy"});
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.getByLabel("Close dialog").click();
    await expect(trigger).toBeFocused();
});

test("open the last project tile on a phone", async ({page}) => {
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.setViewportSize({width:390,height:844});
    await page.goto("/projects");
    const last = page.locator("[data-tile]").last();
    await last.click();
    const close = page.locator("[data-collapse]");
    await expect(close).toBeFocused();
    await expect(close).toBeInViewport();
    await page.waitForTimeout(850);
    const box = await close.boundingBox();
    expect(box.y).toBeGreaterThan(70);
    await close.click();
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport();
});

test("home metrics open shareable stories",async({page})=>{
    await page.goto("/");
    await page.locator('main a[href^="/projects/"]').first().click();
    await expect(page.locator("h1")).toContainText("Customer Segmentation");
    await page.reload();
    await expect(page.locator("h1")).toContainText("Customer Segmentation");
});

test("email fallback validates and keeps the note", async ({page})=>{
    await page.goto("/contact");
    const send = page.locator('button[type=submit]');
    test.skip(!/open email app/i.test((await send.innerText()).replaceAll("\u00a0"," ")), "configured build");
    await send.click();
    await expect(page.getByRole("status")).toContainText("Write a note");
    await page.locator("#note").fill("Hello");
    await page.getByText("Copy note").click();
    await expect(page.locator("#note")).toHaveValue("Hello");
});

test("Writing timeline is newest first in every category", async ({page}) => {
    await page.setViewportSize({width:755,height:901});
    await page.goto("/blog");
    const dates = page.locator("main li time");
    for (const [category,count] of [[/data scientist/i,14],[/data analyst/i,15],[/^all$/i,29]]) {
        await page.getByRole("button",{name:category}).click();
        await expect(dates).toHaveCount(count);
        const values = await dates.allTextContents();
        expect(values).toEqual([...values].sort().reverse());
    }
    const months = (await dates.allTextContents()).map(date => date.slice(0,7));
    for(let month=5;month<=12;month++) {
        const key = "2026-" + String(month).padStart(2,"0");
        expect(months.filter(value => value === key)).toHaveLength(1);
    }
    const articles = await page.locator('main a[href^="/blog/"]').evaluateAll(links =>
        links.slice(0,8).map(a=>[a.href,a.querySelector("h2").textContent]));
    for(const [url,title] of articles) {
        expect((await page.goto(url,{waitUntil:"domcontentloaded"})).status()).toBe(200);
        await expect(page.locator("article h1")).toHaveText(title);
        await expect(page.locator("article h2")).toHaveCount(2);
    }
});

test("filters survive opening and returning from a post", async ({page}) => {
    await page.goto("/blog");
    await page.getByRole("button", {name:/data analyst/i}).click();
    await expect(page.locator('a[href^="/blog/"]')).toHaveCount(15);
    await page.locator('a[href^="/blog/"]').first().click();
    await page.getByText("Back to writing").click();
    await expect(page.locator('a[href^="/blog/"]')).toHaveCount(15);
    await page.goto("/projects");
    await page.getByRole("button",{name:/computer vision/i}).click();
    await page.reload();
    await expect(page.locator("[aria-haspopup=dialog]")).toHaveCount(1);
});
