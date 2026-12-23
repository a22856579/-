const $ = id => document.getElementById(id);
const states = {
  "待處理": ["#eef1f5", "#526174"],
  "處理中": ["#e4efff", "#2459a3"],
  "待回覆": ["#fff1d6", "#915900"],
  "已完成": ["#e1f4e9", "#246b43"]
};
let cases = [], editing = null, selected = null, editingRevision = null;
let requestPending = false;
function valid(c) {
  return c && typeof c.id === "string" && typeof c.name === "string" &&
    typeof c.number === "string" && typeof c.owner === "string" &&
    Object.hasOwn(states, c.status) && typeof c.due === "string" &&
    (!c.due || /^\d{4}-\d{2}-\d{2}$/.test(c.due)) &&
    typeof c.notes === "string" && Number.isFinite(c.created);
}
async function refresh() {
  if (requestPending) return;
  requestPending = true;
  try {
    const res = await fetch("/api/cases", {cache:"no-store"});
    if (!res.ok) throw Error();
    const data = await res.json();
    if (!Array.isArray(data)) throw Error();
    cases = data.filter(valid);
    $("connection").textContent = "● 已連線 · 自動同步";
    render();
  } catch {
    $("connection").textContent = "● 連線失敗";
  } finally { requestPending = false; }
}
async function send(method, path, data) {
  try {
    const res = await fetch(path, {method, headers:{"Content-Type":"application/json"}, body:JSON.stringify(data)});
    const result = await res.json();
    if (!res.ok) throw Error(result.error || "儲存失敗");
    await refresh();
    return result;
  } catch (e) {
    alert(e.message || "連線失敗，請稍後再試。");
    return null;
  }
}
function uid() { return globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(36).slice(2); }
function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}
function days(due) {
  return Math.round((Date.parse(due + "T00:00:00Z") - Date.parse(today() + "T00:00:00Z")) / 86400000);
}
function overdue(c) { return c.status !== "已完成" && !!c.due && days(c.due) < 0; }
function soon(c) { return c.status !== "已完成" && !!c.due && days(c.due) >= 0 && days(c.due) <= 7; }
function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
function button(label, cls, fn) {
  const b = el("button", label, cls);
  b.type = "button"; b.onclick = fn; return b;
}
for (const s of Object.keys(states)) {
  $("status").add(new Option(s,s)); $("statusFilter").add(new Option(s,s));
}
function render() {
  const metrics = [
    ["全部案件", cases.length, "所有案件", "#3972bd"],
    ["處理中", cases.filter(c=>c.status==="處理中").length, "正在辦理", "#6394d8"],
    ["即將到期", cases.filter(soon).length, "未來 7 天內", "#d49331"],
    ["已逾期", cases.filter(overdue).length, "尚未完成", "#cf5555"]
  ];
  $("stats").replaceChildren(...metrics.map(([label,n,note,color])=>{
    const box=el("div",undefined,"stat"); box.style.setProperty("--accent",color);
    box.append(el("div",label,"statlabel"),el("div",n,"statnum"),el("div",note,"statnote")); return box;
  }));
  const q=$("search").value.trim().toLocaleLowerCase(), status=$("statusFilter").value;
  const list=cases.filter(c=>(!status||c.status===status) &&
    [c.name,c.number,c.owner].some(v=>v.toLocaleLowerCase().includes(q)));
  list.sort($("sort").value==="new" ? (a,b)=>b.created-a.created :
    (a,b)=>(a.due||"9999").localeCompare(b.due||"9999") || b.created-a.created);
  $("count").textContent = `顯示 ${list.length} 筆，共 ${cases.length} 筆`;
  $("rows").replaceChildren();
  for (const c of list) {
    const tr=el("tr"), name=el("td");
    name.append(button(c.name,"casename",()=>showDetail(c.id)),el("div",c.number,"caseid"));
    const st=el("td"), badge=el("span",c.status,"badge");
    badge.style.setProperty("--bg",states[c.status][0]); badge.style.setProperty("--fg",states[c.status][1]); st.append(badge);
    const due=el("td",c.due || "未設定",overdue(c)?"late":soon(c)?"soon":"");
    if(overdue(c)) due.append(el("div","已逾期","caseid"));
    const ops=el("td");
    ops.append(button("編輯","rowbtn",()=>openEditor(c.id)),button("刪除","rowbtn delete",async()=>{
      if(confirm(`確定刪除「${c.name}」？此操作無法復原。`)) await send("DELETE","/api/cases/"+encodeURIComponent(c.id),{revision:c.revision});
    }));
    tr.append(name,st,el("td",c.owner||"未指派"),due,ops); $("rows").append(tr);
  }
  $("empty").hidden=!!list.length;
}
function openEditor(id=null) {
  editing=id;
  const c=cases.find(x=>x.id===id);
  editingRevision=c?.revision ?? null;
  $("caseForm").reset(); $("formTitle").textContent=c?"編輯案件":"新增案件";
  for(const field of ["name","number","owner","due","notes"]) $(field).value=c?.[field]||"";
  $("status").value=c?.status||"待處理";
  $("editor").showModal();
}
function showDetail(id) {
  const c=cases.find(x=>x.id===id); if(!c)return;
  selected=id;
  const dl=el("dl");
  const updated=c.updated ? new Date(c.updated).toLocaleString("zh-TW") : "未記錄";
  for(const [label,value] of [["案件名稱",c.name],["案件編號",c.number],["狀態",c.status],["負責人",c.owner||"未指派"],["截止日期",c.due||"未設定"],["更新時間",updated],["備註",c.notes||"無"]]) {
    dl.append(el("dt",label),el("dd",value));
  }
  $("detailBody").replaceChildren(dl); $("detail").showModal();
}
$("caseForm").onsubmit=async e=>{
  e.preventDefault();
  const name=$("name").value.trim(); if(!name){$("name").focus();return;}
  const old=cases.find(c=>c.id===editing);
  const id=editing||uid();
  const c={id,name,number:$("number").value.trim()||old?.number||"CASE-"+id.slice(0,8).toUpperCase(),
    owner:$("owner").value.trim(),status:$("status").value,due:$("due").value,
    notes:$("notes").value.trim(),created:old?.created||Date.now()};
  const submit=$("caseForm").querySelector('[type="submit"]');
  submit.disabled=true;
  try {
    const result=editing
      ? await send("PUT","/api/cases/"+encodeURIComponent(id),{...c,revision:editingRevision})
      : await send("POST","/api/cases",c);
    if(result) $("editor").close();
  } finally { submit.disabled=false; }
};
$("add").onclick=()=>openEditor();
$("close").onclick=$("cancel").onclick=()=>$("editor").close();
$("detailClose").onclick=()=>$("detail").close();
$("detailEdit").onclick=()=>{$("detail").close();openEditor(selected);};
for(const id of ["search","statusFilter","sort"]) $(id).addEventListener("input",render);
$("export").onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(cases,null,2)],{type:"application/json"}));
  const a=el("a"); a.href=url; a.download="案件備份-"+today()+".json"; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$("import").onclick=()=>$("file").click();
$("file").onchange=async()=>{
  const f=$("file").files[0]; if(!f)return;
  try {
    const data=JSON.parse(await f.text());
    if(!Array.isArray(data)||!data.every(valid)||new Set(data.map(c=>c.id)).size!==data.length) throw Error();
    if(confirm("匯入將新增尚未存在的案件，現有案件會保留。確定繼續？")) {
      const result=await send("POST","/api/cases",data);
      if(result) alert(`已新增 ${result.added} 筆案件。`);
    }
  } catch { alert("檔案格式不正確，請選擇此工作台匯出的 JSON 備份。"); }
  finally { $("file").value=""; }
};
render();
refresh();
setInterval(refresh, 5000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden) refresh();});
