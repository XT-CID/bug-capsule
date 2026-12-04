# Bug Capsule 上线与 Paddle 申请操作手册

> 目标是诚实地提交独立开发者的软件服务。Paddle 是否接受某一主体、浏览器扩展类别及中国大陆收款资料，由 Paddle 合规团队最终书面判断；本手册不把任何资格、开户或提现路径当作保证。不要伪造公司、地址、用户量、评价、收入或产品能力。

## 0. 发布前检查

- 准备可访问的正式域名、支持邮箱、真实经营者法定姓名及真实联系地址。
- 先把扩展真实功能与本网站隐私声明逐项核对；不要上线尚未实现的 Pro 功能承诺。
- 页面占位符（`example.com`、`[Replace…]`、`[Set before launch]`）全部替换；Terms/Privacy/Refund 日期和 Terms 的适用法律/争议地点由经营者按所在地实际情况补齐。必要时请专业人士审阅。
- 先申请 Paddle Sandbox、配置测试价格和 Webhook、跑完整测试；获得 Live 审核批准后再切换生产 Token/Price IDs。

## 1. 购买域名并填写网站配置

1. 在可信域名注册商购买准备长期使用的域名，设置 DNS 到 Cloudflare（已有域名可直接添加至 Cloudflare）。邮箱使用该域名的可收信地址，例如 `support@your-domain.tld`。
2. 修改 `website/config.js`。至少完成下列五类上线信息，实际文件中还需按注释设置所有 Paddle/安装字段：
   - `BRAND_NAME`：产品展示名 `Bug Capsule`；
   - `DOMAIN`：最终 HTTPS 根域名；
   - `SUPPORT_EMAIL`：能实际收信并回复的支持邮箱；
   - `OPERATOR_NAME`：真实法定姓名或已注册主体名称；
   - `API_BASE_URL`：Workers 实际 HTTPS URL（例如 `https://bug-capsule-api.<account>.workers.dev` 或自定义 API 子域）。
3. 填入 `CWS_URL` / `EDGE_URL`（审核通过后的真实商店链接；未发布前可先留 `#`），以及 Paddle 配置：`PADDLE_ENV`、`PADDLE_CLIENT_TOKEN`、`PADDLE_PRICE_MONTHLY`、`PADDLE_PRICE_LIFETIME`。网站配置文件是公开的，只能放**客户端 token 和 price ID**，绝不放 Paddle API key、Webhook secret、Resend key。
4. 在 Paddle 商品条款中准确设置：月付 $7/月自动续订；Lifetime $29 一次性支付，含购买后一年更新。后台价格/税费显示及网站页面保持一致。

## 2. Cloudflare Pages 静态官网部署

安装 Node.js/npm 并登录 Cloudflare：

```sh
npx wrangler login
npx wrangler pages project create bug-capsule-site
npx wrangler pages deploy website --project-name bug-capsule-site --branch main
```

之后可在 Cloudflare Dashboard → Workers & Pages → `bug-capsule-site` → Custom domains 添加根域名和 `www`（如使用），并配置 HTTPS/重定向。更新网站后从仓库根目录重跑最后一条 deploy 命令。Pages 是纯静态 HTML/CSS/JS，不需要构建命令或构建输出目录。部署后逐一打开首页、Pricing、Terms、Privacy、Refund、Support 和每个页脚/导航链接，移动端也检查一次。

## 3. Workers + D1 后端部署

以下命令从仓库根目录运行。先创建 D1 数据库，然后把命令返回的真实 UUID 填入 `api/wrangler.toml` 的 `database_id`（不要提交假 ID）。

```sh
cd api
npx wrangler d1 create bug-capsule
# 把返回的 database_id 写入 wrangler.toml
npx wrangler d1 execute bug-capsule --remote --file=schema.sql
npx wrangler secret put PADDLE_WEBHOOK_SECRET
# 按提示粘贴 Paddle Sandbox 或 Live 对应的 Webhook secret
npx wrangler secret put RESEND_API_KEY
# 可选：若不使用自动发卡邮件，可跳过此项
npx wrangler secret put RESEND_FROM
# 可选；例如 Bug Capsule <licenses@your-domain.tld>
npx wrangler secret put ALLOWED_ORIGIN
# 可选；填写 Pages 完整 origin，例如 https://your-domain.tld
npx wrangler deploy
```

`MAX_SEATS` 可在 `wrangler.toml` 的 vars 中设为 `3`（默认 3）。上线 API 后用浏览器或 curl 检查：

```sh
curl -i https://<worker-host>/health
```

应返回 `200` 和 `{"ok":true,...}`。网站还未加载 API 时，将 `config.js` 中的 `API_BASE_URL` 换成部署地址。生产环境建议给 Worker 绑定自定义 API 子域，且把 `ALLOWED_ORIGIN` 限定为官网的准确 origin。License 接口采用 JSON 字段 `licenseKey`、`deviceId`，路由为 `/v1/license/activate`、`verify`、`deactivate`。Webhook 在 Paddle 中设置为 `https://<worker-host>/v1/webhooks/paddle`。

