const $=id=>document.getElementById(id);
const storageKey="case-tracker-browser-v2";
const publicApi="https://api.github.com/repos/a22856579/-/issues";
let cases=[], editing=null, rawMode=false, initialized=false;
function el(tag,text,cls) {
  const n=document.createElement(tag);
  if(text!==undefined)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function valid(c) {
  return c && typeof c.id==="string" && (Number.isSafeInteger(c.number) || typeof c.number==="string") &&
    typeof c.title==="string" && typeof c.body==="string" && ["open","closed"].includes(c.state);
}
function save(next) {
  try { localStorage.setItem(storageKey,JSON.stringify(next)); }
  catch { alert("無法儲存，請確認瀏覽器允許本機儲存。"); return false; }
  cases=next; initialized=true; render(); return true;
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
  const metrics=[["全部案件",cases.length,"本機清單"],["未結案",cases.filter(i=>i.state==="open").length,"尚未關閉"],
    ["已結案",cases.filter(i=>i.state==="closed").length,"已關閉"]];
  $("stats").replaceChildren(...metrics.map(([label,n,note],index)=>{
    const box=el("div",undefined,"stat"); box.style.setProperty("--accent",["#3972bd","#6394d8","#4baf7c"][index]);
    box.append(el("div",label,"statlabel"),el("div",n,"statnum"),el("div",note,"statnote")); return box;
  }));
  const q=$("search").value.trim().toLowerCase(), state=$("state").value;
  const list=cases.filter(i=>(!state||i.state===state) && (i.title+" "+i.number).toLowerCase().includes(q));
  $("rows").replaceChildren(...list.map(i=>{
    const s=sections(i.body)||{}, tr=el("tr"), name=el("td",i.title), op=el("td");
    name.append(el("div","#"+i.number,"caseid"));
    const b=el("button","編輯","rowbtn"); b.type="button"; b.onclick=()=>openEdit(i); op.append(b);
    tr.append(name,el("td",i.state==="closed"?"已結案":s["處理進度"]||"未結案"),
      el("td",s["負責人"]||"未指派"),el("td",s["截止日期"]||"未設定"),op); return tr;
  }));
  $("count").textContent="顯示 "+list.length+" 筆，共 "+cases.length+" 筆";
}
function openEdit(item=null) {
  editing=item;
  const body=item?.body||"", s=sections(body);
  rawMode=!!item && (!s || format(s)!==body.replace(/\r\n/g,"\n") ||
    !["待處理","處理中","待回覆"].includes(s["處理進度"]));
  $("structured").hidden=rawMode; $("rawLabel").hidden=!rawMode;
  $("formTitle").textContent=item?"編輯案件":"新增案件";
  $("title").value=item?.title||""; $("owner").value=s?.["負責人"]||"";
  $("due").value=s?.["截止日期"]||""; $("progress").value=s?.["處理進度"]||"待處理";
  $("notes").value=s?.["案件備註"]||""; $("rawBody").value=body;
  $("editState").value=item?.state||"open"; $("delete").hidden=!item;
  $("formMessage").textContent="儲存後僅保留於此瀏覽器。";
  $("editor").showModal();
}
$("form").onsubmit=e=>{
  e.preventDefault();
  const title=$("title").value.trim(); if(!title)return;
  const body=rawMode?$("rawBody").value:format({"負責人":$("owner").value.trim(),
    "截止日期":$("due").value,"處理進度":$("progress").value,"案件備註":$("notes").value});
  const id=editing?.id||globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random();
  const number=editing?.number||Math.max(0,...cases.map(c=>c.number).filter(Number.isSafeInteger))+1;
  const item={id,number,title,body,state:$("editState").value};
  const next=editing?cases.map(c=>c.id===id?item:c):[item,...cases];
  if(save(next)) { $("editor").close(); $("message").textContent="已儲存至此瀏覽器。"; }
};
$("delete").onclick=()=>{
  if(!editing || !confirm("確定刪除此瀏覽器中的案件？"))return;
  if(save(cases.filter(c=>c.id!==editing.id))) { $("editor").close(); $("message").textContent="已刪除本機案件。"; }
};
$("add").onclick=()=>openEdit();
$("close").onclick=$("cancel").onclick=()=>$("editor").close();
$("search").oninput=$("state").onchange=render;
$("export").onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(cases,null,2)],{type:"application/json"}));
  const a=el("a"); a.href=url; a.download="案件備份.json"; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$("import").onclick=()=>$("file").click();
$("file").onchange=async()=>{
  const f=$("file").files[0]; if(!f)return;
  try {
    const data=JSON.parse(await f.text());
    if(!Array.isArray(data)||!data.every(valid)||new Set(data.map(c=>c.id)).size!==data.length)throw Error();
    if(confirm("匯入將取代目前瀏覽器的案件。確定繼續？"))save(data);
  } catch { alert("備份格式不正確。"); }
  finally { $("file").value=""; }
};
try {
  const saved=localStorage.getItem(storageKey);
  if(saved!==null) {
    const data=JSON.parse(saved);
    if(!Array.isArray(data)||!data.every(valid))throw Error();
    cases=data; initialized=true;
  } else {
    const old=JSON.parse(localStorage.getItem("case-workspace-v1")||"null");
    if(Array.isArray(old) && old.length) {
      const migrated=old.filter(c=>c && typeof c.name==="string").map((c,i)=>({
        id:typeof c.id==="string"?c.id:"legacy-"+i,
        number:typeof c.number==="string" && c.number?c.number:i+1,
        title:c.name,state:c.status==="已完成"?"closed":"open",
        body:format({"負責人":c.owner||"","截止日期":c.due||"",
          "處理進度":c.status==="已完成"?"待處理":c.status||"待處理","案件備註":c.notes||""})
      }));
      if(migrated.every(valid))save(migrated);
    }
  }
} catch { $("message").textContent="無法讀取本機資料，請檢查瀏覽器儲存設定。"; }
render();
// Copy public Issues once for a new browser. Later edits remain local.
async function initialCopy() {
  if(initialized)return;
  try {
    const all=[];
    for(let p=1;p<=10;p++) {
      const r=await fetch(publicApi+"?state=all&per_page=100&page="+p);
      if(!r.ok)throw Error();
      const batch=await r.json(); all.push(...batch.filter(i=>!i.pull_request));
      if(batch.length<100)break;
      if(p===10)throw Error();
    }
    if(initialized)return;
    const copy=all.map(i=>({id:"issue-"+i.number,number:i.number,title:i.title,body:i.body||"",state:i.state}));
    if(save(copy))$("message").textContent="已複製公開 Issues 至本機。後續修改僅存此瀏覽器。";
  } catch {
    if(!initialized)$("message").textContent="無法讀取公開清單，仍可新增本機案件。";
  }
}
initialCopy();
