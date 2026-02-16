#!/bin/bash
# Generate Ethereum wallet address and private key
cd "$(dirname "$0")"
npx tsx -e "
import { randomBytes } from 'crypto';
import { keccak256 } from 'js-sha3';
import { secp256k1 } from 'ethereum-cryptography/secp256k1.js';

const privateKey = '0x' + randomBytes(32).toString('hex');
const publicKey = secp256k1.getPublicKey(privateKey.slice(2), false).slice(1);
const address = '0x' + keccak256(publicKey).slice(-40);

console.log('BACKEND_ADDRESS=' + address);
console.log('BACKEND_PRIVATE_KEY=' + privateKey);
"
