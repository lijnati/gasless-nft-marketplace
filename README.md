# Gasless NFT Marketplace

A decentralized marketplace where sellers can list items by signing a message (**EIP-712**), paying zero gas. The buyer pays the gas fee when the transaction is executed on-chain.

## Features
- **Gasless Listings**: Sellers sign structured data (EIP-712).
- **Nonce Protection**: Prevents replay attacks and allows safe cancellations.
- **Order Cancellation**: Sellers can invalidate their listings on-chain.
- **Next.js Frontend**: A modern, glassmorphism-themed UI.

## Tech Stack
- **Solidity**: Smart contracts (OpenZeppelin + EIP712).
- **Hardhat**: Development environment & tests.
- **Ethers.js**: Frontend blockchain interaction.
- **Next.js**: User interface.

## Getting Started

### 1. Smart Contracts
```bash
# Install dependencies
npm install

# Run tests
npx hardhat test

# Deploy to local network
npx hardhat node
npx hardhat run scripts/deploy.js --network localhost

# Deploy to Sepolia
# 1. Fill in .env with your SEPOLIA_RPC_URL and PRIVATE_KEY
# 2. Run deployment
npx hardhat run scripts/deploy.js --network sepolia
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

### 3. Usage (Sepolia)
1. Open [http://localhost:3000](http://localhost:3000).
2. Connect MetaMask and switch to **Sepolia Testnet**.
3. Ensure you have Sepolia ETH.
4. Mint a Mock NFT.
5. Create a listing (Signs an EIP-712 message).
6. Another user (or another account) can buy it by paying the Sepolia gas fees.
