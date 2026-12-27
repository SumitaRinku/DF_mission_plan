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
| `src/art/` | 构建时内嵌的 WebP 干员立绘、地图与模式配图 |
| `tools/font.py` | 抽取标题字体，页面出现新字后要重跑 |

```
python tools/font.py
node build.mjs
node test.mjs
```

任务数据整理自 [kkrb.net](https://www.kkrb.net/?viewpage=view%2Fdepartment%2Fmg%2Fmission_guidance_gti_s12)（2026-12-27）。标题字体是 Noto Sans SC 的子集，使用 SIL OFL 1.1 许可。

## 美术来源

干员与场景图取自[三角洲行动官网](https://df.qq.com/main.shtml)，版权归原权利人所有。素材已缩小并转为 WebP，文件名对应[官网资源目录](https://game.gtimg.cn/images/dfm/cp/a20240906main/)下的同名 JPG。公开发布前请确认素材使用授权。

- `p4_img` 系列用于阶段横幅，`p3_img1` 用于支线设置及任意地图。
- `p7-m1-1` 至 `p7-m1-6` 依次为巴克什、潮汐监狱、航天基地、长弓溪谷、零号大坝、AZ3。阶段按钮使用场景作装饰，实际进图以规划页为准。
- 动作与物资图标为原创绘制。旧版地图剪影仍保留在 `src/scenes.js`，不再打包。

地图点位通过链接跳转到[官方地图工具](https://df.qq.com/cp/a20240729directory/)查看。

## 收集品预览

在任务进度或进图规划中，悬停带问号的类别格可查看达标物品，点击可固定，手机点按打开。按 Esc、点击关闭按钮或点空白处收起。示例按任务要求的最低品质起列出，具体判定以游戏为准。

物品名、品质与编号参考[三角洲行动数据库](https://sjz.u79.cn/items/propscollection/)，分类参考[物品使用指南](https://steamcommunity.com/sharedfiles/filedetails/?id=3544405069)。物品图标来自腾讯游戏资源（`https://playerhub.df.qq.com/playerhub/60004/object/{编号}.png`），版权归原权利人所有。维护时更新 `src/items.json` 和 `src/items/{编号}.webp`，运行构建即可内嵌到单文件页面。
