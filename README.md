# 蓝生万象 · 2026 知乎黑客松新增作品

队伍：**看山有颗星**。以南通蓝印花布为灵感的 AI 花衣与 3D 纸人互动体验。

[立即体验](https://blueprint.chipai.cc/heritage.html) · [计划书](https://blueprint.chipai.cc/submission/product-plan.pdf) · [演示视频](https://blueprint.chipai.cc/submission/demo.html) · [运行与实现说明](README_HERITAGE.md)

以下保留既有 Blueprint 底座说明；新增作品的能力边界以 README_HERITAGE.md 为准。

---

# 蓝图纸人 · Blueprint Paper Studio

参考赛博刘看山的产品组织方式，基于原有 Three.js 角色工程提供我的纸人、角色图鉴、创意工坊和浏览器本地作品库。保留 17 种动作姿态、10 种表情、换装、GLB 与透明 PNG 导出。

## 本地与部署

需要 Node.js 22 或更新版本。运行 npm ci、npm run dev。部署运行 npm run deploy；wrangler.jsonc 使用 Workers Static Assets 托管 dist，并将 /api/* 交给 Worker。npm test 验证本地图片服务与 Worker 接口；npm run build 构建三个页面。

- index.html：主页、方案工坊、作品库。
- studio.html：原有 3D 编辑器、图片工作台。
- paper-people.html：3D 情绪图鉴。
- worker/index.js：云端 API；/api/health 为健康检查。

## AI 配置

默认不启用有费用的 AI 接口。本地关键词方案始终可用，明确标注不使用 AI，不生成新拓扑。启用 AI 需通过 wrangler secret put 设置 STUDIO_TOKEN（创作者访问码），以及 AI_API_KEY、AI_MODEL。AI_BASE_URL 可选，默认 https://api.deepseek.com，要求兼容 chat/completions 和 JSON 输出。

图片生成另外设置 OPENAI_API_KEY，OPENAI_IMAGE_MODEL 默认沿用原项目的 gpt-image-2；实际可用性取决于账号权限。所有密钥只存 Workers Secrets，不能写入 VITE_ 环境变量或 Git。访问码在表单中临时输入，不存浏览器。AI 接口当前面向受控创作者使用，公开开放前应增加用户身份与配额管理。

本地 Vite 的图片 API 沿用 server/images.mjs；完整线上路由可在构建后使用 npm run dev:worker 验证。

## 数据与边界

我的作品保存于当前浏览器 localStorage，可下载 JSON 备份；尚未实现云端账号同步。3D 模型来自项目已有资产和程序化角色，不是通用文生 3D 服务。PNG 可作 ESP32 屏幕素材，但当前没有设备连接或固件刷写功能。未复制赛博刘看山品牌素材或调用其私有服务。

模型与原画沿用用户提供材料，仓库不额外宣称第三方素材的再授权许可。
