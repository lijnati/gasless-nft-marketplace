const { ethers } = require("hardhat");

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("Deploying contracts with the account:", deployer.address);
    console.log("Account balance:", (await ethers.provider.getBalance(deployer.address)).toString());

    const GaslessMarketplace = await ethers.getContractFactory("GaslessMarketplace");
    const marketplace = await GaslessMarketplace.deploy();
    await marketplace.waitForDeployment();
    const marketplaceAddress = await marketplace.getAddress();
    console.log("GaslessMarketplace deployed to:", marketplaceAddress);

    const MockNFT = await ethers.getContractFactory("MockNFT");
    const mockNFT = await MockNFT.deploy();
    await mockNFT.waitForDeployment();
    const nftAddress = await mockNFT.getAddress();
    console.log("MockNFT deployed to:", nftAddress);

    console.log("\nUpdate these in frontend/pages/index.tsx:");
    console.log(`const MARKETPLACE_ADDRESS = "${marketplaceAddress}";`);
    console.log(`const NFT_ADDRESS = "${nftAddress}";`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
