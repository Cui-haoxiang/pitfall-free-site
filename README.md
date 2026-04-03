# 免费分享版避坑投票网站

这是一个完全免费的分享版：
- 不需要钱包
- 不需要买链上 Gas
- 手机端可用
- 发布报告、投票、结算都能直接用

## 我推荐的分享方式

推荐：**Render 单服务部署（免费）**

原因：
1. 只要部署一次
2. 前端和后端共用一个域名
3. 你只发一个链接给朋友

## 当前项目结构

```text
.
├─ backend/     # API + 托管前端静态文件
├─ frontend/    # H5 页面（Vite）
└─ render.yaml  # Render 一键配置
```

## 本地运行（可选）

```bash
cd frontend && npm install && npm run build
cd ../backend && npm install && npm start
```

打开：
- http://localhost:3001

## 一键部署到 Render（推荐）

前提：把当前项目推到 GitHub。

1. 打开 Render，选择 `New +` -> `Blueprint`。
2. 选择你的 GitHub 仓库。
3. Render 会读取根目录的 `render.yaml` 自动创建服务。
4. 等待构建完成后，拿到一个 `onrender.com` 地址。
5. 把这个地址发给朋友即可使用。

## 数据怎么查看

线上或本地都可以：

- 报告列表：`/api/reports`
- 议题和票数：`/api/topics`
- 健康检查：`/api/health`

例如本地：
- http://localhost:3001/api/reports
- http://localhost:3001/api/topics

## 重要说明（免费版限制）

1. 免费服务可能休眠，首次打开会慢几秒。
2. 当前数据存 JSON 文件，服务重建可能丢失数据。
3. 如果后续要长期运营，建议把数据迁移到 PostgreSQL。

