<!--
  页面：订单管理（一级菜单，原「订单列表」；功能点 67 订单列表、71 状态管控、76 单条/批量打印入口）
  12-05 用户定照千牛「已卖出的宝贝」改版：每张订单一块，顶部一条写订单编号、下单时间、客户；
  左边按商品分组（主图、名称、货号，下面每个规格一行：规格名、单价 × 数量），右边数量 / 金额 / 状态 / 操作整单合并一格；
  商品超过 2 种时默认只显示前 2 种，点「展开」看全部
-->
<template>
  <div class="page">
    <RoleBar />
    <ElCard shadow="never">
      <ElTabs v-model="tab">
        <ElTabPane label="全部" name="all" />
        <ElTabPane v-for="k in TAB_KEYS" :key="k" :label="`${ORDER_STATUS[k].text} (${cnt(k)})`" :name="k" />
      </ElTabs>
      <ElForm inline>
        <ElFormItem label="关键词"><ElInput v-model="kw" placeholder="订单编号 / 客户 / 商品名称 / 货号 / 规格 / SKU ID" clearable style="width: 360px" /></ElFormItem>
        <ElFormItem v-if="qf.can('print')">
          <ElButton type="primary" plain :disabled="!sel.length" @click="print('confirm')">批量打印确认单</ElButton>
          <ElButton type="primary" plain :disabled="!sel.length" @click="print('pick')">批量打印拣货单</ElButton>
          <ElButton type="primary" plain :disabled="!sel.length" @click="print('pack')">批量打印装箱单</ElButton>
        </ElFormItem>
      </ElForm>

      <!-- 表头：和下面每张订单的列宽对齐 -->
      <div class="thead">
        <div class="c-goods"><ElCheckbox :model-value="allOn" :indeterminate="!allOn && sel.length > 0" :disabled="!list.length" @change="toggleAll" /><span class="ml">商品</span></div>
        <div class="c-qty">数量</div>
        <div class="c-amt">订单金额</div>
        <div class="c-st">状态</div>
        <div class="c-op">操作</div>
      </div>
      <ElEmpty v-if="!list.length" description="没有符合条件的订单" />

      <div v-for="o in list" :key="o.no" class="order" :class="{ on: sel.includes(o.no) }">
        <!-- 订单头：勾选（批量打印用）、订单编号、下单时间、客户、等级、有定制 -->
        <div class="o-head">
          <ElCheckbox :model-value="sel.includes(o.no)" @change="toggle(o.no)" />
          <!-- 点订单编号进详情（按钮是「审核」时想先看看也有入口） -->
          <span class="o-no">订单编号 <a class="o-link" @click="go(o)">{{ o.no }}</a></span>
          <span class="muted">下单 {{ o.time }}</span>
          <span class="o-cust">{{ o.company }}</span>
          <ElTag size="small" :type="o.level === 'vip' ? 'warning' : 'info'">{{ o.level === 'vip' ? 'VIP' : '普通' }}</ElTag>
          <ElTag v-if="hasReq(o)" type="danger" size="small" effect="plain">有定制</ElTag>
        </div>
        <div class="o-body">
          <!-- 商品：按商品分组，每个规格一行 -->
          <div class="c-goods">
            <div v-for="g in shown(o)" :key="g.pid" class="g">
              <ElImage :src="pImg(g)" :preview-src-list="[pImg(g)]" preview-teleported fit="cover" class="g-img" />
              <div class="g-main">
                <div class="g-name" :title="g.name">{{ g.name }}</div>
                <div class="muted">货号 {{ g.code }}</div>
                <div v-for="i in g.rows" :key="i.id" class="sku">
                  <span class="sku-n">{{ i.skuName || i.spec || '—' }}</span>
                  <span class="sku-p">¥{{ Number(i.price).toFixed(2) }} × {{ i.qty }}</span>
                </div>
              </div>
            </div>
            <div v-if="groupsOf(o).length > FOLD" class="more" @click="toggleOpen(o.no)">
              {{ open.includes(o.no) ? '收起 ▴' : `还有 ${groupsOf(o).length - FOLD} 种商品，展开 ▾` }}
            </div>
          </div>
          <!-- 右边几列整张订单合并一格 -->
          <div class="c-qty">
            <div><b>共 {{ qtyOf(o) }} 个</b></div>
            <div class="muted">{{ groupsOf(o).length }} 种 · {{ o.items.length }} 个规格</div>
          </div>
          <div class="c-amt">
            <div class="amt">¥{{ o.amount.toFixed(2) }}</div>
            <div v-if="o.shipFee != null" class="muted" :class="{ zero: !(o.shipFee > 0) }">含运费 ¥{{ o.shipFee.toFixed(2) }}</div>
          </div>
          <div class="c-st">
            <ElTag :type="ORDER_STATUS[o.status].type">{{ ORDER_STATUS[o.status].text }}</ElTag>
            <div v-if="o.status === 'partial'" class="muted mt4">已出库 {{ shippedQty(o) }} / {{ qtyOf(o) }}</div>
          </div>
          <!-- 操作只放一个按钮（12-05 用户定）：都进同一个详情页，文字按「状态 + 当前角色能做什么」变，告诉用户这张单轮到谁做什么 -->
          <div class="c-op">
            <ElButton :type="opOf(o).todo ? 'primary' : 'default'" :plain="!opOf(o).todo" size="small" @click="go(o)">{{ opOf(o).text }}</ElButton>
          </div>
        </div>
      </div>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, computed, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { useQfStore, ORDER_STATUS } from '@/store/modules/qfDemo'
  import RoleBar from '../RoleBar.vue'
  import { PRINTABLE } from './actions'
  import { stageOf } from '../../../../../shared/qfLogistics.js'
  import { groupItems } from './group'
  import { shippedQty, orderQty as qtyOf } from '../../../../../shared/qfOrder.js'

  defineOptions({ name: 'QfOrderList' })
  const qf = useQfStore()
  const router = useRouter()
  const tab = ref('all')
  const TAB_KEYS = Object.keys(ORDER_STATUS)
  const kw = ref('')
  // 选中的订单编号（批量打印用）；存编号不存对象，另一端同步数据后选中状态不丢
  const sel = ref([])
  const cnt = (k) => qf.s.orders.filter((o) => o.status === k).length
  const hasReq = (o) => o.items.some((i) => i.logoOn || i.boxOn || i.bagOn || i.remark)
  const go = (o) => router.push(`/order/detail/${o.no}`)
  /**
   * 列表操作按钮：待审核 + 订单权限 → 审核；待出库 / 部分出库 + 出库权限 → 出库；
   * 有出库单待交接 → 交接；海运等提单号 → 补提单号；其它 → 详情
   * todo = 轮到当前角色处理（按钮用实心蓝色）
   */
  const opOf = (o) => {
    // 物流阶段（12-05，shared/qfLogistics.js）：有待交接的出库单 → 交接（仓库、业务员）；海运等提单号 → 补提单号（业务员）
    const st = (o.shipments || []).map((sh) => stageOf(sh).key)
    if (o.status === 'pending' && qf.can('order')) return { text: '审核', todo: true }
    if (['approved', 'partial'].includes(o.status) && qf.can('ship')) return { text: '出库', todo: true }
    if (st.includes('wait') && (qf.can('ship') || qf.can('order'))) return { text: '交接', todo: true }
    if (st.includes('handed') && qf.can('order')) return { text: '补提单号', todo: true }
    return { text: '详情', todo: false }
  }

  // 关键词：订单编号、客户、商品名称、货号、规格名、SKU ID 都能搜（查「哪些订单买了这个点火器」）
  const sidOf = (i) => i.sid || qf.getProduct(i.pid)?.skus?.find((k) => k.id === i.skuId)?.sid || ''
  const hit = (o, k) =>
    o.no.includes(k) || o.company.toLowerCase().includes(k.toLowerCase()) ||
    o.items.some((i) => [i.name, i.code, i.skuName, i.spec, sidOf(i)].some((v) => String(v || '').toLowerCase().includes(k.toLowerCase())))
  const list = computed(() =>
    qf.s.orders.filter((o) => (tab.value === 'all' || o.status === tab.value) && (!kw.value.trim() || hit(o, kw.value.trim())))
  )
  // 换页签 / 搜索后，看不到的订单不再算选中
  watch(list, (l) => (sel.value = sel.value.filter((no) => l.some((o) => o.no === no))))
  const allOn = computed(() => list.value.length > 0 && list.value.every((o) => sel.value.includes(o.no)))
  const toggle = (no) => (sel.value = sel.value.includes(no) ? sel.value.filter((x) => x !== no) : [...sel.value, no])
  const toggleAll = () => (sel.value = allOn.value ? [] : list.value.map((o) => o.no))

  // ---------- 商品分组、折叠 ----------
  const FOLD = 2
  const open = ref([])
  const toggleOpen = (no) => (open.value = open.value.includes(no) ? open.value.filter((x) => x !== no) : [...open.value, no])
  const groupsOf = (o) => groupItems(o.items)
  const shown = (o) => (open.value.includes(o.no) ? groupsOf(o) : groupsOf(o).slice(0, FOLD))
  // 商品图：取商品当前主图，商品删了用订单行上记的图
  const pImg = (g) => qf.getProduct(g.pid)?.images?.[0] || g.rows[0]?.img

  const print = (type) => {
    const picked = qf.s.orders.filter((o) => sel.value.includes(o.no))
    // 拣货单、装箱单只打审核通过的订单（清单流程：审核订单 → 打印）
    const ok = picked.filter((o) => PRINTABLE.includes(o.status))
    if (!ok.length) return ElMessage.warning('选中的订单都还没审核通过，不能打印')
    if (ok.length < picked.length) ElMessage.info(`已跳过 ${picked.length - ok.length} 张未审核通过的订单`)
    router.push({ path: '/order/print', query: { type, nos: ok.map((o) => o.no).join(',') } })
  }
