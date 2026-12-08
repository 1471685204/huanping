<!--
  组件：订单详情左栏（12-07 用户定两栏布局：左客户、右商品）
  从上到下：客户与收货信息 → 账款与额度（待审核时）→ 后台备注（填满剩下的高度，多了在框里滚动）
  操作记录 12-07 改成顶部订单号旁边的链接 + 小抽屉（OrderLogs.vue），不再放这里
  做法参照 Shopify 订单详情：客户、联系方式、地址、备注放窄栏，商品放宽栏
-->
<template>
  <aside class="side">
    <ElCard shadow="never" class="fix">
      <template #header><span class="t">客户信息</span></template>
      <div class="name">{{ o.company }}</div>
      <div class="sub">{{ o.level === 'vip' ? 'VIP 会员' : '普通会员' }} · {{ o.addr.country }}</div>
      <div class="kv"><span class="k">下单时间</span><span class="v">{{ o.time }}</span></div>
      <div class="kv"><span class="k">联系电话</span><span class="v">{{ cust.phone || '—' }}</span></div>
      <div class="sep" />
      <div class="sec-t">收货信息</div>
      <div class="v">{{ o.addr.name }} {{ o.addr.phone }}</div>
      <div class="v addr">{{ o.addr.country }} {{ o.addr.detail }}</div>
      <div class="sep" />
      <div class="sec-t">客户备注</div>
      <div class="v note">{{ o.note || '—' }}</div>
    </ElCard>

    <!-- 账款与额度（审核用）：超额的数字标红，接近额度标橙；没设额度只显示本月累计 -->
    <ElCard v-if="o.status === 'pending'" shadow="never" class="fix">
      <template #header><span class="t">账款与额度</span></template>
      <div class="kv"><span class="k">本月已下单</span><span class="v">{{ acc.monthCnt }} 笔 · ¥{{ fmt(acc.monthAmt) }}<em class="muted">（不含本单）</em></span></div>
      <template v-if="credit.level !== 'none'">
        <div class="kv"><span class="k">授信额度</span><span class="v">¥{{ fmt(cust.creditLimit) }}</span></div>
        <div class="kv"><span class="k">审核后占用</span><span class="v" :class="credit.level">¥{{ fmt(credit.after) }}（{{ Math.round(credit.rate * 100) }}%）</span></div>
        <div v-if="credit.level === 'over'" class="kv"><span class="k">超出额度</span><span class="v over b">¥{{ fmt(credit.over) }}</span></div>
        <div v-else-if="credit.level === 'warn'" class="tip warn">接近额度</div>
      </template>
      <div v-else class="tip">未设授信额度（不限额）</div>
    </ElCard>

    <!-- 后台备注（12-07 用户：固定下来，填满左栏剩下的高度）：内部可见，会带到拣货单、装箱单，客户看不到 -->
    <ElCard shadow="never" class="grow">
      <!-- 12-07 用户：说明文字放到标题下面单独一行，不跟标题挤在一行折行 -->
      <template #header>
        <div class="h">
          <span class="t">后台备注</span>
          <ElButton v-if="canRemark" size="small" type="primary" plain @click="emit('add-remark')">添加备注</ElButton>
        </div>
        <div class="h-sub">内部可见，会带到拣货单、装箱单</div>
      </template>
      <div v-if="remarks.length" class="rm-list">
        <div v-for="(r, k) in remarks" :key="k" class="rm">
          <div class="rm-h"><b>{{ r.by }}</b><span class="muted">{{ r.time }}</span></div>
          <div class="rm-t">{{ r.text }}</div>
        </div>
      </div>
      <div v-else class="muted">暂无备注</div>
    </ElCard>
  </aside>
</template>

<script setup lang="ts">
  // @ts-nocheck
  defineProps({
    o: { type: Object, required: true },
    cust: { type: Object, default: () => ({}) },
    acc: { type: Object, required: true },
    credit: { type: Object, required: true },
    remarks: { type: Array, default: () => [] },
    canRemark: { type: Boolean, default: false }
  })
  const emit = defineEmits(['add-remark'])
  const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
</script>

<style scoped>
  /* 左栏和右栏一样高；客户、额度按内容高，备注吃掉剩下的高度，备注多了在卡片里滚动 */
  .side { display: flex; flex-direction: column; gap: 12px; min-height: 0; overflow-y: auto; }
  .fix { flex: none; }
  .grow { flex: 1; min-height: 160px; display: flex; flex-direction: column; }
  .grow :deep(.el-card__body) { flex: 1; min-height: 0; overflow-y: auto; }
  .t { font-weight: 600; }
  .h { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .h-sub { margin-top: 2px; color: var(--el-text-color-placeholder); font-size: 12px; line-height: 18px; }
  .name { color: var(--qf-text-1); font-size: var(--qf-fs-lg); font-weight: 600; line-height: 22px; }
  .sub { margin: 2px 0 10px; color: var(--ui-tertiary); font-size: 12px; }
  .kv { display: flex; gap: 8px; font-size: 13px; line-height: 22px; }
  .k { flex: none; width: 76px; color: var(--ui-tertiary); }
  .v { min-width: 0; color: var(--ui-text); font-size: 13px; line-height: 20px; overflow-wrap: anywhere; }
  .kv .v { line-height: 22px; }
  .addr, .note { white-space: pre-wrap; }
  /* 客户备注、地址可能很长：限高、框内滚动，免得把左栏撑出页面 */
  .addr { max-height: 60px; overflow-y: auto; }
  .note { max-height: 80px; overflow-y: auto; }
  .sep { height: 1px; margin: 12px 0; background: var(--ui-divider); }
  .sec-t { margin-bottom: 4px; color: var(--ui-tertiary); font-size: 12px; }
  /* 额度：只给数字上色，不铺整块底色 */
  .warn { color: var(--el-color-warning); }
  .over { color: var(--el-color-danger); }
  .b { font-weight: 600; }
  .tip { margin-top: 4px; color: var(--ui-tertiary); font-size: 12px; }
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; font-style: normal; font-weight: normal; }
  .rm-list { display: flex; flex-direction: column; gap: 12px; }
  .rm-h { display: flex; gap: 8px; align-items: baseline; font-size: 13px; }
  .rm-t { margin-top: 4px; white-space: pre-wrap; font-size: 13px; }
</style>
