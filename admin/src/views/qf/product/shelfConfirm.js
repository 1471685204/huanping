/**
 * 商品上架 / 下架二次确认弹窗（12-08 用户要求：确认了才执行）
 * 样式见 assets/styles/qf-ui.scss 的 .qf-confirm；从 product/index.vue 拆出，保持单文件 ≤ 500 行
 */
import { ElMessageBox } from 'element-plus'

// 说明文字按 APP 实际规则写（mobile demoStore.canView：下架后商品列表、搜索、订单库都不显示）
const TIP = {
  on: '上架后，可见范围内的客户在 APP 里能看到、搜到、下单。',
  off: '下架后，客户在 APP 里看不到、搜不到，已加进订单库的也会隐藏；已提交的订单不受影响。'
}

/**
 * 转义 HTML：商品名、货号来自用户录入，拼进弹窗 HTML 前必须转义
 * @param {unknown} t 原始文本
 * @returns {string}
 */
export const esc = (t) =>
  String(t ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )

/**
 * 弹出上下架确认框
 * @param {boolean} on true = 上架，false = 下架
 * @param {string} title 标题
 * @param {string} body 正文 HTML（调用方已转义用户数据）
 * @returns {Promise<boolean>} 点「确定」为 true，取消 / 关闭为 false
 */
export const confirmShelf = (on, title, body) =>
  ElMessageBox.confirm(`${body}<p class="qf-confirm-tip">${TIP[on ? 'on' : 'off']}</p>`, title, {
    dangerouslyUseHTMLString: true,
    confirmButtonText: on ? '确定上架' : '确定下架',
    cancelButtonText: '取消',
    customClass: 'qf-confirm',
    showClose: true,
    closeOnClickModal: false
  }).then(
    () => true,
    () => false
  )
