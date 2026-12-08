<!--
  页面：商品列表
  功能点 51 新增/编辑/删除（货号不能重复）、52 Excel 批量导入、53 批量上传图片、54 普通价/VIP 价、55 每箱数量、61 上下架
-->
<template>
  <div class="page qf-page">
    <ElCard shadow="never">
      <h1 class="qf-title">商品列表</h1>
      <!-- 状态页签：数字跟在文字后空一格，不加括号（UI 规范 V3 5.3） -->
      <ElTabs v-model="q.st" class="st-tabs">
        <ElTabPane v-for="t in TABS" :key="t.k" :label="`${t.t} ${cnt(t.k)}`" :name="t.k" />
      </ElTabs>
      <ElForm inline class="filters">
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
      <!-- 操作栏：左边条数 + 批量操作，右边导入类 + 唯一的主按钮（UI 规范 V3 第 4 节） -->
      <div class="bar">
        <span class="cnt">共 {{ list.length }} 条</span>
        <template v-if="qf.can('product')">
          <ElButton :disabled="!sel.length" @click="batchShelf(true)">批量上架</ElButton>
          <ElButton :disabled="!sel.length" @click="batchShelf(false)">批量下架</ElButton>
          <!-- 原「更多操作」下拉里的三个按钮全部平铺（12-06 用户定） -->
          <div class="bar-r">
            <ElButton @click="importRef.click()">Excel 导入</ElButton>
            <ElButton @click="downloadTpl">下载导入模板</ElButton>
            <ElButton @click="imgDialog = true">批量上传图片</ElButton>
            <ElButton type="primary" :icon="Plus" @click="router.push('/product/edit')">新增商品</ElButton>
          </div>
        </template>
        <input ref="importRef" type="file" accept=".xlsx,.xls" hidden @change="onImport" />
      </div>
      <!-- row-key：另一端改了数据重新拉取后，已展开的商品保持展开；可同时展开多个 -->
      <ElTable ref="mainTb" :data="list" row-key="id" class="main-tb" @selection-change="(v) => (sel = v)">
        <ElTableColumn type="selection" width="40" align="center" />
        <!-- 展开：横跨整张表的「规格明细」面板（图、规格名、编码、价格、库存、预警、件重尺、规格状态） -->
        <ElTableColumn type="expand" width="32" align="center">
          <template #default="{ row }">
            <!--
              展开行是 <td colspan="全部列">；面板左边留 88px 和商品信息列对齐，
              规格列多时在面板内部横向滚动（样式见 sku-panel.css）
            -->
            <section class="sku-panel">
              <header class="sku-hd">
                <span class="sku-hd-t">规格明细</span>
                <span class="muted-s">共 {{ (row.skus || []).length }} 个规格</span>
                <span v-if="skuBad(row)" class="sku-hd-low">{{ skuBad(row) }} 个库存不足 / 无货</span>
                <ElButton v-if="qf.can(`product`)" link type="primary" class="sku-hd-op" @click="router.push(`/product/edit/${row.id}`)">编辑规格</ElButton>
              </header>
              <!-- 核心库存与价格列优先完整呈现；尺寸、重量和预警合并到补充信息列 -->
              <ElTable :data="row.skus || []" class="sku-tb" empty-text="没有规格">
                <!-- 规格信息：图 + 规格名 + 规格编码合成一格（照抖店库存管理的 SKU 行） -->
                <ElTableColumn label="规格信息" min-width="220">
                  <template #default="{ row: s }">
                    <div class="info">
                      <ElImage :src="s.img || row.images[0]" :preview-src-list="[s.img || row.images[0]].filter(Boolean)" preview-teleported fit="cover" class="thumb sm" />
                      <div class="info-t">
                        <div class="info-name">{{ s.name }}</div>
                        <div v-if="s.sid" class="info-sub">SKU ID：{{ s.sid }}</div>
                        <div v-if="s.code" class="info-sub">规格编码：{{ s.code }}</div>
                      </div>
                    </div>
                  </template>
                </ElTableColumn>
                <ElTableColumn label="普通价" width="96" align="right" header-align="right"><template #default="{ row: s }"><span class="num">¥{{ s.priceNormal }}</span></template></ElTableColumn>
                <ElTableColumn label="VIP 价" width="96" align="right" header-align="right"><template #default="{ row: s }"><span class="num vip">¥{{ s.priceVip }}</span></template></ElTableColumn>
                <ElTableColumn label="实际库存" width="96" align="right" header-align="right"><template #default="{ row: s }"><span class="num soft">{{ s.stock }}</span></template></ElTableColumn>
                <ElTableColumn label="锁定库存" width="96" align="right" header-align="right"><template #default="{ row: s }"><span class="num lite">{{ s.locked || 0 }}</span></template></ElTableColumn>
                <ElTableColumn label="可用库存" width="96" align="right" header-align="right">
                  <template #default="{ row: s }"><span class="num" :class="{ low: isLow(s) || avail(s) <= 0 }">{{ avail(s) }}</span></template>
                </ElTableColumn>
                <ElTableColumn label="规格状态" width="100" align="center">
                  <template #default="{ row: s }">
                    <span class="sku-tag" :class="skuSt(s).k">{{ skuSt(s).t }}</span>
                  </template>
                </ElTableColumn>
                <ElTableColumn label="尺寸 / 重量 / 库存预警" min-width="180" align="right">
                  <template #default="{ row: s }">
                    <!-- 无值则隐：尺寸、重量、预警值没填的那一项不渲染（用户 12-06 要求） -->
                    <div class="sku-meta">
                      <span v-if="metaText(row, s)">{{ metaText(row, s) }}</span>
                      <span v-if="s.warn">库存预警 {{ s.warn }}</span>
                    </div>
                  </template>
                </ElTableColumn>
              </ElTable>
            </section>
          </template>
        </ElTableColumn>
        <!-- 商品信息：主图 + 名称 + 货号合成一格（照抖店「库存管理」的商品信息列：图在左，名称在上，ID 灰字在下） -->
        <!-- 列宽合计 = 其余列 968 + 本列最小 148 = 1116；1440 屏菜单 200（默认）~230 时表格可用 1119~1149，不出横向滚动。多出的宽度都给本列 -->
        <ElTableColumn label="商品信息" min-width="160" class-name="col-info">
          <template #default="{ row }">
            <div class="info">
              <ElImage :src="row.images[0]" :preview-src-list="row.images" preview-teleported fit="cover" class="thumb" />
              <div class="info-t">
                <div class="info-name">{{ row.name }}</div>
                <!-- 货号一行、商品 ID 下一行（12-06 用户定），各自不折行 -->
                <div class="info-sub ids">
                  <span>货号 <b>{{ row.code }}</b></span>
                  <span v-if="row.gid">商品 ID <b>{{ row.gid }}</b></span>
                </div>
              </div>
            </div>
          </template>
        </ElTableColumn>
        <!-- 辅助信息列（品类、国家、车型、时间）统一浅灰小字，空值留白不显示「—」 -->
        <!-- 12-08 用户：除商品信息外各列都不换行，列宽按单行内容定，剩下的宽度全给商品信息 -->
        <ElTableColumn label="品类" width="68" align="left">
          <template #default="{ row }"><span class="aux">{{ row.category }}</span></template>
        </ElTableColumn>
        <!-- 车型、国家合成一列两行（12-06 用户要求 1440 下不横向滚动）：车型第一款 +「等 N 款」，国家超长截断，悬停看全部 -->
        <ElTableColumn label="适配车型 / 国家" width="140">
          <template #default="{ row }">
            <ElTooltip v-if="(row.models || []).length" :content="row.models.join('、')" placement="top">
              <div class="models ell">{{ row.models[0] }}<em v-if="row.models.length > 1">等 {{ row.models.length }} 款</em></div>
            </ElTooltip>
            <ElTooltip v-if="(row.countries || []).length" :content="row.countries.join('、')" placement="top">
              <div class="aux ell">{{ row.countries.join('、') }}</div>
            </ElTooltip>
          </template>
        </ElTableColumn>
        <ElTableColumn label="每箱数量" width="80" align="right" header-align="right">
          <template #default="{ row }"><span v-if="row.boxQty" class="num">{{ row.boxQty }}</span></template>
        </ElTableColumn>
        <ElTableColumn label="可用库存" width="112" align="right" header-align="right">
          <template #default="{ row }">
            <span class="num" :class="{ low: lowCnt(row) }">{{ qf.avail(row) }}</span>
            <div v-if="lowCnt(row)" class="low-t">{{ lowCnt(row) }} 个规格不足</div>
          </template>
        </ElTableColumn>
        <!-- 12-08 用户：可见范围只加宽一点（96→136，固定宽不随屏幕变），剩下的宽度仍全给商品信息；更长的省略 + 悬停 -->
        <ElTableColumn label="可见范围" width="136" show-overflow-tooltip>
          <template #default="{ row }">
            <ElTag v-if="row.visibility?.mode === `limit`" size="small" type="warning" effect="plain" class="vis-tag">{{ visText(qf.s, row) }}</ElTag>
            <span v-else class="muted-s">全部客户</span>
          </template>
        </ElTableColumn>
        <!-- 创建时间单行不换行（12-06 用户要求）：13px 时文字约 128px + 左右留白 24 + Windows 雅黑余量 -->
        <ElTableColumn label="创建时间" width="156" sortable :sort-by="(r) => r.createdAt || ``">
          <template #default="{ row }"><span class="aux num-t">{{ row.createdAt }}</span></template>
        </ElTableColumn>
        <!-- 状态：绿点「售卖中」、灰点「已下架」、草稿（没发布过）；上下架在操作里切换 -->
        <ElTableColumn label="状态" width="80">
          <template #default="{ row }">
            <span class="st" :class="stKey(row)"><i class="dot" />{{ ST[stKey(row)] }}</span>
          </template>
        </ElTableColumn>
        <!-- 操作横排一行、全部蓝字（12-08 用户：不换行）；最长一组「详情 编辑 下架 删除」8 字 × 13px + 3 个间距 12 + 左右留白 24 + 雅黑余量 -->
        <ElTableColumn label="操作" :width="qf.can(`product`) ? 172 : 70" fixed="right">
          <template #default="{ row }">
            <div class="ops">
              <ElButton link class="row-action" @click="openDetail(row)">详情</ElButton>
              <template v-if="qf.can(`product`)">
                <ElButton link class="row-action" @click="router.push(`/product/edit/${row.id}`)">{{ row.draft ? `继续编辑` : `编辑` }}</ElButton>
                <ElButton v-if="!row.draft" link class="row-action" @click="toggleShelf(row)">{{ row.onShelf ? `下架` : `上架` }}</ElButton>
                <ElButton link class="row-action" @click="del(row)">删除</ElButton>
              </template>
            </div>
          </template>
        </ElTableColumn>
      </ElTable>
    </ElCard>


    <!-- 批量上传图片：按文件名匹配货号 -->
    <ElDialog v-model="imgDialog" class="qf-dialog" title="批量上传图片" width="520px">
      <ElAlert type="info" :closable="false" show-icon title="图片文件名以货号开头即可自动匹配，如 QF-IG-001.jpg、QF-IG-001_2.jpg" />
      <ElUpload drag multiple :auto-upload="false" :show-file-list="false" accept="image/*" :on-change="onBatchImg" style="margin-top: 12px">
        <div>把图片拖到这里，或<em>点击选择</em></div>
      </ElUpload>
      <div v-if="batchMsg.length" class="batch">
        <div v-for="(m, k) in batchMsg" :key="k" :class="m.ok ? 'ok' : 'err'">{{ m.text }}</div>
      </div>
    </ElDialog>

    <!-- 商品详情（只读抽屉）：状态标题、商品概览、规格和品类参数 -->
    <ElDrawer v-model="dt.show" class="qf-drawer" size="720px" :with-header="false">
      <template v-if="dt.p">
        <header class="drawer-hd">
          <div class="drawer-hd-left">
            <span class="st" :class="stKey(dt.p)"><i class="dot" />{{ ST[stKey(dt.p)] }}</span>
            <h3 class="drawer-title">{{ dt.p.code }} · {{ dt.p.name }}</h3>
          </div>
          <div class="drawer-hd-ops">
            <ElButton v-if="qf.can('product')" type="primary" plain size="small" @click="router.push(`/product/edit/${dt.p.id}`)">编辑商品</ElButton>
            <ElButton link class="close-btn" aria-label="关闭商品详情" @click="dt.show = false">✕</ElButton>
          </div>
        </header>

        <main class="drawer-bd">
          <section class="p-hero">
            <div class="p-gallery">
              <ElImage v-if="dt.p.images?.[0]" :src="dt.p.images[0]" :preview-src-list="dt.p.images" preview-teleported fit="cover" class="main-img" />
              <div v-else class="main-img img-empty">暂无商品图片</div>
              <div v-if="dt.p.images?.length > 1" class="thumb-list">
                <ElImage v-for="(u, k) in dt.p.images" :key="k" :src="u" :preview-src-list="dt.p.images" :initial-index="k" preview-teleported fit="cover" class="sub-img" />
              </div>
            </div>

            <div class="p-meta-grid">
              <div v-if="dt.p.gid" class="meta-item"><span class="meta-label">商品 ID</span><span class="meta-val">{{ dt.p.gid }}</span></div>
              <div class="meta-item"><span class="meta-label">货号</span><span class="meta-val bold">{{ dt.p.code }}</span></div>
              <div class="meta-item"><span class="meta-label">品类</span><span class="meta-val">{{ dt.p.category }}</span></div>
              <div v-if="dt.p.brand" class="meta-item"><span class="meta-label">品牌</span><span class="meta-val">{{ dt.p.brand }}</span></div>
              <div v-if="dt.p.model" class="meta-item"><span class="meta-label">型号</span><span class="meta-val">{{ dt.p.model }}</span></div>
              <div class="meta-item"><span class="meta-label">每箱数量</span><span class="meta-val">{{ dt.p.boxQty }} 个</span></div>
              <div v-if="dt.p.leadDays?.stock" class="meta-item"><span class="meta-label">现货出货</span><span class="meta-val">{{ dt.p.leadDays.stock }} 天内</span></div>
              <div v-if="dt.p.pack?.type" class="meta-item"><span class="meta-label">默认包装</span><span class="meta-val">{{ dt.p.pack.type }}</span></div>
              <div v-if="dt.p.customizable !== undefined" class="meta-item"><span class="meta-label">定制加工</span><span class="meta-val">{{ dt.p.customizable === false ? '不支持' : '支持' }}</span></div>
              <div v-if="(qf.s.shipTemplates || []).some((t) => t.id === dt.p.shipTpl)" class="meta-item"><span class="meta-label">运费模板</span><span class="meta-val">{{ qf.s.shipTemplates.find((t) => t.id === dt.p.shipTpl)?.name }}</span></div>
              <div v-if="dt.p.createdAt" class="meta-item"><span class="meta-label">创建时间</span><span class="meta-val">{{ dt.p.createdAt }}</span></div>
              <div v-if="dt.p.models?.length" class="meta-item span-2"><span class="meta-label">适配车型</span><span class="meta-val">{{ dt.p.models.join('、') }}</span></div>
              <div v-if="dt.p.countries?.length" class="meta-item span-2"><span class="meta-label">国家 / 地区</span><span class="meta-val">{{ dt.p.countries.join('、') }}</span></div>
              <div class="meta-item span-2"><span class="meta-label">可见范围</span><span class="meta-val">{{ visText(qf.s, dt.p) }}</span></div>
            </div>
          </section>

          <section class="p-sec">
            <div class="sec-hd">
              <span class="sec-title">规格信息</span>
              <span class="muted-s">共 {{ (dt.p.skus || []).length }} 个规格</span>
            </div>
            <ElTable :data="dt.p.skus || []" size="small" class="dt-sku-tb" empty-text="没有规格">
              <ElTableColumn label="图" width="52" align="center">
                <template #default="{ row: s }"><ElImage :src="s.img || dt.p.images?.[0]" fit="cover" class="sku-img" /></template>
              </ElTableColumn>
              <ElTableColumn prop="name" label="规格名称" min-width="130" show-overflow-tooltip />
              <ElTableColumn prop="sid" label="SKU ID" width="120" />
              <ElTableColumn label="普通价" width="88" align="right"><template #default="{ row: s }">¥{{ s.priceNormal }}</template></ElTableColumn>
              <ElTableColumn label="VIP 价" width="88" align="right"><template #default="{ row: s }">¥{{ s.priceVip }}</template></ElTableColumn>
              <ElTableColumn label="可用 / 实际库存" width="120" align="right">
                <template #default="{ row: s }"><span :class="{ low: isLow(s) }">{{ s.stock - (s.locked || 0) }}</span> / {{ s.stock }}</template>
              </ElTableColumn>
            </ElTable>
          </section>

          <section v-if="paramRows(qf.s, dt.p).some((x) => x[1])" class="p-sec">
            <div class="sec-hd"><span class="sec-title">品类参数</span></div>
            <div class="params-grid">
              <div v-for="r in paramRows(qf.s, dt.p).filter((x) => x[1])" :key="r[0]" class="param-item">
                <span class="param-k">{{ r[0] }}</span><span class="param-v">{{ r[1] }}</span>
              </div>
            </div>
          </section>
          <div v-else class="p-sec muted-s">还没填品类参数</div>
        </main>
      </template>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import * as XLSX from 'xlsx'
  import { useRouter } from 'vue-router'
  import { useQfStore, CATEGORIES } from '@/store/modules/qfDemo'
  import { visText } from '../../../../../shared/qfVisible.js'
  import { paramRows } from '../../../../../shared/qfTemplate.js'
  import { confirmShelf, esc } from './shelfConfirm.js'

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
  // 尺寸 + 重量：只拼有值的部分，全空返回空串（模板里整项不渲染）
  const metaText = (row, s) => {
    const z = row.sizes?.[s.id] || []
    const dim = z.slice(0, 3).filter((v) => v !== '' && v != null)
    const parts = []
    if (dim.length === 3) parts.push(`${dim.join(' × ')} cm`)
    if (z[3]) parts.push(`${z[3]} g`)
    return parts.join(' · ')
  }
  // 规格状态：无货（可用 ≤ 0）/ 库存不足（低于预警值）/ 正常，只按库存判断，不新增字段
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
  // 上下架都先二次确认（12-08 用户要求），弹窗见 shelfConfirm.js
  const batchShelf = async (v) => {
    const ok = sel.value.filter((p) => !p.draft && (!v || hasTpl(p)))
    const draft = sel.value.filter((p) => p.draft).length
    const noTpl = sel.value.length - ok.length - draft
    const skip = [draft && `${draft} 个草稿`, noTpl && `${noTpl} 个没选运费模板`].filter(Boolean).join('、')
    if (!ok.length) return ElMessage.warning(`选中的商品都不能${v ? '上架' : '下架'}（${skip}）`)
    const body = `<p>将${v ? '上架' : '下架'} <b>${ok.length}</b> 个商品${skip ? `，跳过 ${skip}` : ''}。</p>`
    if (!(await confirmShelf(v, `确认批量${v ? '上架' : '下架'}？`, body))) return
    ok.forEach((p) => (p.onShelf = v))
    ElMessage[noTpl ? 'warning' : 'success'](`已${v ? '上架' : '下架'} ${ok.length} 个${skip ? `，跳过 ${skip}` : ''}`)
  }
  // ---------- 详情（只读抽屉）----------
  const dt = reactive({ show: false, p: null })
  const openDetail = (row) => Object.assign(dt, { show: true, p: row })
  const toggleShelf = async (row) => {
    const v = !row.onShelf
    if (v && !hasTpl(row)) return ElMessage.error('这个商品还没选运费模板，请先进编辑页选好再上架')
    const body = `<p class="qf-confirm-goods"><b>${esc(row.code)}</b>　${esc(row.name)}</p>`
    if (!(await confirmShelf(v, v ? '确认上架商品？' : '确认下架商品？', body))) return
    row.onShelf = v
    ElMessage.success(v ? '已上架，客户在 APP 能看到' : '已下架，客户看不到')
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
      // 只认「国家/地区」里设为可售卖的国家，其余忽略（12-07）
      countries: String(r['国家(用、分隔)'] || '').split(/[、,，]/).map((c) => c.trim()).filter((c) => (qf.s.countries || []).includes(c)),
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
  /* 卡片、页签、表单、按钮、表格的通用样式在 assets/styles/qf-ui.scss；这里只写本页特有的，取值一律用 --qf-* */
  .filters { margin: 0; }
  /* 操作栏：不加底色和分割线，左边条数 + 批量，右边导入 + 主按钮 */
  .bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--qf-sp-3); margin-bottom: var(--qf-sp-3); }
  .bar :deep(.el-button + .el-button) { margin-left: 0; }
  .bar .cnt { padding-right: var(--qf-sp-3); border-right: 1px solid var(--qf-divider); color: var(--qf-text-1); line-height: 16px; }
  .bar-r { display: flex; gap: var(--qf-sp-3); margin-left: auto; }
  .thumb { flex: none; width: 64px; height: 64px; border-radius: var(--qf-r-ctrl); background: var(--qf-bg-th); }
  .thumb.sm { width: 40px; height: 40px; }
  .main-tb :deep(.el-table__header th.el-table__cell .cell) { white-space: nowrap; }
  /* 多行内容顶部对齐（参考图商品信息四行，其余列文字和第一行齐平） */
  .main-tb :deep(.el-table__body td.el-table__cell) { padding: var(--qf-sp-4) 0; vertical-align: top; }
  .main-tb :deep(.el-table__expand-icon) { color: var(--qf-primary); }
  .main-tb :deep(.el-table-column--selection .cell), .main-tb :deep(.el-table__expand-column .cell) { display: flex; justify-content: center; padding: 0; }
  /* 操作列竖排文字链接，全部蓝色不混色（删除点开后再红色确认） */
  .main-tb :deep(.ops) { display: flex; align-items: center; gap: var(--qf-sp-3); white-space: nowrap; }
  /* 除商品信息外各列单行不换行；超长的（车型、国家、可见范围）已有省略号 + 悬停提示 */
  .main-tb :deep(.el-table__body td:not(.col-info) .cell) { white-space: nowrap; }
  .main-tb :deep(.ops .el-button.is-link + .el-button.is-link) { margin-left: 0; } /* 压过 qf-ui 横排链接的 12px 间距 */
  .main-tb :deep(.row-action) { color: var(--qf-primary) !important; font-size: var(--qf-fs-sm); line-height: 22px; }
  .main-tb :deep(.row-action:hover) { color: var(--qf-primary-hover) !important; }
  .main-tb :deep(.el-table__expanded-cell) { padding: 0 !important; background: var(--qf-bg-th); }
  .main-tb :deep(.el-table__expanded-cell:hover) { background: var(--qf-bg-th) !important; }
  /* 规格展开面板的样式在同目录 sku-panel.css */
  /* 适配车型「等 N 款」灰字 */
  .models { color: var(--qf-text-1); font-size: var(--qf-fs-md); }
  .models em { margin-left: 4px; color: var(--qf-text-3); font-style: normal; }
  /* 车型 / 国家合并列、可见范围标签：超长截断，完整内容看悬停提示 */
  .ell { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 20px; }
  .vis-tag { max-width: 100%; }
  .vis-tag :deep(.el-tag__content) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .num-t { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .sku-meta { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; color: var(--qf-text-3); font-size: var(--qf-fs-xs); line-height: 20px; white-space: nowrap; }
  .low { color: var(--qf-danger); font-variant-numeric: tabular-nums; }
  /* 「N 个规格不足」在数字下面单独一行、靠右（单元格不换行后 inline 会挤到同一行） */
  .low-t { display: flex; width: fit-content; margin-left: auto; height: 20px; padding: 0 6px; margin-top: 4px; border-radius: var(--qf-r-tag); background: var(--qf-danger-bg); color: var(--qf-danger); font-size: var(--qf-fs-xs); line-height: 20px; white-space: nowrap; }
  .info { display: flex; align-items: flex-start; gap: var(--qf-sp-3); min-width: 0; }
  .info-t { min-width: 0; }
  /* 商品名 14/400 两行截断，下面货号、ID 13px 辅助灰（参考图商品信息格） */
  .info-name { display: -webkit-box; overflow: hidden; color: var(--qf-text-1); font-size: var(--qf-fs-md); line-height: 22px; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .info-sub { margin-top: 2px; color: var(--qf-text-3); font-size: var(--qf-fs-sm); line-height: 20px; font-variant-numeric: tabular-nums; }
  .info-sub.ids { display: flex; flex-direction: column; }
  .info-sub.ids > span { white-space: nowrap; }
  .info-sub.ids b { color: var(--qf-text-2); font-weight: 400; }
  /* 辅助列（品类、国家、时间）13px 次要灰 */
  .aux { color: var(--qf-text-2); font-size: var(--qf-fs-sm); }
  /* 价格、库存、每箱数量：14/400 等宽数字，和正文同级（参考图价格、库存列） */
  .num { color: var(--qf-text-1); font-size: var(--qf-fs-md); font-variant-numeric: tabular-nums; }
  .num.low { color: var(--qf-danger); }
  /* 状态：6px 圆点 + 13px 文字 */
  .st { display: inline-flex; align-items: center; gap: 6px; color: var(--qf-text-1); font-size: var(--qf-fs-sm); white-space: nowrap; }
  .st .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--qf-dot-gray); }
  .st.on .dot { background: var(--qf-success); }
  .st.off { color: var(--qf-text-3); }
  .st.draft .dot, .st.warn .dot { background: var(--qf-warning); }
  .st.out { color: var(--qf-danger); }
  .st.out .dot { background: var(--qf-danger); }
  .st-tabs { margin-bottom: 0; }
  :deep(.qf-drawer.el-drawer) { max-width: calc(100vw - 24px); }
  .qf-drawer :deep(.el-drawer__body) { padding: 0; background: var(--qf-bg-page); }
  .drawer-hd { display: flex; align-items: center; justify-content: space-between; height: 56px; padding: 0 var(--qf-sp-5); border-bottom: 1px solid var(--qf-divider); background: var(--qf-bg-card); }
  .drawer-hd-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .drawer-hd-ops { display: flex; align-items: center; gap: 12px; flex: none; }
  .drawer-title { overflow: hidden; margin: 0; color: var(--qf-text-1); font-size: var(--qf-fs-lg); font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
  .close-btn { flex: none; color: var(--qf-text-3); font-size: var(--qf-fs-lg); cursor: pointer; }
  /* 抽屉内容：页面底色上放白卡（圆角 8、无边框） */
  .drawer-bd { display: flex; flex-direction: column; gap: var(--qf-sp-4); height: calc(100% - 56px); padding: var(--qf-sp-4) var(--qf-sp-5) var(--qf-sp-5); overflow-y: auto; }
  .p-hero { display: flex; gap: 20px; padding: var(--qf-sp-4) 20px; border-radius: var(--qf-r-block); background: var(--qf-bg-card); }
  .p-gallery { display: flex; flex: none; flex-direction: column; gap: var(--qf-sp-2); width: 120px; }
  .main-img { display: block; width: 120px; height: 120px; border-radius: var(--qf-r-ctrl); background: var(--qf-bg-th); }
  .img-empty { display: flex; align-items: center; justify-content: center; color: var(--qf-text-3); font-size: var(--qf-fs-xs); }
  .thumb-list { display: flex; gap: 6px; overflow-x: auto; }
  .sub-img { width: 26px; height: 26px; border-radius: var(--qf-r-tag); cursor: pointer; }
  .p-meta-grid { display: grid; flex: 1; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--qf-sp-3) var(--qf-sp-4); align-content: start; min-width: 0; }
  .meta-item { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .meta-item.span-2 { grid-column: span 2; }
  .meta-label { color: var(--qf-text-3); font-size: var(--qf-fs-xs); line-height: 20px; }
  .meta-val { overflow-wrap: anywhere; color: var(--qf-text-1); font-size: var(--qf-fs-sm); line-height: 20px; }
  .meta-val.bold { font-weight: 600; }
  .p-sec { padding: var(--qf-sp-4) 20px; border-radius: var(--qf-r-block); background: var(--qf-bg-card); }
  .sec-hd { display: flex; align-items: center; gap: var(--qf-sp-2); margin-bottom: var(--qf-sp-3); }
  .sec-title { color: var(--qf-text-1); font-size: var(--qf-fs-md); font-weight: 600; }
  .params-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--qf-sp-3); }
  .param-item { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: var(--qf-sp-2) var(--qf-sp-3); border-radius: var(--qf-r-ctrl); background: var(--qf-bg-th); }
  .param-k { color: var(--qf-text-3); font-size: var(--qf-fs-xs); }
  .param-v { overflow-wrap: anywhere; color: var(--qf-text-1); font-size: var(--qf-fs-sm); }
  .sku-img { width: 32px; height: 32px; border-radius: var(--qf-r-tag); }
  .muted-s { color: var(--qf-text-3); font-size: var(--qf-fs-sm); }
  .batch { max-height: 200px; margin-top: var(--qf-sp-3); overflow: auto; font-size: var(--qf-fs-sm); }
  .ok { color: var(--qf-success); }
  .err { color: var(--qf-danger); }
  @media (max-width: 1100px) {
    .sku-panel { margin-right: 12px; margin-left: 48px; }
  }
  @media (max-width: 768px) {
    .page :deep(.el-card__body) { padding: 12px; }
    .bar { margin: 0 -12px 12px; padding: 12px; }
    .drawer-hd { height: 56px; padding: 0 14px; }
    .drawer-hd-left { gap: 8px; }
    .drawer-hd-ops { gap: 6px; }
    .drawer-title { font-size: var(--qf-fs-md); }
    .drawer-bd { padding: 16px 14px 24px; }
    .p-hero { flex-direction: column; gap: 16px; }
    .p-gallery { flex-direction: row; align-items: flex-start; width: 100%; }
    .main-img { width: 120px; height: 120px; flex: none; }
    .p-meta-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .params-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .meta-item.span-2 { grid-column: span 2; }
  }
</style>
<style scoped src="./sku-panel.css"></style>
