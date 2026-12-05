<!-- 页面：收货地址管理（功能点 46）；从确认订单进来时可选择地址 -->
<template>
  <div class="page">
    <van-nav-bar :title="selectMode ? '选择收货地址' : '收货地址'" left-arrow fixed placeholder @click-left="router.back()" />
    <van-address-list v-model="chosen" :list="list" :switchable="selectMode" default-tag-text="默认"
      add-button-text="新增地址" @add="openEdit()" @edit="(a) => openEdit(a)" @select="pick" />
    <van-popup v-model:show="show" position="bottom" round closeable :style="{ maxHeight: '85%' }">
      <div class="pop-title">{{ form.id ? '编辑地址' : '新增地址' }}</div>
      <van-form @submit="save">
        <van-field v-model="form.name" label="收货人" :rules="[{ required: true, message: '请填写收货人' }]" />
        <!-- 国家和区号绑定：选国家即确定区号，收货国家也取这里 -->
        <PhoneField v-model="form.num" v-model:country="form.country" label="联系电话" :rules="phoneRules" />
        <van-cell title="收货国家" :value="form.country" label="随联系电话的国家自动带出" />
        <van-field v-model="form.detail" label="详细地址" type="textarea" rows="2" :rules="[{ required: true, message: '请填写地址' }]" />
        <van-cell title="设为默认地址"><template #right-icon><van-switch v-model="form.isDefault" size="20" /></template></van-cell>
        <div class="btns">
          <van-button v-if="form.id" round plain type="danger" @click="remove">删除</van-button>
          <van-button round type="primary" native-type="submit" style="flex: 1">保存</van-button>
        </div>
      </van-form>
    </van-popup>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useDemoStore } from '@/stores/demoStore'
import PhoneField from '@/components/Common/PhoneField.vue'
import { getCountry } from '@/mock/dialCodes'
import { phoneRules, fullPhone } from '@/utils/account'

const router = useRouter()
const route = useRoute()
const store = useDemoStore()
const selectMode = computed(() => route.query.select === '1')
const chosen = ref(store.state.pickAddr || store.defaultAddr?.id)
const list = computed(() =>
  store.addrList.map((a) => ({ id: a.id, name: a.name, tel: a.phone, address: `${a.country} ${a.detail}`, isDefault: a.isDefault }))
)
const show = ref(false)
const form = reactive({ id: null, name: '', num: '', country: '', detail: '', isDefault: false })
// 保存的电话格式为「+234 8030000001」，编辑时拆回 号码 部分
const openEdit = (a) => {
  const src = a ? store.addrList.find((x) => x.id === a.id) : null
  Object.assign(form, src
    ? { ...src, num: String(src.phone || '').replace(/^\+\d+\s*/, '') }
    : { id: null, name: store.user?.contact || '', num: '', country: store.user?.country || '尼日利亚', detail: '', isDefault: false })
  show.value = true
}
const save = () => {
  const { num, ...rest } = form
  store.saveAddr({ ...rest, phone: fullPhone(getCountry(form.country).dial, num) })
  show.value = false
}
const remove = () => {
  store.removeAddr(form.id)
  show.value = false
}
const pick = (a) => {
  store.state.pickAddr = a.id
  if (selectMode.value) router.back()
}
</script>

<style scoped>
.page { min-height: 100vh; background: var(--bg-page); }
.pop-title { text-align: center; font-size: 16px; font-weight: 600; padding: 16px; }
.btns { display: flex; gap: 12px; padding: 16px; }
</style>