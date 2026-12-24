const $=id=>document.getElementById(id);
const relay=(window.CASE_API_BASE||"").replace(/\/$/,"");
const publicApi="https://api.github.com/repos/a22856579/-/issues";
const localMode=location.protocol==="file:" || ["localhost","127.0.0.1"].includes(location.hostname);
const draftKey="case-tracker-local-drafts-v1";
let issues=[], loading=false, editing=null, rawMode=false, syncing=false, drafts={}, cliReady=false, lastRefresh=0;
if(localMode) {
  try { drafts=JSON.parse(localStorage.getItem(draftKey)||"{}"); }
  catch { drafts={}; }
}
function persistDrafts() {
  try { localStorage.setItem(draftKey,JSON.stringify(drafts)); }
  catch { throw Error("本機草稿儲存失敗，請確認瀏覽器允許本機儲存。"); }
}
function displayedIssues() {
  if(!localMode)return issues;
  const merged=new Map(issues.map(i=>[String(i.number),i]));
  for(const [key,draft] of Object.entries(drafts)) merged.set(key,{...draft,key,localDraft:true});
  return [...merged.values()];
}
function el(tag,text,cls) {
  const n=document.createElement(tag);
  if(text!==undefined)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function sections(body) {
  const text=(body||"").replace(/\r\n/g,"\n"), result={};
  const names=["負責人","截止日期","處理進度","案件備註"];
  for(let i=0;i<names.length;i++) {
    const marker="### "+names[i]+"\n\n", start=text.indexOf(marker);
    if(start<0)return null;
    const next=i+1<names.length?text.indexOf("\n\n### "+names[i+1]+"\n\n",start+marker.length):text.length;
    if(next<0)return null;
    result[names[i]]=text.slice(start+marker.length,next);
  }
  return result;
}
function format(s) {
  return "### 負責人\n\n"+s["負責人"]+"\n\n### 截止日期\n\n"+s["截止日期"]+
    "\n\n### 處理進度\n\n"+s["處理進度"]+"\n\n### 案件備註\n\n"+s["案件備註"];
}
function render() {
  const visible=displayedIssues();
  const metrics=[["全部案件",visible.length,localMode?"本機工作台":"共用清單"],["未結案",visible.filter(i=>i.state==="open").length,"尚未關閉"],
    ["已結案",visible.filter(i=>i.state==="closed").length,"已關閉"]];
  $("stats").replaceChildren(...metrics.map(([label,n,note],index)=>{
    const box=el("div",undefined,"stat"); box.style.setProperty("--accent",["#3972bd","#6394d8","#4baf7c"][index]);
    box.append(el("div",label,"statlabel"),el("div",n,"statnum"),el("div",note,"statnote")); return box;
  }));
  const q=$("search").value.trim().toLowerCase(), state=$("state").value;
  const list=visible.filter(i=>(!state||i.state===state) && (i.title+" "+i.number).toLowerCase().includes(q));
  $("rows").replaceChildren(...list.map(i=>{
    const s=sections(i.body)||{}, tr=el("tr"), name=el("td",i.title), op=el("td");
    name.append(el("div",i.isNew?"本機新案件":"#"+i.number,"caseid"));
    if(i.localDraft)name.append(el("div","待同步草稿","soon"));
    const b=el("button","編輯","rowbtn"); b.type="button"; b.onclick=()=>openEdit(i); op.append(b);
    tr.append(name,el("td",i.state==="closed"?"已結案":s["處理進度"]||"未結案"),
      el("td",s["負責人"]||i.assignees?.map(a=>a.login).join("、")||"未指派"),
      el("td",s["截止日期"]||"未設定"),op); return tr;
  }));
  $("count").textContent="顯示 "+list.length+" 筆，共 "+visible.length+" 筆";
  if(localMode) {
    $("sync").hidden=false;
    $("sync").disabled=syncing || !relay || !Object.keys(drafts).length;
    $("sync").textContent="同步草稿 ("+Object.keys(drafts).length+")";
  }
}
async function refresh() {
  if(loading)return;
  loading=true; lastRefresh=Date.now(); $("refresh").disabled=true;
  try {
    let all=[];
    if(relay) {
      const r=await fetch(relay+"/issues",{cache:"no-store"});
      if(!r.ok) {
        const detail=await r.json().catch(()=>({}));
        if(!localMode)throw Error(detail.error||"共用服務讀取失敗。");
        cliReady=false; all=await publicIssues();
        issues=all; render();
        $("connection").textContent="● 本機模式";
        $("message").textContent="已讀取公開清單。GitHub CLI 尚未連線，新增可先存本機草稿。";
        return;
      }
      all=await r.json();
      if(!Array.isArray(all))throw Error("共用服務回傳格式錯誤。");
      cliReady=true;
    } else {
      all=await publicIssues();
    }
    issues=all; render();
    $("connection").textContent=relay?"● 共用服務已連線":"● 公開清單";
    $("message").textContent=localMode ? (relay?"本機工作台已啟動。":"請使用 start-local.bat 啟動，才能同步 GitHub。") : relay?"":"尚未連接共用服務，目前僅可查看公開案件。";
  } catch(e) {
    $("connection").textContent=localMode?"● 本機草稿":"● 讀取失敗";
    $("message").textContent=localMode?"仍可新增並儲存本機草稿。GitHub 讀取失敗："+e.message:e.message;
    if(localMode)render();
  } finally { loading=false; $("refresh").disabled=false; }
}
async function publicIssues() {
  const all=[];
  for(let p=1;p<=10;p++) {
    const r=await fetch(publicApi+"?state=all&per_page=100&page="+p);
    if(!r.ok)throw Error("無法讀取公開 Issues，請稍後重試。");
    const batch=await r.json(); all.push(...batch.filter(i=>!i.pull_request));
    if(batch.length<100)return all;
  }
  throw Error("案件超過網頁讀取範圍。");
}
function openEdit(issue=null) {
  editing=issue;
  const body=issue?.body||"", s=sections(body);
  rawMode=!!issue && (!s || format(s)!==body.replace(/\r\n/g,"\n") ||
    !["待處理","處理中","待回覆"].includes(s["處理進度"]));
  $("structured").hidden=rawMode; $("rawLabel").hidden=!rawMode;
  $("formTitle").textContent=issue?"編輯案件":"新增案件";
  $("title").value=issue?.title||"";
  $("owner").value=s?.["負責人"]||"";
  $("due").value=s?.["截止日期"]||"";
  $("progress").value=s?.["處理進度"]||"待處理";
  $("notes").value=s?.["案件備註"]||"";
  $("rawBody").value=body; $("editState").value=issue?.state||"open";
  $("formMessage").textContent=localMode?"先儲存本機草稿，並嘗試同步 GitHub。":relay?"":"尚未連接共用服務，無法儲存至 GitHub。";
  $("save").disabled=!localMode && !relay;
  $("save").textContent=localMode?"儲存本機並同步":"儲存並同步";
  $("editor").showModal();
}
$("form").onsubmit=async e=>{
  e.preventDefault(); if(!relay && !localMode)return;
  const title=$("title").value.trim(); if(!title)return;
  const body=rawMode?$("rawBody").value:format({"負責人":$("owner").value.trim(),
    "截止日期":$("due").value,"處理進度":$("progress").value,"案件備註":$("notes").value});
  const payload={title,body,state:$("editState").value};
  if(editing)payload.updated_at=editing.updated_at;
  if(localMode) {
    const key=editing ? String(editing.key||editing.number) : "local-"+(globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random());
    const old=drafts[key];
    drafts[key]={...payload,number:editing?.number||key,key,isNew:!editing||!!editing.isNew};
    try { persistDrafts(); }
    catch(err) { if(old)drafts[key]=old; else delete drafts[key]; $("formMessage").textContent=err.message; return; }
    $("editor").close(); render();
    $("message").textContent="已儲存本機草稿。";
    if(relay) await syncDrafts([key]);
    return;
  }
  $("save").disabled=true; $("formMessage").textContent="正在同步…";
  try {
    const r=await fetch(relay+"/issues"+(editing?"/"+editing.number:""),{
      method:editing?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)
    });
    if(r.status===409)throw Error("案件已被其他人修改。請保留內容，關閉後重新讀取比對。");
    const result=await r.json().catch(()=>({}));
    if(!r.ok)throw Error(result.error||"同步失敗，請稍後重試。");
    $("editor").close(); await refresh();
    if(result.warning)alert(result.warning);
  } catch(e) { $("formMessage").textContent=e.message; }
  finally { $("save").disabled=false; }
};
async function syncDrafts(keys=Object.keys(drafts)) {
  if(syncing || !relay || !keys.length)return;
  syncing=true; render();
  try {
    for(const key of keys) {
      const d=drafts[key]; if(!d)continue;
      const payload={title:d.title,body:d.body,state:d.state,updated_at:d.updated_at};
      const r=await fetch(relay+"/issues"+(d.isNew?"":"/"+d.number),{
        method:d.isNew?"POST":"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)
      });
      const result=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(result.error||"同步失敗。");
      delete drafts[key]; persistDrafts();
      if(result.warning)alert(result.warning);
    }
    $("message").textContent="已同步 GitHub。";
  } catch(e) {
    $("message").textContent="草稿仍保留在本機。同步未完成："+e.message+"。重試前請確認 GitHub 是否已建立案件。";
  } finally {
    syncing=false; render();
    const message=$("message").textContent;
    await refresh();
    if(message.includes("同步未完成")||message==="已同步 GitHub。")$("message").textContent=message;
  }
}
$("sync").onclick=()=>syncDrafts();
$("add").onclick=()=>openEdit();
$("close").onclick=$("cancel").onclick=()=>$("editor").close();
$("refresh").onclick=refresh;
$("search").oninput=$("state").onchange=render;
render(); refresh();
setInterval(()=>{
  const interval=localMode && !cliReady ? 300000 : relay ? 30000 : 300000;
  if(!document.hidden && !$("editor").open && Date.now()-lastRefresh>=interval)refresh();
},30000);
