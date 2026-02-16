// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Script.sol";
import "../src/TokenEconomics.sol";

contract DeployTokenEconomics is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address aionToken = vm.envAddress("AION_TOKEN_ADDRESS");

        vm.startBroadcast(deployerPrivateKey);

        TokenEconomics tokenEconomics = new TokenEconomics(aionToken);
        console.log("TokenEconomics deployed at:", address(tokenEconomics));
        console.log("AION Token:", aionToken);

        vm.stopBroadcast();
    }
}
