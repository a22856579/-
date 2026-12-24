// Local case workspace. GitHub operations use the installed GitHub CLI.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const {execFile} = require("node:child_process");
const REPO = "a22856579/-";
const FILES = {"/":["index.html","text/html"],"/index.html":["index.html","text/html"],
  "/app.js":["app.js","text/javascript"],"/style.css":["style.css","text/css"]};
const FIELDS = "number,title,body,state,updatedAt,url,assignees";

function runGh(args, input="") {
  return new Promise((resolve,reject)=>{
    const child=execFile("gh",args,{windowsHide:true,encoding:"utf8",maxBuffer:20*1024*1024,timeout:120000},
      (error,stdout,stderr)=>{
        if(error) reject(Error(error.code==="ENOENT"
          ? "找不到 GitHub CLI（gh）。請先安裝並登入。"
          : stderr.trim() || error.message));
        else resolve(stdout.trim());
      });
    child.stdin.on("error",()=>{});
    child.stdin.end(input);
  });
}
function normalize(issue) {
  return {number:issue.number,title:issue.title,body:issue.body||"",
    state:issue.state.toLowerCase(),updated_at:issue.updatedAt,url:issue.url,
    assignees:issue.assignees||[]};
}
function json(res,status,data) {
  res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});
  res.end(JSON.stringify(data));
}
async function readBody(req) {
  if(!req.headers["content-type"]?.startsWith("application/json")) throw Error("資料格式錯誤");
  const chunks=[]; let size=0;
  for await(const chunk of req) {
    size+=chunk.length; if(size>300000) throw Error("資料過大");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function createServer(gh=runGh) {
  return http.createServer(async(req,res)=>{
    try {
      const route=new URL(req.url,"http://localhost").pathname;
      if(req.method==="GET" && route==="/config.js") {
        res.writeHead(200,{"Content-Type":"text/javascript; charset=utf-8","Cache-Control":"no-store"});
        return res.end('window.CASE_API_BASE = "/api";');
      }
      if(req.method==="GET" && Object.hasOwn(FILES,route)) {
        const [file,type]=FILES[route];
        res.writeHead(200,{"Content-Type":type+"; charset=utf-8"});
        return res.end(fs.readFileSync(path.join(__dirname,file)));
      }
      if(req.method==="GET" && route==="/api/issues") {
        const list=JSON.parse(await gh(["issue","list","--repo",REPO,"--state","all","--limit","1000","--json",FIELDS]));
        return json(res,200,list.map(normalize));
      }
      const match=route.match(/^\/api\/issues\/(\d+)$/);
      if((req.method==="POST" && route==="/api/issues") || (req.method==="PATCH" && match)) {
        const data=await readBody(req);
        if(typeof data.title!=="string" || !data.title.trim() || data.title.length>256 ||
          typeof data.body!=="string" || data.body.length>60000 || !["open","closed"].includes(data.state))
          return json(res,400,{error:"案件欄位格式錯誤。"});
        if(req.method==="POST") {
          const url=await gh(["issue","create","--repo",REPO,"--title",data.title.trim(),"--body-file","-"],data.body);
          if(data.state==="closed") {
            try { await gh(["issue","close",url,"--repo",REPO]); }
            catch(e) { return json(res,200,{url,warning:"案件已建立，但結案狀態未更新："+e.message}); }
          }
          return json(res,201,{url});
        }
        const number=match[1];
        const current=JSON.parse(await gh(["issue","view",number,"--repo",REPO,"--json",FIELDS]));
        if(current.updatedAt!==data.updated_at)
          return json(res,409,{error:"案件已被其他人修改。請保留內容並重新讀取比對。"});
        await gh(["issue","edit",number,"--repo",REPO,"--title",data.title.trim(),"--body-file","-"],data.body);
        if(current.state.toLowerCase()!==data.state) {
          try { await gh(["issue",data.state==="closed"?"close":"reopen",number,"--repo",REPO]); }
          catch(e) { return json(res,200,{url:current.url,warning:"內容已更新，但結案狀態未更新："+e.message}); }
        }
        return json(res,200,{url:current.url});
      }
      json(res,404,{error:"找不到頁面。"});
    } catch(e) { json(res,400,{error:e.message||"操作失敗。"}); }
  });
}
if(require.main===module) {
  createServer().listen(8000,"127.0.0.1",()=>console.log("案件工作台：http://127.0.0.1:8000/"));
}
module.exports={createServer,normalize};
