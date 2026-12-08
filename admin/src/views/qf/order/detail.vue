<!--
  页面：订单详情
  功能点 68 详情（定制要求+图片）、69 审核/修改/备注 ⚠️规则待确认、103 取消/驳回 ⚠️、87 改单取消释放库存、70 出库、71 状态管控、72/74/75/76 打印
-->
<template>
  <!-- 12-07 用户定：整页固定一屏高，商品表格、后台备注都在自己的框里滚动 -->
  <div v-if="o" class="page qf-page fill">
    <ElCard shadow="never" class="top">
      <div class="head">
        <div class="head-l">
          <span class="no">{{ o.no }}</span>
          <ElTag :type="ORDER_STATUS[o.status].type" :effect="ORDER_STATUS[o.status].effect || 'light'" size="large">{{ ORDER_STATUS[o.status].text }}</ElTag>
          <!-- 操作记录收进小抽屉（12-07）；中途改过单、退回、撤销出库等用橙字标次数 -->
          <a class="log-link" @click="logDlg = true">操作记录 {{ o.logs?.length || 0 }} 条<span v-if="abSum" class="ab"> · 含{{ abSum }}</span> ›</a>
        </div>
        <div class="ops">
          <!-- 按甲方清单恢复订单审核（2026-12-03 用户定）：待审核 → 审核通过 → 待出库 → 出库；待审核可改单、驳回、取消 -->
          <ElButton v-if="o.status === 'pending' && qf.can('order')" type="primary" @click="approve">审核通过</ElButton>
          <ElButton v-if="open && qf.can('order')" @click="editDlg = true">修改订单</ElButton>
          <!-- 分批出库：待出库、部分出库都能再出一次，每次生成一张出库单 -->
          <ElButton v-if="['approved', 'partial'].includes(o.status) && qf.can('ship')" type="success" @click="shipDlg = true">{{ o.status === 'partial' ? '继续出库' : '确认出库' }}</ElButton>
          <!-- 有出库单还没填物流时，顶部也放「填写发货信息」（12-05 用户反馈只在下方出库单卡片里有，找不到）；打开最早一张没填的 -->
          <ElButton v-if="todoLg" type="success" @click="openLg(todoLg.sh, todoLg.act)">{{ todoLg.text }}{{ todoLg.cnt > 1 ? `（${todoLg.cnt} 张）` : '' }}</ElButton>
          <!-- 待出库要加量、改价：退回待审核再改（还没出过库才能退） -->
          <ElButton v-if="o.status === 'approved' && qf.can('order')" plain @click="backPending">退回待审核</ElButton>
          <ElButton v-if="o.status === 'pending' && qf.can('order')" type="danger" plain @click="close('rejected')">驳回</ElButton>
          <ElButton v-if="['pending', 'approved'].includes(o.status) && qf.can('order')" type="info" plain @click="close('cancelled')">取消订单</ElButton>
          <!-- 部分出库后不能整单取消：没出库的数量作废，已出库的照常发货 -->
          <ElButton v-if="o.status === 'partial' && qf.can('order')" type="info" plain @click="closeRest">结束剩余</ElButton>
          <!-- 拣货单、装箱单在审核通过后才打印（清单流程：审核订单 → 打印） -->
          <ElDropdown v-if="qf.can('print') && PRINTABLE.includes(o.status)" @command="(t) => router.push({ path: '/order/print', query: { type: t, nos: o.no } })">
            <ElButton type="primary" plain>打印单据 ▾</ElButton>
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem command="confirm">客户订单确认单（含价格）</ElDropdownItem>
                <ElDropdownItem command="pick">仓库拣货单</ElDropdownItem>
                <ElDropdownItem command="pack">装箱单</ElDropdownItem>
              </ElDropdownMenu>
            </template>
          </ElDropdown>
          <ElButton @click="router.push('/order')">返回列表</ElButton>
        </div>
      </div>
      <!-- 订单进度：和 APP 订单详情同一套 4 个环节；12-07 用户要求压小：一行、小字，环节下只写时间（操作人在左下操作记录里）；驳回 / 取消在停下的位置标红 -->
      <ElSteps :active="flow.active" :process-status="flow.stop ? 'error' : 'process'" finish-status="success" align-center class="flow">
        <ElStep v-for="(s, k) in flow.steps" :key="k" :title="s.name" :description="s.time ? s.time.slice(5, 16) : ''" />
      </ElSteps>
    </ElCard>

    <!-- 12-07 用户定两栏：左客户信息 / 账款 / 后台备注，右商品与定制要求、出库与发货（页签） -->
    <div class="cols">
      <OrderSide :o="o" :cust="cust" :acc="acc" :credit="credit" :remarks="remarkList" :can-remark="qf.can('order') || qf.can('ship')" class="col-l" @add-remark="openRemark" />
      <div class="col-r">
      <!-- 提示条放在右栏顶部、商品上面 -->
      <ElAlert v-if="o.status === 'pending'" type="info" :closable="false" show-icon class="warn"
        title="审核要确认：贴牌 / 包装要求能不能做、数量和库存、价格和交期、是否先收定金。谈定后用「修改订单」改成最终版，再点「审核通过」" />
      <!-- 客户账户被暂停下单 / 停用（12-07）：已提交的订单照常处理，只提醒 -->
      <ElAlert v-if="stateOf(cust) !== 'active'" type="warning" :closable="false" show-icon class="warn"
        :title="`该客户账户已${stateLabel(stateOf(cust))}，不能再下新订单。这张订单是之前提交的，可以照常处理`" />
      <ElAlert v-if="o.status === 'partial'" type="warning" :closable="false" show-icon class="warn"
        :title="`已出库 ${doneQty} / ${totalQty} 个，还有 ${totalQty - doneQty} 个未出库。剩下的不发了就点「结束剩余」`" />
      <!-- 出库后的物流提示：告诉当前角色下一步做什么、在哪做 -->
      <ElAlert v-if="lgTip" type="success" :closable="false" show-icon class="warn" :title="lgTip" />
      <!-- 驳回 / 取消的原因（进度条压小后不再写在环节下面） -->
      <ElAlert v-if="flow.stop && flow.steps[flow.active]?.note" type="error" :closable="false" show-icon class="warn" :title="`${flow.steps[flow.active].name}，${flow.steps[flow.active].note}`" />

    <!-- 商品、出库做成页签（12-07）：整块铺满右栏，规格多了在表格里滚动，表头和合计一直可见 -->
    <ElCard shadow="never" class="main">
      <ElTabs v-model="tab" class="tabs">
        <ElTabPane :label="`商品与定制要求（${totalQty} 个）`" name="goods" />
        <ElTabPane v-if="o.shipments?.length" :label="`出库与发货（${o.shipments.length} 张）`" name="ship" />
      </ElTabs>
      <template v-if="tab === 'goods'">
      <div class="muted sum-line">{{ groups.length }} 种商品 · {{ o.items.length }} 个规格 · 共 {{ totalQty }} 个</div>
      <!-- 全单统一要求：所有规格要求完全一样时单独拎出来，表格里不再逐行重复 -->
      <div v-if="common" class="common">
        <div class="common-t">统一定制要求<span class="muted">（本单全部商品）</span></div>
        <OrderReq :row="common" />
      </div>
      <!-- 同一商品的多个规格合并成一组：商品列（图、名称、货号）跨行合并；该商品各规格要求相同时，定制要求也合并 -->
      <div class="tbl-box">
      <ElTable :data="rows" border height="100%" :span-method="spanOf">
        <ElTableColumn label="商品" min-width="240">
          <template #default="{ row }">
            <div class="g-info">
              <ElImage :src="pImg(row)" :preview-src-list="[pImg(row)]" preview-teleported fit="cover" class="thumb" />
              <div>
                <div class="g-name">{{ row.name }}</div>
                <div class="muted">货号：{{ row.code }}</div>
                <div class="muted">商品 ID：{{ gidOf(row) || '—' }}</div>
                <div v-if="row._g.rows.length > 1" class="muted">{{ row._g.rows.length }} 个规格 · 共 {{ row._g.qty }} 个 · ¥{{ row._g.amount.toFixed(2) }}</div>
              </div>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="规格" min-width="160">
          <template #default="{ row }">
            <div class="g-info">
              <ElImage v-if="row.img" :src="row.img" :preview-src-list="[row.img]" preview-teleported fit="cover" class="mini" />
              <div>
                <div>{{ row.skuName || row.spec || '—' }}</div>
                <div class="muted">SKU ID：{{ sidOf(row) || '—' }}</div>
              </div>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="数量" width="100" align="right"><template #default="{ row }">{{ row.qty }}<div class="muted">{{ (row.qty / (row.boxQty || 1)).toFixed(1) }} 箱</div></template></ElTableColumn>
        <ElTableColumn v-if="o.shipments?.length" label="已出库" width="80" align="right">
          <template #default="{ row }"><span :class="{ ok: row.shipped >= row.qty }">{{ row.shipped || 0 }}</span></template>
        </ElTableColumn>
        <ElTableColumn label="单价" width="80" align="right"><template #default="{ row }">¥{{ row.price }}</template></ElTableColumn>
        <ElTableColumn label="小计" width="100" align="right"><template #default="{ row }">¥{{ row.amount.toFixed(2) }}</template></ElTableColumn>
        <ElTableColumn v-if="!common" label="定制要求" min-width="260">
          <template #default="{ row }"><OrderReq :row="row" /></template>
        </ElTableColumn>
      </ElTable>
      </div>
      <div class="total"><template v-if="o.shipFee != null">商品 ¥{{ o.goodsAmount.toFixed(2) }} + 运费 <span :class="{ zero: !(o.shipFee > 0) }">¥{{ o.shipFee.toFixed(2) }}{{ o.shipFee > 0 ? '' : '（未设运费，请先修改订单填写）' }}</span>，</template>合计：<b>¥{{ o.amount.toFixed(2) }}</b></div>
      <!-- 账单（12-05 财务对账）：审核通过后生成，美元，锁定汇率；点了进财务对账 -->
      <div v-if="o.bill" class="bill-line">
        账单 {{ o.bill.void ? '（已作废）' : '' }}<b>{{ usd(o.bill.usd) }}</b><span class="muted">（汇率 {{ o.bill.rate }}，{{ o.bill.time.slice(0, 10) }} 生成）</span>
        <template v-if="!o.bill.void">· 已付 {{ usd(bi.paid) }} · 未付 <b :class="{ zero: bi.due }">{{ usd(bi.due) }}</b>
          <ElTag size="small" :type="BILL_STATE[bi.state].type">{{ BILL_STATE[bi.state].text }}</ElTag></template>
        <ElButton link type="primary" @click="router.push('/finance')">去对账</ElButton>
      </div>
      </template>

      <!-- 出库单 / 发货信息（2026-12-05 分批）：仓库每出一次库一张出库单；业务员按出库单填发货信息；没填发货信息前仓库可撤销 -->
      <div v-else-if="o.shipments?.length" class="ship-box">
      <div class="muted sum-line">{{ o.shipments.length }} 张出库单 · 已出库 {{ doneQty }} / {{ totalQty }} 个</div>
      <div v-for="sh in o.shipments" :key="sh.no" class="sh">
        <div class="sh-h">
          <div>
            <b>{{ sh.no }}</b>
            <ElTag size="small" :type="stageOf(sh).type" class="ml">{{ stageOf(sh).text }}</ElTag>
            <ElTag v-if="sh.mode" size="small" type="info" effect="plain" class="ml">{{ MODES[sh.mode] }}</ElTag>
            <span class="muted ml">{{ sh.time }} · {{ sh.by }} · {{ shQty(sh) }} 个<template v-if="sh.boxes"> · {{ sh.boxes }} 箱</template><template v-if="sh.weight"> · 毛重 {{ sh.weight }} kg</template></span>
          </div>
          <div>
            <!-- 物流按钮（12-05）：待交接 → 登记交接（仓库、业务员都能填）；海运已交货代 → 补填提单号（业务员）；已发货 → 更新物流状态、修改 -->
            <ElButton v-if="stageOf(sh).key === 'wait' && canLg" size="small" type="success" @click="openLg(sh, 'handover')">登记物流</ElButton>
            <ElButton v-if="stageOf(sh).key === 'handed' && qf.can('order')" size="small" type="success" @click="openLg(sh, 'send')">补填提单号</ElButton>
            <ElButton v-if="sh.logistics && canLg" size="small" type="primary" plain @click="openLg(sh, 'track')">更新物流状态</ElButton>
            <ElButton v-if="sh.logistics && qf.can('order')" size="small" link type="primary" @click="openLg(sh, 'send')">修改发货信息</ElButton>
            <ElButton v-if="stageOf(sh).key === 'wait' && qf.can('ship')" size="small" type="danger" plain @click="undo(sh)">撤销出库</ElButton>
          </div>
        </div>
        <div class="sh-items">
          <span v-for="x in sh.items" :key="x.id" class="sh-item">{{ lineText(x.id) }} × {{ x.qty }}</span>
        </div>
        <div v-if="sh.note" class="muted">给客户的说明：{{ sh.note }}</div>
        <div v-if="sh.photos?.length" class="sh-imgs">
          <span class="muted">出库/装箱照片</span>
          <ElImage v-for="(u, k) in sh.photos" :key="k" :src="u" :preview-src-list="sh.photos" :initial-index="k" preview-teleported class="mini" />
        </div>
        <ElDescriptions v-if="sh.logistics" :column="3" border size="small" class="mt8">
          <ElDescriptionsItem label="货代公司">{{ sh.logistics.forwarder }}</ElDescriptionsItem>
          <ElDescriptionsItem label="提单号 / 运单号">{{ sh.logistics.billNo }}</ElDescriptionsItem>
          <ElDescriptionsItem label="柜号">{{ sh.logistics.containerNo || '—' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="预计开船">{{ sh.logistics.etd || '—' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="预计到港">{{ sh.logistics.eta || '—' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="给客户的说明">{{ sh.logistics.remark || '—' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="提单扫描件" :span="3">
            <ElImage v-for="(u, k) in sh.logistics.bills" :key="k" :src="u" :preview-src-list="sh.logistics.bills" :initial-index="k" preview-teleported class="mini" />
            <span v-if="!sh.logistics.bills?.length" class="muted">—</span>
          </ElDescriptionsItem>
        </ElDescriptions>
        <!-- 海运已交货代、还没提单号时：显示交接信息 -->
        <div v-if="sh.handover && !sh.logistics" class="ho">
          交给 <b>{{ sh.handover.carrier }}</b> · {{ sh.handover.date }}<template v-if="sh.handover.inNo"> · 入仓单号 {{ sh.handover.inNo }}</template>
          <span class="muted"> · {{ sh.handover.by }} 登记</span>
          <ElImage v-for="(u, k) in sh.handover.photos || []" :key="k" :src="u" :preview-src-list="sh.handover.photos" :initial-index="k" preview-teleported class="mini" />
        </div>
        <!-- 物流轨迹（最新的在上）：交接、发货、每次更新节点都记一条，和客户 APP 看到的一样 -->
        <div v-if="trackOf(sh).length" class="trk">
          <div class="trk-t">物流轨迹</div>
          <div v-for="(r, k) in trackOf(sh)" :key="k" class="trk-r" :class="{ on: k === 0 }">
            <span class="dot" />
            <span class="trk-n">{{ r.node }}</span>
            <span class="trk-x">{{ r.text }}</span>
            <span class="muted">{{ r.time }}{{ r.by ? ` · ${r.by}` : '' }}</span>
          </div>
        </div>
      </div>
      </div>
    </ElCard>
      </div>
    </div>

    <OrderLogs v-model="logDlg" :o="o" />

    <LogisticsDialog v-model="lgDlg.show" :o="o" :sh-no="lgDlg.no" :act="lgDlg.act" />
    <ShipDialog v-model="shipDlg" :o="o" />
    <EditDialog v-model="editDlg" :o="o" />

    <ElDialog v-model="rmDlg" class="qf-dialog" title="添加后台备注" width="480px">
      <ElInput v-model="rmText" type="textarea" :rows="4" maxlength="300" show-word-limit placeholder="如：logo 用客户第二版；外箱贴唛头；和散货一起拼柜。客户看不到" />
      <template #footer><ElButton @click="rmDlg = false">取消</ElButton><ElButton type="primary" @click="saveRemark">保存</ElButton></template>
    </ElDialog>

  </div>
  <ElEmpty v-else description="订单不存在" />
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import { useQfStore, ORDER_STATUS } from '@/store/modules/qfDemo'
  import OrderReq from './OrderReq.vue'
  import OrderSide from './OrderSide.vue'
  import OrderLogs from './OrderLogs.vue'
  import { abnormalSummary } from './logs'
  import { approveWithPrompt, PRINTABLE } from './actions'
  import ShipDialog from './ShipDialog.vue'
  import EditDialog from './EditDialog.vue'
  import { shippedQty, shipmentQty as shQty } from '../../../../../shared/qfOrder.js'
  import { billInfo, BILL_STATE, usd } from '../../../../../shared/qfFinance.js'
  import { stageOf, trackOf, MODES } from '../../../../../shared/qfLogistics.js'
  import LogisticsDialog from './LogisticsDialog.vue'
  import { groupItems, commonReq } from './group'
  import { accountSummary, creditCheck } from '../../../../../shared/qfCredit.js'
  import { stateOf, stateLabel } from '../../../../../shared/qfAccountState.js'

  defineOptions({ name: 'QfOrderDetail' })
  const qf = useQfStore()
  const route = useRoute()
  const router = useRouter()
  const o = computed(() => qf.getOrder(route.params.no))
  // 右栏页签：商品 / 出库；出库单没了（撤销）就回到商品
  const tab = ref('goods')
  watch(() => o.value?.shipments?.length, (n) => { if (!n) tab.value = 'goods' })
  // 操作记录抽屉；中途出状况的次数显示在订单号旁边
  const logDlg = ref(false)
  const abSum = computed(() => abnormalSummary(o.value?.logs))

  // ---------- 商品按产品分组 ----------
  const groups = computed(() => groupItems(o.value?.items || []))
  const common = computed(() => commonReq(o.value?.items || []))
  const totalQty = computed(() => (o.value?.items || []).reduce((a, i) => a + i.qty, 0))
  // 表格行：每个规格一行，带上所属组和组内序号，span-method 据此合并「商品」列（及同组相同的定制要求）
  const rows = computed(() => groups.value.flatMap((g) => g.rows.map((r, k) => ({ ...r, _g: g, _k: k }))))
  const spanOf = ({ row, columnIndex }) => {
    const merge = columnIndex === 0 || (columnIndex === 5 && row._g.sameReq)
    if (!merge) return [1, 1]
    return row._k === 0 ? [row._g.rows.length, 1] : [0, 0]
  }
  // 商品主图：取商品当前主图，商品删了用规格图
  const pImg = (row) => qf.getProduct(row.pid)?.images?.[0] || row.img
  // 商品 ID / SKU ID：订单行下单时记下的优先，旧订单行没有就取商品当前的
  const gidOf = (row) => row.gid || qf.getProduct(row.pid)?.gid
  const sidOf = (row) => row.sid || qf.getProduct(row.pid)?.skus?.find((k) => k.id === row.skuId)?.sid

  // ---------- 后台备注（多条，带备注人和时间）；旧数据的 adminRemark 当第一条显示 ----------
  const remarkList = computed(() => [
    ...(o.value?.adminRemark ? [{ by: '—', time: '', text: o.value.adminRemark }] : []),
    ...(o.value?.remarks || [])
  ])
  const rmDlg = ref(false)
  const rmText = ref('')
  const openRemark = () => { rmText.value = ''; rmDlg.value = true }
  const saveRemark = () => {
    const t = rmText.value.trim()
    if (!t) return ElMessage.warning('请填写备注内容')
    qf.addRemark(o.value, t)
    rmDlg.value = false
    ElMessage.success('备注已保存')
  }

  // 出库前（待审核、待出库）都能改单和取消
  // 能改单的状态：待审核（全部可改）、待出库 / 部分出库（只能减量）
  const open = computed(() => ['pending', 'approved', 'partial'].includes(o.value?.status))
  // ---------- 订单进度（环节和 APP 一致；时间、操作人从操作记录 logs 里取） ----------
  const logOf = (kw) => (o.value?.logs || []).find((l) => l.text.includes(kw))
  // 操作记录格式「[管理员] 审核通过…」，方括号里是操作人
  const byOf = (l) => l?.text.match(/^\[(.+?)\]/)?.[1] || ''
  const flow = computed(() => {
    const x = o.value
    if (!x) return { steps: [], active: 0, stop: false }
    const st = x.status
    // 审核通过取最后一次（退回待审核后会再审一次）
    const pass = [...(x.logs || [])].reverse().find((l) => l.text.includes('审核通过'))
    const shs = x.shipments || []
    const lastOut = shs[shs.length - 1]
    const sentShs = shs.filter((sh) => sh.logistics)
    const sentLog = [...(x.logs || [])].reverse().find((l) => l.text.includes('订单已发货'))
    // 走到第几步按订单状态定（旧订单可能没有对应操作记录，记录只用来取时间和操作人）
    // 部分出库算停在「出库」这一步；驳回 / 取消没有对应步数，按记录推断停在哪一步
    const at = { pending: 1, approved: 2, partial: 2, shipped: 3, sent: 4 }[st] ?? (shs.length ? 3 : pass ? 2 : 1)
    const step = (k, doneName, todoName, l, note) =>
      at > k ? { name: doneName, time: l?.time, by: byOf(l), note } : { name: todoName, note: at === k ? note : '' }
    const outNote = shs.length > 1 ? `分 ${shs.length} 次出库` : lastOut?.note
    const steps = [
      { name: '客户提交订单', time: x.time, by: x.company },
      step(1, '审核通过', '待审核', pass, pass?.note),
      at > 2
        ? { name: '仓库已出库', time: lastOut?.time, by: lastOut?.by, note: outNote }
        : { name: st === 'partial' ? '部分出库' : '待出库', note: st === 'partial' ? `已出库 ${doneQty.value} / ${totalQty.value}` : '' },
      step(3, '已发货', '待发货', sentLog, sentShs.length ? sentShs.map((sh) => `提单号 ${sh.logistics.billNo}`).join('；') : '')
    ]
    // active = 当前环节下标，之前的都算完成；已发货 = 4，全部完成
    if (!['cancelled', 'rejected'].includes(st)) return { steps, active: at, stop: false }
    // 驳回 / 取消：停在没走完的那一步，标红并写原因；后面的环节保持灰色
    const end = logOf(st === 'rejected' ? '驳回' : '取消')
    const idx = at
    steps[idx] = { name: st === 'rejected' ? '已驳回' : '已取消', time: end?.time, by: byOf(end), note: end?.note ? `原因：${end.note}` : '' }
    return { steps, active: idx, stop: true }
  })

  // ---------- 客户账款（shared/qfCredit.js）：本单不计入「本月已下单」和占用，单独加上 ----------
  const cust = computed(() => qf.s.customers.find((c) => c.account === o.value?.account) || {})
  const acc = computed(() => accountSummary(qf.s.orders, o.value?.account, { exclude: o.value?.no, st: qf.s }))
  const credit = computed(() => creditCheck(cust.value.creditLimit, acc.value.used, o.value?.amount || 0))
  // 这张订单的账单：已付、未付、状态
  const bi = computed(() => billInfo(qf.s, o.value))
  const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
  // 审核通过：超额时先提醒一次（不禁止，客户可能已线下付款、财务还没录），确认后再走原来的审核弹窗
  const approve = () => {
    if (credit.value.level !== 'over') return approveWithPrompt(qf, o.value)
    ElMessageBox.confirm(`本单审核后，该客户占用 ¥${fmt(credit.value.after)}，超出授信额度 ¥${fmt(credit.value.over)}。确认已和客户、财务沟通过，继续审核？`, '超出授信额度', { type: 'warning', confirmButtonText: '继续审核' })
      .then(() => approveWithPrompt(qf, o.value)).catch(() => {})
  }
  // 弹出要求填原因的确认框，确认后执行 fn(原因)；fn 抛错就提示错误
  const askReason = (title, tip, fn, ok) =>
    ElMessageBox.prompt(tip, title, { inputPattern: /\S/, inputErrorMessage: '请填写原因', type: 'warning' })
      .then(({ value }) => { try { fn(value.trim()); ElMessage.success(ok) } catch (e) { ElMessage.error(e.message) } })
      .catch(() => {})
  const close = (type) =>
    askReason(type === 'rejected' ? '驳回订单' : '取消订单', '请填写原因（客户能在 APP 订单记录里看到）', (r) => qf.closeOrder(o.value, type, r), '已处理，锁定库存已释放')
  const backPending = () =>
    askReason('退回待审核', '退回后订单回到「待审核」，可以加量、改价、改定制要求，改完需重新审核。请填写原因（客户能看到）', (r) => qf.backToPending(o.value, r), '已退回待审核')
  const closeRest = () =>
    askReason('结束剩余', `已出库的 ${doneQty.value} 个照常发货；剩下 ${totalQty.value - doneQty.value} 个不再出库，订单数量和金额按已出库重算，锁定库存释放。请填写原因（客户能看到）`, (r) => qf.closeRest(o.value, r), '已结束剩余')
  const undo = (sh) =>
    askReason(`撤销出库 ${sh.no}`, `撤销后这张出库单的 ${shQty(sh)} 个退回库存并重新锁定给本订单，订单回到待出库。请填写原因（内部记录）`, (r) => qf.undoShipment(o.value, sh.no, r), '已撤销出库')

  // ---------- 出库 ----------
  const shipDlg = ref(false)
  // 还没填物流的出库单（顶部「填写发货信息」按钮用，取最早一张）
  /**
   * 顶部「下一步物流操作」按钮：有待交接的 → 登记交接（仓库、业务员）；
   * 否则有海运已交货代、等提单号的 → 补填提单号（业务员）；取最早一张，cnt 是同类张数
   */
  const lgTip = computed(() => {
    const t = todoLg.value
    if (t?.act === 'handover') return '货已出库。快递员取件或交给货代后，点「登记物流」：快递填运单号即发货；海运填货代和交货日期，提单号之后补'
    if (t?.act === 'send') return '海运货物已交货代。船开后货代会给提单号，拿到后点「补填提单号」，客户就能在 APP 看到'
    // 仓库角色：海运等提单号这一步不归仓库
    const handed = (o.value?.shipments || []).some((sh) => stageOf(sh).key === 'handed')
    return handed ? '货已交给货代，提单号由业务员拿到后补填，仓库这一步已完成' : ''
  })
  const todoLg = computed(() => {
    const list = o.value?.shipments || []
    const wait = list.filter((sh) => stageOf(sh).key === 'wait')
    if (wait.length && canLg.value) return { sh: wait[0], act: 'handover', text: '登记物流', cnt: wait.length }
    const handed = list.filter((sh) => stageOf(sh).key === 'handed')
    if (handed.length && qf.can('order')) return { sh: handed[0], act: 'send', text: '补填提单号', cnt: handed.length }
    return null
  })
  const doneQty = computed(() => (o.value ? shippedQty(o.value) : 0))
  // 出库单里的一行：货号 + 名称 + 规格
  const lineText = (id) => {
    const i = o.value.items.find((x) => x.id === id)
    return i ? `${i.code} ${i.name}${i.skuName ? `【${i.skuName}】` : ''}` : `已删除的商品 #${id}`
  }

  // ---------- 物流登记（LogisticsDialog.vue）：交接 / 补填提单号 / 更新物流状态 ----------
  // 交接、更新节点：仓库（ship）和业务员（order）都能做；补填提单号、修改发货信息只给业务员
  const canLg = computed(() => qf.can('ship') || qf.can('order'))
  const lgDlg = reactive({ show: false, no: '', act: 'handover' })
  const openLg = (sh, act) => Object.assign(lgDlg, { show: true, no: sh.no, act })

  const editDlg = ref(false)
</script>

<style scoped>
  .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 10px; }
  .no { font-size: var(--qf-fs-xl); font-weight: 600; margin-right: 10px; }
  .ops { display: flex; gap: 8px; flex-wrap: wrap; }
  .warn { margin-bottom: 12px; }
  .thumb { width: 44px; height: 44px; border: 1px solid var(--ui-border); border-radius: 4px; }
  .mini { width: 32px; height: 32px; vertical-align: middle; border: 1px solid var(--ui-border); border-radius: 4px; }
  .mini + .mini { margin-left: 6px; }
  /* 进度条压小（12-07 用户）：图标 20px、标题 13px、时间 12px，整条一行 */
  .flow { margin: 4px 0 0; }
  .flow :deep(.el-step__icon) { width: 20px; height: 20px; font-size: 12px; }
  .flow :deep(.el-step__head) { line-height: 20px; }
  .flow :deep(.el-step.is-horizontal .el-step__line) { top: 9px; }
  .flow :deep(.el-step__title) { font-size: 13px; line-height: 22px; }
  .flow :deep(.el-step__description) { margin-top: 0; font-size: 12px; }
  /* 整页固定一屏高（12-07 用户）：顶部按内容高，两栏吃掉剩下的；右栏商品表格、左栏备注各自在框里滚动 */
  /* 屏幕太矮（如 1366×768）、提示条又多时，整页滚动，不把底部合计裁掉 */
  .fill { height: var(--art-full-height, calc(100vh - 120px)); display: flex; flex-direction: column; gap: 12px; box-sizing: border-box; overflow-y: auto; }
  .top { flex: none; }
  .head-l { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .log-link { color: var(--el-color-primary); font-size: 13px; cursor: pointer; }
  .log-link .ab { color: var(--el-color-warning); }
  /* 两栏：左客户 360px，右商品占剩余；两栏一样高 */
  /* 两栏吃掉剩下的高度；右栏放不下（提示条多 + 商品卡保底 360px）时溢出，由 .fill 整页滚动 */
  .cols { flex: 1; min-height: 0; display: flex; gap: 12px; align-items: stretch; }
  .col-l { width: 360px; flex: none; }
  .col-r { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .col-r > .warn { flex: none; }
  /* 保底 360px：页签 + 表格 200px + 合计、账单行，再矮就整页滚动 */
  .main { flex: 1; min-height: 360px; display: flex; flex-direction: column; }
  .main :deep(.el-card__body) { flex: 1; min-height: 0; display: flex; flex-direction: column; padding-top: 4px; }
  .tabs { flex: none; }
  .tabs :deep(.el-tabs__header) { margin-bottom: 8px; }
  .sum-line { flex: none; margin-bottom: 8px; }
  .common { flex: none; }
  /* 表格绝对定位铺满：规格再多也不撑高卡片，只在表格里滚动（同国家/地区页） */
  .tbl-box { flex: 1; min-height: 200px; position: relative; }
  .tbl-box > :deep(.el-table) { position: absolute; inset: 0; }
  .total, .bill-line { flex: none; }
  .ship-box { flex: 1; min-height: 0; overflow-y: auto; }
  /* 出库单：一张一块，块之间细线 */
  .sh { padding: 12px 0; border-bottom: 1px solid var(--el-border-color-lighter); }
  .sh:first-child { padding-top: 0; }
  .sh:last-child { border-bottom: none; padding-bottom: 0; }
  .sh-h { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .sh-items { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 8px 0 4px; font-size: 13px; }
  .sh-imgs { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
  /* 交接信息、物流轨迹 */
  .ho { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 8px; padding: 8px 12px; border-radius: 4px; background: var(--el-color-primary-light-9); font-size: 13px; }
  .trk { margin-top: 10px; padding: 8px 12px; border-radius: 4px; background: var(--el-fill-color-lighter); }
  .trk-t { font-size: 13px; font-weight: 600; margin-bottom: 4px; }
  .trk-r { display: flex; align-items: baseline; gap: 10px; font-size: 13px; line-height: 22px; color: var(--el-text-color-secondary); }
  .trk-r .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--el-border-color); flex: none; transform: translateY(-1px); }
  .trk-r.on { color: var(--el-text-color-primary); }
  .trk-r.on .dot { background: var(--el-color-success); }
  .trk-n { font-weight: 600; flex: none; min-width: 64px; }
  .trk-x { flex: 1; min-width: 0; }
  .ml { margin-left: 8px; }
  .mt8 { margin-top: 8px; }
  .ok { color: var(--el-color-success); }
  .zero { color: var(--el-color-danger); font-weight: 600; }
  /* 统一定制要求：表格上方单独一块 */
  .common { padding: 12px 16px; margin-bottom: 12px; border: 1px solid var(--el-color-primary-light-7); border-radius: 4px; background: var(--el-color-primary-light-9); }
  .common-t { margin-bottom: 8px; font-weight: 600; }
  .g-info { display: flex; align-items: center; gap: 8px; }
  .g-name { line-height: 20px; }
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; }
  .total { text-align: right; margin-top: 10px; }
  .bill-line { display: flex; justify-content: flex-end; align-items: center; gap: 6px; margin-top: 6px; font-size: 13px; color: var(--el-text-color-regular); }
  .total b { color: var(--qf-text-1); font-size: var(--qf-fs-xl); font-variant-numeric: tabular-nums; }
</style>
