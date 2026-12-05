// @ts-nocheck
/**
 * 订单审核、出库的确认弹窗：订单列表和订单详情共用，避免两处提示文字不一致
 */
import { ElMessage, ElMessageBox } from 'element-plus'

const NOTE_TIP = '给客户的说明（选填，客户能在 APP 订单记录里看到）'

/**
 * 审核通过：待审核 → 仓库确认（待出库）
 * @param qf 后台 store
 * @param o 订单
 */
export const approveWithPrompt = (qf, o) =>
  ElMessageBox.prompt(
    `确认加工要求、数量、价格都已和客户谈定？通过后进入待出库，仓库按这个版本打单备货。下面可填${NOTE_TIP}`,
    `审核通过 ${o.no}`,
    { inputPlaceholder: '如：logo 按第二版打印，12 月 10 日前出货', type: 'info' }
  )
    .then(({ value }) => {
      try {
        qf.approveOrder(o, (value || '').trim())
        ElMessage.success('已审核通过')
      } catch (e) {
        ElMessage.error(e.message)
      }
    })
    .catch(() => {})

// 确认出库 2026-12-05 起改成弹窗 ShipDialog.vue（分批出库要逐行填数量、上传照片）

/** 审核通过后能打印拣货单、装箱单的状态（清单流程：审核订单 → 打印） */
export const PRINTABLE = ['approved', 'partial', 'shipped', 'sent']
