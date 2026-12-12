import assert from "node:assert/strict";
import {test} from "node:test";
import {handler} from "../api/portfolio.js";

// Isolated handler tests. No network, project credentials or live login attempts.
test("the server checks the quota before auth, keeps tokens private and rejects stale sessions", async t=>{
    const original=global.fetch;
    const originalTime=Date.now;
    t.after(()=>{global.fetch=original;Date.now=originalTime;});
    const serve=handler({
        VERCEL:"1",PORTFOLIO_SERVER_KEY:"1".repeat(64), PORTFOLIO_OWNER_ID:"owner",
        VITE_SUPABASE_URL:"https://mock.invalid", VITE_SUPABASE_PUBLISHABLE_KEY:"mock",
    });
    const seen=[];
    let loginCount=0;
    global.fetch=async(url,init)=>{
        if (url.endsWith("/rpc/portfolio_request")) {
            seen.push(JSON.parse(init.body));
            return Response.json(seen.length<=5);
        }
        assert.ok(url.endsWith("grant_type=password"));
        loginCount++;
        return Response.json({user:{id:"owner"},access_token:"only-for-server",expires_at:Math.floor(Date.now()/1000)+3600});
    };
    async function call(body,cookie="",address="192.0.2.4") {
        let header;
        const req={method:"POST",body,headers:{
            "content-type":"application/json","x-portfolio":"1",cookie,
            "x-vercel-forwarded-for":address,host:"portfolio.test",origin:"https://portfolio.test",
        }};
        const res={setHeader(name,value){if(name==="Set-Cookie")header=value;},end(value){this.body=value;}};
        await serve(req,res);
        return {status:res.statusCode,body:res.body,header};
    }
    const login={action:"login",email:"owner@example.com",password:"example"};
    const ok=await call(login);
    assert.equal(ok.status,200);
    assert.match(ok.header,/HttpOnly; SameSite=Strict; Max-Age=900; Secure/);
    assert.ok(!(ok.body+ok.header).includes("only-for-server"));
    assert.ok(!JSON.stringify(seen).includes("192.0.2.4"));
    const cookie=ok.header.split(";")[0];
    assert.equal((await call({action:"session"},cookie)).status,200);
    for(let i=1;i<5;i++) assert.equal((await call(login)).status,200);
    assert.equal((await call(login)).status,429);
    assert.equal(loginCount,5);
    assert.equal((await call({action:"note",message:"hello"})).status,429);
    assert.notEqual(seen.at(-1).ip_hash,seen[0].ip_hash);
    assert.equal((await call({action:"note",message:"hello"},"","192.0.2.5")).status,429);
    assert.notEqual(seen.at(-1).ip_hash,seen.at(-2).ip_hash);
    Date.now=()=>originalTime()+901000;
    assert.equal((await call({action:"list"},cookie)).status,401);
});
