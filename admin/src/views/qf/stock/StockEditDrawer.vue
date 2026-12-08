<!--
  编辑库存抽屉（12-05 用户发抖店「编辑库存」截图要求照做，替代原来的单规格入库 / 盘点调整弹窗）
  一次改一个商品的全部规格：上方「批量设置」（库存增减 / 库存改为）作用于勾选的规格（不勾 = 全部），
  每个规格一行可单独「增 / 减 + 数量」或直接填「改后库存」；保存时按变更类型记流水
-->
<template>
  <ElDrawer :model-value="modelValue" class="qf-dialog" title="编辑库存" size="980px" @update:model-value="(v) => emit('update:modelValue', v)">
    <template v-if="p">
      <!-- 商品头：图、名称、商品 ID、货号、实际 / 锁定合计 -->
      <div class="head">
        <ElImage :src="p.images?.[0]" fit="cover" class="h-img" />
        <div class="h-main">
          <div class="h-name">{{ p.name }}</div>
          <div class="muted">
            商品 ID：{{ p.gid || '—' }}<span class="sep">|</span>货号：{{ p.code }}<span class="sep">|</span>实际库存：{{ fmt(sum('stock')) }}<span class="sep">|</span>锁定：{{ fmt(sum('locked')) }}
          </div>
        </div>
      </div>

      <!-- 变更类型：入库只能加；盘点调整可加可减，原因必填（流水里分开记） -->
      <div class="type-bar">
        <span class="lbl">变更类型</span>
        <ElRadioGroup v-model="type">
          <ElRadioButton value="入库">入库（到货 / 生产完成）</ElRadioButton>
          <ElRadioButton value="盘点">盘点调整（清点后多了 / 少了）</ElRadioButton>
        </ElRadioGroup>
      </div>

      <!-- 批量设置：作用于勾选的规格，不勾就是全部规格 -->
      <div class="batch">
        <span class="lbl">批量设置</span>
        <ElSelect v-model="bMode" style="width: 120px">
          <ElOption label="库存增减" value="delta" />
          <ElOption label="库存改为" value="set" />
        </ElSelect>
        <template v-if="bMode === 'delta'">
          <div class="pm">
            <span :class="{ on: bSign > 0 }" @click="bSign = 1">增</span>
            <span :class="{ on: bSign < 0, off: type === '入库' }" @click="type !== '入库' && (bSign = -1)">减</span>
          </div>
        </template>
        <ElInputNumber v-model="bQty" :min="0" :precision="0" :controls="false" placeholder="请输入" style="width: 140px" />
        <ElButton type="primary" plain @click="applyBatch">批量设置</ElButton>
        <span class="muted">{{ picked.length ? `作用于勾选的 ${picked.length} 个规格` : '没勾选 = 作用于全部规格' }}</span>
      </div>

      <ElTable :data="rows" border size="small" class="tb" row-key="id" @selection-change="(v) => (picked = v.map((r) => r.id))">
        <ElTableColumn type="selection" width="40" />
        <ElTableColumn label="规格信息" min-width="200">
          <template #default="{ row }">
            <div class="sku">
              <ElImage :src="row.img || p.images?.[0]" fit="cover" class="s-img" />
              <div>
                <div class="s-name">{{ row.name || '—' }}</div>
                <div class="muted">SKU ID：{{ row.sid || '—' }}</div>
              </div>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="当前库存" width="90" align="right"><template #default="{ row }">{{ fmt(row.stock) }}</template></ElTableColumn>
        <!-- 增 / 减 + 数量；和「改后库存」互相联动 -->
        <ElTableColumn label="库存增减" width="190">
          <template #default="{ row }">
            <div class="delta">
              <div class="pm">
                <span :class="{ on: row.sign > 0 }" @click="setSign(row, 1)">增</span>
                <span :class="{ on: row.sign < 0, off: type === '入库' }" @click="type !== '入库' && setSign(row, -1)">减</span>
              </div>
              <ElInputNumber v-model="row.qty" :min="0" :precision="0" :controls="false" size="small" placeholder="请输入" style="width: 100px" @change="syncAfter(row)" />
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="改后库存" width="130">
          <template #default="{ row }">
            <ElInputNumber v-model="row.after" :min="0" :precision="0" :controls="false" size="small" style="width: 100%" :class="{ chg: row.after !== row.stock }" @change="syncDelta(row)" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="锁定" width="70" align="right"><template #default="{ row }">{{ fmt(row.locked) }}</template></ElTableColumn>
        <!-- 改后可用 = 改后库存 − 锁定；改后低于锁定标红，保存时会拦住 -->
        <ElTableColumn label="改后可用" width="110" align="right">
          <template #default="{ row }">
            <span :class="{ bad: row.after < row.locked }">{{ fmt(row.after - row.locked) }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn width="80" align="center">
          <template #header><a v-if="type === '盘点'" class="link" @click="rows.forEach(clearAvail)">全部清零</a></template>
          <!-- 清零 = 可用清零（改后库存 = 锁定数），锁定的货不能清 -->
          <template #default="{ row }"><a v-if="type === '盘点'" class="link" @click="clearAvail(row)">清零</a></template>
        </ElTableColumn>
      </ElTable>

      <ElInput v-model="remark" class="mt" :placeholder="type === '盘点' ? '调整原因（必填），如：月底盘点少 50 个，运输损坏' : '备注（选填），如：生产批次号、供应商'" />
    </template>

    <template #footer>
      <div class="foot">
        <a class="link" @click="emit('log', p)">库存修改记录</a>
        <span>
          <span class="muted mr">{{ changed.length ? `将修改 ${changed.length} 个规格` : '还没有改动' }}</span>
          <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
          <ElButton type="primary" :disabled="!changed.length" @click="save">保存</ElButton>
        </span>
      </div>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { useQfStore } from '@/store/modules/qfDemo'

  const props = defineProps({ modelValue: Boolean, pid: { type: Number, default: null } })
  const emit = defineEmits(['update:modelValue', 'log'])
  const qf = useQfStore()
  const p = computed(() => qf.getProduct(props.pid))
  const fmt = (n) => Number(n || 0).toLocaleString('en-US')

  // ---------- 表格数据：每次打开按最新库存重建 ----------
  const rows = ref([])
  const picked = ref([])
  const type = ref('入库')
  const remark = ref('')
  const bMode = ref('delta')
  const bSign = ref(1)
  const bQty = ref()
  // 按商品最新库存重建每行（打开抽屉时、保存前发现库存被别处改过时）
  const rebuild = () => {
    rows.value = (p.value?.skus || []).map((k) => ({ id: k.id, name: k.name, sid: k.sid, img: k.img, stock: k.stock, locked: k.locked || 0, sign: 1, qty: undefined, after: k.stock }))
  }
  watch(() => props.modelValue, (v) => {
    if (!v || !p.value) return
    rebuild()
    picked.value = []
    type.value = '入库'
    remark.value = ''
    bMode.value = 'delta'
    bSign.value = 1
    bQty.value = undefined
  }, { immediate: true })
  const sum = (f) => rows.value.reduce((a, r) => a + (r[f] || 0), 0)

  // ---------- 增减和改后库存互相联动 ----------
  const syncAfter = (r) => {
    r.after = Math.max(0, r.stock + r.sign * (r.qty || 0))
    // 减的比现有还多时，减少数量跟着改成现有库存，两个数对得上
    if (r.sign < 0 && (r.qty || 0) > r.stock) r.qty = r.stock || undefined
  }
  const syncDelta = (r) => {
    const d = (r.after ?? r.stock) - r.stock
    r.after = r.after ?? r.stock
    r.sign = d < 0 ? -1 : 1
    r.qty = d ? Math.abs(d) : undefined
  }
  const setSign = (r, s) => {
    r.sign = s
    syncAfter(r)
  }
  const clearAvail = (r) => {
    r.after = r.locked
    syncDelta(r)
  }
  // 切到「入库」时把减少的规格还原（入库只能加）
  watch(type, (t) => {
    if (t !== '入库') return
    bSign.value = 1
    rows.value.filter((r) => r.after < r.stock).forEach((r) => {
      r.after = r.stock
      syncDelta(r)
    })
  })

  // ---------- 批量设置：库存增减（加 / 减同一个数）或库存改为（都改成同一个数） ----------
  const applyBatch = () => {
    const n = Number(bQty.value)
    if (!Number.isFinite(n) || n < 0 || bQty.value === undefined || bQty.value === null) return ElMessage.warning('请输入数量')
    const target = picked.value.length ? rows.value.filter((r) => picked.value.includes(r.id)) : rows.value
    target.forEach((r) => {
      if (bMode.value === 'delta') {
        r.sign = bSign.value
        r.qty = n
        syncAfter(r)
      } else {
        // 入库只能加：改为的数比当前少时保持当前
        r.after = type.value === '入库' ? Math.max(n, r.stock) : n
        syncDelta(r)
      }
    })
  }

  // ---------- 保存 ----------
  const changed = computed(() => rows.value.filter((r) => r.after !== r.stock))
  const save = () => {
    // 抽屉开着时另一端可能出库 / 入库了（数据每 1.5 秒同步）：库存变了就按最新数据刷新、不保存，免得按旧库存算差值
    const moved = rows.value.some((r) => (p.value?.skus || []).find((k) => k.id === r.id)?.stock !== r.stock)
    if (moved) {
      rebuild()
      return ElMessage.warning('库存刚被其它操作改动过，已按最新库存刷新，请重新填写')
    }
    try {
      const n = qf.stockBatch(props.pid, changed.value.map((r) => ({ skuId: r.id, qty: r.after - r.stock })), type.value, remark.value)
      ElMessage.success(`已保存，${n} 个规格的库存已更新，记录在「出入库流水」里`)
      emit('update:modelValue', false)
    } catch (e) {
      ElMessage.error(e.message)
    }
  }
</script>

<style scoped>
  .muted { color: var(--el-text-color-placeholder); font-size: 12px; }
  .mt { margin-top: 12px; }
  .mr { margin-right: 12px; }
  .sep { margin: 0 8px; color: var(--el-border-color); }
  .lbl { font-size: 13px; color: var(--el-text-color-regular); flex: none; }
  .head { display: flex; gap: 12px; align-items: center; padding: 12px 16px; border-radius: 4px; background: var(--el-fill-color-lighter); margin-bottom: 16px; }
  .h-img { width: 56px; height: 56px; border-radius: 4px; flex: none; }
  .h-name { font-size: var(--qf-fs-lg); font-weight: 600; margin-bottom: 4px; }
  .type-bar, .batch { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
  .sku { display: flex; align-items: center; gap: 8px; }
  .s-img { width: 36px; height: 36px; border-radius: 4px; flex: none; }
  .s-name { font-weight: 600; }
  .delta { display: flex; align-items: center; gap: 6px; }
  /* 增 / 减 两个小按钮（照抖店：选中的实心蓝） */
  .pm { display: inline-flex; border: 1px solid var(--el-border-color); border-radius: 4px; overflow: hidden; flex: none; }
  .pm span { padding: 0 8px; line-height: 24px; font-size: 12px; cursor: pointer; user-select: none; }
  .pm span + span { border-left: 1px solid var(--el-border-color); }
  .pm span.on { background: var(--el-color-primary); color: #fff; }
  .pm span.off { color: var(--el-text-color-placeholder); cursor: not-allowed; }
  .chg :deep(.el-input__inner) { color: var(--el-color-primary); font-weight: 600; }
  .bad { color: var(--el-color-danger); font-weight: 600; }
  .link { color: var(--el-color-primary); cursor: pointer; font-size: 13px; }
  .foot { display: flex; justify-content: space-between; align-items: center; }
</style>
