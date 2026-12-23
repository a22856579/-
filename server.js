// Shared case workspace. Requires Node.js 24 or newer.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync(process.env.CASE_DB || path.join(__dirname, "cases.sqlite3"));
db.exec("CREATE TABLE IF NOT EXISTS cases (id TEXT PRIMARY KEY, data TEXT NOT NULL, revision INTEGER NOT NULL)");
const states = new Set(["待處理", "處理中", "待回覆", "已完成"]);
const files = {
  "/": ["index.html", "text/html"], "/index.html": ["index.html", "text/html"],
  "/style.css": ["style.css", "text/css"], "/app.js": ["app.js", "text/javascript"]
};
function validate(c) {
  const limits = {id:100, name:100, number:40, owner:60, due:10, notes:5000};
  if (!c || Object.entries(limits).some(([k,n])=>typeof c[k]!=="string" || c[k].length>n) ||
      !c.id || !c.name.trim() || !states.has(c.status) || !Number.isFinite(c.created) ||
      (c.due && (!/^\d{4}-\d{2}-\d{2}$/.test(c.due) || !Number.isFinite(Date.parse(c.due)))))
    throw Error("案件欄位格式錯誤");
  return {...Object.fromEntries(Object.keys(limits).map(k=>[k,c[k]])),
    status:c.status, created:c.created, updated:new Date().toISOString()};
}
function reply(res, status, data) {
  res.writeHead(status, {"Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store"});
  res.end(JSON.stringify(data));
}
async function body(req) {
  let size=0, chunks=[];
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>5000000) throw Error("資料大小超過限制");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
http.createServer(async (req,res)=>{
  try {
    const url=new URL(req.url,"http://localhost").pathname;
    if(req.method==="GET" && url==="/api/cases") {
      const rows=db.prepare("SELECT data, revision FROM cases").all();
      return reply(res,200,rows.map(r=>({...JSON.parse(r.data),revision:r.revision})));
    }
    if(req.method==="GET" && Object.hasOwn(files,url)) {
      const [file,type]=files[url];
      res.writeHead(200,{"Content-Type":type+"; charset=utf-8"});
      return res.end(fs.readFileSync(path.join(__dirname,file)));
    }
    if(req.method==="POST" && url==="/api/cases") {
      const input=await body(req);
      const items=(Array.isArray(input)?input:[input]).map(validate);
      const insert=db.prepare("INSERT OR IGNORE INTO cases VALUES (?, ?, 1)");
      let added=0;
      db.exec("BEGIN");
      try {
        for(const c of items) added+=Number(insert.run(c.id,JSON.stringify(c)).changes);
        db.exec("COMMIT");
      } catch(e) { db.exec("ROLLBACK"); throw e; }
      return reply(res,200,{added});
    }
    if(["PUT","DELETE"].includes(req.method) && url.startsWith("/api/cases/")) {
      const id=decodeURIComponent(url.slice("/api/cases/".length)), input=await body(req);
      if(!Number.isInteger(input.revision)) throw Error("版本格式錯誤");
      let result;
      if(req.method==="DELETE") {
        result=db.prepare("DELETE FROM cases WHERE id=? AND revision=?").run(id,input.revision);
      } else {
        const c=validate(input);
        if(c.id!==id) throw Error("案件編號錯誤");
        result=db.prepare("UPDATE cases SET data=?, revision=revision+1 WHERE id=? AND revision=?")
          .run(JSON.stringify(c),id,input.revision);
      }
      if(!result.changes) return reply(res,409,{error:"案件已由其他人更新或刪除，請重新開啟後再編輯。"});
      return reply(res,200,{ok:true});
    }
    reply(res,404,{error:"找不到頁面"});
  } catch(e) { reply(res,400,{error:e.message || "資料格式錯誤"}); }
}).listen(Number(process.env.PORT || 8000),"0.0.0.0",()=>{
  console.log("案件工作台已啟動，連接埠 "+(process.env.PORT || 8000));
});
