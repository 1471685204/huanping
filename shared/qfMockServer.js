/**
 * 奇峰机车配件 - 共享模拟接口（Vite 插件）
 *
 * APP 和后台的开发服务器都挂这个插件，读写同一个文件 shared/data/db.json，
 * 所以 APP 下的单后台能看到，后台审核、出库后 APP 也能看到。
 *
 * 接口：
 *   GET   /qf-api/db       取全部数据 { version, data }
 *   GET   /qf-api/version  取数据版本号（前端每 1.5 秒查一次，变了就重新拉）
 *   PATCH /qf-api/db       按顶层字段合并更新 { patch: { orders: [...] } }
 *   POST  /qf-api/reset    恢复初始演示数据
 *
 * 仅用于演示，正式开发换成真后端。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { seed, SCHEMA } from './qfSeed.js'
import { normalizeOrder } from './qfOrder.js'
import { backfillIds } from './qfIds.js'
import { backfillFinance } from './qfFinance.js'

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data')
const FILE = path.join(DIR, 'db.json')
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

function write(db) {
  fs.mkdirSync(DIR, { recursive: true })
  fs.writeFileSync(FILE, JSON.stringify(db))
}

function read() {
  if (!fs.existsSync(FILE)) write({ version: 1, data: seed() })
  // 两个开发服务器可能同时读写，读到半截文件时稍等重试
  for (let i = 0; i < 10; i++) {
    let db
    try {
      db = JSON.parse(fs.readFileSync(FILE, 'utf8'))
    } catch (e) {
      sleep(30)
      continue
    }
    // 初始数据格式升级：只换商品等基础数据，客户、订单、订单库、地址保留。
    // 文件里的 schema 比本进程新时不动（说明本进程是没重启的旧开发服务器），
    // 否则新旧两个服务器会来回覆盖，客户数据每分钟被清空一次（2026-12-03 的问题）。
    const cur = db.data?.schema || 0
    if (cur < SCHEMA) {
      const fresh = seed()
      // categoryTemplates 是后台配置的品类参数模板，也保留；旧文件没有这个字段时用初始模板
      // msgs 是客户 APP 消息，跟订单走，也保留
      // shipTemplates 是后台配的运费模板，也保留
      // finance / payments / paySeq 是财务对账数据（12-05），也保留
      const keep = ['customers', 'orders', 'lib', 'addr', 'stockLogs', 'seq', 'categoryTemplates', 'msgs', 'shipTemplates', 'customerGroups', 'groupSeq', 'goodsSeq', 'finance', 'payments', 'paySeq']
      keep.forEach((k) => {
        if (db.data?.[k] !== undefined) fresh[k] = db.data[k]
      })
      // 保留下来的旧客户没有 groups（SCHEMA 31 前没有分组）：按初始数据补上演示分组，没有就给空数组
      const seedCs = seed().customers
      ;(fresh.customers || []).forEach((c) => {
        if (!Array.isArray(c.groups)) c.groups = seedCs.find((x) => x.id === c.id)?.groups || []
        // SCHEMA 33 前没有授信额度：按初始数据补演示额度，没有就是 null（不限额）
        if (c.creditLimit === undefined) c.creditLimit = seedCs.find((x) => x.id === c.id)?.creditLimit ?? null
      })
      // SCHEMA 35 前订单没有出库单：旧订单转成 shipments 结构（shared/qfOrder.js）
      ;(fresh.orders || []).forEach(normalizeOrder)
      db = { version: (db.version || 0) + 1, data: fresh }
      write(db)
    }
    // 商品 ID / SKU ID（12-05）：旧数据没有就补上；不靠升 SCHEMA，免得把后台改过的商品换回演示数据
    // 财务对账（12-05）：补 finance / payments，审核通过过的旧订单补账单；同样不升 SCHEMA
    // 两个都要跑（不能用 || 短路），有一个改了就写回
    const idsChanged = db.data ? backfillIds(db.data) : false
    const finChanged = db.data ? backfillFinance(db.data) : false
    if (idsChanged || finChanged) {
      db.version = (db.version || 0) + 1
      write(db)
    }
    return db
  }
  throw new Error('db.json 读取失败')
}

function send(res, obj, code = 200) {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(obj))
}

function handler(req, res, next) {
  if (!req.url || !req.url.startsWith('/qf-api/')) return next()
  const url = req.url.split('?')[0]
  try {
    if (req.method === 'GET' && url === '/qf-api/db') return send(res, read())
    if (req.method === 'GET' && url === '/qf-api/version') return send(res, { version: read().version })
    if (req.method === 'POST' && url === '/qf-api/reset') {
      const version = (fs.existsSync(FILE) ? read().version : 0) + 1
      write({ version, data: seed() })
      return send(res, { version })
    }
    if (req.method === 'PATCH' && url === '/qf-api/db') {
      const chunks = []
      req.on('data', (c) => chunks.push(c))
      req.on('end', () => {
        try {
          const { patch = {} } = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
          const db = read()
          const prev = db.version
          Object.assign(db.data, patch)
          db.version = prev + 1
          write(db)
          send(res, { version: db.version, prev })
        } catch (e) {
          send(res, { error: e.message }, 500)
        }
      })
      return
    }
    send(res, { error: 'not found' }, 404)
  } catch (e) {
    send(res, { error: e.message }, 500)
  }
}

export function qfMockServer() {
  return {
    name: 'qf-mock-server',
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    }
  }
}