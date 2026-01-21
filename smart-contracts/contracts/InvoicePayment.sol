// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;


import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract InvoicePayment is Ownable, ReentrancyGuard {
    
    struct Invoice {
        uint256 invoiceId;
        address payable supplier;
        address buyer;
        uint256 amount;
        uint256 dueDate;
        uint256 createdAt;
        bool isPaid;
        bool isApproved;
        string description;
        uint8 approvalsCount;
    }
    
    struct ApprovalConfig {
        address[] approvers;
        uint8 requiredApprovals;
    }
    
    mapping(uint256 => Invoice) public invoices;
    mapping(uint256 => mapping(address => bool)) public hasApproved;
    mapping(address => uint256[]) public supplierInvoices;
    mapping(address => uint256[]) public buyerInvoices;
    
    ApprovalConfig public approvalConfig;
    uint256 public invoiceCounter;
    
    // Events
    event InvoiceCreated(
        uint256 indexed invoiceId,
        address indexed supplier,
        address indexed buyer,
        uint256 amount,
        uint256 dueDate,
        string description
    );
    
    event InvoiceApproved(
        uint256 indexed invoiceId,
        address indexed approver,
        uint8 totalApprovals
    );
    
    event InvoicePaid(
        uint256 indexed invoiceId,
        address indexed supplier,
        uint256 amount,
        uint256 timestamp
    );
    
    event ApproversUpdated(address[] newApprovers, uint8 requiredApprovals);
    
    constructor(address[] memory _approvers, uint8 _requiredApprovals) Ownable(msg.sender) {
        require(_approvers.length >= _requiredApprovals, "Not enough approvers");
        require(_requiredApprovals > 0, "Required approvals must be > 0");
        
        approvalConfig.approvers = _approvers;
        approvalConfig.requiredApprovals = _requiredApprovals;
        
        emit ApproversUpdated(_approvers, _requiredApprovals);
    }
    
    // Create new invoice
    function createInvoice(
        address payable _supplier,
        address _buyer,
        uint256 _amount,
        uint256 _dueDate,
        string memory _description
    ) external returns (uint256) {
        require(_supplier != address(0), "Invalid supplier address");
        require(_buyer != address(0), "Invalid buyer address");
        require(_amount > 0, "Amount must be > 0");
        require(_dueDate > block.timestamp, "Due date must be in future");
        
        invoiceCounter++;
        uint256 invoiceId = invoiceCounter;
        
        invoices[invoiceId] = Invoice({
            invoiceId: invoiceId,
            supplier: _supplier,
            buyer: _buyer,
            amount: _amount,
            dueDate: _dueDate,
            createdAt: block.timestamp,
            isPaid: false,
            isApproved: false,
            description: _description,
            approvalsCount: 0
        });
        
        supplierInvoices[_supplier].push(invoiceId);
        buyerInvoices[_buyer].push(invoiceId);
        
        emit InvoiceCreated(invoiceId, _supplier, _buyer, _amount, _dueDate, _description);
        
        return invoiceId;
    }
    
    // Approve invoice (multi-sig)
    function approveInvoice(uint256 _invoiceId) external {
        Invoice storage invoice = invoices[_invoiceId];
        require(invoice.invoiceId != 0, "Invoice does not exist");
        require(!invoice.isPaid, "Invoice already paid");
        require(!invoice.isApproved, "Invoice already approved");
        require(isApprover(msg.sender), "Not an approver");
        require(!hasApproved[_invoiceId][msg.sender], "Already approved");
        
        hasApproved[_invoiceId][msg.sender] = true;
        invoice.approvalsCount++;
        
        emit InvoiceApproved(_invoiceId, msg.sender, invoice.approvalsCount);
        
        // Check if enough approvals
        if (invoice.approvalsCount >= approvalConfig.requiredApprovals) {
            invoice.isApproved = true;
        }
    }
    
    // Pay invoice
    function payInvoice(uint256 _invoiceId) external payable nonReentrant {
        Invoice storage invoice = invoices[_invoiceId];
        require(invoice.invoiceId != 0, "Invoice does not exist");
        require(!invoice.isPaid, "Invoice already paid");
        require(invoice.isApproved, "Invoice not approved");
        require(msg.value == invoice.amount, "Incorrect payment amount");
        require(msg.sender == invoice.buyer, "Only buyer can pay");
        
        invoice.isPaid = true;
        
        // Transfer funds to supplier
        (bool success, ) = invoice.supplier.call{value: msg.value}("");
        require(success, "Payment transfer failed");
        
        emit InvoicePaid(_invoiceId, invoice.supplier, invoice.amount, block.timestamp);
    }
    
    // Helper functions
    function isApprover(address _address) public view returns (bool) {
        for (uint i = 0; i < approvalConfig.approvers.length; i++) {
            if (approvalConfig.approvers[i] == _address) {
                return true;
            }
        }
        return false;
    }
    
    function getInvoice(uint256 _invoiceId) external view returns (Invoice memory) {
        return invoices[_invoiceId];
    }
    
    function getSupplierInvoices(address _supplier) external view returns (uint256[] memory) {
        return supplierInvoices[_supplier];
    }
    
    function getBuyerInvoices(address _buyer) external view returns (uint256[] memory) {
        return buyerInvoices[_buyer];
    }
    
    function getApprovers() external view returns (address[] memory) {
        return approvalConfig.approvers;
    }
    
    // Admin functions
    function updateApprovers(address[] memory _newApprovers, uint8 _requiredApprovals) external onlyOwner {
        require(_newApprovers.length >= _requiredApprovals, "Not enough approvers");
        require(_requiredApprovals > 0, "Required approvals must be > 0");
        
        approvalConfig.approvers = _newApprovers;
        approvalConfig.requiredApprovals = _requiredApprovals;
        
        emit ApproversUpdated(_newApprovers, _requiredApprovals);
    }
}