### Paddle Webhook 设置

在 Paddle Sandbox Dashboard 创建/选择 Notification destination，填写 Worker webhook URL，并订阅：

- `transaction.completed`
- `subscription.activated`
- `subscription.updated`
- `subscription.canceled`
- `subscription.past_due`
- `adjustment.created`

保存后复制其签名密钥到对应环境 Worker 的 `PADDLE_WEBHOOK_SECRET`。Sandbox 和 Live 使用不同的凭据/通知目标，切勿混用。当前后端在 `transaction.completed` 初次购买时生成密钥；同一订阅后续交易不会重复发卡，订阅事件同步状态和到期时间，调整事件中的 refund/chargeback 标记为失效。D1 只保存 License Key SHA-256 哈希。**如果不配置 Resend，Webhook 不会发送邮件；上线前必须配置并实测发卡邮件，否则用户拿不到 key。**

### Paddle.js 配置与切换生产

1. 先创建 Paddle Sandbox 商品和两个价格，复制 Sandbox client-side token 与 `pri_...` IDs 到 `website/config.js`，保持 `PADDLE_ENV: 'sandbox'`。
2. 测试付款、Webhook、邮件到达、设备激活/验证/解绑、退款撤权；确认日志和 D1 数据符合预期。
3. 完成 Paddle Live 域名及账户审核；Live token/price IDs 与 Sandbox 完全不同。获批后在生产配置填入 Live 值并设为 `production`，另行在 Live Webhook 配置签名 secret，并更新 Workers secret：

```sh
cd api
npx wrangler secret put PADDLE_WEBHOOK_SECRET
npx wrangler deploy
cd ..
npx wrangler pages deploy website --project-name bug-capsule-site --branch main
```

不要为了“通过审核”提前开启真实收费。Paddle 的当前 go-live 指引要求完成账户验证并区分 Live/Sandbox 配置；具体审核清单以其 Dashboard 和邮件为准。

## 4. Paddle 商户预审：先书面问清，再填申请

### 可直接复制的英文工单模板

在 Paddle 官方支持/销售联系渠道提交，真实填写方括号，不要把模板当作资格确认：

```text
Subject: Pre-application eligibility and payout clarification — Bug Capsule browser extension

Hello Paddle team,

I am an individual software developer currently residing and operating from mainland China. Before I complete onboarding, could you please confirm the following points in writing for my specific circumstances?

1. Can a mainland-China-resident individual (not a locally incorporated company and without a business license) apply as an individual/sole trader to sell a paid browser extension and related software license through Paddle Billing? What exact identity, address, tax, or business documents would you require from me?
2. Is a browser extension that helps users prepare and locally redact browser bug-report screenshots an eligible software product under your current acceptable-use and product-review rules? The extension processes screenshots and page metadata locally; it does not upload page content, screenshots, passwords, or cookies. The paid product unlocks Pro features via a license key. Please let me know if you need a test build, listing, or further technical details.
3. For a seller resident in mainland China, which payout methods are actually available after approval: a bank account held at a mainland-China bank, USD or CNY wire/local payout, and/or Payoneer? Please state required account-holder name matching, supported currencies, minimum threshold, intermediary/receiving-bank fees, and any restrictions on third-party receiving accounts.
4. If CNY or USD payout to my own mainland bank is not supported, please confirm whether Payoneer is available for this seller profile and what account ownership/name requirements apply. I will not use another person's account.

Website: [final HTTPS URL]
Product: Bug Capsule
Operator legal name: [your real legal name]
Country of residence/business operation: mainland China
Support email: [working support email]

I understand that final approval is subject to your verification and current policies. I will not accept payments until the account and domain are approved. Thank you.
```

**处理原则：**等 Paddle 对第 1、2、3 项明确回复并保留工单编号；如回答含糊，追问“是否可以基于上述身份/产品和收款账户进入 Live onboarding”，不要用别人的海外主体/地址绕过。Paddle 的公开帮助目前写明面向多数国家的软件业务、个体/sole trader 的验证流程存在，但这不等于已确认中国大陆居民、此扩展类别或具体账户路径必然获批。对产品资格和中国大陆提现必须以你的个案书面回复为准。

### 申请表填写要点

- Account type 如实选择 Individual / Sole trader（若你的真实情况符合）；不得选 Company 或填虚构注册号。
- Legal name、居住地址、国家、生日、身份证明与后续提现账户持有人姓名保持真实一致；英文地址按证件/银行可核对格式填写。
- Website 提交已经部署且可访问的官网：必须包括产品说明、明确价格、联系方式、Terms、Privacy、Refund、Support；不能放“即将推出”空页面或未兑现功能。
- Product description 示例：`A browser extension for preparing bug reports. Screenshot capture and manual redaction are processed locally in the browser. The extension does not upload screenshots or page content. Pro is an optional license unlock.` 只陈述实际现状。
- 说明授权/定价：$7 monthly subscription, automatically renews until canceled；$29 one-time lifetime license with one year of updates. Refund policy and cancellation instructions must be visible before checkout.
- 提供真实截图、测试账号/安装说明（如对方要求）及清楚的隐私数据流。不要写虚构的用户量、收入或好评。
- Paddle 在资料中要求的税务身份/当地申报义务，需自行按真实情况回答；Paddle 作为 MoR 处理交易税并不代表免除经营者自身所得税等义务。

