/**
 * 与共享模拟接口同步数据（APP、后台各有一份相同的文件）
 * - 启动时拉取全部数据
 * - 本地改动 200ms 后按顶层字段提交（只提交变了的字段）
 * - 每 1.5 秒检查版本号，另一端改了就重新拉取
 */
import { ref, watch } from 'vue'

const BASE = '/qf-api'

export const api = {
  async get(p) {
    const r = await fetch(BASE + p, { cache: 'no-store' })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  },
  async patch(patch) {
    const r = await fetch(BASE + '/db', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patch })
    })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  },
  async reset() {
    await fetch(BASE + '/reset', { method: 'POST' })
  },
  /** 立即更新汇率（国家/地区页用），返回 { at, ok, msg } */
  async syncRates() {
    const r = await fetch(BASE + '/rates/sync', { method: 'POST' })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  }
}

export function createSync(state, interval = 1500) {
  const online = ref(true)
  const loaded = ref(false)
  const last = {}
  let version = 0
  let timer = null
  let busy = false

  const apply = (db) => {
    Object.keys(db.data).forEach((k) => {
      state[k] = db.data[k]
      last[k] = JSON.stringify(db.data[k])
    })
    version = db.version
    loaded.value = true
  }

  const pull = async () => {
    apply(await api.get('/db'))
    online.value = true
  }

  const push = async () => {
    timer = null
    const patch = {}
    Object.keys(last).forEach((k) => {
      const s = JSON.stringify(state[k])
      if (s !== last[k]) {
        patch[k] = state[k]
        last[k] = s
      }
    })
    if (!Object.keys(patch).length) return
    busy = true
    try {
      const r = await api.patch(patch)
      const behind = r.prev !== version // 提交前另一端也改过，拉一次最新的
      version = r.version
      if (behind) await pull()
      online.value = true
    } catch (e) {
      online.value = false
    } finally {
      busy = false
    }
  }

  watch(
    state,
    () => {
      if (!version) return
      clearTimeout(timer)
      timer = setTimeout(push, 200)
    },
    { deep: true }
  )

  setInterval(async () => {
    if (timer || busy) return
    try {
      if (!version) return await pull()
      const { version: v } = await api.get('/version')
      online.value = true
      if (v !== version && !timer && !busy) await pull()
    } catch (e) {
      online.value = false
    }
  }, interval)

  const ready = pull().catch(() => {
    online.value = false
  })
  return { ready, online, loaded, pull }
}
