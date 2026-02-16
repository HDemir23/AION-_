// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Script.sol";
import "../src/PaymentManager.sol";

contract DeployPayment is Script {
    PaymentManager public paymentManager;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address operatorAddress = vm.envAddress("BACKEND_ADDRESS");

        vm.startBroadcast(deployerPrivateKey);

        paymentManager = new PaymentManager(operatorAddress);
        console.log("PaymentManager deployed at:", address(paymentManager));
        console.log("Operator set to:", operatorAddress);

        vm.stopBroadcast();

        console.log("=== PAYMENT DEPLOYMENT COMPLETE ===");
        console.log("PAYMENT_MANAGER_ADDRESS=", address(paymentManager));
    }
}
