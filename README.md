# 三角洲行动 S12 3×3 安全箱任务规划

成品就是根目录的 `index.html`，一个文件，不需要服务器和网络，双击能用，发给别人也能用。

在线使用：https://sumitarinku.github.io/DF_mission_plan/

## 部署

把 `index.html` 传到任意静态托管（GitHub Pages、Cloudflare Pages、自己的服务器）即可。放到网址上之后，“分享”里会多出可以直接打开的链接。

## 修改

| 文件 | 内容 |
|---|---|
| `src/data.js` | 任务数据，换赛季只改这里 |
| `src/icons.js` | 动作与物资图标 |
| `src/planner.js` | 排局、结算、进度码、文字识别 |
| `src/app.js` `src/style.css` `src/index.html` | 界面 |
| `tools/scenes.mjs` | 地图场景剪影，生成 `src/scenes.js` |
| `tools/font.py` | 抽取标题字体，页面出现新字后要重跑 |

```
python tools/font.py
node build.mjs
node test.mjs
```

任务数据整理自 [kkrb.net](https://www.kkrb.net/?viewpage=view%2Fdepartment%2Fmg%2Fmission_guidance_gti_s12)（2026-12-27）。标题字体是 Noto Sans SC 的子集，使用 SIL OFL 1.1 许可。

地图场景和图标均为原创绘制，不含游戏内素材。地图点位通过链接跳转到[官方地图工具](https://df.qq.com/cp/a20240729directory/)查看。
