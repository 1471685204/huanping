<!--
  页面：产品详情（功能点 19 多图/规格/车型/起订量、22 加入订单库）
  参考阿里巴巴 / 1688 商品详情的结构，没有颜色、参数等信息的产品，对应区块不显示
-->
<template>
  <div v-if="p" class="page">
    <van-nav-bar :title="preview ? '产品详情（预览）' : '产品详情'" :left-arrow="!preview" fixed placeholder @click-left="!preview && router.back()" />
    <!-- 1 视频 + 图片：第一页是视频，点了直接播放 -->
    <div class="media">
      <van-swipe ref="swipeRef" :autoplay="0" :loop="false" :show-indicators="false" @change="onSwipe">
        <van-swipe-item v-if="p.video">
          <video
            ref="videoRef"
            class="video"
            :src="p.video.src"
            :poster="p.video.poster || p.images?.[0]"
            playsinline
            webkit-playsinline
            preload="metadata"
            @click="togglePlay"
            @ended="playing = false"
            @pause="playing = false"
            @play="playing = true"
          />
          <div v-if="!playing" class="play" @click="togglePlay"><van-icon name="play" /></div>
        </van-swipe-item>
        <van-swipe-item v-for="(img, k) in p.images" :key="img + k">
          <img :src="img" class="img" @click="openPv(k)" />
        </van-swipe-item>
      </van-swipe>
      <!-- 底部：视频 / 图片 切换，右下角页码 -->
      <div v-if="p.video" class="tabs">
        <span :class="{ on: cur === 0 }" @click="goTo(0)">视频</span>
        <span :class="{ on: cur > 0 }" @click="goTo(1)">图片</span>
      </div>
      <div class="pager">{{ cur + 1 }}/{{ total }}</div>
    </div>
    <!-- 2 价格：按客户等级，统一用客户所在国家的币种显示；多个规格时显示价格区间 -->
    <div class="card head">
      <div class="price-row">
        <span class="price">{{ priceRange }}</span>
        <span class="lv">{{ store.levelText }}价</span>
      </div>
      <div class="moq">1 个起订</div>
      <div class="name">{{ p.name }}</div>
      <div class="meta">货号 {{ p.code }}<template v-if="p.spec"> · {{ p.spec }}</template></div>
    </div>

    <!-- 发货：按产品选用的运费模板 + 客户收货国家显示运费（后台「运费模板」里配）；该国不发货时红字提示 -->
    <div v-if="ship" class="card ship-card">
      <div class="ship-row">
        <span class="ship-lbl">发货</span>
        <div>
          <div class="ship-v">{{ ship.from }} 发货<template v-if="p.leadDays?.stock"> · 现货 {{ p.leadDays.stock }} 天内出货</template></div>
          <div class="ship-fee" :class="{ 'no-ship': ship.noShip }">{{ shipLabel }}</div>
          <div v-if="p.customizable === false" class="ship-fee no-custom">不支持定制加工</div>
        </div>
      </div>
    </div>
    <!-- 4 商品参数：每个字段一行（名 | 值） -->
    <div v-if="attrPairs.length" class="card">
      <div class="sec-title">商品参数</div>
      <table class="attr">
        <tr v-for="(r, i) in attrPairs" :key="i">
          <th>{{ r[0][0] }}</th><td>{{ r[0][1] }}</td>
        </tr>
      </table>
    </div>
    <!-- 5 包装信息：照 1688 商品件重尺，规格 | 长 | 宽 | 高 | 体积 | 重量，每个规格一行 -->
    <div v-if="sizeRows.length" class="card">
      <div class="sec-title">包装信息</div>
      <table class="pack">
        <tr><th class="l">规格</th><th>长(cm)</th><th>宽(cm)</th><th>高(cm)</th><th>体积(cm³)</th><th>重量(g)</th></tr>
        <tr v-for="r in sizeRows" :key="r[0]">
          <td class="l">{{ r[0] }}</td><td>{{ r[1] }}</td><td>{{ r[2] }}</td><td>{{ r[3] }}</td><td>{{ r[4] }}</td><td>{{ r[5] }}</td>
        </tr>
      </table>
    </div>
    <!-- 6 商品详情：照 1688，图文长图，从上到下依次显示（后台上传详情图） -->
    <div class="card detail">
      <div class="sec-title">商品详情</div>
      <img v-for="(src, i) in detailImgs" :key="i" :src="src" class="detail-img" />
      <div v-if="!detailImgs.length" class="detail-empty">暂无详情图</div>
    </div>
    <!-- 底部栏：左边进订单库，右边「加入订单库」→ 从底部弹出规格选择 -->
    <div v-if="!preview" class="bar">
      <!-- 7 订单库：随时可点，弹出订单库里已有的全部商品；关掉弹窗还在当前页，可继续加购 -->
      <div class="bar-icon" @click="preview ? showToast('预览模式，不打开订单库') : (showMine = true)">
        <!-- 角标 = 订单库总件数，和弹窗底部「共 N 个」一致（原来显示的是行数，加 7 个同规格只显示 1） -->
        <van-icon name="orders-o" size="22" :badge="libQty || ''" />
        <span>订单库</span>
      </div>
      <van-button round type="primary" class="bar-btn" @click="openSku">加入订单库</van-button>
    </div>
    <!-- 主图大图预览：黑底，图片按原比例显示（上传的是什么样就显示什么样）；底部显示图片名称 + 加入订单库 -->
    <van-popup v-model:show="pv.show" :overlay="false" position="bottom" class="pv" :style="{ height: '100%' }">
      <div class="pv-top">
        <van-icon name="cross" size="22" @click="pv.show = false" />
        <span>{{ pv.idx + 1 }} / {{ p.images.length }}</span>
      </div>
      <van-swipe class="pv-swipe" :initial-swipe="pv.idx" :loop="false" :show-indicators="false" @change="(i) => (pv.idx = i)">
        <van-swipe-item v-for="(img, k) in p.images" :key="'pv' + k" class="pv-item">
          <img :src="img" class="pv-img" />
        </van-swipe-item>
      </van-swipe>
      <div class="pv-bar">
        <div class="pv-name">{{ imgName(pv.idx) }}</div>
        <van-button v-if="!preview" round type="primary" class="pv-btn" @click="pv.show = false; openSku()">加入订单库</van-button>
      </div>
    </van-popup>
    <!-- 订单库弹窗：订单库里全部商品，每行（图、商品名、规格 · 单价 × 数量、金额），底部合计；可去订单库修改 -->
    <van-popup v-model:show="showMine" position="bottom" round closeable class="sheet">
      <div class="pop-title">订单库</div>
      <van-empty v-if="!libItems.length" image-size="80" description="订单库还是空的" />
      <div class="sh-list">
        <div v-for="i in libItems" :key="i.id" class="sku-row">
          <img :src="store.skuOf(prodOf(i), i.skuId)?.img || prodOf(i).images[0]" class="sku-img" />
          <div class="sku-info">
            <div class="sku-name">{{ prodOf(i).name }}</div>
            <div class="sku-sub"><span class="sku-stock"><template v-if="store.skuOf(prodOf(i), i.skuId)">{{ store.skuOf(prodOf(i), i.skuId).name }} · </template>{{ store.money(store.priceOf(prodOf(i), i.skuId)) }} × {{ i.qty }} 个</span></div>
          </div>
          <div class="sku-price">{{ store.money(store.lineAmount(i)) }}</div>
        </div>
      </div>
      <div v-if="libItems.length" class="sh-foot">
        <div class="sum"><div>共 {{ libQty }} 个</div><div>货款 <b class="red">{{ store.money(libAmt) }}</b></div></div>
        <van-button round type="primary" @click="router.push('/library')">去订单库</van-button>
      </div>
    </van-popup>
    <!-- 规格弹窗：照用户 4 屏交互图（宫格 / 列表切换、已选页、底部栏） -->
    <van-popup v-model:show="showSku" position="bottom" round class="sk" :style="{ height: showPicked ? '60%' : '78%' }">
      <!-- 收货地址 + 运费（不写预计送达：没有送达时间数据） -->
      <div v-show="!showPicked" class="sk-addr" @click="router.push('/address?select=1')">
        <van-icon name="location-o" class="sk-addr-ic" />
        <div class="sk-addr-main">
          <div v-if="addr" class="sk-addr-t">{{ addr.name }} {{ addr.country }} {{ addr.detail }}</div>
          <div v-else class="sk-addr-t">请添加收货地址</div>
          <div v-if="ship" class="sk-addr-s" :class="{ 'no-ship': ship.noShip }">{{ ship.noShip ? '暂不发往该国家' : `运费${store.localOnly(ship.minFee)}起` }}</div>
        </div>
        <van-icon name="arrow" class="sk-arrow" />
      </div>
      <!-- 图片 + 价格：左 客户等级价，右 普通价（VIP 才显示对比） -->
      <div v-show="!showPicked" class="sk-head">
        <img :src="headImg" class="sk-hd-img" />
        <div class="sk-pr">
          <div class="sk-pr-v red">{{ store.money(minPrice) }}<small v-if="multiPrice">起</small></div>
          <div class="sk-pr-l">{{ store.levelText }}价</div>
        </div>
        <div v-if="isVip" class="sk-pr">
          <div class="sk-pr-v">{{ store.money(minNormal) }}<small v-if="multiPrice">起</small></div>
          <div class="sk-pr-l">普通价</div>
        </div>
      </div>

      <div class="sk-body">
        <!-- ===== 已选页 ===== -->
        <template v-if="showPicked">
          <div class="pk-top">
            <span class="pk-clear" @click="clearAll"><van-icon name="delete-o" /> 清空</span>
            <span class="pk-title">已选{{ totalQty }}件商品</span>
            <van-icon name="cross" class="pk-x" @click="showPicked = false" />
          </div>
          <div v-for="s in picked" :key="s.id" class="pk-row">
            <img :src="s.img || p.images[0]" class="pk-img" />
            <div class="pk-info">
              <div class="pk-name">{{ s.name }}</div>
              <div class="pk-price">{{ store.levelText }}价 {{ store.money(store.priceOf(p, s.id)) }}/个</div>
              <div class="pk-sub"><template v-if="isVip">普通价 {{ store.money(s.priceNormal) }}/个，</template>未含运费</div>
            </div>
            <van-stepper :model-value="qtys[s.id]" @update:model-value="(v) => setQty(s, v)" :min="0" :max="maxOf(s)" integer input-width="32px" button-size="24px" class="sk-step" />
          </div>
          <div class="pk-sum"><span>商品总计</span><b>{{ store.money(goods) }}</b></div>
          <div class="pk-sum"><span>运费</span><b>{{ store.localOnly(fee) }}</b></div>
          <div class="pk-sum"><span>总计</span><b>{{ store.money(goods + fee) }}</b></div>
        </template>
        <!-- ===== 规格：宫格 / 列表 ===== -->
        <template v-else-if="p.skus?.length">
          <div class="sk-sec">
            <span>规格</span>
            <span class="sk-mode" @click="gridMode = !gridMode"><van-icon name="apps-o" /> {{ gridMode ? '列表' : '大图' }}</span>
          </div>
          <template v-if="gridMode">
            <div ref="gridRef" class="sk-grid-wrap" @scroll="onGridScroll">
              <div class="sk-grid" :style="{ gridTemplateColumns: `repeat(${gridCols}, 28%)` }">
                <div v-for="(s, k) in p.skus" :key="s.id" class="sk-cell" :class="{ on: focusId === s.id, out: maxOf(s) <= 0 }" @click="focusId = s.id">
                  <div class="sk-cell-img">
                    <img :src="s.img || p.images[0]" />
                    <van-icon name="expand-o" class="sk-zoom" @click.stop="zoom(k)" />
                  </div>
                  <div class="sk-cell-name">{{ s.name }}</div>
                </div>
              </div>
            </div>
            <div v-if="gridCols > 3" class="sk-track"><i :style="{ left: trackLeft + '%' }" /></div>
            <!-- 宫格下面：当前选中的规格，填数量 -->
            <div v-if="focusSku" class="sk-row on">
              <div class="sk-info">
                <div class="sk-name">{{ focusSku.name }}</div>
                <div class="sk-sub"><b>{{ store.money(store.priceOf(p, focusSku.id)) }}</b><span>{{ stockText(focusSku) }}</span></div>
              </div>
              <van-stepper :model-value="qtys[focusSku.id]" @update:model-value="(v) => setQty(focusSku, v)" :min="0" :max="maxOf(focusSku)" :disabled="maxOf(focusSku) <= 0" integer input-width="32px" button-size="24px" class="sk-step" />
            </div>
          </template>
          <template v-else>
            <div v-for="(s, k) in p.skus" :key="s.id" class="sk-row" :class="{ on: focusId === s.id, out: maxOf(s) <= 0 }" @click="focusId = s.id">
              <div class="sk-row-img">
                <img :src="s.img || p.images[0]" />
                <van-icon name="expand-o" class="sk-zoom" @click.stop="zoom(k)" />
              </div>
              <div class="sk-info">
                <div class="sk-name">{{ s.name }}</div>
                <div class="sk-sub"><b>{{ store.money(store.priceOf(p, s.id)) }}</b><span>{{ stockText(s) }}</span></div>
              </div>
              <van-stepper :model-value="qtys[s.id]" @update:model-value="(v) => setQty(s, v)" :min="0" :max="maxOf(s)" :disabled="maxOf(s) <= 0" integer input-width="32px" button-size="24px" class="sk-step" @click.stop />
            </div>
          </template>
        </template>
        <!-- 没有规格的产品：显示单价和库存，直接填数量 -->
        <div v-else class="sh-single">
          <div class="sk-info">
            <div class="sk-name">数量</div>
            <div class="sk-sub"><b>{{ store.money(store.priceOf(p)) }}</b><span>{{ store.available(p) > 0 ? `库存${store.available(p)}` : '暂时无货' }}</span></div>
          </div>
          <van-stepper v-model="qty" :step="1" :min="1" :max="Math.max(1, store.available(p))" :disabled="store.available(p) <= 0" integer />
        </div>
      </div>

      <!-- 底部栏：左「已选 + 金额 + 运费」，点开已选页；右「加入订单库」 -->
      <div class="sk-bar">
        <div class="sk-bar-l" @click="togglePicked">
          <div class="sk-bar-ic">
            <van-icon name="todo-list-o" size="20" :badge="totalQty || ''" />
            <span>已选</span>
          </div>
          <div>
            <div class="sk-bar-amt" :class="{ red: totalQty }">{{ store.money(goods) }}<span v-if="totalQty" class="sk-bar-dt">明细 <van-icon :name="showPicked ? 'arrow-down' : 'arrow-up'" /></span></div>
            <div v-if="ship && !ship.noShip" class="sk-bar-fee">{{ totalQty ? `另需运费${store.localOnly(fee)}` : `运费${store.localOnly(ship.minFee)}起` }}</div>
          </div>
        </div>
        <div class="sk-bar-btn" @click="add">加入订单库</div>
      </div>
    </van-popup>
  </div>
  <div v-else-if="!preview && store.loaded" class="page">
    <van-nav-bar title="产品详情" left-arrow fixed placeholder @click-left="router.back()" />
    <van-empty description="该产品已下架或暂不可见" />
  </div>
