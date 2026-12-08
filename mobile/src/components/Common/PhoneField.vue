<!--
  组件：国家区号 + 手机号（一组字段）
  左边是国家和区号，点击弹出国家列表（可搜索）；选了国家，区号跟着变，区号不能手填
  v-model:country  国家中文名（如 尼日利亚）
  v-model          手机号码（不含区号）
  用法：<PhoneField v-model="f.phone" v-model:country="f.country" label="手机号" />
-->
<template>
  <van-field :model-value="modelValue" :label="label" :rules="rules" v-bind="$attrs">
    <template #input>
      <div class="row">
        <div class="dial" :title="cur.name" @click.stop="show = true">
          <img class="flag" :src="flagUrl(cur.iso)" :alt="cur.name" />
          <span class="code">{{ cur.dial }}</span>
          <van-icon name="arrow-down" size="10" />
        </div>
        <input
          class="inp"
          type="tel"
          inputmode="numeric"
          maxlength="16"
          :value="modelValue"
          :placeholder="placeholder"
          @input="onInput"
        />
      </div>
    </template>
  </van-field>

  <van-popup v-model:show="show" position="bottom" round :style="{ height: '70%' }" teleport="body">
    <div class="pop">
      <div class="pop-title">选择国家/地区</div>
      <van-search v-model="kw" placeholder="搜索国家或区号，如 尼日利亚 / Nigeria / 234" shape="round" />
      <div class="list">
        <van-cell
          v-for="c in filtered"
          :key="c.name"
          :title="c.name"
          :label="c.en"
          :value="c.dial"
          clickable
          center
          :class="{ on: c.name === cur.name }"
          @click="pick(c)"
        >
          <template #icon><img class="flag big" :src="flagUrl(c.iso)" :alt="c.name" /></template>
        </van-cell>
        <van-empty v-if="!filtered.length" description="没有找到该国家" image-size="80" />
      </div>
    </div>
  </van-popup>
</template>

<script setup>
import { ref, computed } from 'vue'
import { getCountry, flagUrl, toDialList } from '@/mock/dialCodes'
import { useDemoStore } from '@/stores/demoStore'
import { regCountries, allCountries } from '../../../../shared/qfRegions.js'

defineOptions({ inheritAttrs: false })
const props = defineProps({
  modelValue: { type: String, default: '' },
  country: { type: String, default: '' },
  label: { type: String, default: '手机号' },
  placeholder: { type: String, default: '请输入手机号' },
  rules: { type: Array, default: () => [] },
  // reg：只列后台开放注册的国家（注册页用）；all：全部国家，开放注册的排前面（登录、找回密码、收货地址用）
  scope: { type: String, default: 'all' }
})
const store = useDemoStore()
const DIAL_COUNTRIES = computed(() => toDialList(props.scope === 'reg' ? regCountries(store.state) : allCountries(store.state)))
const emit = defineEmits(['update:modelValue', 'update:country'])

const show = ref(false)
const kw = ref('')
const cur = computed(() => getCountry(props.country))
const filtered = computed(() => {
  const k = kw.value.trim().toLowerCase().replace('+', '')
  if (!k) return DIAL_COUNTRIES.value
  return DIAL_COUNTRIES.value.filter((c) => c.name.includes(k) || c.en.toLowerCase().includes(k) || c.dial.includes(k))
})
// 只允许数字；用户如果把区号也粘贴进来（如 +2348030000001），自动去掉区号部分
// 开头的 0 是当地拨号前缀（如尼日利亚 0803…），输入时就去掉，让客户看到的和保存的一致（12-07）
const onInput = (e) => {
  let v = e.target.value.replace(/[^\d+]/g, '')
  const d = cur.value.dial
  if (v.startsWith(d)) v = v.slice(d.length)
  v = v.replace(/\D/g, '').replace(/^0+/, '')
  e.target.value = v
  emit('update:modelValue', v)
}
const pick = (c) => {
  emit('update:country', c.name)
  show.value = false
  kw.value = ''
}
// 没传国家时默认第一个，保证区号始终有值
if (!props.country && DIAL_COUNTRIES.value[0]) emit('update:country', DIAL_COUNTRIES.value[0].name)
</script>

<style scoped>
.row { display: flex; align-items: center; width: 100%; min-width: 0; }
.dial {
  flex: none;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  margin-right: 8px;
  border-radius: 8px;
  background: var(--primary-light);
  color: var(--text-primary);
  font-size: 14px;
  white-space: nowrap;
  cursor: pointer;
}
.inp {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  font-size: inherit;
  color: var(--text-primary);
  padding: 0;
}
.inp::placeholder { color: var(--text-placeholder); }
.code { color: var(--primary-color, var(--primary-color)); font-weight: 600; }
.flag { width: 22px; height: 16px; border-radius: 2px; object-fit: cover; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.08); display: block; }
.flag.big { width: 28px; height: 21px; margin-right: 12px; }
.pop { display: flex; flex-direction: column; height: 100%; }
.pop-title { text-align: center; font-size: 16px; font-weight: 600; padding: 16px 0 4px; }
.list { flex: 1; overflow-y: auto; }
.on :deep(.van-cell__title), .on :deep(.van-cell__value) { color: var(--primary-color, var(--primary-color)); font-weight: 600; }
</style>
