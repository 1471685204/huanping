<!--
  页面：国家/地区（2026-12-07 用户定，从「分类维护」的国家分类拆出来）
  做法参照阿里国际站等：国家按 ISO 3166-1 内置，代码、名称、区号、币种只读（shared/qfCountryList.js）；
  后台只管：开放注册（APP 注册页能不能选）、可售卖（商品售卖地区、运费模板能不能选）、排序、汇率
  数据存 db.regions，规则见 shared/qfRegions.js；改完同步生成 db.countries（= 可售卖国家），旧页面照常读它
-->
<template>
  <!-- 整页撑满内容区（同 fields.vue 的做法），表格填满剩下的高度、内部滚动，底部不留空（12-07 用户要求） -->
  <div class="page qf-page fill">
    <ElCard shadow="never" class="card">
      <div class="h">
        <span>国家/地区 <span class="muted">共 {{ COUNTRY_LIST.length }} 个，已启用 {{ regions.length }} 个</span></span>
        <div class="tools">
          <span :class="['sync', { bad: syncBad }]">{{ syncText }}</span>
          <ElButton v-if="edit" size="small" :loading="syncBusy" @click="syncNow">立即更新汇率</ElButton>
          <ElInput v-model="kw" placeholder="搜索中文名 / 英文名 / 代码 / 区号" clearable style="width: 260px" />
          <ElCheckbox v-model="onlyOn">只看已启用</ElCheckbox>
        </div>
      </div>
      <div class="tbl-box mt">
      <ElTable :data="rows" border height="100%">
        <ElTableColumn label="排序" width="110" align="center">
          <template #default="{ row }">
            <template v-if="row.r">
              <span class="idx">{{ row.i + 1 }}</span>
              <ElButton v-if="edit" link :disabled="row.i === 0" @click="move(row.i, -1)">↑</ElButton>
              <ElButton v-if="edit" link :disabled="row.i === regions.length - 1" @click="move(row.i, 1)">↓</ElButton>
            </template>
            <span v-else class="muted">-</span>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="c.iso" label="代码" width="70" align="center" />
        <ElTableColumn prop="c.name" label="中文名" min-width="120" />
        <ElTableColumn prop="c.en" label="英文名" min-width="150" />
        <ElTableColumn prop="c.dial" label="区号" width="80" align="center" />
        <ElTableColumn label="币种" width="90" align="center">
          <template #default="{ row }">{{ row.c.cur }} <span class="muted">{{ row.c.sym }}</span></template>
        </ElTableColumn>
        <ElTableColumn width="280">
          <template #header>汇率 <Tip text="1 元人民币 = 多少当地货币，只影响 APP 显示的参考价。自动：每天从 Frankfurter（各国央行参考汇率）更新；固定：手填，不跟市场变。不填时 APP 显示人民币" /></template>
          <template #default="{ row }">
            <div v-if="row.r" class="rate">
              <ElSelect v-if="edit" :model-value="row.r.mode || 'auto'" size="small" style="width: 70px" @change="(v) => setMode(row.r, v)">
                <ElOption label="自动" value="auto" /><ElOption label="固定" value="fixed" />
              </ElSelect>
              <span v-else class="muted">{{ row.r.mode === 'fixed' ? '固定' : '自动' }}</span>
              <ElInputNumber v-if="edit && row.r.mode === 'fixed'" :model-value="row.r.rate" :min="0" :precision="4" :controls="false" size="small" placeholder="请填写" style="width: 110px" @change="(v) => setRate(row.r, v)" />
              <div v-else class="rate-v">
                <span>{{ row.r.rate || '未获取' }}</span>
                <span :class="['muted', { stale: isStale(row.r) }]">{{ row.r.rateAt ? row.r.rateAt.slice(5, 16) + ' 更新' : '等待更新' }}</span>
              </div>
            </div>
            <span v-else class="muted">-</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="开放注册" width="90" align="center">
          <template #default="{ row }"><ElSwitch :model-value="!!row.r?.reg" :disabled="!edit" @change="(v) => toggle(row.c, 'reg', v)" /></template>
        </ElTableColumn>
        <ElTableColumn label="可售卖" width="90" align="center">
          <template #default="{ row }"><ElSwitch :model-value="!!row.r?.sell" :disabled="!edit" @change="(v) => toggle(row.c, 'sell', v)" /></template>
        </ElTableColumn>
        <ElTableColumn label="客户 / 商品" width="100" align="center">
          <template #default="{ row }">{{ custCount(row.c.name) }} / {{ prodCount(row.c.name) }}</template>
        </ElTableColumn>
      </ElTable>
      </div>
      <div class="tip">国家名称、代码、区号、币种按国际标准（ISO 3166-1、ITU 区号、ISO 4217）内置，不能修改。关闭「开放注册」只影响新注册，已注册客户照常登录下单。</div>
    </ElCard>
  </div>
