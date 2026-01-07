const { ethers } = require("hardhat");

async function main() {
    const GaslessMarketplace = await ethers.getContractFactory("GaslessMarketplace");
    const marketplace = await GaslessMarketplace.deploy();
    await marketplace.waitForDeployment();
    console.log("GaslessMarketplace deployed to:", await marketplace.getAddress());

    const MockNFT = await ethers.getContractFactory("MockNFT");
    const mockNFT = await MockNFT.deploy();
    await mockNFT.waitForDeployment();
    console.log("MockNFT deployed to:", await mockNFT.getAddress());
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
