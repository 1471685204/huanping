<!--
  页面：单品包装与贴牌要求
  功能点 28 打印商标开关、29 上传商标图、31 定制包装盒开关、32 上传包装盒图、33 塑料袋开关+要求、34 文字备注
-->
<template>
  <div v-if="targets.length" class="page">
    <van-nav-bar :title="scope === 'all' ? '整批统一要求' : '定制加工与出货要求'" left-arrow fixed placeholder @click-left="router.back()" />
    <!-- 定制门槛已取消（2026-12-03 用户定）：不再提示、保存时也不卡数量 -->
    <!-- 改动范围：整批 = 本次勾选的所有商品；按产品 = 这个产品本次勾选的所有规格；单行 = 只改这个规格 -->
    <van-notice-bar v-if="scope === 'all'" left-icon="info-o" :text="`保存后，本次下单的 ${pids.length} 种商品、${targets.length} 个规格都按这里的要求，会覆盖之前单独填的内容`" wrapable :scrollable="false" />
    <van-card
      v-else
      :thumb="scope === 'product' ? p.images[0] : sku?.img || p.images[0]"
      :title="p.name"
      :desc="scope === 'product' ? `${p.code} · ${targets.map((t) => store.skuOf(p, t.skuId)?.name || p.spec).join(' / ')}` : `${p.code}${sku ? ' · ' + sku.name : ''} · ${p.spec}`"
      :num="targets.reduce((a, t) => a + t.qty, 0)"
      :price="scope === 'product' ? '' : store.toLocal(store.priceOf(p, item.skuId)).toFixed(2)"
      :currency="scope === 'product' ? '' : store.symbol"
    />

    <!-- 后台设了「不支持定制加工」的产品不显示贴牌、包装、套袋，只能填备注和出货时间 -->
    <van-notice-bar v-if="!canCustom" left-icon="info-o" text="该产品不支持定制加工（打印商标、定制包装盒、套袋），可以填写备注和出货时间" wrapable />
    <van-notice-bar v-else-if="noCustomCnt" left-icon="info-o" :text="`其中 ${noCustomCnt} 个规格所属产品不支持定制加工，贴牌、包装、套袋要求对它们不生效`" wrapable />
    <template v-if="canCustom">
    <van-cell-group inset title="贴牌">
      <van-cell title="打印商标" label="仓库按您上传的商标打印">
        <template #right-icon><van-switch v-model="form.logoOn" size="22" /></template>
      </van-cell>
      <div v-if="form.logoOn" class="up">
        <van-uploader v-model="logoFiles" :max-count="1" :after-read="(f) => (form.logoImg = f.content)" @delete="form.logoImg = ''" />
        <span class="hint">上传商标图片（JPG/PNG）</span>
      </div>
    </van-cell-group>

    <van-cell-group inset title="包装">
      <van-cell title="定制包装盒" label="按您提供的样式制作包装盒">
        <template #right-icon><van-switch v-model="form.boxOn" size="22" /></template>
      </van-cell>
      <div v-if="form.boxOn" class="up">
        <van-uploader v-model="boxFiles" :max-count="1" :after-read="(f) => (form.boxImg = f.content)" @delete="form.boxImg = ''" />
        <span class="hint">上传包装盒样式图片</span>
      </div>
      <van-cell title="套塑料袋">
        <template #right-icon><van-switch v-model="form.bagOn" size="22" /></template>
      </van-cell>
      <div v-if="form.bagOn && canCustom" class="chips">
        <span class="chips-lbl">袋子颜色</span>
        <span v-for="c in bagColors" :key="c" class="chip" :class="{ on: form.bagColor === c }" @click="pickBag(c)">{{ c }}</span>
      </div>
      <van-field v-if="form.bagOn" v-model="form.bagReq" label="袋子要求" placeholder="如：PE 透明袋，每个单独套袋" />
    </van-cell-group>
    </template>

    <van-cell-group inset title="其他">
      <van-field v-model="form.remark" type="textarea" rows="3" autosize maxlength="200" show-word-limit placeholder="其他要求，如：外包装贴唛头、混装要求等" />
      <van-cell title="出货时间" is-link :value="form.shipDate || '尽快出货'" @click="showDate = true" />
    </van-cell-group>

    <div class="btn"><van-button round block type="primary" @click="save">保存</van-button></div>
    <!-- 出货日期：最早为现货 / 定制所需天数之后 -->
    <van-popup v-model:show="showDate" position="bottom" round>
      <van-date-picker v-model="datePick" title="期望出货日期" :min-date="minDate" :max-date="maxDate" @confirm="onDate" @cancel="showDate = false" />
      <div class="asap" @click="form.shipDate = ''; showDate = false">不指定，尽快出货</div>
    </van-popup>
  </div>
  <!-- 订单库这一行已删除，或产品已下架 / 不在可见范围 -->
  <div v-else-if="store.loaded" class="page">
    <van-nav-bar title="定制加工与出货要求" left-arrow fixed placeholder @click-left="router.back()" />
    <van-empty description="该产品已下架或暂不可见" />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { showToast } from 'vant'
import { useDemoStore } from '@/stores/demoStore'

