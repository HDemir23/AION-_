const hre = require("hardhat");

async function main() {
  console.log("🚀 Deploying contracts to Monad Testnet...");
  console.log("Network:", (await hre.ethers.provider.getNetwork()).name);
  console.log("Chain ID:", (await hre.ethers.provider.getNetwork()).chainId);

  // Deploy LLMRegistry
  console.log("\n📦 Deploying LLMRegistry...");
  const LLMRegistry = await hre.ethers.deployContract("LLMRegistry");
  await LLMRegistry.waitForDeployment();
  const llmRegistryAddress = await LLMRegistry.getAddress();
  console.log("✅ LLMRegistry deployed to:", llmRegistryAddress);

  // Deploy ReputationSystem
  console.log("\n📦 Deploying ReputationSystem...");
  const ReputationSystem = await hre.ethers.deployContract("ReputationSystem");
  await ReputationSystem.waitForDeployment();
  const reputationAddress = await ReputationSystem.getAddress();
  console.log("✅ ReputationSystem deployed to:", reputationAddress);

  // Deploy ConsensusEngine
  console.log("\n📦 Deploying ConsensusEngine...");
  const ConsensusEngine = await hre.ethers.deployContract("ConsensusEngine");
  await ConsensusEngine.waitForDeployment();
  const consensusAddress = await ConsensusEngine.getAddress();
  console.log("✅ ConsensusEngine deployed to:", consensusAddress);

  // Deploy TaskManager
  console.log("\n📦 Deploying TaskManager...");
  const TaskManager = await hre.ethers.deployContract("TaskManager");
  await TaskManager.waitForDeployment();
  const taskManagerAddress = await TaskManager.getAddress();
  console.log("✅ TaskManager deployed to:", taskManagerAddress);

  console.log("\n🎉 All contracts deployed successfully!");
  console.log("\n📝 Copy these addresses to your .env file:");
  console.log("========================");
  console.log(`NEXT_PUBLIC_LLM_REGISTRY_ADDRESS=${llmRegistryAddress}`);
  console.log(`NEXT_PUBLIC_REPUTATION_SYSTEM_ADDRESS=${reputationAddress}`);
  console.log(`NEXT_PUBLIC_CONSENSUS_ENGINE_ADDRESS=${consensusAddress}`);
  console.log(`NEXT_PUBLIC_TASK_MANAGER_ADDRESS=${taskManagerAddress}`);
  console.log("========================");

  // Verify contracts (optional, if API key is set)
  if (process.env.MONADSCAN_API_KEY) {
    console.log("\n🔍 Verifying contracts on block explorer...");
    // Add verification logic here if Monad has a block explorer
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