### 提现币种与开户行核验话术

Paddle 公布的 payout 帮助列有 CNY 和 USD 等 payout currency，也说明实际支持会受 payout method、银行所在地、余额币种及账户审核影响；公开名单不能证明某个大陆个人账户一定能收到。请同时向 Paddle 与开户行核实，先用本人账户完成小额实测，不要假设 Payoneer 必然可用。

向开户行（跨境收款/国际结算部门）可发送：

```text
我本人可能收到境外软件平台 Paddle 的个人软件许可收入。付款方/汇款路径及付款说明以 Paddle 实际付款通知为准，币种可能为 USD 或 CNY，预计金额与频率为 [如实填写]。请书面告知：
1. 本人名下此类境外服务/软件收入是否可入账，所需合同、平台 statement、发票/税务或来源证明是什么？
2. 本账户可接收哪些币种；USD 是否经 SWIFT、中间行或需结汇，CNY 是否为境外汇入人民币？
3. 收款人英文名、账号、开户行英文名称/地址、SWIFT/BIC、CNAPS（如适用）应如何填写？
4. 预计手续费、最低入账额、到账时间、申报/用途编码及被退汇的常见原因？
请不要仅按“Payoneer/平台”名称推定，最终以付款路径和贵行合规审核为准。
```

首次到账后，把 Paddle payout statement、汇款凭证、订单/销售记录与银行入账回单核对，确认净额、汇率、中间行费、入账用途及税务处理；保留书面回函和凭证。若退汇，先向 Paddle 索取 trace/reference 与退回原因，再与银行核对资料，不要反复更换收款人信息碰运气。

## 5. Chrome 与 Edge 开发者账号

- **Chrome Web Store**：使用长期可访问且专门管理发布的 Google 账号进入 Chrome Web Store Developer Dashboard，接受开发者协议，支付 Google 页面显示的一次性注册费（官方注册说明有注册费；常见 $5，以付款页和地区为准）。账号/邮箱选择谨慎，发布后按商店要求提供开发者联系信息、权限用途、隐私披露和真实 listing。中国在官方支持注册地区列表中，但仍以 Dashboard 实际可用性为准。
- **Microsoft Edge**：用个人 Microsoft Account（或符合要求的 GitHub 登录）注册 Edge Add-ons 的 Partner Center 开发者计划，真实选择 Individual/Company、国家/地区和展示名。Microsoft 当前文档注明 Edge 扩展开发者注册无注册费；公司账户可能需额外验证。Edge 与 Chrome listing、权限声明和隐私表述保持一致。
- 商店审核与 Paddle 商户审核相互独立。只有商店批准后才把真实商店链接放进 `CWS_URL` / `EDGE_URL`。

## 6. 上线前手工验收清单

- [ ] 首页原图/遮挡后演示可切换，样例仅为 `example.test` 和虚构内容。
- [ ] 所有页面导航/页脚互通；联系邮箱可收信；所有主体占位符已清除。
- [ ] 定价、续费、取消、14 天退款、Lifetime 更新范围在网站/checkout 一致。
- [ ] Paddle Sandbox checkout 能打开；空 token 时页面明确提示而非静默失败。
- [ ] 收到测试 License 邮件；D1 内只有 key hash；重复 webhook 不重复发卡。
- [ ] 测试 3 台设备限制、解绑、订阅 past_due/canceled、refund/chargeback 撤权。
- [ ] 验证网站未发送截图/页面内容；隐私政策与扩展真实实现一致。

## 官方资料（检查日期：2026-12-04）

- Paddle 账户验证与个体身份流程：<https://www.paddle.com/help/start/account-verification/what-is-account-verification>、<https://www.paddle.com/help/start/account-verification/what-is-identity-verification>
- Paddle 支持国家/地区：<https://www.paddle.com/help/start/intro-to-paddle/which-countries-are-supported-by-paddle>
- Paddle payout 币种、收款费用与设置：<https://www.paddle.com/help/manage/get-paid/can-i-be-paid-in-my-local-currency>、<https://www.paddle.com/help/manage/get-paid/is-there-a-fee-taken-for-payouts>、<https://www.paddle.com/help/manage/get-paid/how-do-i-set-up-my-payout-settings>
- Paddle Live go-live checklist：<https://developer.paddle.com/build/go-live-checklist/>
- Chrome 开发者注册：<https://developer.chrome.com/docs/webstore/register>
- Microsoft Edge Partner Center 开发者账号：<https://learn.microsoft.com/microsoft-edge/extensions-chromium/publish/create-dev-account>
