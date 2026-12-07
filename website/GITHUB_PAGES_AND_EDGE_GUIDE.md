# GitHub Pages 与 Edge Add-ons 免费分发清单

## 1. 推送并开启 GitHub Pages

1. 在本地检查改动后，将仓库推送到 GitHub 的默认分支（本任务不会替你推送或提交）。工作流 `deploy-pages.yml` 会从 `main` 自动发布；若默认分支不是 main，请同步修改工作流中的分支名。
2. GitHub 仓库打开 **Settings → Pages**，在 **Build and deployment** 的 **Source** 选择 **GitHub Actions**。后续每次推送到 main 会自动部署。
3. 等待 Actions 中 Deploy website to GitHub Pages 成功，页面地址形如 `https://xt-cid.github.io/bug-capsule/`。工作流只上传 website/；`.nojekyll` 防止 Jekyll 处理静态文件。

## 2. 配置爱发电

爱发电主页已配置为 `https://ifdian.net/a/XT856`，无需再修改。仓库为 `https://github.com/XT-CID/bug-capsule`，官网为 `https://xt-cid.github.io/bug-capsule/`。若日后调整配置，保留这些公开地址即可。

## 3. Microsoft Edge Add-ons 免费上架

使用微软账户免费注册 Partner Center 的 Edge Add-ons 开发者账号；按 Partner Center 当时页面要求完成身份/联系信息验证（如有）。创建新扩展时可参考：

| Partner Center 字段 | 建议填写 |
|---|---|
| 商店名称 | Bug Capsule — Private Bug Reports |
| 简介 | Capture, redact, and export reproducible browser bug reports locally. Page content and screenshots stay on your device. |
| 隐私政策 URL | GitHub Pages `https://xt-cid.github.io/bug-capsule/privacy.html` |
| 扩展包 | 上传仓库根目录 `release/bug-capsule-edge-v0.1.0.zip`（ZIP 内 manifest.json 位于根目录） |

Bug Capsule 已正式上架 Microsoft Edge Add-ons：`https://microsoftedge.microsoft.com/addons/detail/fldolpllhgbngeckanhdelfbjapabojp`。`website/config.js` 的 `EDGE_URL` 已配置为该地址，官网所有 Edge 安装入口会直接跳转到商店。离线分发可在 GitHub Releases 附上同一 ZIP；`GITHUB_RELEASES_URL` 已配置为 `https://github.com/XT-CID/bug-capsule/releases/latest`，作为 Chrome / 离线安装备选入口。
