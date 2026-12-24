# 案件追蹤工作台

網頁提供案件新增、修改與共用清單。GitHub Pages 可繼續使用原網址。

## 目前狀態

`config.js` 的共用服務網址尚未填入。此時網頁只讀取公開 GitHub Issues，儲存按鈕停用。線上版本尚未更新。

## 共用服務介面

共用服務須將資料讀寫至 `a22856579/-` 的 GitHub Issues，並提供下列端點。部署完成後，在 `config.js` 填入服務的基礎網址。

- GET /issues 回傳 Issue 陣列，每筆包含 number、title、body、state、updated_at。state 為 open 或 closed。
- POST /issues 接收 title、body、state，建立案件。成功時回傳成功狀態碼。
- PATCH /issues/{number} 接收 title、body、state、updated_at。若案件版本已變更，回傳 409。

網頁會每 30 秒重新讀取共用清單。服務需支援從 GitHub Pages 網址使用瀏覽器呼叫。服務的建立與部署尚未完成。

## 發佈檔案

將 index.html、app.js、config.js、style.css 放在 GitHub Pages 發佈來源。共用服務未就緒前，網頁無法回傳修改。

公開 Issues 的內容可被其他人看到，請勿放入機密資料。
