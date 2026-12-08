# B2B 移动端 UI & 交互规范手册 (Mobile UX Guidelines)

## 1. 规范概述与核心理念 (Core Philosophy)

本规范专为高密度 B2B 电商移动端（如订货 App、商家采购助手）设计。针对传统 B2B 界面中常见的**色彩冲突、信息杂乱、规格层级不清**等痛点，确立以下三大设计原则：

1. **色彩收敛，聚焦高频决策**：主色仅用于关键操作与选中状态，告别铺天盖地的饱和色块与大面积警示底色。
2. **卡片结构，父子层级清晰**：商品标题、规格子项（SKU）、定制要求等信息严格按照容器卡片（Card）收纳，实现高效浏览。
3. **触控优先，减少误触风险**：所有高频点击区域（如规格切换、加减器、地址选择）均设置不小于 44×44 pt 的安全触控响应区。

---

## 2. 色彩与视觉层级规范 (Color & System Token)

### 2.1 调色板 (Color Palette)

| 分类 | 变量名 | 色值 | 应用场景 |
| :--- | :--- | :--- | :--- |
| **主品牌色** | `Primary` | `#165DFF` | 主按钮、选中态 Checkbox、外侧 Tab 激活线 |
| **品牌浅色背景** | `Primary-Light` | `#E8F3FF` | 微小标签（Tag）背景、全局定制微 Banner 背景 |
| **价格/高亮色** | `Price-Orange` | `#FF5000` | 商品金额（与阿里/1688 B2B 转换率逻辑对齐） |
| **成功/状态色** | `Success` | `#00B42A` | 订单已完成、库存充足标签 |
| **警告/提示色** | `Warning-Bg` | `#FFF7E8` | 轻量气泡通知（替代强烈的刺眼大黄框） |
| **错误/库存预警** | `Danger` | `#F53F3F` | 缺货警示、删除操作、高优先校验错误 |
| **全局背景底色** | `Canvas-BG` | `#F4F5F7` | 页面最底级，提供舒适的灰阶反差 |
| **卡片与容器底色** | `Card-BG` | `#FFFFFF` | 商品列表卡片、弹窗、底部固定栏 |

### 2.2 层级系统 (Elevation & Hierarchy)

* **Level 0 (Base)**: 全局背景色 `#F4F5F7`。
* **Level 1 (Card)**: 内容卡片 `#FFFFFF`，圆角 `border-radius: 12px`，无阴影，带 `1px solid #F2F3F5` 细微浅灰描边。
* **Level 2 (In-Card Sub Block)**: 规格明细收纳块 `#F7F8FA`，圆角 `border-radius: 8px`，实现“卡片内嵌套”的视觉收纳。
* **Level 3 (Floating/Sticky)**: 底部固定提交栏/吸顶 Header `#FFFFFF`，带有 `box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.05)` 的轻微上投影。

---

## 3. 布局与组件规范 (Components & Patterns)

### 3.1 规格与商品卡片 (Parent-Child SKU Card)

用于“订单库（购物车）”与“确认订单”中的商品信息展示：

* **主商品标题**：高 14px 加粗，文本颜色 `#1F2329`，单张卡片仅展示一次，避免重复打印。
* **规格微缩图**：固定尺寸 `56×56 pt`，带 `border-radius: 8px` 圆角与 `1px solid #F2F3F5` 边框，禁止非等比拉伸。
* **定制/备注标签（Pill Tag）**：
  * **未配置**：`#F7F8FA` 背景，文字为浅灰 `#86909C`，文案为 `无定制要求 · 点击定制 ›`。
  * **已配置**：`#E8F3FF` 浅蓝背景，文字为 `Primary #165DFF`，文案为 `已填定制要求 (2项) ›`。

### 3.2 步进器/加减器 (Stepper)

* **常规态**：整体由 `1px solid #E5E6EB` 描边包裹，`-` 与 `+` 按钮背景为 `#F7F8FA`，文字大小 `14px`。
* **输入框**：字号 `13px`（Font-Family: Monospace），字色 `#1F2329`，左右纵向分割线 `1px solid #E5E6EB`。
* **禁用态**：减号到达最小值（如 `0` 或 `起订量`）时，图标及背景色变灰（`#C9CDD4`），阻止连续无效点击。

### 3.3 顶部全量配置 Banner (Global Customization Banner)

* **应用场景**：确认订单页顶部的“整批统一定制 / 备注 / 出货时间”。
* **样式规范**：
  * 背景采用渐变色 `#E8F3FF` 到 `#F2F7FF`。
  * 边框为 `1px solid #BEDAFF`，带 `border-radius: 10px`。
  * 标题使用加粗 `13px`，配以 `⚡` 或轻量 Icon 引导点击，最右侧放置 `›` 箭头。

---

## 4. 关键页面交互逻辑 (Interaction Design)

### 4.1 订单库页 (Order Cart / Bank)

1. **勾选逻辑**：
   * **父级 Checkbox**：勾选/取消勾选该卡片下的所有规格子项。
   * **子级 Checkbox**：当某个子规格单独取消勾选，父级勾选态变为“半选状态”（或取消父级高亮）。
2. **结算吸底栏 (Sticky Action Bar)**：
   * 左侧：全选 Checkbox + “全选”文本。
   * 中间：合计金额（`Price-Orange #FF5000`，字号 `18px`，加粗）及小字说明（如 `共 2 种 18 个 · 含运费`）。
   * 右侧：提交/结算胶囊按钮，使用 `Primary #165DFF` 高亮，高 40pt，圆角 `20pt`。

### 4.2 确认订单页 (Checkout)

1. **收货地址区**：
   * 采用卡片化模块置顶，左侧为浅蓝色圆底定位图标（`📍`）。
   * 提炼关键信息：联系人姓名加粗、电话号码右侧对齐，地址第二行换行浅灰展示。
2. **价格明细拆解**：
   * 价格列必须包含：`商品总计`、`预计运费`、`关税/报关费`（若有）、`优惠/减免`、`最终合计`。
   * 数字统一采用右对齐、等宽字体展示，对齐视线。

---

## 5. 前端研发 Style Dictionary (CSS Variables)

在 App（如 React Native、Weex、Flutter 或 H5/WebView）开发中，建议统一调用以下样式 Token：

```css
:root {
  /* Brand Colors */
  --b2b-color-primary: #165DFF;
  --b2b-color-primary-light: #E8F3FF;
  --b2b-color-price: #FF5000;
  
  /* Neutral Colors */
  --b2b-bg-canvas: #F4F5F7;
  --b2b-bg-card: #FFFFFF;
  --b2b-bg-subcard: #F7F8FA;
  --b2b-border-color: #E5E6EB;
  
  /* Text Colors */
  --b2b-text-primary: #1F2329;
  --b2b-text-secondary: #4E5969;
  --b2b-text-muted: #86909C;
  
  /* Radius */
  --b2b-radius-card: 12px;
  --b2b-radius-subblock: 8px;
  --b2b-radius-pill: 999px;
}
```