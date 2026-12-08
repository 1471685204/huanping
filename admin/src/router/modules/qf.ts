import { AppRouteRecord } from '@/types/router'

/**
 * 奇峰机车配件 - P0 业务路由
 * 菜单标题直接写中文（formatMenuTitle 对非 menus. 开头的标题原样显示）
 */
const L = () => import('@/views/index/index.vue')
const one = (path: string, name: string, title: string, icon: string, comp: () => Promise<any>, extra: AppRouteRecord[] = []): AppRouteRecord => ({
  path: `/${path}`,
  name,
  component: L,
  meta: { title, icon, isFirstLevel: true },
  // 子路由 path 为空时和父路由同一个地址，会被菜单当成第二个一级菜单（之前左侧出现两个「库存管理」），所以隐藏
  children: [{ path: '', name: `${name}Index`, component: comp, meta: { title, keepAlive: false, isHide: true } }, ...extra]
})

export const qfRoutes: AppRouteRecord[] = [
  {
    path: '/product',
    name: 'QfProduct',
    component: L,
    meta: { title: '商品管理', icon: 'Goods' },
    children: [
      { path: 'list', name: 'QfProductList', component: () => import('@/views/qf/product/index.vue'), meta: { title: '商品列表', keepAlive: false } },
      // 新增 / 编辑商品独立页面（2026-12-04 用户要求，不再用弹窗）
      { path: 'edit/:id?', name: 'QfProductEdit', component: () => import('@/views/qf/product/edit.vue'), meta: { title: '新增 / 编辑商品', isHide: true, keepAlive: false, activePath: '/product/list' } },
      { path: 'category', name: 'QfCategory', component: () => import('@/views/qf/category/index.vue'), meta: { title: '分类维护', keepAlive: false } },
      // 国家/地区：内置 ISO 字典，后台只开关开放注册 / 可售卖、排序、汇率（2026-12-07 用户定）
      { path: 'regions', name: 'QfRegions', component: () => import('@/views/qf/category/regions.vue'), meta: { title: '国家/地区', keepAlive: false } },
      // 品类字段配置 12-07 并进「分类维护」（左品类、右字段），旧地址 /product/fields 转到分类维护，带上 ?cat=
      { path: 'fields', name: 'QfCategoryFields', redirect: (to) => ({ path: '/product/category', query: to.query }), meta: { title: '品类字段配置', isHide: true } },
      // 运费模板：按国家设运费（2026-12-04 用户定）
      { path: 'ship', name: 'QfShipTemplate', component: () => import('@/views/qf/product/ship.vue'), meta: { title: '运费模板', keepAlive: false } }
    ]
  },
  // 用户 2026-12-04 定：注册审核、客户管理都是一级菜单。注册审核只管待审核 / 已拒绝；客户管理看已通过的客户，调分组和等级
  one('audit', 'QfCustomerAudit', '注册审核', 'UserFilled', () => import('@/views/qf/customer/index.vue')),
  one('customer', 'QfCustomer', '客户管理', 'User', () => import('@/views/qf/customer/manage.vue')),
  // 订单管理 2026-12-05 用户定改成一级菜单（原来下面只有「订单列表」一个子菜单）；列表地址从 /order/list 改为 /order
  // 详情、打印是隐藏子页，进去时左侧高亮「订单管理」
  one('order', 'QfOrder', '订单管理', 'Document', () => import('@/views/qf/order/index.vue'), [
    { path: 'detail/:no', name: 'QfOrderDetail', component: () => import('@/views/qf/order/detail.vue'), meta: { title: '订单详情', isHide: true, keepAlive: false, activePath: '/order' } },
    { path: 'print', name: 'QfOrderPrint', component: () => import('@/views/qf/order/print.vue'), meta: { title: '单据打印', isHide: true, keepAlive: false, activePath: '/order' } }
  ]),
  one('stock', 'QfStock', '库存管理', 'Box', () => import('@/views/qf/stock/index.vue')),
  // 财务对账（12-05 用户定，P1）：客户欠款、账单、收款核销、月度对账单；付款全走线下，只记账
  one('finance', 'QfFinance', '财务对账', 'Money', () => import('@/views/qf/finance/index.vue'))
]