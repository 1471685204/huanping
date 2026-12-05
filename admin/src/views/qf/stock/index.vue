<!--
  页面：库存管理（功能点 88 实时库存：实际/锁定/可用、100 入库、89 库存不足预警、盘点调整；出库扣减 86 记录在流水里）
  12-05 用户定改版（和订单管理列表一套）：按商品分组，商品头（主图、名称、货号、商品 ID、品类、库存合计、几个规格不足），
  下面每个规格一行（规格图 + 名、SKU ID、实际、锁定、可用、预警、状态、操作），规格全部列出不折叠；
  「锁定」可点，弹窗看锁定的是哪几张订单；顶部第 4 张卡片「库存不足」点了只看不足；流水补 SKU ID，订单编号可点
-->
<template>
  <div class="page">
    <RoleBar />
    <ElRow :gutter="12" class="stat">
      <ElCol :span="6"><ElCard shadow="never"><div class="k">实际库存合计</div><div class="v">{{ fmt(total('stock')) }}</div></ElCard></ElCol>
      <ElCol :span="6"><ElCard shadow="never"><div class="k">已锁定（已下单未出库）</div><div class="v warn">{{ fmt(total('locked')) }}</div></ElCard></ElCol>
      <ElCol :span="6"><ElCard shadow="never"><div class="k">可用库存合计</div><div class="v ok">{{ fmt(total('stock') - total('locked')) }}</div></ElCard></ElCol>
      <!-- 点了只看库存不足（含无货）；再点取消 -->
      <ElCol :span="6">
        <ElCard shadow="never" class="low-card" :class="{ on: st === 'low' }" @click="tab = 'stock'; st = st === 'low' ? 'all' : 'low'">
          <div class="k">库存不足 <span class="muted">{{ st === 'low' ? '（正在只看不足，再点取消）' : '点击只看不足' }}</span></div>
          <div class="v" :class="lowCnt ? 'bad' : 'ok'">{{ lowCnt }} <span class="unit">个规格</span></div>
        </ElCard>
      </ElCol>
    </ElRow>
    <ElCard shadow="never">
      <ElTabs v-model="tab">
        <ElTabPane label="实时库存" name="stock" />
        <ElTabPane label="出入库流水" name="log" />
      </ElTabs>
      <template v-if="tab === 'stock'">
        <ElForm inline>
          <ElFormItem label="关键词"><ElInput v-model="kw" placeholder="货号 / 名称 / 规格 / 商品 ID / SKU ID" clearable style="width: 280px" /></ElFormItem>
          <ElFormItem label="品类">
            <ElSelect v-model="cat" clearable placeholder="全部" style="width: 120px"><ElOption v-for="c in qf.s.categories || CATEGORIES" :key="c" :label="c" :value="c" /></ElSelect>
          </ElFormItem>
          <ElFormItem label="状态">
            <ElRadioGroup v-model="st"><ElRadioButton value="all">全部</ElRadioButton><ElRadioButton value="low">库存不足</ElRadioButton><ElRadioButton value="out">无货</ElRadioButton></ElRadioGroup>
          </ElFormItem>
        </ElForm>
        <!--
          12-05 用户发抖店「商品库存管理」截图要求照做：一张表，商品一行、规格是子行，点左边箭头展开 / 收起，子行和商品行同一套列、数据对齐
          默认展开有规格库存不足的商品；按状态筛选或搜到规格时全部展开
        -->
        <div class="tb-bar">
          <span class="muted">共 {{ list.length }} 个商品 · {{ skuCnt }} 个规格</span>
          <span>
            <ElButton link type="primary" @click="expanded = list.map((r) => r.key)">全部展开</ElButton>
            <ElButton link type="primary" @click="expanded = []">全部收起</ElButton>
          </span>
        </div>
        <ElTable :data="list" row-key="key" :tree-props="{ children: 'children' }" :indent="28" :expand-row-keys="expanded"
          class="stock-tb" :row-class-name="rowClass" empty-text="没有符合条件的商品" @expand-change="onExpand">
          <ElTableColumn label="商品信息" min-width="340">
            <template #default="{ row }">
              <div v-if="row.type === 'p'" class="info">
                <ElImage :src="row.p.images?.[0]" :preview-src-list="(row.p.images || []).filter(Boolean)" preview-teleported fit="cover" class="g-img" />
                <div class="info-t">
                  <div class="g-name" :title="row.p.name">{{ row.p.name }}</div>
                  <div class="muted">商品 ID：{{ row.p.gid || '—' }}</div>
                  <div class="muted">货号 {{ row.p.code }} · {{ row.p.category }} · {{ row.children.length }} 个规格</div>
                </div>
              </div>
              <div v-else class="info">
                <ElImage :src="row.k.img || row.p.images?.[0]" fit="cover" class="sku-img" />
                <div class="info-t">
                  <div class="sku-n">{{ row.k.name || '—' }}</div>
                  <div class="muted">SKU ID：{{ row.k.sid || '—' }}</div>
                </div>
              </div>
            </template>
          </ElTableColumn>
          <ElTableColumn label="实际库存" width="110" align="right"><template #default="{ row }">{{ fmt(row.stock) }}</template></ElTableColumn>
          <!-- 锁定可点：看锁定的是哪几张订单（商品行看全部规格，规格行只看这个规格） -->
          <ElTableColumn width="110" align="right">
            <template #header>锁定 <Tip text="客户已下单、还没出库的数量。点数字看是哪几张订单锁着" /></template>
            <template #default="{ row }">
              <a v-if="row.locked" class="lock" @click="openLock(row.p, row.k)">{{ fmt(row.locked) }}</a>
              <span v-else class="muted">0</span>
            </template>
          </ElTableColumn>
          <ElTableColumn width="110" align="right">
            <template #header>可用 <Tip text="可用 = 实际 − 锁定，客户在 APP 能下单的数量" /></template>
            <template #default="{ row }"><b :class="{ bad: row.type === 'k' && row.state !== 'ok' }">{{ fmt(row.avail) }}</b></template>
          </ElTableColumn>
          <ElTableColumn label="预警值" width="90" align="right"><template #default="{ row }">{{ row.type === 'k' ? row.k.warn || '—' : '—' }}</template></ElTableColumn>
          <ElTableColumn label="库存诊断" width="150">
            <template #default="{ row }">
              <template v-if="row.type === 'p'">
                <span v-if="row.bad" class="diag">{{ row.bad }} 个规格库存不足</span>
                <span v-else class="muted">—</span>
              </template>
              <template v-else>
                <span v-if="row.state === 'out'" class="diag">无货</span>
                <span v-else-if="row.state === 'low'" class="diag warn">库存预警</span>
                <span v-else class="muted">—</span>
              </template>
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="120">
            <template #default="{ row }">
              <div class="ops">
                <!-- 编辑库存（12-05 照抖店）：商品行、规格行都打开同一个抽屉，列出这个商品的全部规格，可批量改、单个改 -->
                <a v-if="qf.can('stock')" class="lock" @click="openEdit(row)">编辑库存</a>
                <a class="lock" @click="goLog(row)">库存变更记录</a>
              </div>
            </template>
          </ElTableColumn>
        </ElTable>
        <div class="tip">可用 = 实际 − 锁定。客户下单即锁定，出库时扣减实际库存并释放锁定，取消 / 驳回时释放锁定。可用库存低于预警值（在商品编辑页的规格里设置）标「库存不足」，可用 ≤ 0 标「无货」。点锁定数可以看锁定的是哪几张订单。</div>
      </template>
      <!-- 出入库流水：补 SKU ID；关联订单编号可点进订单详情；从「库存变更记录」进来时只看这个商品 / 规格 -->
      <div v-if="tab === 'log' && logKw" class="log-f">只看：{{ logKw }} <ElButton link type="primary" @click="logKw = ''">看全部</ElButton></div>
      <ElTable v-if="tab === 'log'" :data="logs" border empty-text="暂无流水，入库或出库后会记录在这里">
        <ElTableColumn prop="time" label="时间" width="170" />
        <ElTableColumn prop="type" label="类型" width="90" align="center" />
        <ElTableColumn prop="code" label="货号" width="120" />
        <ElTableColumn prop="name" label="名称 · 规格" min-width="200" show-overflow-tooltip />
        <ElTableColumn label="SKU ID" width="120"><template #default="{ row }"><span class="id">{{ row.sid || '—' }}</span></template></ElTableColumn>
        <ElTableColumn label="数量" width="100" align="right"><template #default="{ row }"><span :class="row.qty > 0 ? 'ok' : 'warn'">{{ row.qty > 0 ? '+' : '' }}{{ row.qty }}</span></template></ElTableColumn>
        <ElTableColumn label="关联订单" width="170"><template #default="{ row }"><a v-if="row.no" class="lock" @click="goOrder(row.no)">{{ row.no }}</a><span v-else class="muted">—</span></template></ElTableColumn>
        <ElTableColumn label="备注" min-width="160"><template #default="{ row }">{{ row.note || '—' }}</template></ElTableColumn>
      </ElTable>
    </ElCard>

    <StockEditDrawer v-model="ed.show" :pid="ed.pid" @log="onEditLog" />

    <!-- 锁定明细：这个规格被哪几张订单锁着（未出库部分），点订单编号进详情 -->
    <ElDialog v-model="lk.show" :title="`锁定明细 · ${lk.title}`" width="640px">
      <ElTable :data="lk.rows" border size="small" empty-text="没有找到锁定这个规格的订单">
        <ElTableColumn label="订单编号" width="170"><template #default="{ row }"><a class="lock" @click="goOrder(row.no)">{{ row.no }}</a></template></ElTableColumn>
        <ElTableColumn prop="company" label="客户" min-width="150" show-overflow-tooltip />
        <ElTableColumn label="状态" width="90" align="center"><template #default="{ row }"><ElTag size="small" :type="ORDER_STATUS[row.status].type">{{ ORDER_STATUS[row.status].text }}</ElTag></template></ElTableColumn>
        <ElTableColumn prop="time" label="下单时间" width="160" />
        <ElTableColumn label="锁定" width="80" align="right"><template #default="{ row }"><b>{{ row.qty }}</b></template></ElTableColumn>
      </ElTable>
      <div class="lk-sum">合计 {{ lk.rows.reduce((a, r) => a + r.qty, 0) }} 个<span v-if="lk.diff" class="bad">（和规格上的锁定数 {{ lk.locked }} 对不上，差 {{ lk.diff }}，可能是旧数据）</span></div>
    </ElDialog>

  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { useQfStore, CATEGORIES, ORDER_STATUS } from '@/store/modules/qfDemo'
  import RoleBar from '../RoleBar.vue'
  import Tip from '../product/Tip.vue'
  import StockEditDrawer from './StockEditDrawer.vue'
  import { leftOf } from '../../../../../shared/qfOrder.js'

  defineOptions({ name: 'QfStockIndex' })
  const qf = useQfStore()
  const router = useRouter()
  const tab = ref('stock')
  const kw = ref('')
  const cat = ref('')
  const fmt = (n) => Number(n || 0).toLocaleString('en-US')
  // 状态筛选：all 全部 / low 库存不足（含无货）/ out 无货。从顶部「库存不足」按钮进来带 ?low=1
  const route = useRoute()
  const st = ref(route.query.low === '1' ? 'low' : 'all')
  watch(() => route.query.low, (v) => (st.value = v === '1' ? 'low' : 'all'))
  // 规格状态：out 无货（可用 ≤ 0）、low 低于预警值、ok 正常
  const stateOf = (k) => {
    const avail = k.stock - (k.locked || 0)
    if (avail <= 0) return 'out'
    return k.warn > 0 && avail < k.warn ? 'low' : 'ok'
  }
  // 草稿没发布、没入过库，库存管理里不列
  const live = computed(() => qf.s.products.filter((p) => !p.draft))
  const lowCnt = computed(() => live.value.reduce((a, p) => a + (p.skus || []).filter((k) => stateOf(k) !== 'ok').length, 0))
  /**
   * 树形表格数据：商品行 { type:'p', key, p, stock, locked, avail, bad, children:[规格行] }
   * 规格行 { type:'k', key, p, k, pid, skuId, code, name, sku, boxQty, stock, locked, avail, state }
   * 关键词命中商品（货号 / 名称 / 商品 ID）时列出全部规格；只命中规格（规格名 / SKU ID）时只列命中的规格
   * 状态筛选按规格过滤，商品下一个都不剩就不显示这个商品；商品行的数字始终是全部规格的合计
   */
  const list = computed(() => {
    const k = kw.value.trim().toLowerCase()
    const has = (v) => String(v || '').toLowerCase().includes(k)
    return live.value
      .filter((p) => !cat.value || p.category === cat.value)
      .map((p) => {
        const all = (p.skus || []).map((sk) => ({
          type: 'k', key: `${p.id}-${sk.id}`, p, k: sk, pid: p.id, skuId: sk.id, code: p.code, name: p.name, sku: sk.name, boxQty: p.boxQty,
          stock: sk.stock, locked: sk.locked || 0, avail: sk.stock - (sk.locked || 0), state: stateOf(sk)
        }))
        const pHit = !k || [p.code, p.name, p.gid].some(has)
        const children = all
          .filter((r) => pHit || [r.k.name, r.k.sid].some(has))
          .filter((r) => st.value === 'all' || (st.value === 'low' ? r.state !== 'ok' : r.state === 'out'))
        const sum = (f) => all.reduce((a, r) => a + r[f], 0)
        return {
          type: 'p', key: `p${p.id}`, p, pid: p.id, code: p.code, name: p.name, boxQty: p.boxQty, children,
          stock: sum('stock'), locked: sum('locked'), avail: sum('avail'), bad: all.filter((r) => r.state !== 'ok').length,
          // 只搜到规格时也要展开给人看
          hitSku: !!k && !pHit
        }
      })
      .filter((g) => g.children.length)
  })
  const skuCnt = computed(() => list.value.reduce((a, g) => a + g.children.length, 0))

  // ---------- 展开 / 收起（照抖店）：默认展开有规格不足的商品；筛不足 / 无货或只搜到规格时全部展开 ----------
  const expanded = ref([])
  const autoOpen = () =>
    (expanded.value = list.value.filter((g) => st.value !== 'all' || g.bad || g.hitSku).map((g) => g.key))
  watch([st, kw, cat], autoOpen)
  watch(() => qf.loaded, autoOpen, { immediate: true })
  const onExpand = (row, open) => {
    if (row.type !== 'p') return
    expanded.value = open ? [...new Set([...expanded.value, row.key])] : expanded.value.filter((x) => x !== row.key)
  }
  // 商品行灰底；规格行库存不足标红
  const rowClass = ({ row }) => (row.type === 'p' ? 'row-p' : row.state !== 'ok' ? 'row-low' : '')
  // 库存变更记录：切到流水页签，按货号（规格行再按规格名）过滤
  const logKw = ref('')
  const goLog = (row) => {
    logKw.value = row.type === 'k' ? `${row.p.name} · ${row.k.name}` : row.code
    tab.value = 'log'
  }
  const total = (f) => live.value.reduce((s, p) => s + (p[f] || 0), 0)
  const goOrder = (no) => router.push(`/order/detail/${no}`)

  // ---------- 锁定明细：哪些订单锁着这个规格（锁定 = 待审核 / 待出库 / 部分出库订单里还没出库的数量） ----------
  const LOCKING = ['pending', 'approved', 'partial']
  const lk = reactive({ show: false, title: '', rows: [], locked: 0, diff: 0 })
  // k 不传 = 商品行，看这个商品全部规格的锁定
  const openLock = (p, k) => {
    const only = (p.skus || []).length === 1
    // 旧订单行 skuId 是空串，商品只有一个规格时就算这个规格（同 shared/qfStock.js skuOf）
    const mine = (i) => i.pid === p.id && (!k || i.skuId === k.id || (!i.skuId && only))
    const rows = qf.s.orders
      .filter((o) => LOCKING.includes(o.status))
      .map((o) => ({ no: o.no, company: o.company, status: o.status, time: o.time, qty: o.items.filter(mine).reduce((a, i) => a + leftOf(i), 0) }))
      .filter((r) => r.qty > 0)
    const sum = rows.reduce((a, r) => a + r.qty, 0)
    const locked = k ? k.locked || 0 : (p.skus || []).reduce((a, x) => a + (x.locked || 0), 0)
    Object.assign(lk, { show: true, title: k ? `${p.code} ${p.name} · ${k.name}` : `${p.code} ${p.name}（全部规格）`, rows, locked, diff: locked - sum })
  }

  // ---------- 出入库流水：旧流水没有 no / sid，从备注里认订单编号（出库单号 订单编号-1 也认），SKU ID 按名称匹配 ----------
  const logs = computed(() =>
    (qf.s.stockLogs || []).map((l) => {
      const m = String(l.remark || '').match(/QF\d{12}/)
      const no = l.no || (m && qf.getOrder(m[0]) ? m[0] : '')
      let sid = l.sid
      if (!sid) {
        const p = qf.s.products.find((x) => x.code === l.code)
        sid = (p?.skus || []).find((k) => l.name === `${p.name} · ${k.name}`)?.sid || (p?.skus?.length === 1 ? p.skus[0].sid : '')
      }
      // 备注里只有订单编号时不再重复显示
      const note = l.remark && l.remark !== no ? l.remark : ''
      return { ...l, no, sid, note }
    }).filter((l) => !logKw.value || l.code === logKw.value || l.name === logKw.value)
  )
  // ---------- 编辑库存抽屉（StockEditDrawer.vue）：一次改一个商品的全部规格 ----------
  const ed = reactive({ show: false, pid: null })
  const openEdit = (row) => Object.assign(ed, { show: true, pid: row.pid })
  // 抽屉底部「库存修改记录」：关抽屉，切到流水页签只看这个商品
  const onEditLog = (p) => {
    ed.show = false
    logKw.value = p.code
    tab.value = 'log'
  }
