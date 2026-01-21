const { contract, getSigner, ethers } = require('../config/web3');

// Create Invoice
exports.createInvoice = async (req, res) => {
  try {
    const { supplier, buyer, amount, dueDate, description } = req.body;
    
    // Validation
    if (!supplier || !buyer || !amount || !dueDate || !description) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    
    // Convert amount to Wei
    const amountWei = ethers.parseEther(amount.toString());
    
    // Convert due date to timestamp
    const dueDateTimestamp = Math.floor(new Date(dueDate).getTime() / 1000);
    
    // Get signer (account 0 creates invoices)
    const signer = await getSigner(0);
    const contractWithSigner = contract.connect(signer);
    
    console.log('Creating invoice...');
    const tx = await contractWithSigner.createInvoice(
      supplier,
      buyer,
      amountWei,
      dueDateTimestamp,
      description
    );
    
    console.log('Transaction sent:', tx.hash);
    const receipt = await tx.wait();
    console.log('Transaction confirmed:', receipt.hash);
    
    // Get invoice ID from event
    const event = receipt.logs.find(log => {
      try {
        const parsed = contract.interface.parseLog(log);
        return parsed.name === 'InvoiceCreated';
      } catch {
        return false;
      }
    });
    
    const parsedEvent = contract.interface.parseLog(event);
    const invoiceId = parsedEvent.args.invoiceId.toString();
    
    res.json({
      success: true,
      invoiceId: invoiceId,
      transactionHash: receipt.hash,
      message: 'Invoice created successfully'
    });
    
  } catch (error) {
    console.error('Error creating invoice:', error);
    res.status(500).json({ 
      error: 'Failed to create invoice',
      details: error.message 
    });
  }
};

// Approve Invoice
exports.approveInvoice = async (req, res) => {
  try {
    const { invoiceId, approverIndex } = req.body;
    
    if (!invoiceId || approverIndex === undefined) {
      return res.status(400).json({ error: 'Invoice ID and approver index required' });
    }
    
    // Get approver signer (accounts 1, 2, 3 are approvers)
    const signer = await getSigner(approverIndex + 1);
    const contractWithSigner = contract.connect(signer);
    
    console.log(`Approver ${approverIndex} approving invoice ${invoiceId}...`);
    const tx = await contractWithSigner.approveInvoice(invoiceId);
    
    console.log('Transaction sent:', tx.hash);
    const receipt = await tx.wait();
    console.log('Transaction confirmed:', receipt.hash);
    
    res.json({
      success: true,
      transactionHash: receipt.hash,
      message: 'Invoice approved successfully'
    });
    
  } catch (error) {
    console.error('Error approving invoice:', error);
    res.status(500).json({ 
      error: 'Failed to approve invoice',
      details: error.message 
    });
  }
};

// Pay Invoice
exports.payInvoice = async (req, res) => {
  try {
    const { invoiceId } = req.body;
    
    if (!invoiceId) {
      return res.status(400).json({ error: 'Invoice ID required' });
    }
    
    // Get invoice details
    const invoice = await contract.getInvoice(invoiceId);
    
    if (!invoice.isApproved) {
      return res.status(400).json({ error: 'Invoice not yet approved' });
    }
    
    if (invoice.isPaid) {
      return res.status(400).json({ error: 'Invoice already paid' });
    }
    
    // IMPORTANT: Folosește buyer-ul ca signer
    // Trebuie să știm care account e buyer-ul
    // Pentru demo, presupunem că buyer-ul este întotdeauna Account #2
    const buyerSigner = await getSigner(2); // Account #2 = buyer
    const contractWithSigner = contract.connect(buyerSigner);
    
    console.log(`Paying invoice ${invoiceId} from buyer: ${await buyerSigner.getAddress()}`);
    const tx = await contractWithSigner.payInvoice(invoiceId, {
      value: invoice.amount
    });
    
    console.log('Transaction sent:', tx.hash);
    const receipt = await tx.wait();
    console.log('Transaction confirmed:', receipt.hash);
    
    res.json({
      success: true,
      transactionHash: receipt.hash,
      message: 'Invoice paid successfully'
    });
    
  } catch (error) {
    console.error('Error paying invoice:', error);
    res.status(500).json({ 
      error: 'Failed to pay invoice',
      details: error.message 
    });
  }
};

// Get Invoice
exports.getInvoice = async (req, res) => {
  try {
    const { invoiceId } = req.params;
    
    const invoice = await contract.getInvoice(invoiceId);
    
    if (invoice.invoiceId.toString() === '0') {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    
    res.json({
      invoiceId: invoice.invoiceId.toString(),
      supplier: invoice.supplier,
      buyer: invoice.buyer,
      amount: ethers.formatEther(invoice.amount),
      dueDate: new Date(Number(invoice.dueDate) * 1000).toISOString(),
      createdAt: new Date(Number(invoice.createdAt) * 1000).toISOString(),
      isPaid: invoice.isPaid,
      isApproved: invoice.isApproved,
      description: invoice.description,
      approvalsCount: invoice.approvalsCount.toString()
    });
    
  } catch (error) {
    console.error('Error getting invoice:', error);
    res.status(500).json({ 
      error: 'Failed to get invoice',
      details: error.message 
    });
  }
};

// Get All Invoices
exports.getAllInvoices = async (req, res) => {
  try {
    const invoiceCount = await contract.invoiceCounter();
    const invoices = [];
    
    for (let i = 1; i <= invoiceCount; i++) {
      const invoice = await contract.getInvoice(i);
      invoices.push({
        invoiceId: invoice.invoiceId.toString(),
        supplier: invoice.supplier,
        buyer: invoice.buyer,
        amount: ethers.formatEther(invoice.amount),
        dueDate: new Date(Number(invoice.dueDate) * 1000).toISOString(),
        createdAt: new Date(Number(invoice.createdAt) * 1000).toISOString(),
        isPaid: invoice.isPaid,
        isApproved: invoice.isApproved,
        description: invoice.description,
        approvalsCount: invoice.approvalsCount.toString()
      });
    }
    
    res.json({ invoices });
    
  } catch (error) {
    console.error('Error getting invoices:', error);
    res.status(500).json({ 
      error: 'Failed to get invoices',
      details: error.message 
    });
  }
};

// Get Statistics
exports.getStatistics = async (req, res) => {
  try {
    const invoiceCount = await contract.invoiceCounter();
    let totalPaid = 0;
    let totalPending = 0;
    let paidCount = 0;
    let pendingCount = 0;
    
    for (let i = 1; i <= invoiceCount; i++) {
      const invoice = await contract.getInvoice(i);
      const amount = parseFloat(ethers.formatEther(invoice.amount));
      
      if (invoice.isPaid) {
        totalPaid += amount;
        paidCount++;
      } else {
        totalPending += amount;
        pendingCount++;
      }
    }
    
    res.json({
      totalInvoices: invoiceCount.toString(),
      paidInvoices: paidCount,
      pendingInvoices: pendingCount,
      totalPaidAmount: totalPaid.toFixed(4),
      totalPendingAmount: totalPending.toFixed(4),
      averageInvoiceAmount: invoiceCount > 0 ? ((totalPaid + totalPending) / Number(invoiceCount)).toFixed(4) : 0
    });
    
  } catch (error) {
    console.error('Error getting statistics:', error);
    res.status(500).json({ 
      error: 'Failed to get statistics',
      details: error.message 
    });
  }
};