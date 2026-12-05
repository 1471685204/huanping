<!--
  页面：商品列表
  功能点 51 新增/编辑/删除（货号不能重复）、52 Excel 批量导入、53 批量上传图片、54 普通价/VIP 价、55 每箱数量、61 上下架
-->
<template>
  <div class="page">
    <RoleBar />
    <ElCard shadow="never">
      <!-- 状态页签（参照淘宝卖家后台：出售中 / 仓库中 / 草稿箱） -->
      <ElTabs v-model="q.st" class="st-tabs">
        <ElTabPane v-for="t in TABS" :key="t.k" :label="`${t.t} (${cnt(t.k)})`" :name="t.k" />
      </ElTabs>
      <ElForm inline>
        <ElFormItem label="关键词"><ElInput v-model="q.kw" placeholder="货号 / 名称 / 商品 ID / SKU ID" clearable style="width: 260px" /></ElFormItem>
        <ElFormItem label="品类">
          <ElSelect v-model="q.cat" clearable placeholder="全部" style="width: 130px">
            <ElOption v-for="c in qf.s.categories || CATEGORIES" :key="c" :label="c" :value="c" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="可见范围">
          <ElSelect v-model="q.vis" clearable placeholder="全部" style="width: 130px">
            <ElOption label="全部客户" value="all" /><ElOption label="指定分组 / 客户" value="limit" />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <div class="bar">
        <template v-if="qf.can('product')">
          <ElButton type="primary" :icon="Plus" @click="router.push('/product/edit')">新增商品</ElButton>
          <ElButton type="primary" plain @click="importRef.click()">Excel 导入</ElButton>
          <ElButton plain @click="downloadTpl">下载导入模板</ElButton>
          <ElButton plain @click="imgDialog = true">批量上传图片</ElButton>
          <ElButton plain :disabled="!sel.length" @click="batchShelf(true)">批量上架</ElButton>
          <ElButton plain :disabled="!sel.length" @click="batchShelf(false)">批量下架</ElButton>
        </template>
        <input ref="importRef" type="file" accept=".xlsx,.xls" hidden @change="onImport" />
      </div>
      <!-- row-key：另一端改了数据重新拉取后，已展开的商品保持展开；可同时展开多个 -->
      <ElTable ref="mainTb" :data="list" row-key="id" class="main-tb" @selection-change="(v) => (sel = v)">
        <ElTableColumn type="selection" width="45" />
        <!-- 展开：横跨整张表的「规格明细」面板（图、规格名、编码、价格、库存、预警、件重尺、规格状态） -->
        <ElTableColumn type="expand" width="36">
          <template #default="{ row }">
            <!--
              展开行是 <td colspan="全部列">，宽度 = 主表整体滚动宽度。
              面板宽度锁成主表「可视宽度」并 sticky 在左边：主表横向滚动时面板不跟着滚走，
              始终铺满看得见的区域；规格列多时在面板内部横向滚动
            -->
            <section class="sku-panel" :style="panelStyle">
              <header class="sku-hd">
                <span class="sku-hd-t">规格明细</span>
                <span class="muted-s">共 {{ (row.skus || []).length }} 个规格</span>
                <span v-if="skuBad(row)" class="sku-hd-low">{{ skuBad(row) }} 个库存不足 / 无货</span>
                <ElButton v-if="qf.can(`product`)" link type="primary" class="sku-hd-op" @click="router.push(`/product/edit/${row.id}`)">编辑规格</ElButton>
              </header>
              <!-- 各列 min-width 合计约 1140px：屏宽够时按比例撑满面板，不够时面板内横向滚动 -->
              <ElTable :data="row.skus || []" size="small" class="sku-tb" empty-text="没有规格">
                <!-- 规格信息：图 + 规格名 + 规格编码合成一格（照抖店库存管理的 SKU 行） -->
                <ElTableColumn label="规格信息" min-width="260">
                  <template #default="{ row: s }">
                    <div class="info">
                      <ElImage :src="s.img || row.images[0]" :preview-src-list="[s.img || row.images[0]].filter(Boolean)" preview-teleported fit="cover" class="thumb sm" />
                      <div class="info-t">
                        <div class="info-name">{{ s.name }}</div>
                        <div class="info-sub">SKU ID：{{ s.sid || '—' }}</div>
                        <div class="info-sub">规格编码：{{ s.code || '—' }}</div>
                      </div>
                    </div>
                  </template>
                </ElTableColumn>
                <ElTableColumn label="普通价" min-width="90" align="right"><template #default="{ row: s }">¥{{ s.priceNormal }}</template></ElTableColumn>
                <ElTableColumn label="VIP 价" min-width="90" align="right"><template #default="{ row: s }">¥{{ s.priceVip }}</template></ElTableColumn>
                <ElTableColumn prop="stock" label="实际库存" min-width="90" align="right" />
                <ElTableColumn label="锁定库存" min-width="90" align="right"><template #default="{ row: s }">{{ s.locked || 0 }}</template></ElTableColumn>
                <ElTableColumn label="可用库存" min-width="90" align="right">
                  <template #default="{ row: s }"><span :class="{ low: isLow(s) || avail(s) <= 0 }">{{ avail(s) }}</span></template>
                </ElTableColumn>
                <ElTableColumn label="预警值" min-width="80" align="right"><template #default="{ row: s }">{{ s.warn || '—' }}</template></ElTableColumn>
                <!-- 件重尺拆成两列：尺寸、重量各自对齐，不会挤成两行 -->
                <ElTableColumn label="长×宽×高 (cm)" min-width="150"><template #default="{ row: s }">{{ sizeText(row, s) }}</template></ElTableColumn>
                <ElTableColumn label="重量 (g)" min-width="80" align="right"><template #default="{ row: s }">{{ row.sizes?.[s.id]?.[3] || '—' }}</template></ElTableColumn>
                <ElTableColumn label="规格状态" min-width="100">
                  <template #default="{ row: s }"><span class="st" :class="skuSt(s).k"><i class="dot" />{{ skuSt(s).t }}</span></template>
                </ElTableColumn>
              </ElTable>
            </section>
          </template>
        </ElTableColumn>
        <!-- 商品信息：主图 + 名称 + 货号合成一格（照抖店「库存管理」的商品信息列：图在左，名称在上，ID 灰字在下） -->
        <ElTableColumn label="商品信息" min-width="280">
          <template #default="{ row }">
            <div class="info">
              <ElImage :src="row.images[0]" :preview-src-list="row.images" preview-teleported fit="cover" class="thumb" />
              <div class="info-t">
                <div class="info-name">{{ row.name }}</div>
                <div class="info-sub">货号：{{ row.code }}</div>
                <div class="info-sub">商品 ID：{{ row.gid || '—' }}</div>
              </div>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="category" label="品类" width="90" />
        <!-- 只有「商品信息」「适配车型」两列随屏宽伸缩，其余列定宽，避免某列空一大块 -->
        <ElTableColumn label="国家 / 地区" width="150" show-overflow-tooltip><template #default="{ row }">{{ row.countries.join('、') || '—' }}</template></ElTableColumn>
        <ElTableColumn label="适配车型" min-width="180" show-overflow-tooltip><template #default="{ row }">{{ (row.models || []).join('、') || '—' }}</template></ElTableColumn>
        <ElTableColumn prop="boxQty" label="每箱数量" width="90" align="right" />
        <ElTableColumn label="可用库存" width="110" align="right">
          <template #default="{ row }"><span :class="{ low: lowCnt(row) }">{{ qf.avail(row) }}</span><div v-if="lowCnt(row)" class="low-t">{{ lowCnt(row) }} 个规格不足</div></template>
        </ElTableColumn>
        <ElTableColumn label="可见范围" width="170" show-overflow-tooltip>
          <template #default="{ row }">
            <ElTag v-if="row.visibility?.mode === `limit`" size="small" type="warning" effect="plain">{{ visText(qf.s, row) }}</ElTag>
            <span v-else class="muted-s">全部客户</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="创建时间" width="170" sortable :sort-by="(r) => r.createdAt || ``">
          <template #default="{ row }">{{ row.createdAt || '—' }}</template>
        </ElTableColumn>
        <!-- 状态：绿点「售卖中」、灰点「已下架」、草稿（没发布过）；上下架在操作里切换 -->
        <ElTableColumn label="状态" width="100">
          <template #default="{ row }">
            <span class="st" :class="stKey(row)"><i class="dot" />{{ ST[stKey(row)] }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" :width="qf.can(`product`) ? 210 : 70" fixed="right">
          <template #default="{ row }">
            <ElButton link type="primary" @click="openDetail(row)">详情</ElButton>
            <template v-if="qf.can(`product`)">
              <ElButton link type="primary" @click="router.push(`/product/edit/${row.id}`)">{{ row.draft ? `继续编辑` : `编辑` }}</ElButton>
              <ElButton v-if="!row.draft" link :type="row.onShelf ? `warning` : `success`" @click="toggleShelf(row)">{{ row.onShelf ? `下架` : `上架` }}</ElButton>
              <ElButton link type="danger" @click="del(row)">删除</ElButton>
            </template>
          </template>
        </ElTableColumn>
      </ElTable>
    </ElCard>


    <!-- 批量上传图片：按文件名匹配货号 -->
    <ElDialog v-model="imgDialog" title="批量上传图片" width="520px">
      <ElAlert type="info" :closable="false" show-icon title="图片文件名以货号开头即可自动匹配，如 QF-IG-001.jpg、QF-IG-001_2.jpg" />
      <ElUpload drag multiple :auto-upload="false" :show-file-list="false" accept="image/*" :on-change="onBatchImg" style="margin-top: 12px">
        <div>把图片拖到这里，或<em>点击选择</em></div>
      </ElUpload>
      <div v-if="batchMsg.length" class="batch">
        <div v-for="(m, k) in batchMsg" :key="k" :class="m.ok ? 'ok' : 'err'">{{ m.text }}</div>
      </div>
    </ElDialog>

    <!-- 商品详情（只读）：基础信息、规格、品类参数、图片；要改点「编辑」 -->
    <ElDrawer v-model="dt.show" :title="dt.p ? `${dt.p.code} · ${dt.p.name}` : ``" size="760px">
      <template v-if="dt.p">
        <div class="dt-top">
          <span class="st" :class="stKey(dt.p)"><i class="dot" />{{ ST[stKey(dt.p)] }}</span>
          <span class="muted-s">创建于 {{ dt.p.createdAt || `—` }}</span>
          <ElButton v-if="qf.can(`product`)" size="small" type="primary" plain @click="router.push(`/product/edit/${dt.p.id}`)">编辑</ElButton>
        </div>
        <div class="dt-imgs">
          <ElImage v-for="(u, k) in dt.p.images" :key="k" :src="u" :preview-src-list="dt.p.images" :initial-index="k" preview-teleported fit="cover" class="dt-img" />
          <span v-if="!dt.p.images?.length" class="muted-s">没有主图</span>
        </div>
        <div class="dt-t">基础信息</div>
        <ElDescriptions :column="2" border size="small">
          <ElDescriptionsItem label="商品 ID">{{ dt.p.gid || '—' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="货号">{{ dt.p.code }}</ElDescriptionsItem>
          <ElDescriptionsItem label="品类">{{ dt.p.category }}</ElDescriptionsItem>
          <ElDescriptionsItem label="品牌">{{ dt.p.brand || `—` }}</ElDescriptionsItem>
          <ElDescriptionsItem label="型号">{{ dt.p.model || `—` }}</ElDescriptionsItem>
          <ElDescriptionsItem label="每箱数量">{{ dt.p.boxQty }} 个</ElDescriptionsItem>
          <ElDescriptionsItem label="适配车型" :span="2">{{ (dt.p.models || []).join('、') || '—' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="国家分类" :span="2">{{ (dt.p.countries || []).join('、') || '—' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="默认包装">{{ dt.p.pack?.type || `—` }}</ElDescriptionsItem>
          <ElDescriptionsItem label="定制加工">{{ dt.p.customizable === false ? `不支持` : `支持` }}</ElDescriptionsItem>
          <ElDescriptionsItem label="可见范围">{{ visText(qf.s, dt.p) }}</ElDescriptionsItem>
          <ElDescriptionsItem label="运费模板">{{ (qf.s.shipTemplates || []).find((t) => t.id === dt.p.shipTpl)?.name || '—' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="现货出货">{{ dt.p.leadDays?.stock ? dt.p.leadDays.stock + ' 天内' : '—' }}</ElDescriptionsItem>
        </ElDescriptions>
        <div class="dt-t">规格（{{ (dt.p.skus || []).length }}）</div>
        <ElTable :data="dt.p.skus || []" border size="small">
          <ElTableColumn label="图" width="56" align="center"><template #default="{ row: s }"><ElImage :src="s.img || dt.p.images?.[0]" fit="cover" class="sku-img" /></template></ElTableColumn>
          <ElTableColumn prop="name" label="规格名" min-width="130" />
          <ElTableColumn prop="sid" label="SKU ID" width="120" />
          <ElTableColumn label="普通价" width="80" align="right"><template #default="{ row: s }">¥{{ s.priceNormal }}</template></ElTableColumn>
          <ElTableColumn label="VIP 价" width="80" align="right"><template #default="{ row: s }">¥{{ s.priceVip }}</template></ElTableColumn>
          <ElTableColumn label="可用 / 实际" width="100" align="right"><template #default="{ row: s }"><span :class="{ low: isLow(s) }">{{ s.stock - (s.locked || 0) }}</span> / {{ s.stock }}</template></ElTableColumn>
        </ElTable>
        <div class="dt-t">品类参数</div>
        <ElDescriptions :column="2" border size="small">
          <ElDescriptionsItem v-for="r in paramRows(qf.s, dt.p).filter((x) => x[1])" :key="r[0]" :label="r[0]">{{ r[1] }}</ElDescriptionsItem>
        </ElDescriptions>
        <div v-if="!paramRows(qf.s, dt.p).some((x) => x[1])" class="muted-s">还没填品类参数</div>
      </template>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed } from 'vue'
  import { useElementSize } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import * as XLSX from 'xlsx'
  import { useRouter } from 'vue-router'
  import { useQfStore, CATEGORIES } from '@/store/modules/qfDemo'
  import { visText } from '../../../../../shared/qfVisible.js'
  import { paramRows } from '../../../../../shared/qfTemplate.js'
  import RoleBar from '../RoleBar.vue'

  defineOptions({ name: 'QfProductList' })
  const qf = useQfStore()
  const router = useRouter()
  const readImg = (file) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file) })
  const q = reactive({ st: 'all', kw: '', cat: '', vis: '' })
  // ---------- 状态：草稿 / 售卖中 / 已下架 ----------
  const TABS = [{ k: 'all', t: '全部' }, { k: 'on', t: '售卖中' }, { k: 'off', t: '已下架' }, { k: 'draft', t: '草稿' }]
  const ST = { on: '售卖中', off: '已下架', draft: '草稿' }
  const stKey = (p) => (p.draft ? 'draft' : p.onShelf ? 'on' : 'off')
  const cnt = (k) => (k === 'all' ? qf.s.products.length : qf.s.products.filter((p) => stKey(p) === k).length)
  const sel = ref([])
  // 规格可用库存低于预警值（展开规格、可用库存列标红用）
  const isLow = (s) => s.warn > 0 && s.stock - (s.locked || 0) < s.warn
  const lowCnt = (row) => (row.skus || []).filter(isLow).length
  // 规格明细面板用：可用 = 实际 - 锁定；尺寸取 product.sizes[规格id] 的前三项（长宽高）
  const avail = (s) => (s.stock || 0) - (s.locked || 0)
  // 面板头部「N 个库存不足」：含无货（可用 ≤ 0）的规格，和行内「规格状态」一致
  const skuBad = (row) => (row.skus || []).filter((s) => skuSt(s).k !== 'on').length
  const sizeText = (row, s) => (row.sizes?.[s.id] ? row.sizes[s.id].slice(0, 3).join(' × ') : '—')
  // 规格状态：无货（可用 ≤ 0）/ 库存不足（低于预警值）/ 正常，只按库存判断，不新增字段
  // 规格面板宽度 = 主表可视宽度（随窗口、侧栏收起实时变化）；24 = 面板左右各留 12px
  const mainTb = ref()
  const { width: tbW } = useElementSize(mainTb)
  const panelStyle = computed(() => (tbW.value ? { width: `${tbW.value - 24}px` } : {}))
  const skuSt = (s) => (avail(s) <= 0 ? { k: 'out', t: '无货' } : isLow(s) ? { k: 'warn', t: '库存不足' } : { k: 'on', t: '正常' })
  // 关键词：货号、名称、商品 ID、SKU ID 都能搜
  const kwHit = (p, k) =>
    p.code.toLowerCase().includes(k.toLowerCase()) || p.name.includes(k) ||
    String(p.gid || '').includes(k) || (p.skus || []).some((s) => String(s.sid || '').includes(k))
  const list = computed(() =>
    qf.s.products.filter((p) =>
      (q.st === 'all' || stKey(p) === q.st) &&
      (!q.kw || kwHit(p, q.kw.trim())) &&
      (!q.cat || p.category === q.cat) &&
      (!q.vis || (p.visibility?.mode === 'limit' ? 'limit' : 'all') === q.vis))
  )


  const del = (row) =>
    ElMessageBox.confirm(`确定删除 ${row.code}？`, '提示', { type: 'warning' })
      .then(() => { try { qf.removeProduct(row.id); ElMessage.success('已删除') } catch (e) { ElMessage.error(e.message) } })
      .catch(() => {})
  // 批量上下架：草稿还没发布，跳过（要先进编辑页发布）
  // 上架前要选好运费模板（12-05 用户定：不能出现运费 0），没选的跳过
  const hasTpl = (p) => (qf.s.shipTemplates || []).some((t) => t.id === p.shipTpl)
  const batchShelf = (v) => {
    const ok = sel.value.filter((p) => !p.draft && (!v || hasTpl(p)))
    ok.forEach((p) => (p.onShelf = v))
    const draft = sel.value.filter((p) => p.draft).length
    const noTpl = sel.value.length - ok.length - draft
    const skip = [draft && `${draft} 个草稿`, noTpl && `${noTpl} 个没选运费模板`].filter(Boolean).join('、')
    ElMessage[noTpl ? 'warning' : 'success'](`已${v ? '上架' : '下架'} ${ok.length} 个${skip ? `，跳过 ${skip}` : ''}`)
  }
  // ---------- 详情（只读抽屉）----------
  const dt = reactive({ show: false, p: null })
  const openDetail = (row) => Object.assign(dt, { show: true, p: row })
  const toggleShelf = (row) => {
    if (!row.onShelf && !hasTpl(row)) return ElMessage.error('这个商品还没选运费模板，请先进编辑页选好再上架')
    row.onShelf = !row.onShelf
    ElMessage.success(row.onShelf ? '已上架，客户在 APP 能看到' : '已下架，客户看不到')
  }

  // ---------- Excel 导入 ----------
  const importRef = ref()
  const HEAD = ['货号', '名称', '品类', '国家(用、分隔)', '规格', '每箱数量', '普通价', 'VIP价']
  const downloadTpl = () => {
    const ws = XLSX.utils.aoa_to_sheet([HEAD, ['QF-IG-101', 'CG125 点火器 新款', '点火器', '尼日利亚、巴西', 'DC 12V / 5针', 100, 12.5, 11.2]])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '商品')
    XLSX.writeFile(wb, '商品导入模板.xlsx')
  }
  const onImport = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    const wb = XLSX.read(await file.arrayBuffer())
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]])
    const bad = rows.filter((r) => !r['货号'] || !r['名称'])
    if (bad.length) return ElMessage.error(`有 ${bad.length} 行缺少货号或名称，请检查`)
    const res = qf.importProducts(rows.map((r) => ({
      code: String(r['货号']).trim(), name: r['名称'], category: r['品类'] || '', spec: r['规格'] || '',
      countries: String(r['国家(用、分隔)'] || '').split(/[、,，]/).filter(Boolean),
      boxQty: Number(r['每箱数量']) || 1, priceNormal: Number(r['普通价']) || 0, priceVip: Number(r['VIP价']) || 0
    })))
    ElMessage.success(`导入完成：新增 ${res.add} 个（默认下架，补图后再上架），更新 ${res.upd} 个`)
  }

  // ---------- 批量图片 ----------
  const imgDialog = ref(false)
  const batchMsg = ref([])
  const onBatchImg = async (f) => {
    const base = f.name.replace(/\.[^.]+$/, '').replace(/_\d+$/, '')
    const p = qf.s.products.find((x) => x.code === base)
    if (!p) return batchMsg.value.unshift({ ok: false, text: `${f.name}：没有找到货号 ${base}` })
    const url = await readImg(f.raw)
    if (/_\d+$/.test(f.name.replace(/\.[^.]+$/, ''))) p.images.push(url)
    else p.images.splice(0, 1, url)
    batchMsg.value.unshift({ ok: true, text: `${f.name} → ${p.code} ${p.name}` })
  }