</script>

<style scoped>
  .stat { margin-bottom: 12px; }
  .k { font-size: 13px; color: var(--el-text-color-secondary); }
  .v { font-size: 24px; font-weight: 600; margin-top: 6px; }
  .ok { color: var(--el-color-success); }
  .warn { color: var(--el-color-warning); }
  .bad { color: var(--el-color-danger); }
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; font-weight: normal; }
  .unit { font-size: 13px; font-weight: normal; color: var(--el-text-color-secondary); }
  .id { font-family: monospace; font-size: 12px; }
  .low-card { cursor: pointer; }
  .low-card.on { border-color: var(--el-color-danger); background: var(--el-color-danger-light-9); }
  /* 树形表格：商品行灰底；规格行缩进，数据和商品行同一套列 */
  .tb-bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
  .stock-tb :deep(.row-p > td) { background: var(--el-fill-color-lighter); }
  .stock-tb :deep(.row-low > td) { background: var(--el-color-danger-light-9); }
  .info { display: inline-flex; align-items: center; gap: 10px; vertical-align: middle; min-width: 0; max-width: calc(100% - 40px); }
  .info-t { min-width: 0; line-height: 18px; }
  .ops { display: flex; flex-direction: column; gap: 2px; line-height: 20px; }
  .diag { color: var(--el-color-danger); }
  .diag.warn { color: var(--el-color-warning); }
  .log-f { margin-bottom: 8px; font-size: 13px; color: var(--el-text-color-secondary); }
  .g-img { width: 44px; height: 44px; border-radius: 4px; flex: none; }
  .g-name { font-size: 14px; font-weight: 600; line-height: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sku-img { width: 32px; height: 32px; border-radius: 3px; flex: none; }
  .sku-n { font-weight: 600; }
  .lock { color: var(--el-color-primary); cursor: pointer; }
  .lock:hover { text-decoration: underline; }
  .lk-sum { margin-top: 8px; text-align: right; font-size: 13px; }
  .tip { margin-top: 10px; font-size: 12px; color: var(--el-text-color-secondary); }
  .mb { margin-bottom: 12px; }
  .hint { margin-left: 8px; font-size: 12px; color: var(--el-text-color-secondary); }
</style>