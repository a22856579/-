# 本機案件追蹤工作台

在電腦開啟白底工作台。即使尚未安裝 GitHub CLI，也可以先新增及編輯本機草稿。CLI 登入後可將草稿同步至 `a22856579/-` 的 Issues。

## 第一次使用 Windows

1. 安裝 [Node.js LTS](https://nodejs.org/en/download)。
2. 雙擊 `start-local.bat`。
3. 在瀏覽器開啟 http://127.0.0.1:8000/ 。
4. 若要同步 GitHub，安裝 [GitHub CLI](https://cli.github.com/)，在終端機執行 `gh auth login`，依登入流程使用具有此儲存庫使用權的帳號。Chrome 已登入不代表 CLI 已登入。
5. 回到工作台按「同步草稿」。

保持啟動視窗開啟。關閉自行啟動的視窗即可停止本機工作台。草稿保存在目前瀏覽器，清除瀏覽器資料可能使草稿消失。

## 使用範圍

每台電腦可各自啟動，資料共用於 GitHub Issues。此版本的本機網址只在該電腦上可開啟，手機無法直接開啟這個 localhost 網址。其他人也可使用 GitHub Issues 頁面操作。

GitHub Pages 的原網址尚未接上本機服務。請勿將 `server.js` 當成 Pages 上的後端使用。公開 Issues 內容可能被任何人看到。

## 問題排查

- 找不到 node 或 gh：安裝後重新開啟啟動視窗。
- 讀取或儲存失敗：確認 GitHub CLI 已登入且帳號可使用該儲存庫。
- 案件已被他人更新：保留目前編輯內容，重新讀取後比對。