</script>

<style scoped>
  .bar { margin-bottom: 12px; }
  .thumb { flex: none; width: 44px; height: 44px; border-radius: 4px; }
  .thumb.sm { width: 36px; height: 36px; }
  /* 主表：去掉竖线只留横向分割线，表头浅灰，行高留白 */
  .main-tb :deep(th.el-table__cell) { background: var(--el-fill-color-light); color: var(--el-text-color-regular); font-weight: 500; }
  .main-tb :deep(.el-table__cell) { padding: 10px 0; }
  .main-tb :deep(.el-button + .el-button) { margin-left: 12px; }
  /* 规格展开区：外层单元格去掉内边距，面板横跨整张表（所有列），浅灰底和主表区分 */
  .main-tb :deep(.el-table__expanded-cell) { padding: 0 !important; background: var(--el-fill-color-lighter); }
  .main-tb :deep(.el-table__expanded-cell:hover) { background: var(--el-fill-color-lighter) !important; }
  /* 宽度由 panelStyle 按主表可视宽度给出；sticky left 让它在主表横向滚动时停在可视区 */
  .sku-panel { position: sticky; left: 12px; box-sizing: border-box; margin: 4px 12px 12px; border: 1px solid var(--el-border-color-lighter); border-radius: 6px; background: var(--el-bg-color); overflow: hidden; }
  .sku-hd { display: flex; align-items: center; gap: 12px; height: 44px; padding: 0 16px; border-bottom: 1px solid var(--el-border-color-lighter); }
  .sku-hd-t { font-size: 14px; font-weight: 600; color: var(--el-text-color-primary); }
  .sku-hd-low { font-size: 12px; color: var(--el-color-danger); }
  .sku-hd-op { margin-left: auto; }
  .sku-tb :deep(th.el-table__cell) { background: var(--el-fill-color-lighter); color: var(--el-text-color-secondary); font-weight: 500; }
  .sku-tb :deep(.el-table__inner-wrapper::before) { display: none; }
  /* 主表的 10px 行内边距会漏进子表（后代选择器），这里改回紧凑行高 */
  .sku-tb :deep(.el-table__cell) { padding: 6px 0; }
  /* 库存低于预警值：红字；「N 个规格不足」小字一行，不换行 */
  .low { color: var(--el-color-danger); font-weight: 600; }
  .low-t { font-size: 12px; line-height: 18px; color: var(--el-color-danger); white-space: nowrap; }
  /* 商品信息 / 规格信息：图在左，名称最多两行，下面一行灰色小字 */
  .info { display: flex; align-items: center; gap: 8px; }
  .info-t { min-width: 0; }
  .info-name { line-height: 20px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .info-sub { margin-top: 2px; font-size: 12px; line-height: 18px; color: var(--el-text-color-secondary); }
  /* 状态点：绿点售卖中、灰点已下架、橙色草稿 */
  .st { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; }
  .st .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--el-text-color-placeholder); }
  .st.on { color: var(--el-color-success); }
  .st.on .dot { background: var(--el-color-success); }
  .st.off { color: var(--el-text-color-secondary); }
  .st.draft { color: var(--el-color-warning); }
  .st.draft .dot { background: var(--el-color-warning); }
  /* 规格状态：库存不足橙、无货红 */
  .st.warn { color: var(--el-color-warning); }
  .st.warn .dot { background: var(--el-color-warning); }
  .st.out { color: var(--el-color-danger); }
  .st.out .dot { background: var(--el-color-danger); }
  .st-tabs { margin-bottom: 4px; }
  .dt-top { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
  .dt-top .el-button { margin-left: auto; }
  .dt-imgs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
  .dt-img { width: 80px; height: 80px; border-radius: 4px; border: 1px solid var(--el-border-color-lighter); }
  .dt-t { font-weight: 600; font-size: 14px; margin: 16px 0 8px; }
  .muted-s { font-size: 12px; color: var(--el-text-color-secondary); }
  .tip-line { font-size: 12px; line-height: 18px; color: var(--el-text-color-secondary); }
  .batch { margin-top: 12px; max-height: 200px; overflow: auto; font-size: 13px; }
  .ok { color: var(--el-color-success); }
  .err { color: var(--el-color-danger); }
</style>