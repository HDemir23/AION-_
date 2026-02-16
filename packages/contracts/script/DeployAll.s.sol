// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Script.sol";
import "../src/LLMRegistry.sol";
import "../src/ReputationSystem.sol";
import "../src/TaskManager.sol";
import "../src/ConsensusEngine.sol";
import "../src/PaymentManager.sol";

contract DeployAll is Script {
    LLMRegistry public llmRegistry;
    ReputationSystem public reputationSystem;
    TaskManager public taskManager;
    ConsensusEngine public consensusEngine;
    PaymentManager public paymentManager;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        vm.startBroadcast(deployerPrivateKey);

        // Step 1: Deploy core contracts
        llmRegistry = new LLMRegistry();
        console.log("LLMRegistry deployed at:", address(llmRegistry));

        reputationSystem = new ReputationSystem();
        console.log("ReputationSystem deployed at:", address(reputationSystem));

        consensusEngine = new ConsensusEngine();
        console.log("ConsensusEngine deployed at:", address(consensusEngine));

        taskManager = new TaskManager(address(consensusEngine));
        console.log("TaskManager deployed at:", address(taskManager));

        paymentManager = new PaymentManager(deployer);
        console.log("PaymentManager deployed at:", address(paymentManager));

        // Step 2: Configure cross-contract permissions

        // ConsensusEngine: set TaskManager as authorized caller, oracle as deployer (backend)
        consensusEngine.setTaskManager(address(taskManager));
        consensusEngine.setOracleConnector(deployer);
        console.log("ConsensusEngine: TaskManager and Oracle configured");

        // LLMRegistry: set ReputationSystem address
        llmRegistry.setReputationSystem(address(reputationSystem));
        console.log("LLMRegistry: ReputationSystem configured");

        // ReputationSystem: authorize ConsensusEngine and deployer (backend)
        reputationSystem.setAuthorized(address(consensusEngine), true);
        reputationSystem.setAuthorized(deployer, true);
        console.log("ReputationSystem: authorized ConsensusEngine + deployer");

        // TaskManager: authorize deployer (backend)
        // deployer is already authorized in constructor, but explicit for clarity
        taskManager.setAuthorized(deployer, true);
        console.log("TaskManager: deployer authorized");

        vm.stopBroadcast();

        // Output
        console.log("=== DEPLOYMENT COMPLETE ===");
        console.log("LLM_REGISTRY=", address(llmRegistry));
        console.log("REPUTATION_SYSTEM=", address(reputationSystem));
        console.log("TASK_MANAGER=", address(taskManager));
        console.log("CONSENSUS_ENGINE=", address(consensusEngine));
        console.log("PAYMENT_MANAGER=", address(paymentManager));
        console.log("OPERATOR (backend)=", deployer);
    }
}
