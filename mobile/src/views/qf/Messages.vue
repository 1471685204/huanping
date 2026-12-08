<!-- 页面：消息通知（出库提醒：订单确认、出库、驳回、取消，由后台操作时推送；对账提醒等 P1 对账做完再加） -->
<template>
  <div class="page">
    <van-nav-bar title="消息通知" left-arrow fixed placeholder @click-left="router.back()">
      <template #right><span v-if="store.msgUnread" class="all" @click="store.readAllMsgs()">全部已读</span></template>
    </van-nav-bar>
    <van-empty v-if="!store.myMsgs.length" description="暂无消息" />
    <div v-for="m in store.myMsgs" :key="m.id" class="msg" @click="open(m)">
      <span class="dot" :class="{ on: !m.read }" />
      <div class="body">
        <div class="row"><span class="title">{{ m.title }}</span><span class="time">{{ m.time.slice(5, 16) }}</span></div>
        <div class="text">{{ m.text }}</div>
        <div v-if="m.no" class="no">订单编号 {{ m.no }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useDemoStore } from '@/stores/demoStore'

const router = useRouter()
const store = useDemoStore()
/**
 * 点开消息：标记已读；订单消息跳到订单详情（订单已不存在时只提示）
 * @param {object} m 消息
 */
const open = (m) => {
  store.readMsg(m)
  // 对账类消息（收款确认、账单调整，12-05）进对账账单页
  if (m.type === 'bill') return router.push('/bills')
  if (!m.no) return
  if (!store.getOrder(m.no)) return showToast('订单不存在')
  router.push(`/order/${m.no}`)
}
</script>

<style scoped>
.page { min-height: 100vh; background: var(--bg-page); }
.all { font-size: 14px; color: var(--primary-color); }
.msg { display: flex; gap: 8px; background: #fff; margin: 12px 12px 0; border-radius: var(--radius-card); border: 1px solid var(--line-color); padding: 12px; }
.dot { width: 6px; height: 6px; border-radius: 50%; flex: none; margin-top: 8px; background: transparent; }
.dot.on { background: var(--danger-color); }
.body { flex: 1; min-width: 0; }
.row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.title { font-size: 14px; font-weight: 600; color: var(--text-primary); }
.time { font-size: 12px; color: var(--text-tertiary); flex: none; }
.text { font-size: 12px; line-height: 19px; color: var(--text-secondary); margin-top: 4px; word-break: break-all; }
.no { font-size: 12px; color: var(--text-tertiary); margin-top: 4px; }
</style>
