<!-- 页面：我的（对账汇总、订单状态入口、消息、账户资料、常用功能、语言、退出登录） -->
<template>
  <div class="page">
    <!-- 12-08 v4 样板页（APP-UI规范-v4.md）：淡蓝渐变顶 → 数据卡 → 彩色订单宫格 → 消息卡 → 分组列表 -->
    <div class="head">
      <div class="avatar">{{ (store.user?.company || '?').slice(0, 1) }}</div>
      <div class="h-main">
        <div class="company">{{ store.user?.company }}</div>
        <!-- 联系人 · 账号（12-08 用户定：客户资料和头像放一起，不单独做一组） -->
        <div class="h-sub h-contact">
          <span>{{ store.user?.contact || '—' }}</span><span class="h-dot">·</span><span class="h-acc">{{ store.user?.account }}</span>
        </div>
        <!-- 状态行：绿色小盾 + 会员等级 · 国家（国家单独显示，不靠区号判断，用户 2026-12-03 要求） -->
        <div class="h-sub">
          <van-icon name="shield-o" class="h-ok" />
          <span>{{ store.levelText }}</span>
          <template v-if="store.user?.country"><span class="h-dot">·</span><span>{{ store.user.country }}</span></template>
        </div>
      </div>
    </div>
    <!-- 对账数据卡：金额来自对账账单页同一个汇总（customerSummary），美元记账 -->
    <div class="card" @click="router.push('/bills')">
      <div class="c-head">
        <span class="c-title">我的对账</span>
        <span class="c-more">账单<van-icon name="arrow" /></span>
      </div>
      <div class="stats">
        <div><div class="s-k">当前欠款(USD)</div><div class="s-v" :class="{ due: sm.due > 0 }">{{ usd(sm.due) }}</div></div>
        <div><div class="s-k">累计应付</div><div class="s-v">{{ usd(sm.billed) }}</div></div>
        <div><div class="s-k">已付款</div><div class="s-v">{{ usd(sm.paid) }}</div></div>
      </div>
    </div>
    <!-- 我的订单：按状态进对应页签（底部导航已有订单库、订单，这里不再放这两个入口）；全页唯一彩色图标 -->
    <div class="card">
      <div class="c-head" @click="router.push('/orders')">
        <span class="c-title">我的订单</span>
        <span class="c-more">全部订单<van-icon name="arrow" /></span>
      </div>
      <div class="st">
        <div v-for="s in STATES" :key="s.key" class="st-item" @click="router.push({ path: '/orders', query: { tab: s.key } })">
          <van-badge :content="s.badge ? cnt(s.key) || '' : ''" :offset="[2, 0]"><StateIcon :name="s.key" /></van-badge>
          <span>{{ s.name }}</span>
        </div>
      </div>
    </div>
    <!-- 最新消息：最近 3 条，未读带红点；后台审核 / 出库 / 驳回 / 取消时推送 -->
    <div class="card">
      <div class="c-head" @click="router.push('/messages')">
        <span class="c-title">最新消息<van-badge v-if="store.msgUnread" :content="store.msgUnread" class="c-badge" /></span>
        <span class="c-more">全部<van-icon name="arrow" /></span>
      </div>
      <div v-if="!latest.length" class="empty">暂无消息</div>
      <div v-for="m in latest" :key="m.id" class="m-row" @click="openMsg(m)">
        <span class="m-dot" :class="{ on: !m.read }" />
        <span class="m-text">{{ m.title }}<span v-if="m.no" class="m-no">{{ m.no }}</span></span>
        <span class="m-time">{{ m.time.slice(5, 10) }}</span>
      </div>
    </div>
    <van-cell-group inset title="常用功能">
      <van-cell title="对账账单" icon="bill-o" is-link to="/bills" />
      <van-cell title="收货地址" icon="location-o" is-link to="/address" />
      <van-cell title="素材库" icon="photo-o" is-link @click="soon" />
    </van-cell-group>
    <van-cell-group inset title="设置">
      <!-- 多语言：方案「后期可拓展功能」，先放入口，翻译后续接入 -->
      <LangSwitch mode="cell" />
    </van-cell-group>
    <div class="out">
      <van-button block class="out-btn" @click="logout">退出登录</van-button>
      <div class="reset" @click="store.resetDemo()">重置演示数据</div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { useDemoStore } from '@/stores/demoStore'
import LangSwitch from '@/components/Common/LangSwitch.vue'
import StateIcon from '@/components/Common/StateIcon.vue'
import { customerSummary, usd } from '../../../../shared/qfFinance.js'

