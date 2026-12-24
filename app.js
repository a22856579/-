const $=id=>document.getElementById(id);
const relay=(window.CASE_API_BASE||"").replace(/\/$/,"");
const publicApi="https://api.github.com/repos/a22856579/-/issues";
let issues=[], loading=false, editing=null, rawMode=false;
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
  const metrics=[["全部案件",issues.length,"共用清單"],["未結案",issues.filter(i=>i.state==="open").length,"尚未關閉"],
    ["已結案",issues.filter(i=>i.state==="closed").length,"已關閉"]];
  $("stats").replaceChildren(...metrics.map(([label,n,note],index)=>{
    const box=el("div",undefined,"stat"); box.style.setProperty("--accent",["#3972bd","#6394d8","#4baf7c"][index]);
    box.append(el("div",label,"statlabel"),el("div",n,"statnum"),el("div",note,"statnote")); return box;
  }));
  const q=$("search").value.trim().toLowerCase(), state=$("state").value;
  const list=issues.filter(i=>(!state||i.state===state) && (i.title+" "+i.number).toLowerCase().includes(q));
  $("rows").replaceChildren(...list.map(i=>{
    const s=sections(i.body)||{}, tr=el("tr"), name=el("td",i.title), op=el("td");
    name.append(el("div","#"+i.number,"caseid"));
    const b=el("button","編輯","rowbtn"); b.type="button"; b.onclick=()=>openEdit(i); op.append(b);
    tr.append(name,el("td",i.state==="closed"?"已結案":s["處理進度"]||"未結案"),
      el("td",s["負責人"]||i.assignees?.map(a=>a.login).join("、")||"未指派"),
      el("td",s["截止日期"]||"未設定"),op); return tr;
  }));
  $("count").textContent="顯示 "+list.length+" 筆，共 "+issues.length+" 筆";
}
async function refresh() {
  if(loading)return;
  loading=true; $("refresh").disabled=true;
  try {
    let all=[];
    if(relay) {
      const r=await fetch(relay+"/issues",{cache:"no-store"});
      if(!r.ok) {
        const detail=await r.json().catch(()=>({}));
        throw Error(detail.error||"共用服務讀取失敗。");
      }
      all=await r.json();
      if(!Array.isArray(all))throw Error("共用服務回傳格式錯誤。");
    } else {
      for(let p=1;p<=10;p++) {
        const r=await fetch(publicApi+"?state=all&per_page=100&page="+p);
        if(!r.ok)throw Error("無法讀取公開 Issues，請稍後重試。");
        const batch=await r.json(); all.push(...batch.filter(i=>!i.pull_request));
        if(batch.length<100)break;
        if(p===10)throw Error("案件超過網頁讀取範圍。");
      }
    }
    issues=all; render();
    $("connection").textContent=relay?"● 共用服務已連線":"● 公開清單";
    $("message").textContent=relay?"":"尚未連接共用服務，目前僅可查看公開案件。";
  } catch(e) {
    $("connection").textContent="● 讀取失敗"; $("message").textContent=e.message;
  } finally { loading=false; $("refresh").disabled=false; }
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
  $("formMessage").textContent=relay?"":"尚未連接共用服務，無法儲存至 GitHub。";
  $("save").disabled=!relay;
  $("editor").showModal();
}
$("form").onsubmit=async e=>{
  e.preventDefault(); if(!relay)return;
  const title=$("title").value.trim(); if(!title)return;
  const body=rawMode?$("rawBody").value:format({"負責人":$("owner").value.trim(),
    "截止日期":$("due").value,"處理進度":$("progress").value,"案件備註":$("notes").value});
  const payload={title,body,state:$("editState").value};
  if(editing)payload.updated_at=editing.updated_at;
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
$("add").onclick=()=>openEdit();
$("close").onclick=$("cancel").onclick=()=>$("editor").close();
$("refresh").onclick=refresh;
$("search").oninput=$("state").onchange=render;
render(); refresh();
setInterval(()=>{if(!document.hidden && !$("editor").open)refresh();},relay?30000:300000);
