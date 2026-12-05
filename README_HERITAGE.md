# 蓝生万象｜看山有颗星

2026 知乎黑客松新增作品：以南通蓝印花布为灵感，将心愿、现代原创纹样、简化工艺体验与 3D 蓝图纸人结合。

- [免登录体验](https://blueprint.chipai.cc/heritage.html)
- [产品说明计划书](https://blueprint.chipai.cc/submission/product-plan.pdf)
- [真实网页演示](https://blueprint.chipai.cc/submission/demo.html)

## 已实现

Cloudflare Workers AI（Qwen 3.8 27B）按心愿推荐六种白名单纹样之一及原创祝福；Three.js 将程序绘制的纹样映射到纸人花衣；可调密度、切换刻版/刮浆/染色示意、拖动旋转，导出 PNG 和 JSON。AI 不可用时可显式选择本地规则推荐，界面保留来源区分。当前以官方资料链接和知乎搜索深链延伸阅读，没有接入知乎 API 或 OAuth。

六种纹样是现代原创演绎，不是历史花版复原。工艺体验经过简化，不替代实际技艺培训。既有硬件体感原型不等于此次非遗主题已上传硬件；主题自动同步仍待开发。

## 运行

需要 Node.js 22。运行 `npm ci`、`npm run dev` 后访问 `/heritage.html`，可操作本地推荐和 3D。Vite 开发服务器不提供新 AI 接口。需要在线 AI 时先 `npm run build` 再 `npm run dev:worker`，通过 Wrangler 登录并配置有 Workers AI 权限的自己的账号。克隆部署前修改 `wrangler.jsonc` 的账号、Worker 名及域名，使用自己的限流命名空间。

`node --test tests/heritage.test.mjs tests/worker.test.mjs` 验证接口与失败分支；`npm run build` 生成静态资源，`npx wrangler deploy` 发布。无须向浏览器提供 API 密钥。AI 请求受输入上限、来源校验和每客户端每分钟 5 次限流约束；Cloudflare 限流为分布式近似限制，部署者需自行管理用量。

## 结构与参赛范围

`heritage.html` / `src/heritage.*` / `src/heritage-data.js` 是新增体验；`worker/heritage.js` 提供 AI 接口；`tests/heritage.test.mjs` 验证受限生成；`public/submission/` 存放参赛材料。底层角色来自既有 Blueprint 项目；此次新增的是非遗主题交互与 AI 花衣方案。主办方允许此次新增作品参赛的信息由队伍确认。

文化资料：[中国非物质文化遗产网：蓝印花布印染技艺](https://www.ihchina.cn/project_details/14296/)。AI 仅负责现代创意祝福与样式选择，不生成无出处的历史解释。
