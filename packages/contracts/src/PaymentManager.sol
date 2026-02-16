// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract PaymentManager {
    mapping(address => uint256) public balances;
    address public owner;
    address public operator;
    uint256 public commissionBps = 100; // 1% = 100 basis points
    uint256 public totalCommission;
    uint256 public totalPlatformRevenue;
    bool private locked;
    bool public paused;

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event Charged(address indexed user, string taskId, uint256 amount, uint256 commission, uint256 platformAmount);
    event OperatorUpdated(address indexed oldOperator, address indexed newOperator);
    event CommissionWithdrawn(address indexed owner, uint256 amount);
    event PlatformRevenueWithdrawn(address indexed owner, uint256 amount);
    event Paused(address account);
    event Unpaused(address account);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyOperator() {
        require(msg.sender == operator, "Only operator");
        _;
    }

    modifier nonReentrant() {
        require(!locked, "Reentrant call");
        locked = true;
        _;
        locked = false;
    }

    modifier whenNotPaused() {
        require(!paused, "Contract paused");
        _;
    }

    constructor(address _operator) {
        require(_operator != address(0), "Invalid operator");
        owner = msg.sender;
        operator = _operator;
    }

    function pause() external onlyOwner {
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyOwner {
        paused = false;
        emit Unpaused(msg.sender);
    }

    function deposit() external payable whenNotPaused {
        require(msg.value > 0, "Must deposit > 0");
        balances[msg.sender] += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    function withdraw(uint256 amount) external nonReentrant whenNotPaused {
        require(balances[msg.sender] >= amount, "Insufficient balance");
        balances[msg.sender] -= amount;
        (bool success, ) = msg.sender.call{value: amount}("");
        require(success, "Transfer failed");
        emit Withdrawn(msg.sender, amount);
    }

    function chargeForUsage(
        address user,
        string calldata taskId,
        uint256 amount
    ) external onlyOperator whenNotPaused {
        require(user != address(0), "Invalid user");
        require(amount > 0, "Amount must be > 0");
        require(balances[user] >= amount, "Insufficient user balance");

        uint256 commission = (amount * commissionBps) / 10000;
        uint256 platformAmount = amount - commission;

        balances[user] -= amount;
        totalCommission += commission;
        totalPlatformRevenue += platformAmount;

        emit Charged(user, taskId, amount, commission, platformAmount);
    }

    function getBalance(address user) external view returns (uint256) {
        return balances[user];
    }

    function setOperator(address _operator) external onlyOwner {
        require(_operator != address(0), "Invalid operator address");
        address old = operator;
        operator = _operator;
        emit OperatorUpdated(old, _operator);
    }

    function setCommissionBps(uint256 _bps) external onlyOwner {
        require(_bps <= 1000, "Max 10%");
        commissionBps = _bps;
    }

    function withdrawCommission() external onlyOwner nonReentrant {
        uint256 amount = totalCommission;
        require(amount > 0, "No commission");
        totalCommission = 0;
        (bool success, ) = owner.call{value: amount}("");
        require(success, "Transfer failed");
        emit CommissionWithdrawn(owner, amount);
    }

    function withdrawPlatformRevenue() external onlyOwner nonReentrant {
        uint256 amount = totalPlatformRevenue;
        require(amount > 0, "No revenue");
        totalPlatformRevenue = 0;
        (bool success, ) = owner.call{value: amount}("");
        require(success, "Transfer failed");
        emit PlatformRevenueWithdrawn(owner, amount);
    }

    function getWithdrawableTotal() external view returns (uint256 commission, uint256 platformRevenue) {
        return (totalCommission, totalPlatformRevenue);
    }

    receive() external payable {
        require(msg.value > 0, "Must send > 0");
        balances[msg.sender] += msg.value;
        emit Deposited(msg.sender, msg.value);
    }
}
