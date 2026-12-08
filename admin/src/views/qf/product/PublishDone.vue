<!-- 组件：新增商品第三步「发布完成」（12-07 照 Gemini 向导稿）。只在新增商品保存成功后出现，编辑已有商品仍直接回列表 -->
<template>
  <section class="done">
    <div class="ico" :class="{ draft: info.mode === 'draft' }">{{ info.mode === 'draft' ? '✎' : '✓' }}</div>
    <h3 class="t">{{ TITLE[info.mode] }}</h3>
    <p class="d">商品「{{ info.name }}」{{ DESC[info.mode] }}</p>
    <p class="ids">货号 <b>{{ info.code }}</b><span class="sep">·</span>商品 ID <b>{{ info.gid }}</b></p>
    <div class="ops">
      <ElButton @click="$emit('again')">继续新增商品</ElButton>
      <ElButton v-if="info.id" @click="router.push(`/product/edit/${info.id}`)">继续编辑这个商品</ElButton>
      <ElButton type="primary" @click="router.push('/product/list')">查看商品列表</ElButton>
    </div>
  </section>
</template>

<script setup lang="ts">
  // @ts-nocheck
  import { useRouter } from 'vue-router'

  // info：{ mode: draft | on | off, id, gid, code, name }，由 edit.vue 保存成功后传入
  defineProps({ info: { type: Object, required: true } })
  defineEmits(['again'])
  const router = useRouter()
  const TITLE = { draft: '草稿已保存', on: '商品发布成功', off: '商品已发布' }
  const DESC = {
    draft: '已存为草稿，还没发布，客户看不到；在商品列表「草稿」里能找到。',
    on: '已上架，客户在 APP 里按可见范围能看到。',
    off: '已发布，当前是下架状态，客户看不到；在商品列表里点「上架」即可。'
  }
</script>

<style scoped>
  .done { display: flex; flex-direction: column; align-items: center; padding: 56px 24px 64px; background: var(--qf-bg-card); border-radius: var(--qf-r-card); text-align: center; }
  /* 图标字号属于图形尺寸，不受文字五档字号限制 */
  .ico { display: flex; align-items: center; justify-content: center; width: 56px; height: 56px; margin-bottom: 16px; border-radius: 50%; background: var(--qf-success-bg); color: var(--qf-success); font-size: 28px; }
  .ico.draft { background: var(--qf-warning-bg); color: var(--qf-warning); font-size: 24px; }
  .t { margin: 0 0 8px; color: var(--ui-text); font-size: 20px; font-weight: 600; }
  .d { margin: 0 0 6px; color: var(--ui-secondary); font-size: 13px; }
  .ids { margin: 0 0 24px; color: var(--ui-tertiary); font-size: 12px; font-variant-numeric: tabular-nums; }
  .ids b { color: var(--ui-secondary); font-weight: 600; }
  .sep { margin: 0 8px; }
  .ops { display: flex; gap: 12px; }
  .ops :deep(.el-button + .el-button) { margin-left: 0; }
</style>
