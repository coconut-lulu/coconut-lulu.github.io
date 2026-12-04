# 李玟 · Coco

AI 产品个人主页与作品集。

**访问网站：https://coconut-lulu.github.io/**

网站介绍小店导演、广告复刻工作流、视频素材验收 Agent，以及模型评测和商业化策略实践。包含可交互的 3D 人物、视频作品和简历下载。

## 发布方式

GitHub Pages 从 `main` 分支根目录发布，首页文件为 `index.html`，HTTPS 已开启。`.nojekyll` 保证 `_shared` 等目录正常发布。

页面已配置搜索摘要、规范网址、结构化个人资料、`robots.txt` 和 `sitemap.xml`。搜索结果是否出现及其排名由搜索引擎决定。

## 更新网站

修改 `index.html` 和 `assets` 中的对应文件后，提交并推送到 `main`，GitHub Pages 会自动发布。保留 `robots.txt`、`sitemap.xml` 和 `.nojekyll`。

AI 工具入口独立于静态主页。素材验收台：https://profound-kheer-c5028b.netlify.app/review/ ，无需登录即可上传参考片与待检片，用方舟视频理解模型检查画面、定位问题，并在复核通过后试修。每条视频限 90 秒 / 80 MB，每访客每天 3 次 AI 调用（含试修复核）；结果在 1 小时后过期，也可主动清除。飞书原文按原文权限访问。

## 3D 加载

网页提前异步下载 `portrait-3d.88133f368d.glb.gz`（约 3.19 MB），浏览器解压后加载；不支持流式解压的浏览器使用同名 `.glb`。普通页面交互无需等待模型。首张画面保留到 3D 真正绘制完毕，详情里的对照视频在展开后才下载。

人物主体采用保守的面片精简；原始贴图、贴纸、双眼网格与眼睛追踪校准数据保留。眼睛遮罩转为像素一致的无损 WebP。更新模型时生成新的文件名，并同步修改首页下载地址；眼睛校准数据在 `portrait-data.v1.js`。`portrait-model.js` 仅供双击本地 HTML 时兼容使用，在线页面不再下载它。
