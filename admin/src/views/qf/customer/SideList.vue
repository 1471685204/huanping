<!--
  组件：客户的小抽屉（12-07 用户定）：订单库 / 全部限定商品，只读，叠在详情大抽屉上面也能单独从列表打开
  open('lib' | 'limited', 客户)
  订单库 = 客户 APP 里还没提交的商品（db.lib[客户账号]），不算金额
-->
<template>
  <ElDrawer v-model="show" class="qf-dialog" :title="title" size="560px" append-to-body>
    <template v-if="kind === 'lib'">
      <div class="tip mb">客户在 APP 订单库里还没提交的商品，共 {{ libRows.length }} 行、{{ libQty }} 个。只能查看，不能改</div>
      <div v-for="i in libRows" :key="i.id" class="item">
        <ElImage :src="skuImg(i)" fit="cover" class="img" />
        <div class="info">
          <div class="name">{{ i.p?.name || '商品已删除' }}</div>
          <div class="sub">{{ i.p?.code }} · {{ skuName(i) }}</div>
          <OrderReq v-if="hasReq(i)" :row="i" class="req" />
        </div>
        <div class="qty">× {{ i.qty }}</div>
      </div>
      <ElEmpty v-if="!libRows.length" description="订单库是空的" :image-size="80" />
    </template>
    <template v-else>
      <div class="tip mb">「全部客户可见」的商品不列在这里</div>
      <ElTable :data="limitedRows" border size="small" empty-text="没有专供 / 保密商品">
        <ElTableColumn prop="code" label="货号" width="110" />
        <ElTableColumn prop="name" label="名称" min-width="160" show-overflow-tooltip />
        <ElTableColumn label="为什么能看到" width="130"><template #default="{ row }">{{ reasonOf(row) }}</template></ElTableColumn>
        <ElTableColumn label="上架" width="56" align="center"><template #default="{ row }">{{ row.onShelf ? '是' : '否' }}</template></ElTableColumn>
      </ElTable>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, computed } from 'vue'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { skuOf } from '../../../../../shared/qfStock.js'
  import OrderReq from '../order/OrderReq.vue'
  import { hasReq } from '../order/group'
  import { limitedFor, reasonFor } from './limited'

  const qf = useQfStore()
  const show = ref(false)
  const kind = ref('lib')
  // 按 id 取最新的客户（两端同步会整体替换客户数组，存行对象会显示旧的分组）
  const cid = ref(null)
  const cust = computed(() => qf.s.customers.find((x) => x.id === cid.value) || null)
  const title = computed(() => `${kind.value === 'lib' ? '订单库' : '能看到的限定商品'} · ${cust.value?.company || ''}`)

  // ---------- 订单库 ----------
  const libRows = computed(() => (cust.value ? qf.s.lib?.[cust.value.account] || [] : []).map((i) => ({ ...i, p: qf.getProduct(i.pid) })))
  const libQty = computed(() => libRows.value.reduce((a, i) => a + (i.qty || 0), 0))
  const skuImg = (i) => skuOf(i.p, i.skuId)?.img || i.p?.images?.[0] || ''
  const skuName = (i) => skuOf(i.p, i.skuId)?.name || i.p?.spec || ''

  // ---------- 限定商品 ----------
  const limitedRows = computed(() => (cust.value ? limitedFor(qf.s, cust.value) : []))
  const reasonOf = (p) => reasonFor(qf.s, cust.value, p)

  /**
   * 打开小抽屉
   * @param k lib 订单库 / limited 限定商品
   * @param c 客户
   */
  const open = (k, c) => {
    kind.value = k
    cid.value = c.id
    show.value = true
  }
  defineExpose({ open })
</script>

<style scoped>
  .tip { color: var(--el-text-color-secondary); font-size: 12px; line-height: 18px; }
  .mb { margin-bottom: 12px; }
  .item { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--el-border-color-lighter); }
  .img { width: 56px; height: 56px; flex: none; border-radius: 4px; background: var(--el-fill-color-light); }
  .info { flex: 1; min-width: 0; }
  .name { font-size: 14px; color: var(--el-text-color-primary); line-height: 20px; }
  .sub { margin-top: 2px; font-size: 12px; color: var(--el-text-color-secondary); }
  .req { margin-top: 6px; }
  .qty { flex: none; font-size: 14px; font-weight: 600; color: var(--el-text-color-primary); }
</style>
