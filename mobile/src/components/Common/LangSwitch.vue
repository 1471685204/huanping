<!--
  组件：语言切换入口（中文 / English / Español）
  方案文档「七、后期可拓展功能」：多语言切换，不在 P0。
  现在只做入口：可以选、会记住选择；页面文字的翻译在后续阶段接入 vue-i18n 后生效。
  用法：
    <LangSwitch />            登录页右上角的小按钮
    <LangSwitch mode="cell" /> 「我的」页里的一行
-->
<template>
  <div v-if="mode === 'button'" class="lang-btn" @click="show = true">
    <van-icon name="globe-o" size="16" />
    <span>{{ cur.short }}</span>
    <van-icon name="arrow-down" size="10" />
  </div>
  <van-cell v-else icon="globe-o" title="语言 / Language" :value="cur.label" is-link @click="show = true" />

  <van-action-sheet
    v-model:show="show"
    :actions="actions"
    cancel-text="取消 / Cancel"
    description="选择语言 / Select language"
    close-on-click-action
    teleport="body"
    @select="pick"
  />
</template>

<script setup>
import { ref, computed } from 'vue'
import { showToast } from 'vant'

defineProps({ mode: { type: String, default: 'button' } })

const LANGS = [
  { value: 'zh-CN', label: '简体中文', short: '中文' },
  { value: 'en-US', label: 'English', short: 'EN' },
  { value: 'es-ES', label: 'Español', short: 'ES' }
]
const KEY = 'qf_lang'
const lang = ref(localStorage.getItem(KEY) || 'zh-CN')
const cur = computed(() => LANGS.find((l) => l.value === lang.value) || LANGS[0])
const show = ref(false)
const actions = computed(() =>
  LANGS.map((l) => ({ name: l.label, value: l.value, color: l.value === lang.value ? '#1171F8' : undefined, subname: l.value === lang.value ? '当前 / Current' : '' }))
)
const pick = (a) => {
  lang.value = a.value
  localStorage.setItem(KEY, a.value)
  if (a.value !== 'zh-CN') showToast({ message: `已选择 ${a.name}\n多语言翻译在后续阶段上线，当前仍显示中文`, duration: 2500 })
}
</script>

<style scoped>
.lang-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.75);
  color: var(--text-primary);
  font-size: 14px;
  cursor: pointer;
}
</style>
