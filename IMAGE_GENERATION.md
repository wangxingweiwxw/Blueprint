# 文字生成蓝图纸人图片

网页右上角「文字画蓝图」可输入动作或场景，选择单幅 / 四姿态构图、方形 / 横版 / 竖版画幅，生成并下载 PNG。预设为钴蓝背景、米白手绘线条、小发髻和修长成人比例。生成结果是二维图片，现有 3D 编辑器继续独立使用。

## 本地启用

在 `C:\Blueprint\app` 下执行：

```powershell
Copy-Item .env.example .env.local
```

用本地编辑器打开 `.env.local`，填写自己的 `OPENAI_API_KEY`，不要使用 `VITE_` 前缀，不要将密钥发到聊天中或提交 Git。如果已有 `.env.local`，直接编辑，勿覆盖原配置。默认模型为 `gpt-image-2`，可通过 `OPENAI_IMAGE_MODEL` 指定账号可用且兼容此接口的图片模型。

```powershell
npm run dev
```

打开终端显示的本地地址。修改配置后重启服务，再点「重新检查连接」。状态显示“已配置”仅表示读到了密钥；密钥有效性、额度及模型权限在实际生成时由服务端确认。每次实际生成使用该账号的 API 额度。

## 构建后运行

```powershell
npm run build
npm start
```

打开 `http://127.0.0.1:4173`。需要支持 `--env-file-if-exists` 的 Node.js 22.9+。开发、预览和生产服务均提供 `/api/images/status` 与 `/api/images/generate`；单独上传 `dist` 到纯静态主机不能使用生图接口。当前服务绑定本机地址；若以后开放公网，应加入用户鉴权与个人配额。

## 实现和验证

- 服务端调用 [OpenAI 图片生成接口](https://developers.openai.com/api/reference/resources/images/methods/generate)，仅发送文字描述和固定画风提示，不上传原稿和模型。API 密钥只存在于服务端。
- `server/images.mjs` 管理提示词、输入检查、180 秒超时、取消和单请求并发保护。`src/image-studio.js` 管理生成状态、预览与下载。
- 生成图片仅留在当前页面内存中，请下载后再刷新或离开。
- `npm run test:images` 使用模拟上游响应测试服务端，不消耗真实生成额度。实际出图质量和账号可用性需配置密钥后验证。