</template>
<script setup lang="ts">
  // @ts-nocheck
  import { ref, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { useQfStore } from '@/store/modules/qfDemo'
  import { COUNTRY_LIST, countryOf, defaultRegions, sellNames, isStale, STALE_DAYS } from '../../../../../shared/qfRegions.js'
  import { api } from '@/utils/qfSync'
  import Tip from '../product/Tip.vue'

  defineOptions({ name: 'QfRegions' })
  const qf = useQfStore()
  const edit = computed(() => qf.can('product'))
  if (!Array.isArray(qf.s.regions)) qf.s.regions = defaultRegions()
  const regions = computed(() => qf.s.regions)

  const kw = ref('')
  const onlyOn = ref(false)
  // 已启用的按排序排前面，其余按英文名（字典本身的顺序）
  const rows = computed(() => {
    const k = kw.value.trim().toLowerCase().replace('+', '')
    const on = regions.value.map((r, i) => ({ c: countryOf(r.name), r, i })).filter((x) => x.c)
    const off = onlyOn.value ? [] : COUNTRY_LIST.filter((c) => !regions.value.some((r) => r.name === c.name)).map((c) => ({ c, r: null, i: -1 }))
    const all = [...on, ...off]
    if (!k) return all
    return all.filter(({ c }) => c.name.includes(k) || c.en.toLowerCase().includes(k) || c.iso.toLowerCase() === k || c.dial.includes(k))
  })

  const custCount = (n) => qf.s.customers.filter((c) => c.country === n).length
  const prodCount = (n) => qf.s.products.filter((p) => (p.countries || []).includes(n)).length
  const shipUsed = (n) => (qf.s.shipTemplates || []).filter((t) => t.rules.some((r) => r.country === n)).length
  // 可售卖国家变了，同步 db.countries（商品售卖地区、运费模板、APP 按国家分类读它）
  const sync = () => { qf.s.countries = sellNames(qf.s) }

  const toggle = (c, key, v) => {
    let r = regions.value.find((x) => x.name === c.name)
    if (key === 'sell' && !v) {
      const n = prodCount(c.name)
      if (n) return ElMessage.warning(`有 ${n} 个商品的售卖地区选了「${c.name}」，先在商品里去掉再关闭`)
      const t = shipUsed(c.name)
      if (t) return ElMessage.warning(`有 ${t} 个运费模板单独设置了「${c.name}」，先在运费模板里删掉再关闭`)
    }
    if (!r) {
      r = { name: c.name, reg: false, sell: false, rate: null, mode: 'auto', rateAt: null }
      qf.s.regions.push(r)
      // 新启用的国家马上拉一次汇率（等本地改动先提交到服务端）
      setTimeout(syncNow, 500)
    }
    r[key] = v
    // 两个都关了就移出已启用（汇率一起清掉）
    if (!r.reg && !r.sell) qf.s.regions.splice(qf.s.regions.indexOf(r), 1)
    sync()
  }
  const setRate = (r, v) => {
    r.rate = v > 0 ? v : null
    r.rateAt = stamp()
  }
  // 改成固定：保留当前汇率当初始值；改回自动：马上拉一次最新的
  const setMode = (r, v) => {
    r.mode = v
    if (v === 'auto') setTimeout(syncNow, 300)
  }

  // ---------- 汇率自动更新（12-07）：开发服务器每天自动拉一次，这里可以手动立即更新 ----------
  const stamp = () => {
    const d = new Date(), p = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  }
  const syncBusy = ref(false)
  const anyStale = computed(() => regions.value.some((r) => isStale(r)))
  const syncBad = computed(() => qf.s.rateSync?.ok === false || anyStale.value)
  const syncText = computed(() => {
    const s = qf.s.rateSync
    if (!s) return '汇率还没自动更新过'
    if (!s.ok) return `${s.at.slice(5, 16)} ${s.msg}`
    return `汇率 ${s.at.slice(5, 16)} 自动更新${anyStale.value ? `，有国家超过 ${STALE_DAYS} 天没更新` : ''}`
  })
  const syncNow = async () => {
    syncBusy.value = true
    try {
      const r = await api.syncRates()
      r.ok ? ElMessage.success(r.msg) : ElMessage.error(r.msg)
    } catch (e) {
      ElMessage.error('更新失败，请检查网络')
    } finally {
      syncBusy.value = false
    }
  }
  const move = (i, d) => {
    const a = qf.s.regions
    ;[a[i], a[i + d]] = [a[i + d], a[i]]
    sync()
  }
</script>

<style scoped>
  .fill { height: var(--art-full-height, calc(100vh - 120px)); display: flex; flex-direction: column; box-sizing: border-box; }
  .card { flex: 1; min-height: 360px; display: flex; flex-direction: column; }
  .card :deep(.el-card__body) { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  /* 表格绝对定位铺满 tbl-box：表格行再多也撑不高外框，只在表格里滚动（12-07 用户：表格把整页撑长、看不到底） */
  .tbl-box { flex: 1; min-height: 0; position: relative; }
  .tbl-box > :deep(.el-table) { position: absolute; inset: 0; }
  .h { display: flex; justify-content: space-between; align-items: center; }
  .tools { display: flex; align-items: center; gap: 16px; }
  .mt { margin-top: 12px; }
  .muted { color: var(--el-text-color-secondary); font-size: 12px; }
  .idx { display: inline-block; min-width: 20px; }
  .rate { display: flex; align-items: center; gap: 8px; }
  .rate-v { display: flex; flex-direction: column; line-height: 18px; }
  .stale { color: var(--el-color-danger); }
  .sync { font-size: 12px; color: var(--el-text-color-secondary); }
  .sync.bad { color: var(--el-color-danger); }
  .tip { margin-top: 12px; color: var(--el-text-color-secondary); font-size: 12px; }
</style>
