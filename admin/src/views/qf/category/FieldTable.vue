<!--
  组件：品类字段表（分类维护页右栏用，12-07 从原 fields.vue 拆出）
  rows：字段列表 [{ name, type, options, unit, required, _orig }]，直接改父组件传进来的数组
  lock(row)：有商品在用的字段只能调顺序；usedCnt(name)：几个商品填了这个字段
-->
<template>
  <div class="tbl-box">
    <ElTable ref="table" :data="rows" border height="100%">
      <ElTableColumn label="排序" width="80" align="center">
        <template #default="{ $index }">
          <ElButton link :disabled="$index === 0" @click="emit('move', $index, -1)">↑</ElButton>
          <ElButton link :disabled="$index === rows.length - 1" @click="emit('move', $index, 1)">↓</ElButton>
        </template>
      </ElTableColumn>
      <ElTableColumn label="字段名" min-width="150">
        <template #default="{ row }">
          <ElInput v-model="row.name" :disabled="lock(row)" placeholder="如：线数" />
        </template>
      </ElTableColumn>
      <ElTableColumn label="使用中" width="96" align="center">
        <template #default="{ row }">
          <ElTag v-if="lock(row)" size="small" type="warning">{{ usedCnt(row._orig) }} 个商品</ElTag>
          <span v-else class="muted">未使用</span>
        </template>
      </ElTableColumn>
      <ElTableColumn label="类型" width="110">
        <template #default="{ row }">
          <ElSelect v-model="row.type" :disabled="lock(row)"><ElOption label="文本" value="text" /><ElOption label="数字" value="number" /><ElOption label="下拉" value="select" /></ElSelect>
        </template>
      </ElTableColumn>
      <ElTableColumn label="下拉选项（用、分隔）" min-width="180">
        <template #default="{ row }">
          <ElInput v-if="row.type === 'select'" :disabled="lock(row)" :model-value="row.options.join('、')" placeholder="如：是、否" @update:model-value="(v) => (row.options = v.split(/[、,，]/).map((x) => x.trim()).filter(Boolean))" />
          <span v-else class="muted">—</span>
        </template>
      </ElTableColumn>
      <ElTableColumn label="单位" width="90"><template #default="{ row }"><ElInput v-model="row.unit" :disabled="lock(row)" placeholder="如：W" /></template></ElTableColumn>
      <ElTableColumn label="必填" width="60" align="center"><template #default="{ row }"><ElCheckbox v-model="row.required" :disabled="lock(row)" /></template></ElTableColumn>
      <ElTableColumn label="操作" width="70" align="center">
        <template #default="{ row, $index }">
          <ElTooltip v-if="lock(row)" content="有商品在用，不能删除；可以调整顺序" placement="top">
            <span class="muted">不可删</span>
          </ElTooltip>
          <ElButton v-else link type="danger" @click="emit('remove', $index)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
  </div>
</template>

<script setup lang="ts">
  // @ts-nocheck
  defineProps({
    rows: { type: Array, required: true },
    lock: { type: Function, required: true },
    usedCnt: { type: Function, required: true }
  })
  import { ref } from 'vue'
  // 删除行、调整顺序交给父组件改数组（不直接改 props）
  const emit = defineEmits(['remove', 'move'])
  // 父组件「添加新字段」后调用，滚到最后一行
  const table = ref()
  defineExpose({ scrollToBottom: () => table.value?.setScrollTop(1e6) })
</script>

<style scoped>
  /* 表格绝对定位铺满：字段再多也撑不高卡片，只在表格里滚动（同国家/地区页） */
  .tbl-box { flex: 1; min-height: 0; position: relative; }
  .tbl-box > :deep(.el-table) { position: absolute; inset: 0; }
  .muted { color: var(--el-text-color-placeholder); }
</style>
