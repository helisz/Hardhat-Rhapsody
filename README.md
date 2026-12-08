# 工地狂想曲：百炼钢筋 (Hardhat Rhapsody)

基于 **HTML5 + TypeScript + Vite + PixiJS v8** 开发的竖屏街机肉鸽打砖块游戏，全程适配手机浏览器触控与 PC 键鼠操作。

## 🎮 在线试玩（GitHub Pages）

👉 **[https://helisz.github.io/Hardhat-Rhapsody/](https://helisz.github.io/Hardhat-Rhapsody/)**

> 手机浏览器访问后支持「添加到主屏幕」，可作为全屏 PWA 独立运行。

## ✨ 核心玩法特色

- **6 种异形钢筋与真实法线反弹**：水平工字钢、深 U 型兜槽、反弧弹簧弓、加长重型梁、波纹高压钢、锯齿磁力叉——渲染与物理共用同一曲面函数，根据击打点切线斜率实时计算反弹角度，每种钢筋配有专属战技。
- **动作打击感与多端操控**：
  - **手机端**：屏幕左右滑动 1:1 控制钢筋，上滑或点击右下【上挑重击】触发暴击穿甲与顿帧震屏，左下释放专属战技。
  - **电脑端**：鼠标移动控制钢筋，左键上挑重击，右键释放战技，空格 / `Esc` 呼出半透明毛玻璃暂停菜单。
- **丰富砖块生态与多阶段 Boss 战**：红砖、水泥砖、钢板装甲、煤气罐连锁爆破、高压电箱麻痹、油桶沥青减速、水泥搅拌机、补给砖；6 种关卡地形、6 种波次词缀，以及第 5 波 **巨型盾构机**、第 10 波 **多臂塔吊领主**、第 15 波 **巨型液压打桩机**。
- **肉鸽构筑与局外成长**：15 张战间强化卡（含 3 张跨流派联动卡 + 3 流派共鸣羁绊）、工地工坊永久天赋与图纸精炼、破拆球皮肤、成就奖励与 TOP 5 工地战报。
- **内置调试工具**：支持 `0.25x / 0.5x / 1x / 2x / 3x` 游戏速度切换与完整 **开发者模式（DEV）** 菜单。

## 🛠️ 本地开发与构建

```bash
npm install
npm run dev -- --host
```

生产构建：

```bash
npm run build
```

## 🚀 GitHub Pages 自动部署

仓库已内置 [.github/workflows/deploy.yml](.github/workflows/deploy.yml)。在 GitHub 仓库的 **Settings → Pages → Build and deployment → Source** 中选择 **GitHub Actions**，每次推送到 `main` 分支都会自动构建并发布到 `https://helisz.github.io/Hardhat-Rhapsody/`。
