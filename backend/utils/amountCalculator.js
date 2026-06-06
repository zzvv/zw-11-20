const PaymentPlan = require('../models/PaymentPlan');
const Contract = require('../models/Contract');

async function recalculateContractAmounts(contractId) {
  const plans = await PaymentPlan.find({ contractId });
  
  const totalPaidAmount = plans.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
  const totalPlannedAmount = plans.reduce((sum, p) => sum + (p.amount || 0), 0);
  
  const contract = await Contract.findById(contractId);
  if (!contract) return null;
  
  contract.executedAmount = totalPaidAmount;
  contract.remainingAmount = contract.amount - totalPaidAmount;
  contract.executionPercent = contract.amount > 0 ? Math.round((totalPaidAmount / contract.amount) * 1000) / 10 : 0;
  
  await contract.save();
  
  return contract;
}

async function checkAmountConsistency(contractId) {
  const contract = await Contract.findById(contractId);
  if (!contract) {
    return { consistent: false, errors: ['合同不存在'], details: null };
  }
  
  const plans = await PaymentPlan.find({ contractId });
  
  const calculatedPaid = plans.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
  const calculatedPlanned = plans.reduce((sum, p) => sum + (p.amount || 0), 0);
  
  const errors = [];
  const warnings = [];
  
  if (Math.abs((calculatedPaid || 0) - (contract.executedAmount || 0)) > 0.01) {
    errors.push({
      type: 'executed_mismatch',
      message: `已执行金额不一致：合同记录为 ¥${contract.executedAmount?.toLocaleString() || 0}，按付款计划计算为 ¥${calculatedPaid.toLocaleString()}`,
      contractAmount: contract.executedAmount || 0,
      calculatedAmount: calculatedPaid
    });
  }
  
  const expectedRemaining = contract.amount - calculatedPaid;
  if (Math.abs((expectedRemaining || 0) - (contract.remainingAmount || 0)) > 0.01) {
    errors.push({
      type: 'remaining_mismatch',
      message: `剩余金额不一致：合同记录为 ¥${contract.remainingAmount?.toLocaleString() || 0}，按付款计划计算为 ¥${expectedRemaining.toLocaleString()}`,
      contractAmount: contract.remainingAmount || 0,
      calculatedAmount: expectedRemaining
    });
  }
  
  const expectedPercent = contract.amount > 0 ? Math.round((calculatedPaid / contract.amount) * 1000) / 10 : 0;
  if (Math.abs((expectedPercent || 0) - (contract.executionPercent || 0)) > 0.01) {
    errors.push({
      type: 'percent_mismatch',
      message: `执行率不一致：合同记录为 ${contract.executionPercent || 0}%，按付款计划计算为 ${expectedPercent}%`,
      contractPercent: contract.executionPercent || 0,
      calculatedPercent: expectedPercent
    });
  }
  
  if (Math.abs((calculatedPlanned || 0) - (contract.amount || 0)) > 0.01) {
    warnings.push({
      type: 'planned_mismatch',
      message: `计划付款总额（¥${calculatedPlanned.toLocaleString()}）与合同金额（¥${contract.amount?.toLocaleString() || 0}）不一致`,
      plannedAmount: calculatedPlanned,
      contractAmount: contract.amount || 0
    });
  }
  
  for (const plan of plans) {
    if (plan.paidAmount > plan.amount) {
      warnings.push({
        type: 'over_payment',
        message: `付款节点"${plan.nodeName}"实付金额（¥${plan.paidAmount.toLocaleString()}）超过应付金额（¥${plan.amount.toLocaleString()}）`,
        planId: plan._id,
        nodeName: plan.nodeName
      });
    }
  }
  
  if (calculatedPaid > contract.amount) {
    warnings.push({
      type: 'total_over_payment',
      message: `累计已付金额（¥${calculatedPaid.toLocaleString()}）超过合同总金额（¥${contract.amount?.toLocaleString() || 0}）`,
      totalPaid: calculatedPaid,
      contractAmount: contract.amount || 0
    });
  }
  
  const nodeDetails = plans.map(p => ({
    _id: p._id,
    nodeName: p.nodeName,
    plannedAmount: p.amount,
    paidAmount: p.paidAmount || 0,
    dueDate: p.dueDate,
    status: p.status,
    unpaidAmount: Math.max(0, p.amount - (p.paidAmount || 0))
  }));
  
  return {
    consistent: errors.length === 0,
    errors,
    warnings,
    details: {
      contractAmount: contract.amount || 0,
      totalPlanned: calculatedPlanned,
      totalPaid: calculatedPaid,
      contractExecuted: contract.executedAmount || 0,
      contractRemaining: contract.remainingAmount || 0,
      contractPercent: contract.executionPercent || 0,
      calculatedRemaining: expectedRemaining,
      calculatedPercent: expectedPercent,
      nodes: nodeDetails
    }
  };
}

module.exports = {
  recalculateContractAmounts,
  checkAmountConsistency
};