</script>

<style scoped>
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; }
  .ml { margin-left: 8px; }
  .mt4 { margin-top: 4px; }
  /* 列宽：表头和每张订单共用 */
  .c-goods { flex: 1; min-width: 0; }
  .c-qty { width: 130px; }
  .c-amt { width: 130px; text-align: right; }
  .c-st { width: 130px; text-align: center; }
  .c-op { width: 110px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .c-op .el-button + .el-button { margin-left: 0; }
  .thead { display: flex; align-items: center; padding: 10px 12px; margin-bottom: 12px; background: var(--el-fill-color-light); font-size: 13px; color: var(--el-text-color-secondary); }
  /* 每张订单一块 */
  .order { border: 1px solid var(--el-border-color-lighter); border-radius: 4px; margin-bottom: 12px; }
  .order:hover { border-color: var(--el-color-primary-light-5); }
  .order.on { border-color: var(--el-color-primary-light-3); }
  .o-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 8px 12px; background: var(--el-fill-color-lighter); font-size: 13px; }
  .o-link { font-weight: 600; color: var(--el-color-primary); cursor: pointer; }
  .o-link:hover { text-decoration: underline; }
  .o-cust { font-weight: 600; }
  .o-body { display: flex; }
  .o-body > div { padding: 12px; }
  .o-body > div + div { border-left: 1px solid var(--el-border-color-lighter); display: flex; flex-direction: column; justify-content: center; }
  .o-body > .c-amt { align-items: flex-end; }
  .o-body > .c-st { align-items: center; }
  /* 商品：一个商品一块，块之间细线 */
  .g { display: flex; gap: 12px; padding: 8px 0; }
  .g:first-child { padding-top: 0; }
  .g + .g { border-top: 1px dashed var(--el-border-color-lighter); }
  .g-img { width: 56px; height: 56px; border-radius: 4px; flex: none; }
  .g-main { flex: 1; min-width: 0; }
  .g-name { font-size: 14px; line-height: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sku { display: flex; justify-content: space-between; gap: 12px; max-width: 520px; font-size: 13px; line-height: 20px; }
  .sku-n { font-weight: 600; }
  .sku-p { color: var(--el-text-color-regular); white-space: nowrap; }
  .more { padding-top: 8px; font-size: 13px; color: var(--el-color-primary); cursor: pointer; }
  .amt { font-size: 15px; font-weight: 600; color: var(--el-color-danger); }
  .zero { color: var(--el-color-danger); }
</style>
