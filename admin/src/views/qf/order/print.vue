<!--
  页面：单据打印（功能点 72 生成单据、73 订单确认单、74 仓库拣货单、75 装箱单、76 单条/批量打印、78 A4 打印预览）
  打印内容照方案：订单编号、客户名称、联系方式、下单时间、货号、名称、规格、所属国家分类、数量、每箱数量、包装定制要求、备注；附图标注【详见附图】
  12-05 改版（三种单据）：不显示国家分类；按商品分组、规格单独一行；图放在对应规格的定制要求里
  每张订单一页 A4，浏览器打印时自动分页，只打印单据区域
-->
<template>
  <div class="print-wrap">
    <div class="toolbar no-print">
      <ElRadioGroup v-model="type">
        <ElRadioButton v-for="(t, k) in TYPES" :key="k" :value="k">{{ t }}</ElRadioButton>
      </ElRadioGroup>
      <span class="cnt">共 {{ orders.length }} 张，A4 纵向</span>
      <ElButton type="primary" @click="doPrint">打印</ElButton>
      <ElButton @click="router.back()">返回</ElButton>
    </div>

    <div v-for="o in orders" :key="o.no" class="a4">
      <div class="title">奇峰机动车零部件（广州）有限公司</div>
      <div class="sub">{{ TYPES[type] }}</div>
      <table class="meta">
        <tbody>
          <tr><td>订单编号：{{ o.no }}</td><td>下单时间：{{ o.time }}</td></tr>
          <tr><td>客户：{{ o.company }}<template v-if="type === 'confirm'">（{{ o.level === 'vip' ? 'VIP 会员' : '普通会员' }}）</template></td><td>联系方式：{{ phoneOf(o) }}</td></tr>
          <tr><td>收货人：{{ o.addr.name }} {{ o.addr.phone }}</td><td></td></tr>
          <tr><td colspan="2">地址：{{ o.addr.country }} {{ o.addr.detail }}</td></tr>
        </tbody>
      </table>

      <!--
        三种单据同一种排法（12-05 用户要求改版，先改确认单、再同步到拣货单 / 装箱单）：
        按商品分组，商品一行（序号、货号、名称、小计），下面每个规格一行；不显示国家分类；
        商标 / 包装盒图放在对应规格的定制要求格里，不再统一列在最后；同一商品各规格要求完全一样时，定制要求格合并
        各单据的规格行列见 COLS：确认单带单价金额，拣货单带 SKU ID 和「已拣」勾选，装箱单带 SKU ID、每箱、箱数
      -->
      <table class="grid cf">
        <thead>
          <tr><th class="c-no">#</th><th v-for="c in cols" :key="c.k" :class="c.cls">{{ c.t }}</th></tr>
        </thead>
        <tbody v-for="(g, gi) in groupItems(o.items)" :key="g.pid">
          <tr class="g-row">
            <td class="c-no">{{ gi + 1 }}</td>
            <td :colspan="cols.length">
              <span class="g-code">{{ g.code }}</span><span class="g-name">{{ g.name }}</span>
              <span class="g-sum">{{ gSum(g) }}</span>
            </td>
          </tr>
          <tr v-for="(i, k) in g.rows" :key="i.id">
            <td class="c-no sub">{{ gi + 1 }}.{{ k + 1 }}</td>
            <template v-for="c in cols" :key="c.k">
              <td v-if="c.k === 'req' && (!g.sameReq || k === 0)" class="req" :rowspan="g.sameReq ? g.rows.length : 1">
                <template v-if="reqParts(i).length">
                  <div v-for="(t, n) in reqParts(i)" :key="n">{{ t }}</div>
                  <div v-if="i.logoImg || i.boxImg" class="req-imgs">
                    <div v-if="i.logoImg" class="req-img"><img :src="i.logoImg" /><span>商标</span></div>
                    <div v-if="i.boxImg" class="req-img"><img :src="i.boxImg" /><span>包装盒</span></div>
                  </div>
                </template>
                <template v-else>—</template>
              </td>
              <td v-else-if="c.k !== 'req'" :class="c.cls">{{ cell(c.k, i) }}</td>
            </template>
          </tr>
        </tbody>
        <tfoot>
          <tr><td class="c-no">合计</td><td v-for="c in cols" :key="c.k" :class="c.cls">{{ foot(c.k, o) }}</td></tr>
        </tfoot>
      </table>
      <div v-if="type === 'confirm'" class="total">
        <template v-if="o.shipFee != null"><span class="t-item">商品金额 ¥{{ o.goodsAmount.toFixed(2) }}</span><span class="t-item">运费 ¥{{ o.shipFee.toFixed(2) }}</span></template>订单合计 <b>¥{{ o.amount.toFixed(2) }}</b>
      </div>

      <div v-if="o.note" class="note">客户备注：{{ o.note }}</div>
      <!-- 后台备注是内部信息：只打在拣货单、装箱单上给仓库看，客户确认单不打 -->
      <div v-if="type !== 'confirm' && remarksOf(o).length" class="note">
        <div>后台备注：</div>
        <div v-for="(r, k) in remarksOf(o)" :key="k">{{ k + 1 }}. {{ r.text }}<small v-if="r.time">（{{ r.by }} {{ r.time }}）</small></div>
      </div>
      <div v-if="type === 'confirm'" class="sign">
        <span>供方（奇峰）确认：________</span>
        <span>客户确认：________</span>
        <span>日期：________</span>
      </div>
      <div v-else class="sign">
        <span>{{ type === 'pick' ? '拣货人' : '装箱人' }}：________</span>
        <span>复核人：________</span>
        <span>日期：________</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { PRINTABLE } from './actions'
  import { groupItems } from './group'

  defineOptions({ name: 'QfOrderPrint' })
  const qf = useQfStore()
  const route = useRoute()
  const router = useRouter()
  const type = ref(route.query.type || 'pick')
  // 只打审核通过（仓库确认、部分出库、已出库、已发货）的订单；待审核、已驳回、已取消的勾了也跳过
  const orders = computed(() => String(route.query.nos || '').split(',').map((n) => qf.getOrder(n)).filter((o) => o && PRINTABLE.includes(o.status)))
  // 定制要求一条一行，图在同一格里（不写「详见附图」）
  const reqParts = (i) => [i.logoOn && '打印商标', i.boxOn && '定制包装盒', i.bagOn && `套袋${i.bagReq ? '：' + i.bagReq : ''}`, i.remark && `备注：${i.remark}`, i.shipDate && `${i.shipDate} 前出货`].filter(Boolean)
  // 后台备注：旧数据的 adminRemark 排第一条，之后是带备注人、时间的 remarks
  const remarksOf = (o) => [...(o.adminRemark ? [{ text: o.adminRemark }] : []), ...(o.remarks || [])]
  const sum = (o, f) => o.items.reduce((s, i) => s + i[f], 0)
  const boxes = (o) => o.items.reduce((s, i) => s + Math.ceil(i.qty / (i.boxQty || 1)), 0)

  // ---------- 三种单据 ----------
  const TYPES = { confirm: '客户订单确认单', pick: '仓库拣货单', pack: '装箱单' }
  // 列定义：k 字段键、t 表头、cls 样式（r 右对齐、req 要求、chk 勾选框）
  // 规格行的列（# 序号列固定在最前）；sku 规格名、sid SKU ID
  const COLS = {
    confirm: ['sku', 'qty', 'box', 'price', 'amount', 'req'],
    // 拣货单、装箱单是内部单据，带 SKU ID（仓库按 SKU 找货）；确认单发给客户，不带
    pick: ['sku', 'sid', 'qty', 'boxes', 'req', 'chk'],
    pack: ['sku', 'sid', 'box', 'boxes', 'qty', 'req']
  }
  const COL = {
    sku: { t: '规格', cls: 'sku' }, sid: { t: 'SKU ID', cls: 'sid' },
    qty: { t: '数量', cls: 'r b' }, box: { t: '每箱', cls: 'r' }, boxes: { t: '箱数', cls: 'r' },
    price: { t: '单价', cls: 'r' }, amount: { t: '金额', cls: 'r b' }, req: { t: '包装定制要求', cls: 'req' }, chk: { t: '已拣', cls: 'chk' }
  }
  const cols = computed(() => COLS[type.value].map((k) => ({ k, ...COL[k] })))
  const boxesOf = (i) => Math.ceil(i.qty / (i.boxQty || 1))
  const cell = (k, i) => ({
    sku: i.skuName || i.spec || '—', sid: i.sid || qf.getProduct(i.pid)?.skus?.find((x) => x.id === i.skuId)?.sid || '—',
    qty: i.qty, box: i.boxQty, boxes: boxesOf(i), price: `¥${Number(i.price).toFixed(2)}`, amount: `¥${Number(i.amount).toFixed(2)}`, chk: '□'
  })[k]
  const foot = (k, o) => ({ qty: sum(o, 'qty'), boxes: boxes(o), amount: type.value === 'confirm' ? `¥${sum(o, 'amount').toFixed(2)}` : '' })[k] ?? ''
  // 商品行右边的小计：确认单写金额，拣货 / 装箱单写箱数
  const gSum = (g) => `${g.rows.length} 个规格 · ${g.qty} 个 · ${type.value === 'confirm' ? `¥${g.amount.toFixed(2)}` : `${g.rows.reduce((a, i) => a + boxesOf(i), 0)} 箱`}`
  // 联系方式：客户注册时的联系电话，找不到就用登录账号
  const phoneOf = (o) => {
    const c = qf.s.customers.find((x) => x.account === o.account)
    return c?.phone || o.account
  }
  const doPrint = () => {
    orders.value.forEach((o) => qf.log(o, `打印${TYPES[type.value]}`))
    window.print()
  }
