const $=id=>document.getElementById(id);
const base="https://github.com/a22856579/-/issues";
const api="https://api.github.com/repos/a22856579/-/issues";
let issues=[], loading=false;
const draftKey="github-issue-edit-drafts-v1";
let drafts={}, editingNumber=null;
try { drafts=JSON.parse(localStorage.getItem(draftKey)||"{}"); } catch { drafts={}; }
function saveDrafts() {
  try { localStorage.setItem(draftKey,JSON.stringify(drafts)); return true; }
  catch { alert("無法儲存本機草稿。"); return false; }
}
function el(tag,text,cls) {
  const n=document.createElement(tag);
  if(text!==undefined)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function field(body,label) {
  const lines=(body||"").split(/\r?\n/), i=lines.findIndex(l=>l.trim()==="### "+label);
  if(i<0)return "";
  for(const l of lines.slice(i+1)) {
    if(l.trim().startsWith("#"))return "";
    if(l.trim())return l.trim();
  }
  return "";
}
function link(text,url,cls) {
  const a=el("a",text,cls); a.href=url; a.target="_blank"; a.rel="noopener"; return a;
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
    const draft=drafts[i.number];
    const tr=el("tr"), name=el("td",draft?.title||i.title), op=el("td");
    name.append(el("div","#"+i.number,"caseid"));
    if(draft) name.append(el("div","本機草稿","soon"));
    op.append(link("編輯草稿","#","rowbtn"));
    op.firstChild.onclick=e=>{e.preventDefault(); openEdit(i);};
    const body=draft?.body??i.body;
    const stateText=i.state==="closed"?"已結案":field(body,"處理進度")||"未結案";
    tr.append(name,el("td",stateText),el("td",field(body,"負責人")||i.assignees?.map(a=>a.login).join("、")||"未指派"),
      el("td",field(body,"截止日期")||"未設定"),op); return tr;
  }));
  $("count").textContent="顯示 "+list.length+" 筆，共 "+issues.length+" 筆";
}
async function refresh() {
  if(loading)return;
  loading=true; $("refresh").disabled=true;
  try {
    const all=[];
    for(let p=1;p<=10;p++) {
      const r=await fetch(api+"?state=all&per_page=100&page="+p);
      if(!r.ok)throw Error(r.status===403||r.status===429?"GitHub 讀取次數暫時受限，請稍後再試。":"無法讀取公開 Issues，請確認儲存庫與 Issues 已啟用。");
      const batch=await r.json();
      all.push(...batch.filter(i=>!i.pull_request));
      if(batch.length<100)break;
      if(p===10)throw Error("案件數量超過網頁讀取範圍，請至 GitHub Issues 查看。");
    }
    issues=all;
    let changed=false;
    for(const i of issues) {
      if(drafts[i.number] && drafts[i.number].title===i.title && drafts[i.number].body===(i.body||"")) {
        delete drafts[i.number]; changed=true;
      }
    }
    if(changed) saveDrafts();
    render(); $("connection").textContent="● 已連線"; $("message").textContent="";
  } catch(e) { $("connection").textContent="● 讀取失敗"; $("message").textContent=e.message; }
  finally { loading=false; $("refresh").disabled=false; }
}
function openEdit(issue) {
  editingNumber=issue.number;
  const draft=drafts[issue.number];
  $("editTitle").value=draft?.title??issue.title;
  $("editBody").value=draft?.body??issue.body??"";
  $("editGithub").href=base+"/"+issue.number;
  $("editMessage").textContent="";
  $("editDialog").showModal();
}
$("editClose").onclick=()=>$("editDialog").close();
$("editForm").onsubmit=e=>{
  e.preventDefault();
  const title=$("editTitle").value.trim(); if(!title)return;
  const old=drafts[editingNumber];
  drafts[editingNumber]={title,body:$("editBody").value};
  if(!saveDrafts()) { if(old)drafts[editingNumber]=old; else delete drafts[editingNumber]; return; }
  render(); $("editMessage").textContent="已存本機草稿，尚未同步至 GitHub。";
};
$("discardEdit").onclick=()=>{
  if(!confirm("確定捨棄本機草稿？"))return;
  delete drafts[editingNumber]; saveDrafts(); $("editDialog").close(); render();
};
async function copyField(id) {
  const node=$(id);
  try { await navigator.clipboard.writeText(node.value); $("editMessage").textContent="已複製，可到 GitHub 貼上。"; }
  catch { node.focus(); node.select(); $("editMessage").textContent="請手動複製已選取的文字。"; }
}
$("copyTitle").onclick=()=>copyField("editTitle");
$("copyBody").onclick=()=>copyField("editBody");
$("add").onclick=()=>{$("form").reset();$("editor").showModal();};
$("close").onclick=()=>$("editor").close();
$("form").onsubmit=e=>{
  e.preventDefault();
  const title=$("title").value.trim(); if(!title)return;
  const body="### 負責人\n\n"+$("owner").value+"\n\n### 截止日期\n\n"+$("due").value+
    "\n\n### 處理進度\n\n"+$("progress").value+"\n\n### 案件備註\n\n"+$("notes").value;
  const url=base+"/new?"+new URLSearchParams({title,body});
  const a=link("",url,""); document.body.append(a); a.click(); a.remove();
  $("editor").close(); $("message").textContent="請在 GitHub 送出案件，完成後按重新整理。";
};
$("refresh").onclick=refresh;
$("search").oninput=$("state").onchange=render;
render(); refresh();
setInterval(()=>{if(!document.hidden)refresh();},300000);
