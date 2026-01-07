const { ethers } = require("hardhat");

async function main() {
    const hash = ethers.keccak256(
        ethers.toUtf8Bytes("Listing(address seller,address nftContract,uint256 tokenId,uint256 price,uint256 deadline,uint256 nonce)")
    );
    console.log("Calculated Hash:", hash);

    const expected = "0x6e71edae12b1b97f4d1f60370fef10105faef99e7c7a98eb333066d5402a5c48";
    console.log("Expected Hash:  ", expected);
    console.log("Match:", hash === expected);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