const router = useRouter()
const route = useRoute()
const store = useDemoStore()
// 改动范围（确认订单页传 scope）：
// all = 本次勾选的所有商品；product = 这个产品本次勾选的所有规格；不传 = 只改这一行（订单库页进来）
const scope = route.query.scope || ''
// 是否支持定制加工：后台产品上 customizable === false 才算不支持（旧数据没这个字段按支持处理）
const customOk = (prod) => prod?.customizable !== false
// 定制加工相关的字段；不支持定制的产品保存时清空这些
const CUSTOM_KEYS = ['logoOn', 'logoImg', 'boxOn', 'boxImg', 'bagOn', 'bagReq', 'bagColor']
const targets = computed(() => {
  if (scope === 'all') return store.checkedItems
  // 只认当前能看到的行（下架 / 不在可见范围的产品不能再编辑定制要求）
  const one = store.libVisible.find((i) => i.id === Number(route.params.id))
  if (!one) return []
  if (scope === 'product') {
    const same = store.checkedItems.filter((i) => i.pid === one.pid)
    return same.length ? same : [one]
  }
  return [one]
})
const item = computed(() => targets.value[0])
const p = computed(() => store.getProduct(item.value.pid))
const pids = computed(() => [...new Set(targets.value.map((t) => t.pid))])
// 整批 / 按产品：只要有一个产品支持定制就显示定制选项；全都不支持才隐藏
const canCustom = computed(() => pids.value.some((id) => customOk(store.getProduct(id))))
const noCustomCnt = computed(() => targets.value.filter((t) => !customOk(store.getProduct(t.pid))).length)
// 表单先拷一份，点「保存」才写回所有目标行；起始值取第一行
const FIELDS = ['logoOn', 'logoImg', 'boxOn', 'boxImg', 'bagOn', 'bagReq', 'bagColor', 'remark', 'shipDate']
const form = ref(Object.fromEntries(FIELDS.map((k) => [k, item.value?.[k] ?? (k.endsWith('On') ? false : '')])))
const logoFiles = ref(form.value.logoImg ? [{ url: form.value.logoImg }] : [])
const boxFiles = ref(form.value.boxImg ? [{ url: form.value.boxImg }] : [])
// 直接刷新本页时数据还没拉回来：等第一行出现后再填表单
const unwatch = watch(item, (v) => {
  if (!v) return
  FIELDS.forEach((k) => (form.value[k] = v[k] ?? (k.endsWith('On') ? false : '')))
  logoFiles.value = v.logoImg ? [{ url: v.logoImg }] : []
  boxFiles.value = v.boxImg ? [{ url: v.boxImg }] : []
  unwatch?.()
})
const sku = computed(() => store.skuOf(p.value, item.value?.skuId))
// 出货时间：最早 = 今天 + 现货天数；开了定制则 + 定制天数；整批取各产品里最长的
const showDate = ref(false)
const datePick = ref([])
const isCustom = computed(() => form.value.logoOn || form.value.boxOn || form.value.bagOn)
const lead = computed(() =>
  Math.max(...pids.value.map((id) => {
    const d = store.getProduct(id)?.leadDays
    return (isCustom.value ? d?.custom : d?.stock) || 3
  }))
)
const addDays = (n) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d
}
const minDate = computed(() => addDays(lead.value))
const maxDate = addDays(180)
const pad = (n) => String(n).padStart(2, '0')
watch(showDate, (open) => {
  if (!open) return
  const d = minDate.value
  datePick.value = (form.value.shipDate || `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`).split('-')
})
const onDate = ({ selectedValues }) => {
  form.value.shipDate = selectedValues.join('-')
  showDate.value = false
}
// 袋子颜色快捷选项：产品自己配了 custom.bagColors 就用它（多个产品取并集），没配的用通用三色
// （之前只有 2 个演示商品配了，其余商品和「整批统一要求」都不显示快捷选项）
const BAG_COLORS = ['透明', '白色', '黑色']
const bagColors = computed(() => {
  const all = pids.value.flatMap((id) => store.getProduct(id)?.custom?.bagColors || [])
  return all.length ? [...new Set(all)] : BAG_COLORS
})
// 选袋子颜色：同时写进「袋子要求」，后台和打印单直接显示这段文字
const pickBag = (c) => {
  form.value.bagColor = c
  form.value.bagReq = `${c}塑料袋，每个单独套袋`
}
const save = () => {
  const f = form.value
  if (f.logoOn && !f.logoImg) return showToast('请上传商标图片')
  if (f.boxOn && !f.boxImg) return showToast('请上传包装盒样式图片')
  // 整批 / 按产品 / 单行都有袋子颜色，保存时一起写入（整批会覆盖各行原来的颜色，页面顶部已提示）
  const keys = FIELDS
  targets.value.forEach((t) => {
    // 不支持定制加工的产品：贴牌、包装、套袋一律清空，只写备注和出货时间
    const ok = customOk(store.getProduct(t.pid))
    keys.forEach((k) => (t[k] = ok || !CUSTOM_KEYS.includes(k) ? f[k] : k.endsWith('On') ? false : ''))
  })
  showToast('已保存')
  router.back()
}
</script>

<style scoped>
.page { min-height: 100vh; background: var(--bg-page); padding-bottom: 30px; }
/* 顶部商品卡：v4 白卡片 12 圆角、左右留 12（之前贴在灰底上） */
.page :deep(.van-card) { margin: 12px 12px 0; padding: 12px 16px; border-radius: var(--radius-card); background: var(--bg-card); }
.page :deep(.van-card__title) { font-size: 15px; line-height: 22px; font-weight: 600; }
.up { display: flex; align-items: center; gap: 12px; padding: 8px 16px 4px; }
.hint { font-size: 13px; color: var(--text-tertiary); }
.btn { margin: 24px 16px; }
.chips { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 16px 12px; background: var(--bg-card); }
.chips-lbl { font-size: 13px; color: var(--text-tertiary); }
.chip { font-size: 13px; padding: 4px 12px; border-radius: var(--radius-pill); color: var(--text-secondary); }
.chip.on { border-color: var(--primary-color); color: var(--primary-color); background: var(--primary-light); }
</style>