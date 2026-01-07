const { ethers } = require("hardhat");

async function main() {
    const hash = ethers.keccak256(
        ethers.toUtf8Bytes("Listing(address seller,address nftContract,uint256 tokenId,uint256 price,uint256 deadline)")
    );
    console.log("Calculated Hash:", hash);

    const expected = "0x5d23340f1a41f6a1d82c0022067d30ca789c656d010c7937402dc45c47941ca9";
    console.log("Expected Hash:  ", expected);
    console.log("Match:", hash === expected);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
