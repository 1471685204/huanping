# 奇峰机车配件 B2B 商家后台 Web UI 调研报告（阶段版）

> 本报告为第一阶段检索与规范核对稿。研究范围来自用户提供的《Mobbin 调研要求清单：B2B 订货后台界面优化》。本轮只讨论 Web 管理后台的界面展示与交互，不调整业务字段、业务逻辑和流程。
>
> **证据标记**：
> - **已核实事实**：来自 Mobbin Web 检索条目或产品官方帮助/设计系统资料。
> - **初步建议**：结合奇峰现有 UI 规范 V2.0、页面描述及已核实资料提出，尚需结合截图逐页复核。
> - **待截图复核**：需要打开 Mobbin 原始页面检查布局细节、颜色、实际行高和控件尺寸，不能仅凭检索标题推断。

## 1. 一页总结（阶段性）

1. **订单列表优先用真正的数据表格作对照，而不是先认定订单卡片最合适。** Shopify 和 Faire 均检索到 Web 订单列表案例；Faire 官方说明其订单页可按状态查看、按客户名/订单号/SKU 搜索，并按发货日期和订单类型筛选。建议重点评估当前“每单一张卡片”在高订单量时的纵向占用，再决定是否保留卡片或改成紧凑表格。参考：[Shopify Orders A](https://mobbin.com/screens/12b0021b-fee5-445d-a281-441d70446210)、[Faire Orders A](https://mobbin.com/screens/08297ce8-97cf-4afd-9de7-bec59e5d9d27)。
2. **状态页签与筛选条可以并存，但要明确分工。** Faire 的品牌后台官方说明了状态视图、搜索和日期/订单类型筛选。建议奇峰保留现有状态页签，页签负责快速切换状态，筛选条负责缩小结果集；不要把所有筛选条件都塞进页签。来源：[Faire Brand Portal Walkthrough](https://www.faire.com/support/articles/360058339091)。
3. **批量操作应在选择后形成明确的上下文工具栏。** Faire 订单页资料显示支持选择订单后执行打印装箱单、编辑发货日期、生成拣货单等批量动作。建议奇峰继续让常用批量按钮常驻可见，但未勾选时禁用；勾选后显示已选数量，并将相关批量操作集中在同一处。来源：[Faire Orders 页面资料](https://static1.squarespace.com/static/65aab51207895743861b2600/t/686d88aa6511e90779c66ac2/1752008875767/Faire%2B250708%2BROS550RD.pdf#page=2)。
4. **商品列表需要把“识别商品”和“识别规格”分成两个层级。** 当前主表商品行 + 展开规格子表的模式可以保留；建议商品行优先突出商品名、货号、品牌/型号，展开区集中显示规格、价格、库存。具体列宽和行高待对照 Shopify 商品列表截图复核。
5. **库存页面应让 On hand / Committed / Available 的关系一眼可读。** Shopify Inventory 是必看对照；奇峰已有“实际 / 锁定 / 可用”三列，不建议改变业务含义。建议三列固定顺序、数字右对齐、列标题附简短解释；异常只给关键数字或状态标签上色，不整行铺警示底色，遵循 V2.0。
6. **客户详情优先研究抽屉，而不是把所有信息挤进表格。** Shopify Customers、Faire Retailers、Stripe Customer Detail 均已检索到 Web 案例。建议列表只承担快速识别和常用操作，累计订单、消费、欠款等统计放入详情顶部概览区，后续记录用页签组织。
7. **财务页面应把金额列的对齐和语义优先级放在装饰之前。** Stripe Payments、Invoices、Payment Detail 均有检索结果。建议金额统一右对齐、使用等宽数字；应收/已收/余额按固定列顺序排列，负数与欠款用语义色区分，但避免整行着色。
8. **编辑页建议采用主内容 + 辅助侧栏的结构作为候选方案。** Shopify Product Editor 已检索到 Web 页面。奇峰现有 APP 实时预览面板属于特定业务内容，不应直接照搬 Shopify 的发布状态侧栏；需要比较侧栏宽度、表单分组和保存反馈后再定。
9. **设置页应优先考虑左侧设置导航 + 右侧单项内容。** Shopify Settings 与 Stripe Settings 已检索到 Web 页面。奇峰分类维护、国家/地区、运费模板均属于高字段密度配置，建议保持左侧导航/分类树，右侧承载当前配置，不必把所有设置项改成独立大卡片。
10. **页面高度与滚动策略应继续统一。** 奇峰已决定固定一屏高、表格内部滚动、表头和筛选条固定。建议把页面标题区、页签区、筛选区的高度纳入统一布局变量，避免不同页签切换时表格起始位置跳动。
11. **字号不必全面放大，先统一语义层级。** Polaris 当前公开 Text 规范中，bodyMd 为 13px / 20px，bodySm 为 12px / 16px，headingLg 为 20px / 24px，headingMd 为 14px / 20px。奇峰现有正文 13px 与其接近，建议保留 13px 正文，统一标题/辅助文字的角色和行高。来源：[Polaris Text](https://polaris-site-prod-kit.shopify.prod.shopifyapps.com/components/typography/text)。
12. **中文后台不应机械照搬英文后台的列密度。** 同样字号下中文字段更占宽度，列宽应优先保障订单号、客户公司名、商品名、零件号、金额等高频识别信息；次要字段允许省略或放入详情。
13. **组件参考要区分业务产品与通用 SaaS。** Shopify/Faire/Stripe 用于业务结构；Airwallex、Attio、AWS、Asana 等仅用于抽屉、表格筛选、确认弹窗等组件结构，不把它们的业务字段搬进奇峰。
14. **本轮没有发现可以可靠引用的 Stripe 官方公开像素级设计 token。** Stripe 的页面截图可用于观察布局，但字号、间距、颜色如无法从设计系统源码确认，应在报告中标注为截图估算，不能伪装成官方数值。
15. **截图交付尚未完成。** Mobbin 检索已返回 Web 页面记录和高清图 URL，但当前运行环境无法直接打开 Mobbin 页面/图片短链并保存原始 PNG。因此本阶段提供可打开的 Mobbin 原始页面链接索引；`mobbin截图` 文件夹目前只有说明文件，不应把它误认为已包含 40–60 张截图。

## 2. 通用规范表（阶段建议）

### 2.1 字体与字号

| 项目 | 奇峰现状 | 已核实参考 | 阶段建议 | 证据状态 |
|---|---|---|---|---|
| 字体 | 系统字体；Windows 主要显示微软雅黑 | Polaris 使用系统字体体系；此处不据此认定与奇峰完全一致 | 保留 `-apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif` | 当前基线 |
| 页面标题 | 18–20px / 600，未统一 | Polaris headingLg 20px / 24px | 统一 20px / 600 / 28px（中文页面可用 28px 行高留出呼吸感） | 建议值 |
| 卡片标题 | 16px / 600，另有 14–15px | Polaris headingMd 14px / 20px | 统一 14px / 600 / 20px；只有关键区块可用 16px | 建议值 |
| 正文/表格 | 13px，行高 18–22px 不统一 | Polaris bodyMd 13px / 20px | 13px / 20px | 参考事实 + 建议 |
| 辅助说明 | 12px / #86909C | Polaris bodySm 12px / 16px | 12px / 16px / #86909C | 参考事实 + 建议 |
| 表头 | 12px / 500 / #4E5969 | Polaris 组件字号可作参考，表头仍需截图核对 | 12px / 500 / #4E5969；行高 40–42px | 建议值 |
| 金额 | 13px / 600 / 等宽数字 | Stripe 截图需复核；未核实官方像素值 | 13px / 600 / tabular-nums / 右对齐 | 建议值 |
| 统计大数字 | 20px / 600 | 尚未确认 Stripe/Faire 的具体像素值 | 20px / 600；特别重要的总额可 24px | 建议值 |
| Badge | 12px / 500 / 默认 padding / 3px 圆角 | 待截图复核 | 12px / 500 / 水平 6px、垂直 2px / 圆角 3px | 建议值 |
| 字重 | 400 / 500 / 600 | Polaris 新版语义 token 使用 regular / semibold 等角色 | 保留 400 / 500 / 600，减少任意字重 | 建议值 |

### 2.2 间距与尺寸

| 项目 | 奇峰现状 | 阶段建议 | 说明 |
|---|---|---|---|
| 页面边距 | 16–20px | 24px（宽屏）；内容区域不够时最低 20px | 先统一页面容器，不要每页单独设置 |
| 卡片间距 | 12px | 16px | 让页面分组更清晰 |
| 卡片内边距 | 卡片头 14px 18px；主体 18px | 16px；复杂卡片可 20px | 统一横纵内边距，避免头部和主体落差过大 |
| 卡片标题到内容 | 分割线后 18px | 16px | 维持明确分组 |
| 表单项间距 | 横向 16px、纵向 12px | 横向 16px、纵向 16px | 中文标签较长时优先保证对齐 |
| 表头高度 | 42px | 40–42px | 不必为了密度过度压缩 |
| 普通表格行 | 约 40px | 44–48px | 高频长时间操作优先可读性；数据极密集页可 40px |
| 带图行 | 约 64px | 64px；缩略图 40–44px | 商品行避免图片撑高过多 |
| 单元格左右内边距 | 12px | 12–16px | 列密度高时 12px，主要业务表建议 16px |
| 按钮间距 | 8–12px | 8px | 同组按钮保持一致 |
| 筛选条到表格 | 约 12px | 12–16px | 视是否有已选条件 Chip 决定 |
| 输入框/按钮高度 | 34px / 32px | 输入 34–36px；按钮 32–34px | Element Plus 可通过 size / CSS token 统一 |
| 圆角 | 4px；抽屉分块 6px；标签 3px | 卡片/输入/按钮 4px；分组 6px；标签 3px | 保留 V2.0 |
| 抽屉宽度 | 480–560 / 720–980px | 小抽屉 520px；详情 760–840px；复杂编辑 900–980px | 结合视口宽度响应式调整 |
| 弹窗宽度 | 480–640px | 普通确认 480px；轻量表单 560px；复杂表单不使用弹窗 | 遵循 V2.0 |

### 2.3 颜色与状态

| 项目 | 奇峰现状 | 阶段建议 | 说明 |
|---|---|---|---|
| 页面背景 | #F2F3F5 | 保留 | 不需要追求纯白整页 |
| 卡片背景/边框 | #FFF / #E5E6EB，无阴影 | 保留 | 仅浮层轻阴影 |
| 表头背景/分割线 | #F7F8FA / #F2F3F5 | 保留 | 横线分隔，不加竖线 |
| 嵌套区域 | #FAFAFA | 保留 | 避免连续多层灰底 |
| 主/次/辅助文字 | #1D2129 / #4E5969 / #86909C | 保留 | 三级灰足够，不再新增灰阶语义 |
| 主色 | #165DFF | 保留 | 仅重点操作、选中态、链接 |
| 成功/警告/错误 | #00B42A / #FF7D00 / #F53F3F | 保留 | 成功、警告、错误不可混用 |
| 进行中/处理中 | 尚未统一定义 | 建议使用主蓝浅底标签或蓝色圆点 | 与“已完成”绿色区分 |
| 中性/待处理 | 灰色 | 建议 #86909C 文字 + #F2F3F5 浅底 | 不用蓝色强调所有状态 |
| 表格悬停 | #F7FAFF | 保留 | 只用于 hover，不作为常驻斑马纹 |
| 正负金额 | 等宽数字 | 正常金额中性色；欠款/负值按业务语义使用红色；预收/正向结余可用绿色 | 颜色只辅助，不替代正负号和字段名 |

## 3. 按页面的调研结果（阶段版）

### 3.1 订单列表

**已核实事实**
- Mobbin 检索到 Shopify Web Orders 多个屏幕，以及 Faire Web Orders 多个屏幕。
- Faire 官方说明：订单可按状态查看；支持按客户名、订单号、SKU 搜索；可按 ship date 和 order type 筛选；可查看 paid/unpaid orders 并按时间筛选、导出 payout reports。
- 一份公开的 Faire 品牌后台页面资料列出了订单表格字段：Order、Status、Customer、Order date、Ship date、Commission、Source、Payout date、Total；顶部有 Export、Create order，状态视图为 All / New / Unfulfilled / Fulfilled / Canceled，筛选含 Search / Ship date / Order type，选择订单后可打印 packing slips、编辑 ship date、生成 pick list。

**初步建议**
- 奇峰的状态页签保留，状态数量可放在轻量计数中，不要让每个页签都变成大色块。
- 搜索优先覆盖订单号、客户公司名、商品货号；日期范围和状态之外的筛选收进筛选条。
- 勾选后在筛选/表格顶部出现批量操作上下文，显示“已选 N 项”；未勾选时批量按钮禁用，不突然移动布局。
- 当前订单卡片方案建议与紧凑表格做一次对照测试。若继续卡片，至少压缩卡片头部高度、把商品列表折叠摘要固定成“商品数 + 前 1–2 项”，避免一张单占据过多屏高。
- 常用单行操作保留 1 个主按钮 + 详情入口，其余放“更多”。

**Mobbin 参考**
- [Shopify Orders A](https://mobbin.com/screens/12b0021b-fee5-445d-a281-441d70446210)
- [Shopify Orders B](https://mobbin.com/screens/79e56fe6-07e5-47d6-b24d-a57cd92d5fc1)
- [Faire Orders A](https://mobbin.com/screens/08297ce8-97cf-4afd-9de7-bec59e5d9d27)
- [Faire Orders B](https://mobbin.com/screens/84b18ed8-8a96-4543-bbee-516b116a94c2)

### 3.2 订单详情

**已核实事实**
- 已检索 Shopify Order Detail 和 Stripe Payment Detail Web 屏幕。
- 当前还未取得可逐像素检查的本地截图，因此暂不声称参考产品的具体栏宽、按钮数量、时间线位置。

**初步建议**
- 奇峰当前左窄栏 360px + 右主内容的结构可作为候选基线；建议按 1280px、1440px、1920px 三种常见宽度检查右侧商品表是否拥挤。
- 标题栏左侧放订单号、状态、操作记录入口；右侧只突出当前状态下最主要的 1 个操作，其余次要操作放入“更多”，但保持可见入口。
- 进度条建议保留在订单头部下方，使用轻量节点和时间文字，不额外做大卡片。
- 操作记录和内部备注应明确区分：操作记录只读、按时间倒序；内部备注可编辑并有作者/时间。
- 商品表底部合计行固定在表格容器底部，避免滚动后丢失金额上下文。

**Mobbin 参考**
- [Shopify Order Detail A](https://mobbin.com/screens/5b50811b-6cac-4740-b16f-24a40ed524c7)
- [Shopify Order Detail B](https://mobbin.com/screens/9565322e-d10e-45ce-b417-28da8ff6dc6f)
- [Stripe Payment Detail A](https://mobbin.com/screens/2cf3b950-fa12-475b-a34d-202923af949f)
- [Stripe Payment Detail B](https://mobbin.com/screens/daed2848-67bf-4bad-acbd-233af93bb070)

### 3.3 商品列表与商品编辑

**已核实事实**
- 已检索 Shopify Product List 与 Shopify Product Editor 的 Web 屏幕。
- Mobbin 返回记录可以证明相关页面存在于检索结果，但页面具体字段、行高、编辑布局仍需打开截图复核。

**初步建议**
- 商品主行应突出商品名、货号、品牌/型号；品类、价格区间、库存合计、上下架状态和售卖国家作为次级信息。
- 多规格仍建议使用主商品行 + 展开规格子表；展开区域用浅灰底和细蓝色左边界即可，不要再叠加卡片阴影。
- 编辑页优先采用主表单列 + 右侧辅助栏的候选布局；但 APP 实时预览属于奇峰业务需求，应保留独立区域，不要照搬 Shopify 的发布状态卡片。
- 规格价格库存允许在表格内直接编辑的字段应有明确 hover/focus 状态；涉及复杂图片或多个关联字段时才开弹窗/抽屉。
- 保存动作在顶部保留入口；若页面内容较长，底部可增加固定保存栏，但需与顶部按钮状态同步，未保存时明确提示。

**Mobbin 参考**
- [Shopify Products A](https://mobbin.com/screens/9628dd30-7311-4334-b9d2-6b93bd89eecc)
- [Shopify Products B](https://mobbin.com/screens/3d375901-b164-41bc-9fad-3e5579150328)
- [Shopify Product Editor A](https://mobbin.com/screens/3aa28542-3c34-49a6-8620-62cb39f16cf8)
- [Shopify Product Editor B](https://mobbin.com/screens/25977f00-c428-4490-9d78-a82e16ba06e4)

### 3.4 库存管理

**已核实事实**
- 已检索 Shopify Inventory 与 Square Inventory Web 页面。
- 尚未从截图确认 Shopify 的具体列宽、状态颜色或调整库存的抽屉尺寸。

**初步建议**
- 保留奇峰“实际库存 / 锁定 / 可用 / 预警值”的字段含义和顺序；数字右对齐，列标题可用 tooltip 解释。
- 可用库存是主要判断值，建议视觉权重略高；锁定数量可点击查看关联订单，但链接样式不要与主按钮竞争。
- 缺货只突出可用数字和“无货”标签；预警用橙色，避免整行红底。
- 批量调整继续使用抽屉；出入库流水单独页签，按时间、变更类型、操作人、关联单据组织。

**Mobbin 参考**
- [Shopify Inventory A](https://mobbin.com/screens/d9deb551-88bf-4c93-91b3-43ef6659ccef)
- [Shopify Inventory B](https://mobbin.com/screens/4a34256c-ef3c-4015-9068-ad02b2fca08b)
- [Square Inventory A](https://mobbin.com/screens/78f2c018-e2c9-440c-8b5c-e631b2539163)
- [Square Inventory B](https://mobbin.com/screens/386250b3-cf3d-430e-a486-cd79418add4e)

### 3.5 客户管理

**已核实事实**
- 已检索 Shopify Customers、Faire Retailers、Stripe Customer Detail 的 Web 页面。
- Faire 官方说明其 Customers 页面可查看和管理客户联系人，并查看单个客户信息与活动。

**初步建议**
- 列表优先展示公司名、联系人/联系方式、国家、会员等级、账户状态、未付欠款；授信额度、分组、专供商品数可根据实际列宽和使用频率决定是否常驻。
- 详情抽屉头部突出公司名、国家、等级、状态；统计数字作为一组概览；订单、账单、限定商品、状态记录继续使用页签。
- 可编辑字段的“修改”入口应采用统一的文字按钮或编辑图标，不要每项都放大按钮。
- 正常/暂停/停用状态用低饱和标签，停用才使用明显的错误语义色。

**Mobbin 参考**
- [Shopify Customers A](https://mobbin.com/screens/335c56be-9210-4af8-b0e1-68789b37103d)
- [Shopify Customers B](https://mobbin.com/screens/17933309-3155-4503-a5be-36ddb6479329)
- [Faire Retailers A](https://mobbin.com/screens/62f67cb7-1805-4fac-8e63-d78bc0c3ba71)
- [Faire Retailers B](https://mobbin.com/screens/54adb8c7-fc7c-490b-9d03-3daa8173ab68)
- [Stripe Customer Detail](https://mobbin.com/screens/1a4aa88b-e0be-49b2-a87f-1264e0b5e786)

### 3.6 财务对账

**已核实事实**
- 已检索 Stripe Payments、Stripe Invoices、Stripe Payment Detail 的 Web 页面。
- 尚未确认 Mobbin 页面中每个金额列的实际字号、对齐方式和颜色数值。

**初步建议**
- 顶部四张统计卡保留，但数字统一 20px / 600，说明文字统一 12px / 16px；卡片之间 16px。
- 金额列全部右对齐并使用等宽数字；小数位和币种格式统一。
- 月度对账单算式区保持“期初 + 本月账单 − 收款 − 销账 = 期末”的既定逻辑，重点是统一每格宽度、数字基线和结果格语义色。
- 作废/退款记录降低文字对比度并使用中性状态标签；不要整行灰到难以阅读。
- 导出和登记收款按钮放在筛选条右侧，作为当前页签工具栏的一部分。

**Mobbin 参考**
- [Stripe Payments A](https://mobbin.com/screens/2b2d5f4f-bdd9-4186-b383-e3b30140a551)
- [Stripe Payments B](https://mobbin.com/screens/80054ec0-bb9d-4438-9a66-4f7bcd8f103f)
- [Stripe Invoices A](https://mobbin.com/screens/0d5a5270-71cb-4ca7-96dc-179160ae1758)
- [Stripe Invoices B](https://mobbin.com/screens/90ed1ed3-2dff-43c5-90fd-4df445f5a64b)

### 3.7 设置页

**已核实事实**
- 已检索 Shopify Settings 和 Stripe Settings 的 Web 页面。
- 尚未核对截图中的具体设置导航宽度、表单间距和开关尺寸。

**初步建议**
- 分类维护和国家/地区这种有明确层级的设置继续采用左侧导航/列表 + 右侧内容；运费模板可用列表 + 详情编辑抽屉或弹窗。
- 设置项按“标题 + 一句说明 + 控件”的结构排列；说明文字放在标题下方或控件左侧，避免说明和控件挤在同一行。
- 开关放在设置项右侧，旁边保留清晰的启用/关闭语义，不要只靠颜色。
- 247 行国家数据表要有固定表头、搜索、已启用筛选和批量更新入口；避免每行设置卡片化。

**Mobbin 参考**
- [Shopify Settings A](https://mobbin.com/screens/17ac1b2f-6d72-423e-ac51-17ad84c938e2)
- [Shopify Settings B](https://mobbin.com/screens/8b3899d8-1220-4623-b960-5e8b7d4cd4c8)
- [Stripe Settings A](https://mobbin.com/screens/61d8519b-582c-4749-a1df-1ff712e3a810)
- [Stripe Settings B](https://mobbin.com/screens/a6b28229-9333-470d-b7ec-bfd1c1b35129)

## 4. 组件和交互（阶段建议）

| 组件 | 阶段建议 | Element Plus 落地方向 |
|---|---|---|
| 抽屉 | 详情/复杂编辑使用；标题栏与底部操作区固定，内容区独立滚动 | `el-drawer`，自定义 header/footer，内容区 `overflow:auto` |
| 弹窗 | 轻量修改、确认、二次确认；不承载长表单 | `el-dialog`，统一宽度与 footer 按钮顺序 |
| 表格 | 表头吸顶；横向分割线；支持列设置；空态/加载态统一 | `el-table` + `height`/`max-height` + `v-loading` + `empty` slot |
| 筛选 | 主搜索常驻，低频条件折叠；已选条件以 chip 显示，可单项移除/清空 | `el-input`、`el-select`、`el-date-picker`、`el-tag` |
| 页签 | 同一模块固定高度和相同内容起点；计数不撑高 tab | `el-tabs`，固定 tab 高度和内容容器高度 |
| 操作入口 | 右上主操作 + 表格行内 2–3 个常用入口，其余更多菜单 | `el-button`、`el-dropdown` |
| 反馈 | 保存成功使用 Message；删除/不可逆操作使用确认弹窗；错误信息可持续查看 | `ElMessage`、`ElMessageBox` |
| 空状态 | 简短说明 + 相关引导动作；纯筛选无结果要提供“清除筛选” | `el-empty` 自定义 description / bottom |
| 页面滚动 | 维持固定一屏高，页面头部/筛选/表头固定，表格内部滚动 | Flex column + `min-height:0` + 内层 `overflow:auto` |

**组件检索参考**
- 表格筛选：[Stripe Table/Filter](https://mobbin.com/screens/d412df8a-c1d6-4d9c-af5d-04fd317f627f)、[Attio Table/Filter](https://mobbin.com/screens/b1f51bfb-4b7f-4d77-a7ce-9a1568db223e)
- 抽屉：[Airwallex Drawer](https://mobbin.com/screens/a792b853-020e-4b4f-b80a-a895de09cb89)、[Plane Drawer](https://mobbin.com/screens/1057bcff-6cac-407e-b9ed-5ca4cc29c4eb)
- 弹窗：[AWS Dialog](https://mobbin.com/screens/7212a0cb-7a9a-4d6b-8dd3-7b4506089fa0)
- 空状态：[Clerk Empty State](https://mobbin.com/screens/67f22bc2-a48f-43b2-b519-d736eb096475)

## 5. 不建议直接借鉴的做法

1. 消费级电商的超大商品图、促销标签和营销色块：不适合汽配 B2B 的高密度检索和快速核对。
2. 过多的整卡阴影和多层嵌套卡片：与奇峰 V2.0“卡片无阴影、灰色只用于层级”的原则冲突。
3. 把状态全部做成高饱和实心 Badge：一屏同时出现多种订单状态时容易显花；应以浅底、中性文字和少量语义色区分。
4. 把关键操作只放在底部或悬停后才出现：与奇峰“操作按钮放在上面、一直显示”的既定做法冲突。
5. 把英文后台的列数原样搬到中文表格：中文公司名、商品名、规格和备注需要更宽的文本空间。
6. 把所有详情都做成弹窗：复杂信息、长表单和多页签应使用抽屉或独立页面，避免弹窗内部再套滚动区域。

## 6. 截图索引与采集状态

本阶段 Mobbin 已检索到的 Web 屏幕链接见同目录 `Mobbin截图索引.md`。原始高清图片 URL 会过期，且当前执行环境无法直接访问 Mobbin 图片短链，因此**本阶段没有将原始 PNG 下载到 `mobbin截图/`**。文件夹中的 README 说明了待补项。正式交付前仍需由可访问 Mobbin 的浏览器/桌面端将整屏截图保存为 PNG，并按 `3.1_Shopify_订单列表整屏.png` 等格式命名。

## 7. 主要资料来源

- Shopify Polaris Text：<https://polaris-site-prod-kit.shopify.prod.shopifyapps.com/components/typography/text>
- Shopify Polaris Typography：<https://ss-polaris.vercel.app/design/typography>
- Faire Brand Portal Walkthrough：<https://www.faire.com/support/articles/360058339091>
- Faire Orders 页面字段与操作（公开页面资料）：<https://static1.squarespace.com/static/65aab51207895743861b2600/t/686d88aa6511e90779c66ac2/1752008875767/Faire%2B250708%2BROS550RD.pdf#page=2>
