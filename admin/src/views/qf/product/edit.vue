<!--
  页面：新增 / 编辑商品（功能点 51 增改、54 双价格、55 每箱数量；用户 2026-12-04 要求从弹窗改成独立页面，一页从上到下填完，不用切标签）
  路由：/product/edit（新增）、/product/edit/:id（编辑）
  区块顺序（用户 2026-12-04 定）：基础信息 → 规格（至少一项）→ 品类参数 → 图片视频 → 发货；右侧 APP 实时预览
-->
<template>
  <div class="page qf-page edit-page">
    <!-- 新增商品三步向导（12-07 照 Gemini 稿）：选择品类 → 填写详情 → 发布完成；编辑已有商品不显示步骤条 -->
    <WizardSteps v-if="!missing && (done || !form.id)" :current="done ? 3 : picking ? 1 : 2" />
    <ElEmpty v-if="missing" description="商品不存在或已删除"><ElButton @click="router.push('/product/list')">返回商品列表</ElButton></ElEmpty>
    <PublishDone v-else-if="done" :info="done" @again="again" />
    <!-- 第一步：先选品类（照阿里巴巴国际站 / 1688：先选类目，再按类目出属性字段） -->
    <CategoryPick v-else-if="picking" :initial="lastCat" @pick="pickCat" />

    <!-- 第二步：左边表单从上到下，右边手机实时预览 -->
    <div v-else class="cols">
    <div class="main">
    <div class="nav">
      <a v-if="!form.id" class="back" @click="repick">‹ 重选品类</a>
      <span class="nav-t">{{ form.id ? `编辑商品 · ${form.code}` : `新增商品 · ${form.category}` }}</span>
      <a v-for="s in SECS" :key="s.k" @click="goSec(s.k)">{{ s.t }}</a>
    </div>
      <!-- label 宽 100：最长的「售卖国家/地区」6 字 × 14px 放一行（88 时折成两行，12-08 截图发现） -->
      <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
        <!-- ① 基础信息：名称第一（最长），货号短放第二；品类进页面前选好，这里只读 -->
        <ElCard id="sec-base" shadow="never" class="sec">
          <template #header><span class="sec-t">基础信息</span></template>
          <ElRow :gutter="16">
            <ElCol :span="24"><ElFormItem label="商品名称" prop="name">
              <ElInput v-model="form.name" maxlength="120" show-word-limit placeholder="如：摩托车整流器适用 Honda SH125 2005-2012" />
            </ElFormItem></ElCol>
            <ElCol :span="12"><ElFormItem label="货号" prop="code"><ElInput v-model="form.code" placeholder="如：QF-RE-005" /></ElFormItem></ElCol>
            <ElCol :span="12"><ElFormItem label="品类"><ElInput :model-value="form.category" disabled /></ElFormItem></ElCol>
            <!-- 商品 ID：系统生成，保存成功后才有，不能改；只在后台显示 -->
            <ElCol :span="12"><ElFormItem label="商品 ID"><ElInput :model-value="form.gid || ''" disabled placeholder="保存后自动生成" /></ElFormItem></ElCol>
            <ElCol :span="12"><ElFormItem label="品牌"><ElInput v-model="form.brand" /></ElFormItem></ElCol>
            <ElCol :span="12"><ElFormItem label="型号"><ElInput v-model="form.model" placeholder="选填，如：31600-KTF-641" /></ElFormItem></ElCol>
            <ElCol :span="24"><ElFormItem label="适配车型">
              <ElSelect v-model="form.models" multiple filterable allow-create default-first-option :reserve-keyword="false" placeholder="输入车型后回车添加，如 CG125；通用件填「通用」" style="width: 100%">
                <ElOption v-for="m in allModels" :key="m" :label="m" :value="m" />
              </ElSelect>
            </ElFormItem></ElCol>
            <ElCol :span="24"><ElFormItem label="售卖国家/地区"><ElSelect v-model="form.countries" multiple placeholder="在「国家/地区」页设为可售卖的国家" style="width: 100%"><ElOption v-for="c in qf.s.countries || COUNTRIES" :key="c" :label="c" :value="c" /></ElSelect></ElFormItem></ElCol>
            <ElCol :span="12"><ElFormItem label="每箱数量" prop="boxQty">
              <!-- 输入框和单位放一行（原来输入框 width 100% 把「个 / 箱」挤到下一行） -->
              <div class="with-unit"><ElInputNumber v-model="form.boxQty" :min="1" :controls="false" class="num-in" /><span class="unit">个 / 箱</span></div>
            </ElFormItem></ElCol>
            <ElCol :span="12"><ElFormItem label="默认包装">
              <ElSelect v-model="form.pack.type" filterable allow-create default-first-option style="width: 100%">
                <ElOption v-for="t in PACK_TYPES" :key="t" :label="t" :value="t" />
              </ElSelect>
            </ElFormItem></ElCol>
            <ElCol :span="12"><ElFormItem label="定制加工">
              <ElRadioGroup v-model="form.customizable"><ElRadio :value="true">支持</ElRadio><ElRadio :value="false">不支持</ElRadio></ElRadioGroup>
              <Tip text="支持 = 客户可以要求打印商标、定制包装盒、套袋；不支持时 APP 不显示这些选项" />
            </ElFormItem></ElCol>
            <ElCol :span="12"><ElFormItem label="包装图片">
              <div v-if="form.pack.img" class="sku-img"><ElImage :src="form.pack.img" fit="cover" :preview-src-list="[form.pack.img]" preview-teleported /><span class="x" @click="form.pack.img = ''">×</span></div>
              <ElUpload v-else :auto-upload="false" :show-file-list="false" accept="image/*" :on-change="(f) => readImg(f.raw).then((u) => (form.pack.img = u))"><div class="sku-add">+</div></ElUpload>
              <Tip text="选填：默认包装的样子，APP 详情页展示给客户看" />
            </ElFormItem></ElCol>
            <!-- 可见范围（甲方清单：全部客户 / 指定客户分组 / 指定单个客户）：分组和客户满足一个就能看到 -->
            <ElCol :span="24"><ElFormItem label="可见范围">
              <ElRadioGroup v-model="form.visibility.mode">
                <ElRadio value="all">全部客户</ElRadio>
                <ElRadio value="limit">指定分组 / 客户</ElRadio>
              </ElRadioGroup>
              <Tip text="新品保密、区域专供、大客户专供用这个。指定后只有这些客户在 APP 里能看到、搜到；下架时所有客户都看不到" />
            </ElFormItem></ElCol>
            <template v-if="form.visibility.mode === `limit`">
              <ElCol :span="12"><ElFormItem label="客户分组">
                <ElSelect v-model="form.visibility.groups" multiple placeholder="选分组，组里的客户都能看到" style="width: 100%">
                  <ElOption v-for="g in qf.s.customerGroups || []" :key="g.id" :label="g.name" :value="g.id" />
                </ElSelect>
                <a class="link side-link" @click="router.push(`/customer`)">管理</a>
              </ElFormItem></ElCol>
              <ElCol :span="12"><ElFormItem label="指定客户">
                <ElSelect v-model="form.visibility.customers" multiple filterable placeholder="搜公司名，单独加客户" style="width: 100%">
                  <ElOption v-for="c in approvedCustomers" :key="c.id" :label="`${c.company}（${c.country}）`" :value="c.id" />
                </ElSelect>
              </ElFormItem></ElCol>
              <ElCol :span="24"><div class="vis-sum">
                当前能看到这个商品的客户：<b>{{ visibleCnt }}</b> / {{ approvedCustomers.length }} 个已审核客户
                <span v-if="!visibleCnt" class="warn-t">（还没选分组或客户，现在谁都看不到）</span>
              </div></ElCol>
            </template>
          </ElRow>
        </ElCard>

        <!-- ② 规格：至少一项；每个规格单独定价、图片、件重尺、库存 -->
        <ElCard id="sec-sku" shadow="never" class="sec">
          <template #header>
            <div class="sec-h"><span class="sec-t">规格（{{ form.skus.length }}）<em class="req">至少一项</em></span>
              <span v-if="form.id" class="muted">库存在「库存管理」里入库 / 盘点调整，这里只看 <a class="link" @click="router.push(`/stock`)">去库存管理 →</a></span>
              <span v-else class="muted">新增时可填初始库存，保存后自动记一条入库</span></div>
          </template>
          <!-- 规格改成每个规格一张卡片、两行排（12-07 照 Gemini 稿）：原来一行 10 列约 1180px，1440 屏左栏放不下要横向滚动 -->
          <div class="sku-head">
            <span>图片</span><span>规格名</span><span>SKU ID</span><span>规格编码</span>
            <span class="r">普通价 ¥</span><span class="r">VIP 价 ¥</span><span />
          </div>
          <div v-for="(row, i) in form.skus" :key="row.id" class="sku-card">
            <div class="sku-r1">
              <div v-if="row.img" class="sku-img"><ElImage :src="row.img" fit="cover" :preview-src-list="[row.img]" preview-teleported /><span class="x" @click="row.img = ''">×</span></div>
              <ElUpload v-else :auto-upload="false" :show-file-list="false" accept="image/*" :on-change="(f) => readImg(f.raw).then((u) => (row.img = u))"><div class="sku-add">+</div></ElUpload>
              <ElInput v-model="row.name" placeholder="如：5 针直流" />
              <!-- SKU ID：系统生成（商品 ID + 规格序号），保存后才有 -->
              <span class="sku-id" :class="{ muted: !row.sid }">{{ row.sid || '保存后生成' }}</span>
              <ElInput v-model="row.code" :placeholder="`${form.code || '货号'}-${row.id}`" />
              <ElInputNumber v-model="row.priceNormal" class="num-in" :min="0" :precision="2" :controls="false" />
              <ElInputNumber v-model="row.priceVip" class="num-in vip-in" :min="0" :precision="2" :controls="false" />
              <ElButton link type="danger" @click="removeSku(i)">删除</ElButton>
            </div>
            <div class="sku-r2">
              <span class="lbl">长×宽×高 cm / 重 g</span>
              <div class="size">
                <ElInputNumber v-for="k in 4" :key="k" v-model="sz[row.id][k - 1]" :min="0" :controls="false" :placeholder="['长', '宽', '高', '克'][k - 1]" />
              </div>
              <span class="lbl push">{{ form.id ? '可用 / 实际' : '初始库存' }}</span>
              <span v-if="form.id" class="stock-ro">{{ row.stock - (row.locked || 0) }} / {{ row.stock }}</span>
              <ElInputNumber v-else v-model="row.stock" class="num-in" :min="0" :controls="false" />
              <span class="lbl">库存预警 <Tip text="可用库存低于这个数，库存管理里标红并提醒" /></span>
              <ElInputNumber v-model="row.warn" class="num-in" :min="0" :controls="false" />
            </div>
          </div>
          <ElButton class="add-sku" @click="addSku">+ 添加规格</ElButton>
        </ElCard>

        <!-- ③ 品类参数：字段来自「分类维护」里配的品类字段，按品类不同 -->
        <ElCard :id="`sec-params`" shadow="never" class="sec">
          <template #header>
            <div class="sec-h"><span class="sec-t">{{ SECS.find((x) => x.k === 'params').t }}</span>
              <a v-if="form.category" class="link" @click="goFields">配置「{{ form.category }}」的字段 →</a></div>
          </template>
        <ElRow :gutter="12">
          <ElCol v-if="!form.category" :span="24"><div class="muted">先在上面「基本信息」里选品类</div></ElCol>
          <ElCol v-else-if="!fields.length" :span="24"><div class="muted">这个品类还没有参数字段，点右上角链接去添加</div></ElCol>
          <ElCol v-for="f in fields" :key="f.name" :span="12">
            <ElFormItem :label="f.name" :required="f.required">
              <ElSelect v-if="f.type === 'select'" v-model="pv[f.name]" clearable style="width: 100%"><ElOption v-for="o in f.options" :key="o" :label="o" :value="o" /></ElSelect>
              <ElInput v-else v-model="pv[f.name]" :inputmode="f.type === 'number' ? 'decimal' : undefined"><template v-if="f.unit" #append>{{ f.unit }}</template></ElInput>
            </ElFormItem>
          </ElCol>
        </ElRow>
        </ElCard>

        <!-- 图片视频：主图（轮播，第 1 张做列表封面）、主图视频（轮播第一屏，可选）、详情图（详情页最下面的长图） -->
        <ElCard :id="`sec-media`" shadow="never" class="sec">
          <template #header><span class="sec-t">{{ SECS.find((x) => x.k === 'media').t }}</span></template>
          <ElFormItem label="主图">
            <div class="tip-line">可上传多张（最多 {{ MAX_IMG }} 张，可一次选多张）。第 1 张是列表封面，用「设为首图」调整；建议 800×800 以上正方形、白底，单张不超过 3MB</div>
            <div class="imgs">
              <div v-for="(u, k) in form.images" :key="u + k" class="img-box">
                <ElImage :src="u" :preview-src-list="form.images" :initial-index="k" preview-teleported fit="cover" class="img" />
                <div class="img-ops">
                  <span v-if="k" @click="toFirst(form.images, k)">设为首图</span><span v-else class="first">首图</span>
                  <span class="del" @click="form.images.splice(k, 1)">删除</span>
                </div>
              </div>
              <ElUpload v-if="form.images.length < MAX_IMG" :auto-upload="false" :show-file-list="false" accept="image/*" multiple :on-change="(f) => pushImg(form.images, f, MAX_IMG)"><div class="add"><ElIcon><Plus /></ElIcon></div></ElUpload>
            </div>
          </ElFormItem>
          <ElFormItem label="主图视频">
            <div class="tip-line">可选。APP 主图轮播第一屏播放；封面不传就用第 1 张主图。演示版限 5MB 以内</div>
            <div class="imgs">
              <div v-if="form.video?.src" class="img-box">
                <video :src="form.video.src" :poster="form.video.poster || form.images[0]" class="img" controls />
                <div class="img-ops"><span class="del" @click="form.video = null">删除视频</span></div>
              </div>
              <ElUpload v-else :auto-upload="false" :show-file-list="false" accept="video/*" :on-change="onVideo"><div class="add">+ 视频</div></ElUpload>
              <template v-if="form.video?.src">
                <div v-if="form.video.poster" class="img-box">
                  <ElImage :src="form.video.poster" fit="cover" class="img" />
                  <div class="img-ops"><span class="first">封面</span><span class="del" @click="form.video.poster = ''">删除</span></div>
                </div>
                <ElUpload v-else :auto-upload="false" :show-file-list="false" accept="image/*" :on-change="onPoster"><div class="add">+ 封面</div></ElUpload>
              </template>
            </div>
          </ElFormItem>
          <ElFormItem label="详情图">
            <div class="tip-line">可上传多张，APP 详情页最下面「商品详情」从上到下依次显示；不传就先用主图代替。单张不超过 3MB</div>
            <div class="imgs">
              <div v-for="(u, k) in form.detailImages" :key="u + k" class="img-box">
                <ElImage :src="u" :preview-src-list="form.detailImages" :initial-index="k" preview-teleported fit="cover" class="img" />
                <div class="img-ops">
                  <span v-if="k" @click="toFirst(form.detailImages, k, true)">上移</span><span v-else class="first">第 1 张</span>
                  <span class="del" @click="form.detailImages.splice(k, 1)">删除</span>
                </div>
              </div>
              <ElUpload :auto-upload="false" :show-file-list="false" accept="image/*" multiple :on-change="(f) => pushImg(form.detailImages, f)"><div class="add"><ElIcon><Plus /></ElIcon></div></ElUpload>
            </div>
          </ElFormItem>
        </ElCard>

        <!-- ⑤ 发货：运费模板（各国运费在「运费模板」里配）、现货出货天数 -->
        <ElCard id="sec-ship" shadow="never" class="sec">
          <template #header><span class="sec-t">发货</span></template>
          <ElRow :gutter="16">
            <ElCol :span="12"><ElFormItem label="运费模板" required>
              <!-- 运费模板必填（12-05 用户定）：不选会导致客户下单运费为 0 -->
              <ElSelect v-model="form.shipTpl" placeholder="请选择运费模板" style="width: 100%">
                <ElOption v-for="t in qf.s.shipTemplates || []" :key="t.id" :label="`${t.name}（${t.from} 发货）`" :value="t.id" />
              </ElSelect>
              <a class="link side-link" @click="router.push(`/product/ship`)">管理</a>
            </ElFormItem></ElCol>
            <ElCol :span="12"><ElFormItem label="现货出货">
              <ElInputNumber v-model="form.leadDays.stock" :min="0" :controls="false" class="num-in" style="width: 120px" /><span class="unit">天内</span>
              <Tip text="APP 显示「现货 N 天内出货」；定制订单的交期由业务员审核时和客户确认" />
            </ElFormItem></ElCol>
          </ElRow>
        </ElCard>
      </ElForm>
    </div>
    <!-- 右侧手机实时预览（拆到 PreviewPanel.vue） -->
    <PreviewPanel :form="form" :pv="pv" :sz="sz" :fields="fields" />
    </div>
    <div v-if="!missing && !picking && !done" class="foot">
      <ElButton @click="router.push('/product/list')">取消</ElButton>
      <ElButton v-if="form.id" @click="router.push(`/product/edit`)">再新增一个</ElButton>
      <!-- 草稿：没填完也能存（只要名称、货号），不上架；已发布的商品不能退回草稿，只能上 / 下架（参照淘宝卖家后台：出售中 / 仓库中 / 草稿箱） -->
      <ElButton v-if="!form.id || form.draft" @click="save(`draft`)">存草稿</ElButton>
      <ElButton v-if="!form.id || form.draft" @click="save(`off`)">发布（先不上架）</ElButton>
      <ElButton v-if="!form.id || form.draft" type="primary" @click="save(`on`)">发布并上架</ElButton>
      <ElButton v-else type="primary" @click="save(`keep`)">保存</ElButton>
    </div>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { ref, reactive, computed, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import { useQfStore, COUNTRIES } from '@/store/modules/qfDemo'
  import { templateOf } from '../../../../../shared/qfTemplate.js'
  import { PACK_TYPES } from '../../../../../shared/qfStock.js'
  import { canSee } from '../../../../../shared/qfVisible.js'
  import Tip from './Tip.vue'
  import WizardSteps from './WizardSteps.vue'
  import CategoryPick from './CategoryPick.vue'
  import PublishDone from './PublishDone.vue'
  import PreviewPanel from './PreviewPanel.vue'

  defineOptions({ name: 'QfProductEdit' })
  const qf = useQfStore()
  const route = useRoute()
  const router = useRouter()
  // 去分类维护配字段（12-07 品类字段配置并进分类维护）：新窗口打开，正在填的商品不会丢；那边保存后，这边约 1.5 秒内同步出新字段
  const goFields = () => {
    const href = router.resolve({ path: '/product/category', query: { cat: form.category } }).href
    window.open(href, '_blank')
  }
  // 主图张数上限，照阿里巴巴国际站（最多 6 张）
  const MAX_IMG = 6

  const SECS = [
    { k: 'base', t: '基础信息' }, { k: 'sku', t: '规格' }, { k: 'params', t: '品类参数' },
    { k: 'media', t: '图片视频' }, { k: 'ship', t: '发货' }
  ]
  /** 滚动到某个区块（保存时校验不过也跳过去） */
  const goSec = (k) => document.getElementById(`sec-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  // ---------- 新增 / 编辑 ----------
  const formRef = ref()
  const empty = {
    id: null, name: '', code: '', brand: '奇峰 QIFENG', model: '', models: [], category: '', countries: [], boxQty: 100,
    pack: { type: '中性白盒', img: '' }, customizable: true, onShelf: true, params: [],
    images: [], detailImages: [], video: null, skus: [], shipTpl: null, leadDays: { stock: 0 },
    visibility: { mode: 'all', groups: [], customers: [] }
  }
  const form = reactive({ ...empty })
  // 件重尺编辑用：{ 规格 id: [长, 宽, 高, 重量] }，无规格商品用空串键；保存时写回 form.sizes（APP 包装信息表读它）
  const sz = reactive({})
  const blankSize = () => [null, null, null, null]
  // ---------- 可见范围 ----------
  const approvedCustomers = computed(() => qf.s.customers.filter((c) => c.status === 'approved'))
  // 按当前表单（没保存的也算）算有几个已审核客户能看到
  const visibleCnt = computed(() => approvedCustomers.value.filter((c) => canSee(form, c)).length)
  // ---------- 品类参数：按模板出表单，pv 是 { 字段名: 值 }，保存时写回 params ----------
  const fields = computed(() => templateOf(qf.s, form.category) || [])
  // 其他商品已经用过的车型，做成下拉候选，减少同一车型写法不一致（如 CG125 / CG 125）
  const allModels = computed(() => [...new Set(qf.s.products.flatMap((p) => p.models || []))].sort())
  const pv = reactive({})
  // ---------- 规格 ----------
  const addSku = () => {
    // 规格 id 不复用：订单、订单库用 skuId 认规格，删掉的 id 再给新规格会串（skuSeq 在载入时按已有规格初始化）
    const n = (form.skuSeq || 0) + 1
    form.skuSeq = n
    // 新规格的价格、预警值照抄上一个规格（同款商品通常差不多），没有就从 0 开始
    const last = form.skus[form.skus.length - 1]
    form.skus.push({ id: `s${n}`, name: '', code: '', img: '', priceNormal: last?.priceNormal || 0, priceVip: last?.priceVip || 0, stock: 0, locked: 0, warn: last?.warn ?? 100 })
    // 件重尺也照抄上一个规格
    sz[`s${n}`] = last && sz[last.id] ? [...sz[last.id]] : blankSize()
  }
  const removeSku = (i) => {
    const s = form.skus[i]
    if (form.skus.length === 1) return ElMessage.warning('规格至少要有一项')
    // 已保存的商品：有库存的规格不能删（新增时填的初始库存还没入库，可以删）
    if (form.id && (s.stock > 0 || s.locked > 0)) return ElMessage.warning(`「${s.name || s.id}」还有库存 ${s.stock}（锁定 ${s.locked || 0}），先在库存管理里处理完再删`)
    // 客户订单库里还放着这个规格时不让删，否则那一行会变成没有规格、按商品价算
    const inLib = form.id && Object.values(qf.s.lib || {}).some((arr) => arr.some((x) => x.pid === form.id && x.skuId === s.id))
    if (inLib) return ElMessage.warning(`有客户的订单库里放着「${s.name}」，不能删；不想卖可以把整个商品下架`)
    form.skus.splice(i, 1)
  }
  const rules = {
    code: [{ required: true, message: '请输入货号' }],
    name: [{ required: true, message: '请输入名称' }],
    category: [{ required: true, message: '请选择品类' }],
  }
  const load = (row) => {
    // 先清掉上一个商品的残留字段（如点火器的 type / sizes），避免保存时串到别的商品
    Object.keys(form).forEach((k) => delete form[k])
    Object.assign(form, JSON.parse(JSON.stringify(row || empty)))
    // 旧商品可能缺这些字段，补上默认值，表单才能双向绑定
    form.skus = form.skus || []
    // 规格至少一项：新增商品默认带一条空规格
    if (!form.skus.length) form.skus.push({ id: 's1', name: '', code: '', img: '', priceNormal: 0, priceVip: 0, stock: 0, locked: 0, warn: 100 })
    form.skus.forEach((s) => (s.warn = s.warn ?? 100))
    form.models = form.models || []
    form.images = form.images || []
    form.detailImages = form.detailImages || []
    form.video = form.video || null
    form.pack = { type: '中性白盒', img: '', ...(form.pack || {}) }
    // 旧商品没有可见范围：按全部客户
    form.visibility = { mode: 'all', groups: [], customers: [], ...(form.visibility || {}) }
    // 旧数据没有 customizable：按支持处理
    form.customizable = form.customizable !== false
    form.shipTpl = form.shipTpl || null
    delete form.ship
    form.leadDays = { stock: 0, ...(form.leadDays || {}) }
    form.skuSeq = form.skus.reduce((m, s) => Math.max(m, Number(String(s.id).replace(/\D/g, '')) || 0), form.skuSeq || 0)
    Object.keys(pv).forEach((k) => delete pv[k])
    ;(form.params || []).forEach(([k, v]) => (pv[k] = v))
    Object.keys(sz).forEach((k) => delete sz[k])
    ;['', ...form.skus.map((s) => s.id)].forEach((id) => (sz[id] = form.sizes?.[id] ? [...form.sizes[id]] : blankSize()))
  }
  const readImg = (file) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file) })
  /**
   * 加图片：单张超过 3MB 提示压缩；max 是张数上限（主图 6 张，详情图不限）
   * @param arr 图片数组
   * @param f ElUpload 文件对象
   * @param max 张数上限
   */
  const pushImg = async (arr, f, max = Infinity) => {
    if (f.raw.size > 3 * 1024 * 1024) return ElMessage.warning(`${f.name} 超过 3MB，请压缩后再传`)
    if (arr.length >= max) return ElMessage.warning(`主图最多 ${max} 张，多出来的可以放进详情图`)
    arr.push(await readImg(f.raw))
  }
  /**
   * 调整图片顺序：up 为 true 时和上一张互换（详情图），否则移到第 1 张（主图首图）
   * @param arr 图片数组
   * @param k 下标
   * @param up 是否只上移一位
   */
  const toFirst = (arr, k, up = false) => {
    const [u] = arr.splice(k, 1)
    arr.splice(up ? k - 1 : 0, 0, u)
  }
  // 演示版视频转成 base64 存进 db.json；两端每次改动都要整包同步 products，视频大了两边都会卡，限制 5MB
  const onVideo = async (f) => {
    if (f.raw.size > 5 * 1024 * 1024) return ElMessage.warning('视频超过 5MB，演示版请先压缩；正式版会传到文件服务器，没有这个限制')
    form.video = { src: await readImg(f.raw), poster: '' }
  }
  const onPoster = async (f) => (form.video.poster = await readImg(f.raw))
  // mode：draft 存草稿（只校验名称、货号，不上架）；on 发布并上架；off 发布但先下架；keep 已发布商品保存（上下架不变）
  const save = async (mode) => {
    // 草稿只要名称、货号；其余（品类参数必填、规格名、件重尺、可见范围 0 人、运费模板）发布时才查
    const strict = mode !== 'draft'
    // 运费模板必填：发布、保存已发布商品时都要选；模板被删了也算没选
    const tplOk = (qf.s.shipTemplates || []).some((t) => t.id === form.shipTpl)
    if (strict && !tplOk) return goSec('ship'), ElMessage.error('请选择运费模板，不选客户下单时运费会是 0')
    try {
      await formRef.value.validate()
    } catch {
      goSec('base')
      return
    }
    const miss = fields.value.find((f) => f.required && !String(pv[f.name] ?? '').trim())
    if (strict && miss) return goSec('params'), ElMessage.error(`请填写品类参数「${miss.name}」`)
    const badNum = fields.value.find((f) => f.type === 'number' && String(pv[f.name] ?? '').trim() && !Number.isFinite(Number(pv[f.name])))
    if (strict && badNum) return goSec('params'), ElMessage.error(`「${badNum.name}」要填数字`)
    const sk = form.skus || []
    if (!sk.length) return goSec('sku'), ElMessage.error('规格至少要有一项')
    // 发布要至少一张主图（APP 列表封面）；草稿可以先不传
    if (strict && !form.images.length) return goSec('media'), ElMessage.error('发布前至少上传一张主图')
    if (strict && sk.some((s) => !String(s.name).trim())) return goSec('sku'), ElMessage.error('有规格没填规格名')
    const names = sk.map((s) => s.name.trim())
    const dup = names.find((n, i) => names.indexOf(n) !== i)
    if (strict && dup) return goSec('sku'), ElMessage.error(`规格「${dup}」重复了`)
    if (strict && sk.some((s) => s.priceVip > s.priceNormal)) return goSec('sku'), ElMessage.error('有规格的 VIP 价高于普通价')
    // 件重尺：有规格按规格 id 存，无规格存空串键；长宽高要么都填、要么都不填（APP 用长×宽×高算体积）
    const ids = sk.map((s) => s.id)
    const sizes = {}
    for (const id of ids) {
      const v = (sz[id] || []).map((x) => (x === null || x === undefined || x === '' ? null : Number(x)))
      if (v.every((x) => !x)) continue
      if (v.slice(0, 3).some((x) => !x)) {
        // 草稿：件重尺没填全也原样存下，下次进来还在；发布时才要求长宽高填全
        if (!strict) { sizes[id] = v; continue }
        goSec('sku')
        return ElMessage.error(`${sk.length ? `规格「${sk.find((s) => s.id === id).name}」的` : ''}件重尺要把长、宽、高都填上`)
      }
      sizes[id] = v[3] ? v : v.slice(0, 3)
    }
    // 选了「指定分组 / 客户」但一个都没选：现在谁都看不到，提醒一下（可以当作先藏起来，所以只提醒不拦）
    if (strict && form.visibility.mode === 'limit' && !visibleCnt.value) {
      const ok = await ElMessageBox.confirm('可见范围选了「指定分组 / 客户」但还没选，保存后所有客户都看不到这个商品。确定保存？', '提示', { type: 'warning' }).then(() => true).catch(() => false)
      if (!ok) return goSec('base')
    }
    const f = JSON.parse(JSON.stringify(form))
    // 空的可选字段不存，APP 按「没有」处理（不显示对应模块）
    if (Object.keys(sizes).length) f.sizes = sizes
    else delete f.sizes
    // 运费改用运费模板（shipTpl）；旧的商品级运费字段不再保存
    delete f.ship
    if (!f.shipTpl) delete f.shipTpl
    if (!f.leadDays.stock) delete f.leadDays
    if (!f.video?.src) delete f.video
    if (!f.detailImages.length) delete f.detailImages
    // 旧字段：规格摘要改由规格名自动拼（APP 列表显示用）；类型不再单独填，APP 显示品类名
    f.spec = f.skus.map((s) => s.name.trim()).join(' / ')
    delete f.type
    // 状态：draft 草稿（始终下架）；发布后 draft=false，on 上架、off 下架、keep 保持原来的上下架
    f.draft = mode === 'draft'
    f.onShelf = mode === 'on' ? true : mode === 'keep' ? !!form.onShelf : false
    // 全部客户时不存名单，数据干净；指定时去掉已经不存在的分组
    if (f.visibility.mode !== 'limit') f.visibility = { mode: 'all', groups: [], customers: [] }
    else f.visibility.groups = f.visibility.groups.filter((id) => (qf.s.customerGroups || []).some((g) => g.id === id))
    if (!f.pack.img) delete f.pack.img
    // 车型去掉首尾空格和重复
    f.models = [...new Set((f.models || []).map((m) => String(m).trim()).filter(Boolean))]
    // 模板字段按模板顺序写；模板里没有的旧字段原样留着（模板删字段不丢数据）
    const tplNames = fields.value.map((x) => x.name)
    f.params = [
      ...tplNames.map((k) => [k, String(pv[k] ?? '').trim()]),
      ...(form.params || []).filter(([k]) => !tplNames.includes(k))
    ]
    try {
      const isNew = !f.id
      const saved = qf.saveProduct(f)
      const msg = { draft: '草稿已保存，在商品列表「草稿」里能找到', on: '已发布并上架', off: '已发布，当前是下架状态', keep: '已保存' }[mode]
      // 新增：进第三步「发布完成」页（12-07 照 Gemini 向导稿）；编辑已有商品仍提示后回列表
      if (isNew) done.value = { mode, id: saved.id, gid: saved.gid, code: saved.code, name: saved.name }
      else { ElMessage.success(msg); router.push('/product/list') }
    } catch (e) { ElMessage.error(e.message) }
  }

  // ---------- 进入页面：按路由 id 载入商品；数据还没从共享接口拉到时等它拉到再载入 ----------
  const missing = ref(false)
  const init = () => {
    const id = route.params.id ? Number(route.params.id) : null
    // 新增时共享数据晚到（qf.loaded 刚变 true）：用户已选好品类在填，不重新载入，否则会被打回第一步
    if (!id && form.category) return
    const row = id ? qf.getProduct(id) : null
    missing.value = !!id && !row
    load(row)
  }
  // 换路由（编辑别的商品 / 再新增一个）时重新载入；数据从没拉到变成拉到时也载入一次。
  // 之后两端同步不会再触发，否则正在填的内容会被覆盖
  watch(() => route.params.id, init, { immediate: true })
  watch(() => qf.loaded, (v, old) => v && !old && init())

  // ---------- 先选品类：新增时 form.category 为空就先显示品类卡片 ----------
  const picking = computed(() => !missing.value && !form.id && !form.category)
  // 发布完成页数据：新增商品保存成功后才有值（第三步）
  const done = ref(null)
  // 重选品类时记住原品类，回到选品类页默认选中它
  const lastCat = ref('')
  const pickCat = (c) => {
    // 换了品类：已填的品类参数字段对不上，清掉（重选前已确认）；同一个品类原样保留
    if (c !== lastCat.value) Object.keys(pv).forEach((k) => delete pv[k])
    form.category = c
  }
  /** 表单里「‹ 重选品类」：已填品类参数时先确认，回到第一步 */
  const repick = async () => {
    const filled = Object.values(pv).some((v) => String(v ?? '').trim())
    if (filled) {
      const ok = await ElMessageBox.confirm('换品类后，已填的品类参数会清空（其他内容保留）。确定重选品类？', '重选品类', { type: 'warning', confirmButtonText: '重选品类', cancelButtonText: '取消' }).then(() => true, () => false)
      if (!ok) return
    }
    lastCat.value = form.category
    form.category = ''
  }
  /** 发布完成页「继续新增商品」：清空表单回第一步 */
  const again = () => {
    done.value = null
    lastCat.value = ''
    load(null)
  }
  // 右侧实时预览的逻辑在 PreviewPanel.vue
</script>

<!-- 页面样式全部在 edit-comfort.css；预览栏、选品类、发布完成各自在组件里 -->
<style scoped src="./edit-comfort.css"></style>