# 本機案件追蹤工作台

在電腦開啟白底工作台，透過 GitHub CLI 讀寫 `a22856579/-` 的 Issues。每次儲存會直接送到 GitHub，清單每 30 秒重新讀取。

## 第一次使用 Windows

1. 安裝 [Node.js LTS](https://nodejs.org/en/download)。
2. 安裝 [GitHub CLI](https://cli.github.com/)。
3. 在終端機執行 `gh auth login`，依 GitHub CLI 的登入流程登入具有此儲存庫使用權的帳號。Chrome 已登入不代表 CLI 已登入。
4. 雙擊 `start-local.bat`。
5. 在瀏覽器開啟 http://127.0.0.1:8000/ 。

保持啟動視窗開啟。關閉視窗即可停止本機工作台。

## 使用範圍

每台電腦可各自啟動，資料共用於 GitHub Issues。此版本的本機網址只在該電腦上可開啟，手機無法直接開啟這個 localhost 網址。其他人也可使用 GitHub Issues 頁面操作。

GitHub Pages 的原網址尚未接上本機服務。請勿將 `server.js` 當成 Pages 上的後端使用。公開 Issues 內容可能被任何人看到。

## 問題排查

- 找不到 node 或 gh：安裝後重新開啟啟動視窗。
- 讀取或儲存失敗：確認 GitHub CLI 已登入且帳號可使用該儲存庫。
- 案件已被他人更新：保留目前編輯內容，重新讀取後比對。