</template>
<script setup>
import { ref, reactive, computed, watch, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { showToast, showImagePreview } from 'vant'
import { useDemoStore } from '@/stores/demoStore'
import { paramRows } from '../../../../shared/qfTemplate.js'

const router = useRouter()
const route = useRoute()
const store = useDemoStore()
// preview：后台编辑页右侧实时预览（/preview），产品取 store.preview.product（id 0），不能真的加订单库
const props = defineProps({ preview: { type: Boolean, default: false } })
// 下架或不在可见范围内的产品按「不存在」处理（客户可能拿着旧链接、订单库旧条目进来）
const p = computed(() => {
  const x = store.getProduct(props.preview ? 0 : route.params.id)
  return store.canView(x) ? x : null
})

// ---------- 1 视频 + 图片 ----------
const videoRef = ref(null)
const swipeRef = ref(null)
const playing = ref(false)
const cur = ref(0)
const total = computed(() => (p.value?.video ? 1 : 0) + (p.value?.images.length || 0))
const togglePlay = () => {
  const v = videoRef.value
  if (!v) return
  v.paused ? v.play() : v.pause()
}
// 划走视频页时暂停
const onSwipe = (i) => {
  cur.value = i
  if (i !== 0) videoRef.value?.pause()
}
const goTo = (i) => swipeRef.value?.swipeTo(i)
onBeforeUnmount(() => videoRef.value?.pause())
// ---------- 3 规格：每个规格单独填数量（1688 做法），可一次选多个 ----------
const qtys = reactive({})
// 没有规格的产品：用底部的数量，默认 1 个（必须在下面的 immediate watch 之前声明，否则初始化时报错）
const qty = ref(1)
// 换产品时清空已填数量
watch(() => p.value?.id, () => {
  Object.keys(qtys).forEach((k) => delete qtys[k])
  ;(p.value?.skus || []).forEach((s) => (qtys[s.id] = 0))
  qty.value = 1
}, { immediate: true })
// 某规格最多能填：可用库存
const maxOf = (s) => store.available(p.value, s.id)
// 数量按个：暂定 1 个就能买（用户 2026-12-02 定），不卡起订量
const setQty = (s, v) => {
  qtys[s.id] = Math.max(0, Math.min(v, maxOf(s)))
}
// 已填数量的规格
const picked = computed(() => (p.value?.skus || []).filter((s) => qtys[s.id] > 0))
const totalQty = computed(() =>
  p.value?.skus?.length ? picked.value.reduce((a, s) => a + qtys[s.id], 0) : qty.value
)
// 货款 = 各规格 单价 × 数量 之和
const goods = computed(() => {
  if (!p.value?.skus?.length) return +(store.priceOf(p.value) * qty.value).toFixed(2)
  return +picked.value.reduce((a, s) => a + store.priceOf(p.value, s.id) * qtys[s.id], 0).toFixed(2)
})
// 运费按所有规格的总数量算
const fee = computed(() => store.shipFee(p.value, totalQty.value))
// 价格区间：最低 ~ 最高（同 1688）
const prices = computed(() => (p.value?.skus || []).map((s) => store.priceOf(p.value, s.id)))
const minPrice = computed(() => (prices.value.length ? Math.min(...prices.value) : store.priceOf(p.value)))
const priceRange = computed(() => {
  if (!prices.value.length) return store.money(minPrice.value)
  const max = Math.max(...prices.value)
  return max === minPrice.value ? store.money(max) : `${store.money(minPrice.value)} ~ ${store.money(max)}`
})
// 运费：按产品选用的运费模板，取客户收货国家那一条（没单独设置的国家用模板默认运费）
const ship = computed(() => store.shipRule(p.value))
// 发货行下面的小字：运费为仿真数据（实际运费由业务确认后报价），只显示客户所在国家的币种
const shipLabel = computed(() => {
  const s = ship.value
  if (!s) return ''
  const to = store.shipCountry ? `发往${store.shipCountry}` : ''
  if (s.noShip) return `暂不支持${to || '发往该国家'}`
  const per = store.localOnly(s.perPiece)
  const min = store.localOnly(s.minFee)
  return `${to}运费约 ${per}/个，${min} 起`
})
// ---------- 4 商品参数：字段照 1688 参考图，两两一行（名 | 值 | 名 | 值） ----------
const attrPairs = computed(() => {
  const x = p.value
  if (!x) return []
  // 顺序：类型、品牌、型号、货号、规格，再接品类参数（加工定制、可燃物质、适用场景、包装方式、材质）
  const rows = [
    ['类型', x.type || x.category], ['品牌', x.brand], ['型号', x.model], ['货号', x.code], ['规格', x.skus?.length ? x.skus.map((s) => s.name).join('、') : x.spec],
    // 适配车型是通用字段（product.models），所有品类都有；品类参数里不再单独放「适用车型」
    ['适配车型', (x.models || []).join('、')],
    // 定制加工也是通用字段（product.customizable），后台基本信息里选是 / 否
    ['定制加工', x.customizable === false ? '不支持' : '支持（贴牌、定制包装盒、套袋）'],
    // 默认包装：通用字段 product.pack（后台基础信息里选）；客户据此决定要不要定制包装盒 / 套袋
    ['默认包装', x.pack?.type || ''],
    ['每箱数量', x.boxQty ? `${x.boxQty} 个` : ''],
    // 品类参数按后台「参数模板」的字段顺序显示，模板删掉的字段不显示
    ...paramRows(store.state, x)
  ].filter((r) => r[1])
  const out = []
  for (let i = 0; i < rows.length; i++) out.push([rows[i]])
  return out
})
// ---------- 5 包装信息（件重尺）：每个有数据的规格一行（规格名 | 长 | 宽 | 高 | 体积 | 重量），体积 = 长×宽×高 ----------
const sizeRows = computed(() => {
  const x = p.value
  if (!x?.sizes) return []
  // 无规格商品：件重尺存在空串键上，显示一行，名称用规格摘要或型号
  if (!x.skus?.length) {
    if (!x.sizes['']) return []
    const [l, w, h, g] = x.sizes['']
    return [[x.spec || x.model || '—', l, w, h, Math.round(l * w * h * 10) / 10, g ?? '—']]
  }
  return x.skus
    .filter((s) => x.sizes[s.id])
    .map((s) => {
      const [l, w, h, g] = x.sizes[s.id]
      return [s.name, l, w, h, Math.round(l * w * h * 10) / 10, g ?? '—']
    })
})
// ---------- 6 商品详情：详情长图，没有单独上传就先用商品图 ----------
const detailImgs = computed(() => p.value?.detailImages || p.value?.images || [])
// ---------- 规格弹窗 ----------
const showSku = ref(false)
const openSku = () => {
  showPicked.value = false
  if (!focusId.value) focusId.value = p.value?.skus?.[0]?.id || null
  showSku.value = true
}
// 收货地址：确认订单页选过的优先，否则默认地址
const addr = computed(() => store.addrList.find((a) => a.id === store.state.pickAddr) || store.defaultAddr)
// 价格行：左边客户等级价；VIP 客户右边再显示普通价作对比（普通会员两个价一样，不重复显示）
// 预览模式按后台选的「普通 / VIP」显示；正常模式按登录客户的等级
const isVip = computed(() => (props.preview ? store.preview.level === 'vip' : store.user?.level === 'vip'))
const minNormal = computed(() => {
  const l = (p.value?.skus || []).map((s) => s.priceNormal)
  return l.length ? Math.min(...l) : p.value?.priceNormal
})
const multiPrice = computed(() => new Set(prices.value).size > 1)
// 宫格 / 列表 切换（照参考图：默认宫格，右上角「列表」；列表状态右上角「大图」）
const gridMode = ref(true)
const focusId = ref(null)
const focusSku = computed(() => p.value?.skus?.find((s) => s.id === focusId.value))
// 宫格两行、横向滑动，按行排（第一行放前一半）
const gridCols = computed(() => Math.max(3, Math.ceil((p.value?.skus?.length || 0) / 2)))
const gridRef = ref(null)
const trackLeft = ref(0)
const onGridScroll = () => {
  const el = gridRef.value
  if (!el) return
  const max = el.scrollWidth - el.clientWidth
  trackLeft.value = max > 0 ? (el.scrollLeft / max) * 60 : 0
}
const zoom = (k) => showImagePreview({ images: p.value.skus.map((s) => s.img || p.value.images[0]), startPosition: k })
const stockText = (s) => (maxOf(s) > 0 ? `库存${store.available(p.value, s.id)}` : '暂时无货')
// 已选页
const showPicked = ref(false)
const togglePicked = () => {
  if (!p.value?.skus?.length) return
  if (!showPicked.value && !totalQty.value) return showToast('还没有选择规格和数量')
  showPicked.value = !showPicked.value
}
const clearAll = () => {
  ;(p.value?.skus || []).forEach((s) => (qtys[s.id] = 0))
  showPicked.value = false
}
// 已选页里数量减到 0、没有已选规格了就回到规格页
watch(totalQty, (n) => { if (!n) showPicked.value = false })
// 弹窗左上角图片：第一个已选规格的图，没选就用主图
const headImg = computed(() => focusSku.value?.img || picked.value.find((s) => s.img)?.img || p.value?.images[0])
// 5/6 主图大图预览：黑底、原比例；底部显示当前图片名称（后台录入的图片名，没填就用商品名）
const pv = reactive({ show: false, idx: 0 })
const openPv = (k) => Object.assign(pv, { show: true, idx: k })
const imgName = (k) => p.value?.imageNames?.[k] || p.value?.name || ''
// 7 订单库弹窗：订单库里全部商品（跳过找不到商品的行）；底部图标数字 = 订单库行数，和底部 Tab 一致
const showMine = ref(false)
const prodOf = (i) => store.getProduct(i.pid)
const libItems = computed(() => store.libVisible.filter((i) => prodOf(i)))
const libQty = computed(() => libItems.value.reduce((a, i) => a + i.qty, 0))
const libAmt = computed(() => libItems.value.reduce((a, i) => a + store.lineAmount(i), 0))
// ---------- 加入订单库：这一步只选规格和数量；定制加工、备注、出货时间在「确认订单」页填 ----------
const add = () => {
  if (props.preview) return showToast('预览模式，不会加入订单库')
  if (!totalQty.value) return showToast('请先填写数量')
  // 无规格商品没货时步进器是禁用的，但 qty 仍是 1，这里拦住，不让加进订单库
  if (!p.value.skus?.length && store.available(p.value) <= 0) return showToast('暂时无货')
  if (!p.value.skus?.length) {
    store.addToLib(p.value.id, qty.value)
  } else {
    picked.value.forEach((s) => store.addToLib(p.value.id, qtys[s.id], { skuId: s.id }))
  }
  const n = p.value.skus?.length ? `${picked.value.length} 个规格，` : ''
  // 只提示成功，不再弹「你可能还喜欢」（用户 2026-12-02 定：采购连续加购时弹窗会打断操作）
  showToast({ message: `加入订单库成功：${n}共 ${totalQty.value} 个`, icon: 'success' })
  // 清空已选并关闭弹窗
  ;(p.value.skus || []).forEach((s) => (qtys[s.id] = 0))
  qty.value = 1
  showSku.value = false
}
</script>
<style scoped>
.page { min-height: 100vh; background: var(--bg-page, var(--bg-page)); padding-bottom: 130px; }
.media { position: relative; background: #fff; }
/* 展示区按 16:10 跟屏幕宽度走（390 宽约 244 高）；cover 让图片铺满整个区域不留背景空白，超出部分居中裁掉 */
.media .img, .media .video { width: 100%; height: auto; aspect-ratio: 16 / 10; object-fit: cover; object-position: center; display: block; background: #fff; }
.play {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: 56px; height: 56px; border-radius: 50%; background: rgba(0, 0, 0, 0.45);
  color: #fff; font-size: 28px; display: flex; align-items: center; justify-content: center;
}
.tabs {
  position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%);
  display: flex; background: rgba(0, 0, 0, 0.35); border-radius: 14px; padding: 2px;
}
.tabs span { color: #fff; font-size: 12px; padding: 4px 12px; border-radius: 12px; }
.tabs span.on { background: #fff; color: var(--text-primary); }
.pager { position: absolute; right: 12px; bottom: 14px; font-size: 12px; color: #fff; background: rgba(0, 0, 0, 0.35); padding: 2px 8px; border-radius: 10px; }
.card { background: #fff; margin: 12px 12px; border-radius: 8px; padding: 16px; }
.head { margin-top: 0; border-radius: 0 0 8px 8px; }
.price-row { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.price { color: var(--danger-color); font-size: 20px; font-weight: 600; }
.lv { font-size: 12px; color: var(--warning-color); }
.local { font-size: 12px; color: var(--text-tertiary); }
.moq { font-size: 12px; color: var(--text-tertiary); margin-top: 4px; }
.name { font-size: 16px; font-weight: 600; margin-top: 8px; color: var(--text-primary); }
.meta { font-size: 12px; color: var(--text-tertiary); margin-top: 4px; }
.sec-title { font-size: 16px; font-weight: 600; color: var(--text-primary); display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
.sel { margin-left: auto; font-size: 12px; font-weight: 400; color: var(--text-secondary); }
.sku-row { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-top: 1px solid var(--line-color); }
.sku-row.out { opacity: 0.45; }
.sku-img { width: 52px; height: 52px; border-radius: 8px; object-fit: cover; flex: none; background: var(--bg-fill); }
.sku-info { flex: 1; min-width: 0; }
.sku-name { font-size: 14px; color: var(--text-primary); line-height: 1.4; }
.sku-sub { display: flex; gap: 12px; align-items: baseline; margin-top: 4px; }
.sku-price { font-size: 14px; color: var(--danger-color); font-weight: 600; }
.sku-stock { font-size: 12px; color: var(--text-tertiary); }
.pg-title { font-size: 14px; font-weight: 600; color: var(--text-primary); background: var(--bg-fill); padding: 8px 16px; }
.rows { margin: 12px 12px; }
.rows :deep(.van-cell__title) { flex: none; width: 64px; color: var(--text-tertiary); }
.rows :deep(.van-cell__value) { text-align: left; color: var(--text-primary); }
.svc-brief { color: var(--success-color); }
.ship-row { display: flex; gap: 12px; font-size: 14px; }
.ship-lbl { color: var(--text-tertiary); flex: none; width: 40px; }
.ship-v { color: var(--text-primary); }
.ship-fee { font-size: 12px; color: var(--text-tertiary); margin-top: 2px; }
.no-custom { color: var(--warning-color); }
.no-ship { color: var(--danger-color); }
.tag-min { font-size: 12px; font-weight: 400; color: var(--warning-color); background: var(--warning-light); padding: 1px 8px; border-radius: 4px; }
.lock { font-size: 12px; color: var(--text-tertiary); background: var(--bg-fill); padding: 12px; border-radius: 8px; }
.card :deep(.van-cell) { padding-left: 0; padding-right: 0; }
.up { padding: 4px 0 8px; }
.chips { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 4px 0 12px; }
.chips-lbl { font-size: 12px; color: var(--text-tertiary); }
.chip { font-size: 12px; padding: 4px 12px; border-radius: 14px; border: 1px solid var(--border-color); color: var(--text-secondary); }
.chip.on { border-color: var(--primary-color); color: var(--primary-color); background: var(--primary-light); }
.bar {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 10; background: #fff;
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom)); box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.06);
}
.bar-top { display: flex; align-items: center; gap: 12px; font-size: 12px; color: var(--text-secondary); }
.boxes { margin-left: auto; color: var(--text-tertiary); }
.bar-bottom { display: flex; align-items: center; margin-top: 8px; }
.sum { flex: 1; font-size: 12px; color: var(--text-secondary); }
.red { color: var(--danger-color); font-size: 16px; }
.fee { font-size: 12px; color: var(--text-tertiary); margin-top: 2px; }
.bar-bottom .van-button { width: 150px; }
.pop-title { text-align: center; font-size: 16px; font-weight: 600; padding: 16px; }
.param :deep(.van-cell__title) { flex: none; width: 90px; color: var(--text-tertiary); }
.param :deep(.van-cell__value) { text-align: left; color: var(--text-primary); }
.svc { display: flex; gap: 12px; padding: 12px 24px; font-size: 14px; }
.svc .van-icon { color: var(--success-color); font-size: 18px; margin-top: 1px; }
.svc.no .van-icon { color: var(--text-placeholder); }
.svc.no .svc-t { color: var(--text-tertiary); }
.svc-d { font-size: 12px; color: var(--text-tertiary); margin-top: 2px; }
.date-asap { text-align: center; padding: 16px; color: var(--primary-color); font-size: 14px; border-top: 1px solid var(--line-color); }
/* 商品参数：照 1688，不画格子线；字段名灰、值深色，行距放松 */
.attr { width: 100%; border-collapse: collapse; font-size: 14px; table-layout: fixed; }
.attr th, .attr td { padding: 8px 0; text-align: left; vertical-align: top; word-break: break-all; line-height: 20px; }
.attr th { width: 32%; padding-right: 12px; color: var(--text-tertiary); font-weight: 400; }
.attr td { color: var(--text-primary); }
/* 商品尺寸重量：照 1688，表头浅灰底，只有行之间一条淡线，长规格名截断 */
.pack { width: 100%; border-collapse: collapse; font-size: 12px; text-align: center; table-layout: fixed; }
.pack th, .pack td { padding: 12px 4px; border-bottom: 1px solid var(--line-color); }
.pack th { background: var(--bg-fill); color: var(--text-secondary); font-weight: 400; border-bottom: none; }
.pack td { color: var(--text-primary); }
.pack tr:last-child td { border-bottom: none; }
.pack .l, .pack td.l { text-align: left; width: 34%; padding-left: 8px; }
.pack td.l { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* 商品详情：长图，图片铺满卡片宽度、上下无缝 */
.detail-img { display: block; width: 100%; margin-top: 8px; border-radius: 4px; }
.detail-empty { font-size: 12px; color: var(--text-tertiary); text-align: center; padding: 24px 0; }
/* 底部栏 */
.bar-icon { display: flex; flex-direction: column; align-items: center; font-size: 11px; color: var(--text-secondary); width: 56px; flex: none; }
.bar-btn { flex: 1; margin-left: 12px; }
/* 规格弹窗：照用户交互图 */
.sk { display: flex; flex-direction: column; overflow: hidden; }
.sk-addr { display: flex; align-items: flex-start; gap: 8px; padding: 16px 12px 12px; border-bottom: 1px solid var(--line-color); flex: none; }
.sk-addr-ic { font-size: 15px; margin-top: 2px; }
.sk-addr-main { flex: 1; min-width: 0; }
.sk-addr-t { font-size: 14px; font-weight: 600; color: var(--text-primary); line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.sk-addr-s { font-size: 12px; color: var(--text-secondary); margin-top: 4px; }
.sk-arrow { color: var(--text-placeholder); margin-top: 12px; }
.sk-head { display: flex; align-items: center; gap: 16px; padding: 12px 12px 0; flex: none; }
.sk-hd-img { width: 48px; height: 48px; border-radius: 4px; object-fit: cover; background: var(--bg-fill); flex: none; }
.sk-pr-v { font-size: 16px; font-weight: 600; color: var(--text-primary); }
.sk-pr-v small { font-size: 12px; margin-left: 1px; }
.sk-pr-v.red { color: var(--danger-color); }
.sk-pr-l { font-size: 12px; color: var(--text-tertiary); }
.sk-body { flex: 1; overflow-y: auto; min-height: 0; }
.sk-sec { display: flex; justify-content: space-between; align-items: center; padding: 16px 12px 8px; font-size: 14px; font-weight: 600; color: var(--text-primary); }
.sk-mode { font-size: 12px; font-weight: 400; color: var(--text-secondary); display: flex; align-items: center; gap: 2px; }
.sk-grid-wrap { overflow-x: auto; padding: 0 12px; scrollbar-width: none; }
.sk-grid-wrap::-webkit-scrollbar { display: none; }
.sk-grid { display: grid; grid-template-rows: repeat(2, auto); grid-auto-flow: row; gap: 8px; }
.sk-cell { background: var(--bg-fill); border-radius: 4px; overflow: hidden; border: 1px solid transparent; }
.sk-cell.on { background: var(--warning-color); border-color: var(--warning-color); }
.sk-cell.on .sk-cell-name { color: #fff; }
.sk-cell.out { opacity: 0.45; }
.sk-cell-img { position: relative; aspect-ratio: 1; background: #fff; }
.sk-cell-img img, .sk-row-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.sk-zoom { position: absolute; right: 2px; top: 2px; font-size: 12px; color: #fff; background: rgba(0, 0, 0, 0.45); border-radius: 2px; padding: 1px; }
.sk-cell-name { font-size: 12px; color: var(--text-primary); text-align: center; padding: 4px 4px; line-height: 1.3; min-height: 34px; display: flex; align-items: center; justify-content: center; }
.sk-track { position: relative; width: 40px; height: 2px; background: var(--line-color); margin: 8px auto 4px; border-radius: 1px; }
.sk-track i { position: absolute; top: 0; width: 40%; height: 2px; background: var(--warning-color); border-radius: 1px; }
.sk-row { display: flex; align-items: center; gap: 8px; padding: 8px 12px; }
.sk-row.on { background: var(--warning-light); box-shadow: inset 3px 0 0 var(--warning-color); }
.sk-row.out { opacity: 0.45; }
.sk-row-img { position: relative; width: 38px; height: 38px; border-radius: 4px; overflow: hidden; flex: none; background: var(--bg-fill); }
.sk-info { flex: 1; min-width: 0; }
.sk-name { font-size: 12px; color: var(--text-primary); line-height: 1.4; }
.sk-row.on .sk-name { font-weight: 600; }
.sk-sub { display: flex; gap: 12px; align-items: baseline; margin-top: 2px; font-size: 12px; color: var(--text-placeholder); }
.sk-sub b { font-size: 12px; color: var(--text-primary); }
.sk-step :deep(.van-stepper__input) { background: transparent; font-size: 12px; }
.sk-step :deep(.van-stepper__minus), .sk-step :deep(.van-stepper__plus) { background: var(--line-color); border-radius: 4px; }
.pk-top { display: flex; align-items: center; justify-content: space-between; padding: 16px 12px; }
.pk-clear { font-size: 12px; color: var(--text-tertiary); display: flex; align-items: center; gap: 2px; width: 60px; }
.pk-title { font-size: 14px; font-weight: 600; color: var(--text-primary); }
.pk-x { font-size: 18px; color: var(--text-secondary); width: 60px; text-align: right; }
.pk-row { display: flex; align-items: center; gap: 12px; padding: 8px 12px; }
.pk-img { width: 64px; height: 64px; border-radius: 4px; object-fit: cover; flex: none; background: var(--bg-fill); }
.pk-info { flex: 1; min-width: 0; }
.pk-name { font-size: 12px; color: var(--text-primary); }
.pk-price { font-size: 12px; color: var(--danger-color); margin-top: 8px; }
.pk-sub { font-size: 12px; color: var(--text-tertiary); margin-top: 2px; }
.pk-sum { display: flex; justify-content: space-between; padding: 12px 12px 0; font-size: 12px; color: var(--text-primary); }
.pk-sum:first-of-type { margin-top: 12px; }
.pk-sum b { font-size: 14px; }
.sk-bar { display: flex; align-items: stretch; border-top: 1px solid var(--line-color); flex: none; padding-bottom: env(safe-area-inset-bottom); }
.sk-bar-l { flex: 1; display: flex; align-items: center; gap: 8px; padding: 8px 12px; min-width: 0; }
.sk-bar-ic { display: flex; flex-direction: column; align-items: center; font-size: 10px; color: var(--text-tertiary); flex: none; }
.sk-bar-amt { font-size: 16px; font-weight: 600; color: var(--text-tertiary); display: flex; align-items: baseline; gap: 4px; }
.sk-bar-amt.red { color: var(--danger-color); }
.sk-bar-dt { font-size: 12px; font-weight: 400; color: var(--danger-color); }
.sk-bar-fee { font-size: 12px; color: var(--text-tertiary); margin-top: 2px; }
.sk-bar-btn { width: 52%; flex: none; background: var(--primary-color); color: #fff; font-size: 14px; font-weight: 600; display: flex; align-items: center; justify-content: center; }
/* 旧弹窗（订单库明细在用） */
/* 订单库弹窗固定高度，内容多时中间列表上下滑动，标题和底部合计不动 */
.sheet { height: 75vh; display: flex; flex-direction: column; }
.sh-head { display: flex; gap: 12px; padding: 16px 40px 12px 16px; border-bottom: 1px solid var(--line-color); flex: none; }
.sh-img { width: 72px; height: 72px; border-radius: 8px; object-fit: cover; flex: none; background: var(--bg-fill); }
.sh-price { color: var(--danger-color); font-size: 20px; font-weight: 600; }
.sh-sub { font-size: 12px; color: var(--text-tertiary); margin-top: 4px; }
.sh-list { flex: 1; overflow-y: auto; padding: 0 16px; }
.sh-single { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; }
.sh-foot { display: flex; align-items: center; gap: 12px; padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line-color); }
.sh-foot .van-button { width: 150px; flex: none; }
.bar { display: flex; align-items: center; }
/* 大图预览：黑底，图片原比例居中 */
.pv { background: #000; display: flex; flex-direction: column; max-height: none; }
.pv-top { display: flex; justify-content: space-between; align-items: center; color: #fff; padding: 16px 16px; font-size: 14px; flex: none; }
.pv-swipe { flex: 1; min-height: 0; }
.pv-item { display: flex; align-items: center; justify-content: center; height: 100%; }
.pv-img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; }
.pv-bar { display: flex; align-items: center; gap: 12px; padding: 12px 16px; flex: none; }
.pv-bar { padding-bottom: calc(12px + env(safe-area-inset-bottom)); background: #000; }
.pv-name { flex: 1; min-width: 0; color: #fff; font-size: 14px; }
.pv-btn { width: 140px; flex: none; }
</style>