import {test, expect} from "@playwright/test";
import {createServer} from "vite";
let server;
test.beforeAll(async()=>{
    server=await createServer({mode:"test",envFile:false,define:{
        "import.meta.env.VITE_INBOX_READY":JSON.stringify("yes"),
        "import.meta.env.VITE_GA_MEASUREMENT_ID":JSON.stringify("G-TEST123456")
    },server:{host:"127.0.0.1",port:5197,strictPort:true}});
    await server.listen();
});
test.afterAll(async()=>{await server?.close()});
const base="http://127.0.0.1:5197";
test("opt-in only, no private routes or query strings",async({page})=>{
    let tags=0;
    await page.route("https://www.googletagmanager.com/**",route=>{
        tags++;
        return route.fulfill({contentType:"application/javascript",body:""});
    });
    await page.goto(base+"/about?private=test");
    const choice=page.getByRole("button",{name:/Allow Google Analytics/});
    await expect(choice).toBeAttached();
    expect(tags).toBe(0);
    await choice.click();
    await expect.poll(()=>tags).toBe(1);
    const events=await page.frameLocator('iframe[title="Google Analytics"]').locator("body")
        .evaluate(()=>window.dataLayer.map(entry=>Array.from(entry)));
    expect(JSON.stringify(events)).not.toContain("private");
    expect(events[0]).toEqual(["set","send_page_view",false]);
    expect(events.filter(([type,name])=>type==="event" && name==="page_view")).toHaveLength(1);
    await page.getByRole("button",{name:/Turn off Google Analytics/}).click();
    await expect(page.locator('iframe[title="Google Analytics"]')).toHaveCount(0);
    await page.evaluate(()=>localStorage.setItem("portfolio-analytics","yes"));
    for(const path of ["/contact","/porch-inbox-7k4m"]) {
        await page.route("**/api/portfolio",r=>r.fulfill({status:401,json:{}}));
        await page.goto(base+path);
        await expect(page.locator("footer")).toBeAttached();
        expect(await page.evaluate(()=>window.dataLayer)).toBeUndefined();
    }
    expect(tags).toBe(1);
});

test("failure, retry and slow note delivery",async({page})=>{
    let calls=0;
    let release;
    const delayed=new Promise(resolve=>{release=resolve;});
    await page.route("**/api/portfolio",async route=>{
        expect(route.request().postDataJSON()).toEqual({action:"note",message:"Hello"});
        if (++calls===1) return route.fulfill({status:400,json:{message:"paused"}});
        await delayed;
        return route.fulfill({status:201});
    });
    await page.goto(base+"/contact");
    const note=page.locator("#note");
    const send=page.locator("form button[type=submit]");
    await note.fill("Hello");
    await send.click();
    await expect(page.getByRole("status")).toContainText("couldn't be confirmed",{timeout:20000});
    await expect(note).toHaveValue("Hello");
    await expect(page.getByText("Email draft")).toHaveAttribute("href",/body=Hello/);
    await send.click();
    await expect(note).toHaveAttribute("readonly","");
    await expect(send).toBeDisabled();
    release();
    await expect(page.getByRole("status")).toContainText("Delivered");
    await expect(note).toHaveValue("");
    expect(calls).toBe(2);
});

test("admin handles failed fetch, retry, failed delete, confirmed delete and logout",async({page})=>{
    let fail=true;
    await page.route("**/api/portfolio",route=>{
        const {action}=route.request().postDataJSON();
        if(action==="session")return route.fulfill({status:401,json:{}});
        if(action==="login")return route.fulfill({json:{last:Date.now()}});
        if(action==="logout" || action==="touch")return route.fulfill({json:{}});
        if(fail)return route.fulfill({status:400,json:{message:"offline"}});
        return route.fulfill({json:{rows:action==="delete"?[{id:1}]:[{id:1,message:"Example note",created_at:"2026-01-01"}]}});
    });
    await page.goto(base+"/porch-inbox-7k4m");
    await page.locator("#email").fill("test@example.com");
    await page.locator("#password").fill("mock");
    await page.locator("form button").click();
    await expect(page.getByRole("alert")).toContainText("Could not load");
    await expect(page.getByText(/Nothing yet/)).toHaveCount(0);
    fail=false;
    await page.getByLabel("Refresh").click();
    await expect(page.getByText("Example note")).toBeVisible();
    page.on("dialog",d=>d.accept());
    fail=true;
    await page.getByLabel("Delete note").click();
    await expect(page.getByRole("alert")).toContainText("deletion");
    fail=false;
    await page.getByLabel("Delete note").click();
    await expect(page.getByText(/Nothing yet/)).toBeVisible();
    await page.getByText("Sign out").click();
    await expect(page.getByRole("heading",{name:"Sign in"})).toBeVisible();
});

test("idle session disappears after 15 minutes",async({page})=>{
    await page.clock.install();
    await page.route("**/api/portfolio",route=>{
        const {action}=route.request().postDataJSON();
        return route.fulfill({json: action==="list"?{rows:[]}:{last:Date.now()}});
    });
    await page.goto(base+"/porch-inbox-7k4m");
    await expect(page.getByText("Notes received")).toBeVisible();
    await page.clock.fastForward(14*60000);
    await page.keyboard.press("Tab");
    await page.clock.fastForward(2*60000);
    await expect(page.getByText("Notes received")).toBeVisible();
    await page.clock.fastForward(14*60000);
    await expect(page.getByText("Session ended.",{exact:false})).toBeVisible();
});
test("quota errors preserve note and offer email",async({page})=>{
    await page.route("**/api/portfolio",route=>route.fulfill({status:429,json:{}}));
    await page.goto(base+"/contact");
    await page.locator("#note").fill("My unsent message");
    await page.locator("form button[type=submit]").click();
    await expect(page.getByRole("status")).toContainText("limit");
    await expect(page.locator("#note")).toHaveValue("My unsent message");
    await expect(page.getByText("Email draft")).toHaveAttribute("href",/body=My%20unsent/);
});