const router = useRouter()
const store = useDemoStore()
// 对账汇总：和对账账单页同一个算法（只读）
const sm = computed(() => customerSummary(store.state, store.state.current))
const soon = () => showToast('P1 阶段开发')
const latest = computed(() => store.myMsgs.slice(0, 3))
const openMsg = (m) => {
  store.readMsg(m)
  // 对账类消息（收款确认、账单调整）进对账账单页
  if (m.type === 'bill') return router.push('/bills')
  if (m.no && store.getOrder(m.no)) router.push(`/order/${m.no}`)
}
// 订单状态入口（甲方清单 4 个状态 + 2026-12-05 加的部分出库）：前 4 个是进行中，带数量角标；已发货是历史订单，不标数量
// 图标由 StateIcon 按 key 画（v4：宫格彩色图标）
const STATES = [
  { key: 'pending', name: '待确认', badge: true },
  { key: 'approved', name: '待出库', badge: true },
  { key: 'partial', name: '部分出库', badge: true },
  { key: 'shipped', name: '已出库', badge: true },
  { key: 'sent', name: '已发货', badge: false }
]
const cnt = (k) => store.myOrders.filter((o) => o.status === k).length
const logout = () =>
  showConfirmDialog({ message: '确定退出登录？订单库内容会保留。' })
    .then(() => {
      store.logout()
      router.replace('/login')
    })
    .catch(() => {})
</script>

<style scoped>
/* v4 样板（APP-UI规范-v4.md）：字号只用 20 / 17 / 15 / 13 / 11，圆角 12，卡片间 12 灰缝不画线 */
.page {
  min-height: 100vh; padding-bottom: 8px;
  /* 顶部 220 淡蓝渐变到页面底色（用户不要深色大色块） */
  background: linear-gradient(180deg, var(--primary-light) 0, var(--bg-page) 220px) no-repeat, var(--bg-page);
}
/* 头部：头像 56 圆形，右边公司名 17 粗 + 状态行 13 灰 */
.head { display: flex; gap: 12px; align-items: center; padding: max(24px, env(safe-area-inset-top)) 16px 20px; color: var(--text-primary); }
.avatar { width: 56px; height: 56px; flex: none; border-radius: 50%; background: var(--bg-card); color: var(--primary-color); display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 600; }
.h-main { flex: 1; min-width: 0; }
.company { font-size: 17px; font-weight: 600; line-height: 24px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.h-sub { display: flex; align-items: center; gap: 4px; margin-top: 2px; font-size: 13px; line-height: 18px; color: var(--text-secondary); }
.h-ok { font-size: 14px; color: var(--success-color); }
/* 联系人行：账号（手机号 / 邮箱）可能很长，只让账号省略 */
.h-contact { min-width: 0; }
.h-contact span { flex: none; }
.h-contact .h-acc { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.h-dot { color: var(--text-placeholder); }
/* 白卡：内边距 16，无描边无投影 */
.card { margin: 0 12px 12px; padding: 16px; background: var(--bg-card); border-radius: var(--radius-card); }
.c-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.c-title { font-size: 15px; font-weight: 600; line-height: 22px; display: flex; align-items: center; }
/* 标题后的未读数：独立角标默认是绝对定位上浮，改成跟在文字后面垂直居中 */
.c-badge { position: static; transform: none; margin-left: 6px; }
.c-more { display: flex; align-items: center; gap: 2px; font-size: 13px; color: var(--text-secondary); }
.c-more .van-icon { font-size: 12px; color: var(--text-placeholder); }
/* 数据卡：3 列等分，上标签 13 灰、下数字 15 粗（美元带小数，20 号放不下 3 列，用卡片标题档） */
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.s-k { font-size: 13px; line-height: 18px; color: var(--text-secondary); white-space: nowrap; }
.s-v { margin-top: 4px; font-size: 15px; font-weight: 600; line-height: 22px; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.s-v.due { color: var(--price-color); }
/* 订单宫格：图标 28 + 13 字，间距 8 */
.st { display: flex; }
.st-item { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 13px; line-height: 18px; color: var(--text-primary); }
/* 消息：每行 15 正文 + 13 灰单号，行间 0.5px 淡线 */
.empty { padding: 8px 0; font-size: 13px; color: var(--text-secondary); text-align: center; }
.m-row { display: flex; align-items: center; gap: 8px; height: 44px; font-size: 15px; }
.m-row + .m-row { box-shadow: inset 0 0.5px 0 var(--line-color); }
.c-head + .m-row { margin-top: -8px; }
.m-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: transparent; }
.m-dot.on { background: var(--danger-color); }
.m-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.m-no { margin-left: 8px; font-size: 13px; color: var(--text-secondary); }
.m-time { flex: none; font-size: 13px; color: var(--text-secondary); }
/* 分组列表：Vant inset 分组，标题在卡片外（全局样式），第一组标题上方不要再多留白 */
.page :deep(.van-cell-group__title--inset) { padding-top: 8px; }
.page :deep(.van-cell-group--inset + .van-cell-group__title--inset) { padding-top: 20px; }
.out { margin: 24px 12px 0; }
/* 退出登录：白底黑字次按钮（页面底是灰，用白底和卡片一致） */
.out-btn { background: var(--bg-card); border-color: var(--bg-card); }
.reset { margin-top: 12px; text-align: center; font-size: 13px; color: var(--text-secondary); }
</style>