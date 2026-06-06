import { useState } from 'react'
import { AlertCircle, CheckCircle2, AlertTriangle, RefreshCw, BarChart3, X } from 'lucide-react'
import axios from 'axios'
import moment from 'moment'

export default function AmountConsistencyChecker({ contractId, onClose, onRecalculate }) {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)

  const checkConsistency = async () => {
    setLoading(true)
    try {
      const res = await axios.get(`/api/payments/contract/${contractId}/consistency`)
      setResult(res.data.data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleRecalculate = async () => {
    setLoading(true)
    try {
      const res = await axios.post(`/api/payments/contract/${contractId}/recalculate`)
      setResult(res.data.data.consistency)
      if (onRecalculate) onRecalculate(res.data.data.contract)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BarChart3 size={20} className="text-primary-600" />
            <h2 className="text-lg font-semibold">金额一致性检查</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex gap-3">
            <button onClick={checkConsistency} disabled={loading} className="btn-primary">
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              {result ? '重新检查' : '开始检查'}
            </button>
            {result && !result.consistent && (
              <button onClick={handleRecalculate} disabled={loading} className="btn-warning">
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                自动修复（重新计算）
              </button>
            )}
          </div>

          {!result && (
            <div className="text-center py-12 text-gray-400">
              <BarChart3 size={48} className="mx-auto mb-4 opacity-50" />
              <p>点击"开始检查"按钮进行金额一致性校验</p>
            </div>
          )}

          {result && (
            <>
              <div className={`p-4 rounded-lg ${
                result.consistent 
                  ? (result.warnings?.length ? 'bg-warning-50 border border-warning-200' : 'bg-success-50 border border-success-200')
                  : 'bg-danger-50 border border-danger-200'
              }`}>
                <div className="flex items-center gap-2">
                  {result.consistent ? (
                    <CheckCircle2 size={20} className={result.warnings?.length ? 'text-warning-600' : 'text-success-600'} />
                  ) : (
                    <AlertCircle size={20} className="text-danger-600" />
                  )}
                  <span className={`font-medium ${
                    result.consistent 
                      ? (result.warnings?.length ? 'text-warning-700' : 'text-success-700')
                      : 'text-danger-700'
                  }`}>
                    {result.consistent 
                      ? (result.warnings?.length ? `金额计算一致，但存在 ${result.warnings.length} 项警告` : '所有金额计算一致 ✓')
                      : `发现 ${result.errors.length} 项金额不一致问题`
                    }
                  </span>
                </div>
              </div>

              {result.errors?.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                    <AlertCircle size={16} className="text-danger-500" />
                    错误 ({result.errors.length})
                  </h3>
                  <div className="space-y-2">
                    {result.errors.map((err, i) => (
                      <div key={i} className="p-3 bg-danger-50 border border-danger-200 rounded-lg text-sm text-danger-700 flex items-start gap-2">
                        <span className="mt-0.5">•</span>
                        <span>{err.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.warnings?.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                    <AlertTriangle size={16} className="text-warning-500" />
                    警告 ({result.warnings.length})
                  </h3>
                  <div className="space-y-2">
                    {result.warnings.map((warn, i) => (
                      <div key={i} className="p-3 bg-warning-50 border border-warning-200 rounded-lg text-sm text-warning-700 flex items-start gap-2">
                        <span className="mt-0.5">•</span>
                        <span>{warn.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.details && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">金额构成明细</h3>
                  
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="card">
                      <h4 className="text-xs font-semibold text-gray-500 uppercase mb-3">合同维度</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">合同总金额</span>
                          <span className="font-semibold">¥{result.details.contractAmount.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">已执行金额（合同记录）</span>
                          <span className="font-semibold">¥{result.details.contractExecuted.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">剩余金额（合同记录）</span>
                          <span className="font-semibold">¥{result.details.contractRemaining.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">执行率（合同记录）</span>
                          <span className="font-semibold">{result.details.contractPercent}%</span>
                        </div>
                      </div>
                    </div>
                    <div className="card">
                      <h4 className="text-xs font-semibold text-gray-500 uppercase mb-3">付款计划计算</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">计划付款总额</span>
                          <span className={`font-semibold ${Math.abs(result.details.totalPlanned - result.details.contractAmount) > 0.01 ? 'text-warning-600' : ''}`}>
                            ¥{result.details.totalPlanned.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">累计已付金额</span>
                          <span className="font-semibold text-success-600">¥{result.details.totalPaid.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">应剩余金额</span>
                          <span className="font-semibold">¥{result.details.calculatedRemaining.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">应执行率</span>
                          <span className="font-semibold">{result.details.calculatedPercent}%</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-gray-500 uppercase mb-3">付款节点明细</h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-gray-200">
                            <th className="text-left py-2 px-3 font-medium text-gray-600">节点名称</th>
                            <th className="text-right py-2 px-3 font-medium text-gray-600">应付金额</th>
                            <th className="text-right py-2 px-3 font-medium text-gray-600">实付金额</th>
                            <th className="text-right py-2 px-3 font-medium text-gray-600">未付金额</th>
                            <th className="text-left py-2 px-3 font-medium text-gray-600">到期日</th>
                            <th className="text-center py-2 px-3 font-medium text-gray-600">状态</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.details.nodes.map((node) => {
                            const overPaid = node.paidAmount > node.plannedAmount
                            return (
                              <tr key={node._id} className="border-b border-gray-100 hover:bg-gray-50">
                                <td className="py-2 px-3 font-medium">{node.nodeName}</td>
                                <td className="py-2 px-3 text-right">¥{node.plannedAmount.toLocaleString()}</td>
                                <td className={`py-2 px-3 text-right font-medium ${overPaid ? 'text-danger-600' : 'text-success-600'}`}>
                                  ¥{node.paidAmount.toLocaleString()}
                                  {overPaid && <span className="ml-1 text-xs">超付</span>}
                                </td>
                                <td className="py-2 px-3 text-right">¥{node.unpaidAmount.toLocaleString()}</td>
                                <td className="py-2 px-3">{moment(node.dueDate).format('YYYY-MM-DD')}</td>
                                <td className="py-2 px-3 text-center">
                                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                                    node.status === '已付款' ? 'bg-success-100 text-success-700' :
                                    node.status === '已逾期' ? 'bg-danger-100 text-danger-700' :
                                    'bg-gray-100 text-gray-600'
                                  }`}>{node.status}</span>
                                </td>
                              </tr>
                            )
                          })}
                          {result.details.nodes.length === 0 && (
                            <tr>
                              <td colSpan={6} className="py-6 text-center text-gray-400">暂无付款节点</td>
                            </tr>
                          )}
                        </tbody>
                        {result.details.nodes.length > 0 && (
                          <tfoot>
                            <tr className="bg-gray-50 font-semibold">
                              <td className="py-2 px-3">合计</td>
                              <td className="py-2 px-3 text-right">¥{result.details.totalPlanned.toLocaleString()}</td>
                              <td className="py-2 px-3 text-right text-success-600">¥{result.details.totalPaid.toLocaleString()}</td>
                              <td className="py-2 px-3 text-right">¥{result.details.nodes.reduce((s, n) => s + n.unpaidAmount, 0).toLocaleString()}</td>
                              <td colSpan={2}></td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
          <button onClick={onClose} className="btn-secondary">关闭</button>
        </div>
      </div>
    </div>
  )
}
