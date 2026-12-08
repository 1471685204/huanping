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
  <!-- Vant 没有地球图标（globe-o 不存在，之前一直没显示），用线框 SVG 放进 icon 插槽，样式同 .van-cell__left-icon -->
  <van-cell v-else title="语言 / Language" :value="cur.label" is-link @click="show = true">
    <template #icon>
      <svg class="van-cell__left-icon lang-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" />
      </svg>
    </template>
  </van-cell>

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
  LANGS.map((l) => ({ name: l.label, value: l.value, color: l.value === lang.value ? 'var(--primary-color)' : undefined, subname: l.value === lang.value ? '当前 / Current' : '' }))
)
const pick = (a) => {
  lang.value = a.value
  localStorage.setItem(KEY, a.value)
  if (a.value !== 'zh-CN') showToast({ message: `已选择 ${a.name}\n多语言翻译在后续阶段上线，当前仍显示中文`, duration: 2500 })
}
</script>

<style scoped>
/* 和 Vant 字体图标一样 20 见方（全局 .van-cell__left-icon 只给了字号） */
.lang-ic { width: 20px; height: 20px; flex: none; align-self: center; }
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