</script>

<style scoped>
  .toolbar { display: flex; gap: 12px; align-items: center; margin-bottom: 16px; }
  .cnt { color: var(--el-text-color-secondary); font-size: 13px; }
  .a4 { width: 210mm; min-height: 297mm; padding: 14mm 12mm; margin: 0 auto 16px; background: #fff; color: #000; box-shadow: 0 0 6px rgba(0, 0, 0, 0.15); box-sizing: border-box; font-size: 12px; }
  .title { text-align: center; font-size: 18px; font-weight: bold; }
  .sub { text-align: center; font-size: 15px; margin: 4px 0 10px; letter-spacing: 4px; }
  .meta { width: 100%; margin-bottom: 8px; }
  .meta td { padding: 2px 0; }
  .grid { width: 100%; border-collapse: collapse; }
  .grid th, .grid td { border: 1px solid #000; padding: 4px 5px; }
  .grid th { background: #f2f2f2; }
  .r { text-align: right; }
  .req { font-size: 11px; max-width: 200px; }
  .chk { text-align: center; font-size: 16px; }
  .note { margin-top: 10px; }
  .total { margin-top: 8px; text-align: right; font-size: 13px; }
  .t-item { margin-right: 16px; }
  .grid tfoot td { font-weight: bold; }
  /* 确认单：商品行灰底（货号 + 名称 + 小计），规格行规格名加粗，金额加粗 */
  .cf .c-no { width: 28px; text-align: center; white-space: nowrap; }
  .cf .c-no.sub { color: #666; font-size: 11px; }
  .cf .g-row td { background: #f2f2f2; }
  .cf .g-code { margin-right: 8px; color: #333; }
  .cf .g-name { font-weight: bold; }
  .cf .g-sum { float: right; color: #333; }
  .cf .sku { font-weight: bold; font-size: 13px; }
  .cf .sid { white-space: nowrap; font-size: 11px; }
  .cf .r { white-space: nowrap; }
  .cf .b { font-weight: bold; }
  .cf .req { width: 200px; }
  .req-imgs { display: flex; gap: 6px; margin-top: 4px; }
  .req-img { text-align: center; font-size: 10px; }
  .req-img img { display: block; width: 56px; height: 56px; border: 1px solid #ccc; object-fit: contain; }
  .sign { display: flex; justify-content: space-between; margin-top: 30px; }
</style>

<style>
  @media print {
    @page { size: A4 portrait; margin: 0; }
    body * { visibility: hidden; }
    .print-wrap, .print-wrap * { visibility: visible; }
    .print-wrap { position: absolute; left: 0; top: 0; }
    .print-wrap .no-print { display: none !important; }
    .print-wrap .a4 { box-shadow: none; margin: 0; page-break-after: always; }
  }
</style>