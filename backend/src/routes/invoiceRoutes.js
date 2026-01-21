const express = require('express');
const router = express.Router();
const invoiceController = require('../controllers/invoiceController');

// Invoice routes
router.post('/create', invoiceController.createInvoice);
router.post('/approve', invoiceController.approveInvoice);
router.post('/pay', invoiceController.payInvoice);
router.get('/:invoiceId', invoiceController.getInvoice);
router.get('/', invoiceController.getAllInvoices);

// Statistics
router.get('/stats/summary', invoiceController.getStatistics);

module.exports = router;