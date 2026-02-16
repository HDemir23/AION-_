// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Test.sol";
import "../src/PaymentManager.sol";

contract PaymentManagerTest is Test {
    PaymentManager public pm;
    address public owner = address(this);
    address public oper = address(0x1);
    address public user1 = address(0x2);
    address public attacker = address(0x3);

    receive() external payable {}

    function setUp() public {
        pm = new PaymentManager(oper);
        vm.deal(user1, 100 ether);
        vm.deal(attacker, 10 ether);
    }

    // -- Deposit --

    function test_depositSuccess() public {
        vm.prank(user1);
        pm.deposit{value: 5 ether}();
        assertEq(pm.getBalance(user1), 5 ether);
    }

    function test_depositZeroReverts() public {
        vm.prank(user1);
        vm.expectRevert("Must deposit > 0");
        pm.deposit{value: 0}();
    }

    function test_receiveDeposit() public {
        vm.prank(user1);
        (bool ok,) = address(pm).call{value: 2 ether}("");
        assertTrue(ok);
        assertEq(pm.getBalance(user1), 2 ether);
    }

    // -- Withdraw --

    function test_withdrawSuccess() public {
        vm.prank(user1);
        pm.deposit{value: 5 ether}();

        uint256 balBefore = user1.balance;
        vm.prank(user1);
        pm.withdraw(3 ether);
        assertEq(pm.getBalance(user1), 2 ether);
        assertEq(user1.balance, balBefore + 3 ether);
    }

    function test_withdrawInsufficientBalance() public {
        vm.prank(user1);
        pm.deposit{value: 1 ether}();

        vm.prank(user1);
        vm.expectRevert("Insufficient balance");
        pm.withdraw(2 ether);
    }

    // -- Charge --

    function test_chargeForUsageSuccess() public {
        vm.prank(user1);
        pm.deposit{value: 10 ether}();

        vm.prank(oper);
        pm.chargeForUsage(user1, "task-1", 1 ether);

        // 1% commission = 0.01 ether, platform = 0.99 ether
        assertEq(pm.getBalance(user1), 9 ether);
        assertEq(pm.totalCommission(), 0.01 ether);
        assertEq(pm.totalPlatformRevenue(), 0.99 ether);
    }

    function test_chargeOnlyOperator() public {
        vm.prank(user1);
        pm.deposit{value: 10 ether}();

        vm.prank(attacker);
        vm.expectRevert("Only operator");
        pm.chargeForUsage(user1, "task-1", 1 ether);
    }

    function test_chargeInsufficientBalance() public {
        vm.prank(user1);
        pm.deposit{value: 0.5 ether}();

        vm.prank(oper);
        vm.expectRevert("Insufficient user balance");
        pm.chargeForUsage(user1, "task-1", 1 ether);
    }

    function test_chargeZeroAmountReverts() public {
        vm.prank(user1);
        pm.deposit{value: 10 ether}();

        vm.prank(oper);
        vm.expectRevert("Amount must be > 0");
        pm.chargeForUsage(user1, "task-1", 0);
    }

    function test_chargeZeroUserReverts() public {
        vm.prank(oper);
        vm.expectRevert("Invalid user");
        pm.chargeForUsage(address(0), "task-1", 1 ether);
    }

    // -- Commission Withdrawal --

    function test_withdrawCommission() public {
        vm.prank(user1);
        pm.deposit{value: 10 ether}();
        vm.prank(oper);
        pm.chargeForUsage(user1, "task-1", 10 ether);

        uint256 commission = pm.totalCommission(); // 0.1 ether
        uint256 ownerBefore = owner.balance;
        pm.withdrawCommission();
        assertEq(owner.balance, ownerBefore + commission);
        assertEq(pm.totalCommission(), 0);
    }

    function test_withdrawPlatformRevenue() public {
        vm.prank(user1);
        pm.deposit{value: 10 ether}();
        vm.prank(oper);
        pm.chargeForUsage(user1, "task-1", 10 ether);

        uint256 revenue = pm.totalPlatformRevenue(); // 9.9 ether
        uint256 ownerBefore = owner.balance;
        pm.withdrawPlatformRevenue();
        assertEq(owner.balance, ownerBefore + revenue);
        assertEq(pm.totalPlatformRevenue(), 0);
    }

    function test_onlyOwnerWithdrawCommission() public {
        vm.prank(attacker);
        vm.expectRevert("Only owner");
        pm.withdrawCommission();
    }

    // -- Operator Management --

    function test_setOperatorSuccess() public {
        pm.setOperator(address(0x99));
        assertEq(pm.operator(), address(0x99));
    }

    function test_setOperatorZeroAddressReverts() public {
        vm.expectRevert("Invalid operator address");
        pm.setOperator(address(0));
    }

    function test_onlyOwnerSetOperator() public {
        vm.prank(attacker);
        vm.expectRevert("Only owner");
        pm.setOperator(address(0x99));
    }

    // -- Commission BPS --

    function test_setCommissionBps() public {
        pm.setCommissionBps(500); // 5%
        assertEq(pm.commissionBps(), 500);
    }

    function test_commissionBpsMaxLimit() public {
        vm.expectRevert("Max 10%");
        pm.setCommissionBps(1001);
    }

    // -- Pause --

    function test_pauseBlocksDeposit() public {
        pm.pause();
        vm.prank(user1);
        vm.expectRevert("Contract paused");
        pm.deposit{value: 1 ether}();
    }

    function test_pauseBlocksCharge() public {
        vm.prank(user1);
        pm.deposit{value: 10 ether}();
        pm.pause();
        vm.prank(oper);
        vm.expectRevert("Contract paused");
        pm.chargeForUsage(user1, "task-1", 1 ether);
    }

    // -- Accounting Integrity --

    function test_fullCycleAccounting() public {
        // Deposit
        vm.prank(user1);
        pm.deposit{value: 100 ether}();

        // Multiple charges
        vm.startPrank(oper);
        pm.chargeForUsage(user1, "t1", 10 ether);
        pm.chargeForUsage(user1, "t2", 20 ether);
        pm.chargeForUsage(user1, "t3", 30 ether);
        vm.stopPrank();

        // Total charged: 60 ether
        // Commission (1%): 0.6 ether
        // Platform: 59.4 ether
        assertEq(pm.getBalance(user1), 40 ether);
        assertEq(pm.totalCommission(), 0.6 ether);
        assertEq(pm.totalPlatformRevenue(), 59.4 ether);

        // Contract should hold: 40 (user) + 0.6 (commission) + 59.4 (platform) = 100 ether
        assertEq(address(pm).balance, 100 ether);

        // Withdraw all
        pm.withdrawCommission();
        pm.withdrawPlatformRevenue();
        vm.prank(user1);
        pm.withdraw(40 ether);

        assertEq(address(pm).balance, 0);
    }
}
