const express = require('express');
const router = express.Router();
const PaymentPlan = require('../models/PaymentPlan');
const Contract = require('../models/Contract');
const { recalculateContractAmounts, checkAmountConsistency } = require('../utils/amountCalculator');

// 获取合同的付款计划
router.get('/contract/:contractId', async (req, res) => {
  try {
    const plans = await PaymentPlan.find({ contractId: req.params.contractId }).sort({ dueDate: 1 });
    res.json({ success: true, data: plans });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 创建付款计划
router.post('/', async (req, res) => {
  try {
    const plan = new PaymentPlan(req.body);
    await plan.save();
    
    await recalculateContractAmounts(plan.contractId);
    
    res.status(201).json({ success: true, data: plan });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 更新付款计划
router.put('/:id', async (req, res) => {
  try {
    const plan = await PaymentPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: '付款计划不存在' });
    
    const oldContractId = plan.contractId;
    
    Object.assign(plan, req.body);
    await plan.save();
    
    if (req.body.contractId && req.body.contractId !== oldContractId) {
      await recalculateContractAmounts(oldContractId);
    }
    await recalculateContractAmounts(plan.contractId);
    
    res.json({ success: true, data: plan });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 更新付款状态
router.put('/:id/pay', async (req, res) => {
  try {
    const { paidAmount, paidDate, paymentMethod } = req.body;
    const plan = await PaymentPlan.findByIdAndUpdate(
      req.params.id,
      { paidAmount, paidDate, paymentMethod, status: '已付款' },
      { new: true }
    );

    await recalculateContractAmounts(plan.contractId);

    res.json({ success: true, data: plan });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 删除付款计划
router.delete('/:id', async (req, res) => {
  try {
    const plan = await PaymentPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: '付款计划不存在' });
    
    const contractId = plan.contractId;
    
    await PaymentPlan.findByIdAndDelete(req.params.id);
    
    await recalculateContractAmounts(contractId);
    
    res.json({ success: true, message: '付款计划已删除' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 金额一致性检查
router.get('/contract/:contractId/consistency', async (req, res) => {
  try {
    const result = await checkAmountConsistency(req.params.contractId);
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 重新计算并修复合同金额
router.post('/contract/:contractId/recalculate', async (req, res) => {
  try {
    const contract = await recalculateContractAmounts(req.params.contractId);
    if (!contract) return res.status(404).json({ success: false, message: '合同不存在' });
    
    const consistency = await checkAmountConsistency(req.params.contractId);
    
    res.json({ success: true, data: { contract, consistency } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
