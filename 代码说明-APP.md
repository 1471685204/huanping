# 代码说明：客户 APP（mobile/）

2026-12-08 写。给接手的人看：APP 代码放在哪、怎么跑、改的时候要注意什么。
业务规则看 `需求清单.md` 第一部分；项目整体现状和待办看 `交接-2026-12-08.md`；后台看 `代码说明-后台.md`。

## 1. 技术栈和启动

| 项 | 值 |
|---|---|
| 框架 | Vue 3 + Vant 4 + Pinia + Vue Router，JavaScript（不是 TS） |
| 构建 | Vite 5，端口 3000（`mobile/vite.config.js`） |
| 打包成手机 App | 预留了 Capacitor（`capacitor.config.json`、`npm run cap:*`），还没生成 android / ios 工程 |
| 数据 | 没有后端。Vite 插件 `shared/qfMockServer.js` 模拟接口，读写 `shared/data/db.json`，和后台共用 |
| 启动 | `cd mobile && npm install && npm run dev` |
| 代码检查 | `npx eslint <文件>`（没有 TypeScript，所以没有类型检查） |

演示账号（密码都是 123456）：`+234 8030000001`（尼日利亚，普通会员）、`+55 11900000002`（巴西，VIP）。其余几个是待审核账号，见交接文档第 3 节。

## 2. 目录

```text
mobile/src/
├── main.js                      入口；引入 flexible.js（按屏宽算根字号）和三份全局样式
├── router/index.js              路由；meta 用 open() / page() / tab() 区分是否要登录、是否显示底栏
├── stores/demoStore.js          业务状态和动作（281 行）：商品可见、价格、订单库、下单、取消、消息
├── utils/
│   ├── qfSync.js                和 db.json 同步（同后台那份）
│   ├── flexible.js              rem 适配：根字号按屏宽算，上限 750 宽
│   └── account.js、format.js    账号、金额格式
├── assets/styles/
│   ├── variables.css            UI 规范 v4 的全部变量（颜色、字号、圆角）+ Vant 主题变量
│   ├── vant-custom.css          Vant 组件覆盖（单元格细线、分组标题、导航栏）
│   └── main.css                 全局基础样式
├── components/
│   ├── Layout/Tabbar.vue        底部导航（全站共用一个）
│   └── Common/                  PhoneField（区号 + 号码）、LangSwitch（语言入口）、StateIcon（订单状态彩色图标）
├── assets/flags/                247 个国旗 svg（flag-icons）
└── views/qf/                    全部业务页面（见第 3 节）
```

`views/` 下的 `home`、`profile`、`workspace`、`charts`、`components` 是模板自带的旧页面，没接路由，不用管。

## 3. 路由和页面

| 路由 | 页面文件 | 说明 |
|---|---|---|
| `/login` | `views/login/Login.vue` | 密码登录 |
| `/register`、`/forgot` | `qf/Register.vue`、`qf/Forgot.vue` | 手机号 / 邮箱分开注册；验证码是模拟的 |
| `/pending` | `qf/Pending.vue` | 待审核页，看不到商品 |
| `/category`（首页） | `qf/Category.vue` | 分类页两种视图：双列画廊 / 左侧分栏列表；商品卡 `ProductCard.vue` |
| `/search` | `qf/Search.vue` | 货号、名称、车型模糊搜索；搜索记录按账号存本机 |
| `/product/:id` | `qf/Product.vue` | 商品详情 + 多规格弹窗（604 行，超 500，拆不拆用户还没定）；左下订单库弹窗 `LibSheet.vue` |
| `/library` | `qf/Library.vue` | 订单库（照淘宝购物车：全选、合计、结算、管理批量删、左滑删） |
| `/library/:id` | `qf/LibraryItem.vue` | 定制加工与出货要求 |
| `/confirm` | `qf/Confirm.vue` | 确认订单：按商品合并规格、整批统一要求、运费、授信占用 |
| `/orders`、`/order/:no` | `qf/Orders.vue`、`qf/OrderDetail.vue` | 订单列表；详情（进度、出库单、物流轨迹、取消待确认订单） |
| `/profile` | `qf/Mine.vue` | 我的（v4 样板页） |
| `/messages`、`/address`、`/bills` | `qf/Messages.vue`、`qf/Address.vue`、`qf/Bills.vue` | 消息、收货地址、对账账单（只读） |
| `/preview` | `qf/Preview.vue` | 给后台编辑页 iframe 实时预览用，后台用 postMessage 发表单数据过来 |

界面文字叫「产品」，后台叫「商品」，是用户定的，不要统一。

## 4. 数据和状态

- `demoStore.js` 的 `state` 就是 db.json 的 `data`。
- **能不能看到一个商品**统一走 `canView(p)`：上架 + 可见范围包含当前客户。分类、搜索、详情、订单库（`libVisible`）都用它。所以下架或取消权限后，订单库里的也会隐藏，已提交的订单不受影响。
- 价格：客户只看到自己等级的价格（`priceOf`），按注册国家汇率换算成本地货币显示（`money`）；对账账单按美元显示，小字约合本地货币。
- 账户状态：暂停下单时能看不能提交订单（确认页置灰 + `submitOrder` 里拦）；停用时不能登录，已登录的会被踢回登录页。
- 业务规则在 `shared/`，和后台共用，见交接文档第 2 节。

## 5. 样式体系（UI 规范 v4）

规范文件：`APP-UI规范-v4.md`。样例：`APP-UI规范-v4-样例.html`、代码样板 `qf/Mine.vue`。前后对比截图在 `v4对比/`。

一句话：灰底 #F5F6F8 上放白卡，卡与卡之间 12 的灰缝，卡内行之间 0.5px 淡线；主色 #1966FF 每屏只大面积出现一次；价格橙 #FF5000 只用于 ≥14 粗体金额。

写样式的规则：

1. 只用 `variables.css` 里的变量。字号档位 11 / 13 / 15 / 17 / 20，圆角 4 / 8 / 12 / 胶囊。
2. 写 px，`postcss-pxtorem` 会转成 rem。**选择器里带 `.van-` 的不转换**（`selectorBlackList: ['.van-']`），所以不要用 `:deep(.van-xxx)` 改字号，否则字号不随屏宽缩放。
3. 页面顶部不要用深色整块底，用白底或淡蓝底（用户明确说过深蓝底「太丑」）。
4. 线框图标一律黑色，彩色只用在一排功能入口（`StateIcon.vue`）。

已知没处理、用户说「先这样」的：

- 电脑浏览器窗口宽时字显得大。原因是 `flexible.js` 放大上限 750 宽，窗口超过 750 时字号是手机上的 2 倍。建议过把上限降到 430，用户没同意改。
- Windows 没有苹方字体，字重 600 显示成雅黑粗体，看着偏粗。建议过改 500，用户没同意改。

## 6. 改代码时的约定

- 单文件不超过 500 行。`Product.vue` 已经 604 行，再改先问用户要不要拆。
- 改源码只用编辑器，不要用脚本批量替换（项目规则）。
- APP 本地不要注入可下单的假商品：订单会引用 db.json 里不存在的商品。演示商品要从后台加。
- 每次改版前打包备份到 `备份/`，最近两份：`备份/mobile-src-蓝白改版前-20261208.tgz`、`备份/APP-20261208-改版前/`。

## 7. 没有在真机上验证过的

沙箱里用无头浏览器 375 / 393 宽截图核对过 8 个主要路由，没有在真实手机上跑过；Capacitor 打包也没做过。
