<!-- 页面：我的（P0 只放收货地址、退出登录；会员等级/对账等入口属 P1，先占位） -->
<template>
  <div class="page">
    <div class="head">
      <div class="avatar">{{ (store.user?.company || '?').slice(0, 1) }}</div>
      <!-- 右边只放公司名和会员等级两行，和头像上下居中对齐 -->
      <div class="h-main">
        <div class="company">{{ store.user?.company }}</div>
        <van-tag class="level" :type="store.user?.level === 'vip' ? 'warning' : 'primary'" round>{{ store.levelText }}</van-tag>
      </div>
    </div>
    <!-- 资料卡片：联系人、国家、账号各占一行（国家单独显示，不用再靠区号判断，用户 2026-12-03 要求） -->
    <div class="info">
      <div class="i-row"><span class="i-label">联系人</span><span class="i-val">{{ store.user?.contact || '—' }}</span></div>
      <div class="i-row"><span class="i-label">国家</span><span class="i-val">{{ store.user?.country || '—' }}</span></div>
      <div class="i-row"><span class="i-label">{{ store.user?.accountType === 'email' ? '邮箱' : '手机号' }}</span><span class="i-val">{{ store.user?.account }}</span></div>
    </div>
    <!-- 最新消息：最近 3 条，未读带红点；后台审核 / 出库 / 驳回 / 取消时推送（对账提醒等 P1 再加） -->
    <div class="card">
      <div class="c-head" @click="router.push('/messages')">
        <span class="c-title">最新消息<van-badge v-if="store.msgUnread" :content="store.msgUnread" class="c-badge" /></span>
        <span class="c-more">全部<van-icon name="arrow" /></span>
      </div>
      <div v-if="!latest.length" class="empty">暂无消息</div>
      <div v-for="m in latest" :key="m.id" class="m-row" @click="openMsg(m)">
        <span class="m-dot" :class="{ on: !m.read }" />
        <span class="m-text"><b>{{ m.title }}</b>{{ m.no ? ` · ${m.no}` : '' }}</span>
        <span class="m-time">{{ m.time.slice(5, 10) }}</span>
      </div>
    </div>
    <!-- 我的订单：按状态进对应页签（底部导航已有订单库、订单，这里不再放这两个入口） -->
    <div class="card">
      <div class="c-head" @click="router.push('/orders')">
        <span class="c-title">我的订单</span>
        <span class="c-more">全部订单<van-icon name="arrow" /></span>
      </div>
      <div class="st">
        <div v-for="s in STATES" :key="s.key" class="st-item" @click="router.push({ path: '/orders', query: { tab: s.key } })">
          <van-badge :content="s.badge ? cnt(s.key) || '' : ''"><van-icon :name="s.icon" size="24" color="#1171F8" /></van-badge>
          <span>{{ s.name }}</span>
        </div>
      </div>
    </div>
    <div class="list">
      <van-cell-group inset>
        <van-cell title="对账账单" icon="bill-o" is-link to="/bills" />
        <van-cell title="收货地址" icon="location-o" is-link to="/address" />
        <van-cell title="素材库" icon="photo-o" is-link @click="soon" />
        <!-- 多语言：方案「后期可拓展功能」，先放入口，翻译后续接入 -->
        <LangSwitch mode="cell" />
      </van-cell-group>
    </div>
    <div class="out">
      <van-button block @click="logout">退出登录</van-button>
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

const router = useRouter()
const store = useDemoStore()
const soon = () => showToast('P1 阶段开发')
const latest = computed(() => store.myMsgs.slice(0, 3))
const openMsg = (m) => {
  store.readMsg(m)
  // 对账类消息（收款确认、账单调整）进对账账单页
  if (m.type === 'bill') return router.push('/bills')
  if (m.no && store.getOrder(m.no)) router.push(`/order/${m.no}`)
}
// 订单状态入口（甲方清单 4 个状态 + 2026-12-05 加的部分出库）：前 4 个是进行中，带数量角标；已发货是历史订单，不标数量
const STATES = [
  { key: 'pending', name: '待确认', icon: 'clock-o', badge: true },
  { key: 'approved', name: '待出库', icon: 'todo-list-o', badge: true },
  { key: 'partial', name: '部分出库', icon: 'cluster-o', badge: true },
  { key: 'shipped', name: '已出库', icon: 'logistics', badge: true },
  { key: 'sent', name: '已发货', icon: 'passed', badge: false }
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
.page { min-height: 100vh; background: var(--bg-page); }
/* 顶部：头像 44px，右边公司名 + 等级两行和头像上下居中；下边多留 32px 给资料卡片压上来 */
.head { display: flex; gap: 12px; align-items: center; padding: 16px 16px 42px; background: var(--primary-color); color: #fff; }
.avatar { width: 44px; height: 44px; flex: none; border-radius: 50%; background: rgba(255, 255, 255, 0.25); border: 2px solid rgba(255, 255, 255, 0.6); box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 600; }
.h-main { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
.company { max-width: 100%; font-size: 16px; font-weight: 600; line-height: 21px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.level { font-size: 12px; line-height: 16px; padding: 0 8px; }
/* 白色卡片：最新消息、我的订单 */
.card { margin: 12px 12px 0; background: #fff; border-radius: 8px; padding: 0 12px; }
.c-head { display: flex; justify-content: space-between; align-items: center; height: 40px; border-bottom: 1px solid var(--line-color); }
.c-title { font-size: 14px; font-weight: 600; color: var(--text-primary); display: flex; align-items: center; }
.c-badge { margin-left: 8px; }
.c-more { font-size: 12px; color: var(--text-tertiary); display: flex; align-items: center; gap: 2px; }
.empty { font-size: 12px; color: var(--text-placeholder); padding: 12px 0; text-align: center; }
.m-row { display: flex; align-items: center; gap: 8px; padding: 8px 0; font-size: 14px; }
.m-row + .m-row { border-top: 1px solid var(--bg-fill); }
.m-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: transparent; }
.m-dot.on { background: var(--danger-color); }
.m-text { flex: 1; min-width: 0; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.m-text b { font-weight: 400; color: var(--text-primary); }
.m-time { font-size: 12px; color: var(--text-tertiary); flex: none; }
.st { display: flex; padding: 12px 0; }
.st-item { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 12px; color: var(--text-secondary); }
/* 资料卡片：每项一行，左边标签、右边内容 */
.info { margin: -32px 12px 0; background: #fff; border-radius: 8px; padding: 4px 16px; position: relative; }
.i-row { display: flex; align-items: center; gap: 12px; padding: 12px 0; font-size: 14px; line-height: 20px; }
.i-row + .i-row { border-top: 1px solid var(--line-color); }
.i-label { width: 56px; flex: none; color: var(--text-tertiary); }
.i-val { flex: 1; min-width: 0; color: var(--text-primary); text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* 全局 vant-custom.css 把 inset 的 margin 强制成 0，所以外面包一层自己控制间距和圆角，和上面卡片对齐 */
.list { margin: 12px 0 0; border-radius: 8px; overflow: hidden; }
.out { margin: 24px 16px; }
.reset { text-align: center; color: var(--text-tertiary); font-size: 12px; margin-top: 12px; }
</style>