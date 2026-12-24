const repo = "a22856579/-";
const issueBase = "https://github.com/" + repo + "/issues";
const api = "https://api.github.com/repos/" + repo + "/issues";
const $ = id => document.getElementById(id);
let issues = [], loading = false, loaded = false;

const template = "### 負責人\n\n請填寫姓名\n\n### 截止日期\n\nYYYY-MM-DD\n\n### 處理進度\n\n待處理\n\n### 案件備註\n\n";
$("newIssue").href = issueBase + "/new?" + new URLSearchParams({title:"", body:template});
$("allIssues").href = issueBase;
function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
function link(label, url, cls) {
  const a = el("a", label, cls);
  a.href = url; a.target = "_blank"; a.rel = "noopener";
  return a;
}
function field(body, label) {
  const lines = (body || "").split(/\r?\n/);
  const i = lines.findIndex(l => l.trim() === "### " + label);
  if (i < 0) return "";
  for (const line of lines.slice(i+1)) {
    const value=line.trim();
    if (value.startsWith("#")) return "";
    if (value) return value;
  }
  return "";
}
function owner(issue) {
  return issue.assignees?.map(a=>a.login).join("、") || field(issue.body,"負責人").replace("請填寫姓名","") || "未指派";
}
function due(issue) {
  const value = field(issue.body,"截止日期");
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}
function status(issue) {
  if (issue.state === "closed") return "已結案";
  return field(issue.body,"處理進度") || "未結案";
}
function isLate(issue) {
  const d = due(issue);
  const now = new Date();
  const today = [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
  return issue.state === "open" && d && d < today;
}
function render() {
  const metrics = [
    ["全部案件",issues.length,"所有案件","#3972bd"],
    ["未結案",issues.filter(i=>i.state==="open").length,"尚未關閉","#6394d8"],
    ["已結案",issues.filter(i=>i.state==="closed").length,"已關閉","#4baf7c"],
    ["已逾期",issues.filter(isLate).length,"尚未結案","#cf5555"]
  ];
  $("stats").replaceChildren(...metrics.map(([label,n,note,color])=>{
    const box=el("div",undefined,"stat"); box.style.setProperty("--accent",color);
    box.append(el("div",label,"statlabel"),el("div",n,"statnum"),el("div",note,"statnote")); return box;
  }));
  const q=$("search").value.trim().toLowerCase(), state=$("state").value;
  const list=issues.filter(i=>(!state||i.state===state) &&
    [i.title,String(i.number),owner(i)].some(v=>v.toLowerCase().includes(q)));
  $("rows").replaceChildren(...list.map(i=>{
    const tr=el("tr"), name=el("td"), st=el("td"), d=el("td",due(i)||"未設定",isLate(i)?"late":"");
    name.append(link(i.title,issueBase+"/"+i.number,"casename"),el("div","#"+i.number,"caseid"));
    const badge=el("span",status(i),"badge");
    badge.style.setProperty("--fg",i.state==="closed"?"#246b43":"#2459a3");
    st.append(badge);
    const op=el("td"); op.append(link("開啟／修改 ↗",issueBase+"/"+i.number,"rowbtn"));
    tr.append(name,st,el("td",owner(i)),d,op); return tr;
  }));
  $("count").textContent = loaded ? "顯示 "+list.length+" 筆，共 "+issues.length+" 筆" : "尚未取得案件";
  $("empty").hidden = !loaded || !!list.length;
}
async function refresh() {
  if (loading) return;
  loading=true; $("refresh").disabled=true; $("error").hidden=true;
  try {
    const all=[];
    for(let page=1; page<=10; page++) {
      const r=await fetch(api+"?state=all&per_page=100&page="+page);
      if(!r.ok) throw Error(r.status===403 || r.status===429
        ? "GitHub 暫時限制讀取次數，請稍後再試。"
        : "無法讀取案件。請確認儲存庫公開且已啟用 Issues。");
      const batch=await r.json();
      if(!Array.isArray(batch)) throw Error("GitHub 回傳資料格式錯誤。");
      all.push(...batch.filter(i=>!i.pull_request));
      if(batch.length<100) break;
      if(page===10) throw Error("案件超過此頁面可讀取的範圍，請至 GitHub Issues 查看完整清單。");
    }
    issues=all; loaded=true;
    $("connection").textContent="● 已連線";
    render();
  } catch(e) {
    $("connection").textContent="● 讀取失敗";
    $("error").textContent=e.message || "連線失敗，請稍後重試。";
    $("error").hidden=false;
  } finally { loading=false; $("refresh").disabled=false; }
}
$("refresh").onclick=refresh;
$("search").oninput=render;
$("state").onchange=render;
render(); refresh();
setInterval(()=>{if(!document.hidden) refresh();},600000);
