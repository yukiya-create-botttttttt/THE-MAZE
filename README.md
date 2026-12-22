# THE MAZE｜未知迷域

一款受 1981 年《3D Monster Maze》概念啟發的第一人稱 3D 復古恐怖迷宮逃脫網頁遊戲。  
採用 **HTML5 + CSS3 + Vanilla JavaScript + Three.js + Web Audio API** 開發，無須後端、資料庫或外部框架，可直接部署至 GitHub Pages。

## 遊戲特色

- 第一人稱 3D 探索與復古 PS1 / Low Poly 混凝土迷宮場景
- 程序化生成牆面、地板、天花板材質與出口標示（無須額外圖片素材）
- 網格地圖與 BFS 尋路怪物 AI（巡邏、搜尋、追逐，遵守通道不穿牆）
- Web Audio API 程序化音效（環境低頻壓迫音、腳步聲、心跳聲、警示低音）
- 復古氛圍層（暗角、CRT 掃描線、輕微顆粒、危險紅暈與霧氣視距）
- 完整跨裝置支援（電腦 Pointer Lock + 手機多點觸控虛擬搖桿與滑動視角）

## 專案結構

```text
.
├── index.html          # 網站與遊戲介面（主選單、HUD、暫停、勝敗、說明與設定）
├── style.css           # 極簡恐怖配色、復古效果層與響應式設計
├── game.js             # Three.js 場景、玩家控制、BFS 怪物 AI、音效引擎
├── assets/
│   └── three.min.js    # 本地打包之 Three.js r147 函式庫（離線可用）
└── README.md           # 說明文件
```

## 操作說明

### 電腦端（Desktop）
- `W` / `A` / `S` / `D`（或方向鍵）：前後左右移動
- 滑鼠：點擊畫面鎖定游標（Pointer Lock）以旋轉第一人稱視角
- `ESC`：暫停遊戲／解除滑鼠鎖定（解除鎖定時自動暫停）

### 手機與平板（Mobile / Tablet）
- 左下角虛擬搖桿：控制移動
- 右半畫面滑動：控制視角（支援多點觸控同時操作）
- 右上角按鈕：暫停遊戲
- 建議使用橫向模式遊玩（不強制鎖定方向）

## 本地啟動方式

由於瀏覽器安全性與音效／鎖定 API 限制，建議透過本地靜態伺服器開啟：

### 使用 Node.js
```bash
npx serve .
```
（或使用內建 HTTP server、VS Code **Live Server** 擴充套件開啟 `index.html`）

### 使用 Python
```bash
python -m http.server 8000
```
接著在瀏覽器開啟 `http://localhost:8000`。

## 部署至 GitHub Pages

1. 將整個專案資料夾推送至 GitHub 儲存庫。
2. 前往儲存庫的 **Settings → Pages**。
3. 在 **Build and deployment** 選擇 **Deploy from a branch**。
4. Branch 選擇 `main`（或你的主要分支），資料夾選擇 `/ (root)`，點擊 **Save**。
5. 等待數十秒即可透過 `https://<你的帳號>.github.io/<儲存庫名稱>/` 遊玩。

本專案所有資源皆使用相對路徑（`./style.css`、`./game.js`、`./assets/three.min.js`），完全相容 GitHub Pages 子路徑部署。
