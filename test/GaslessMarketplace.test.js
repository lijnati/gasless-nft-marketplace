const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("GaslessMarketplace", function () {
    let marketplace;
    let mockNFT;
    let owner, seller, buyer;
    let domain;
    let types;

    beforeEach(async function () {
        [owner, seller, buyer] = await ethers.getSigners();

        const GaslessMarketplace = await ethers.getContractFactory("GaslessMarketplace");
        marketplace = await GaslessMarketplace.deploy();

        const MockNFT = await ethers.getContractFactory("MockNFT");
        mockNFT = await MockNFT.deploy();

        domain = {
            name: "GaslessMarketplace",
            version: "1",
            chainId: (await ethers.provider.getNetwork()).chainId,
            verifyingContract: await marketplace.getAddress(),
        };

        types = {
            Listing: [
                { name: "seller", type: "address" },
                { name: "nftContract", type: "address" },
                { name: "tokenId", type: "uint256" },
                { name: "price", type: "uint256" },
                { name: "deadline", type: "uint256" },
            ],
        };

        // Mint NFT to seller
        const tx = await mockNFT.connect(seller).mint(); // ID 0
        await tx.wait();

        // Approve marketplace
        await mockNFT.connect(seller).setApprovalForAll(await marketplace.getAddress(), true);
    });

    it("should buy item with valid signature", async function () {
        const tokenId = 0;
        const price = ethers.parseEther("1.0");
        const deadline = Math.floor(Date.now() / 1000) + 3600;

        const listing = {
            seller: seller.address,
            nftContract: await mockNFT.getAddress(),
            tokenId: tokenId,
            price: price,
            deadline: deadline,
        };

        // Sign the typed data
        const signature = await seller.signTypedData(domain, types, listing);
        const { v, r, s } = ethers.Signature.from(signature);

        // Initial Balances
        const sellerBalanceBefore = await ethers.provider.getBalance(seller.address);

        // Execute Buy
        const tx = await marketplace.connect(buyer).buyItem(listing, v, r, s, { value: price });
        await tx.wait();

        // Check ownership
        expect(await mockNFT.ownerOf(tokenId)).to.equal(buyer.address);

        // Check seller received funds
        const sellerBalanceAfter = await ethers.provider.getBalance(seller.address);
        expect(sellerBalanceAfter).to.equal(sellerBalanceBefore + price);
    });

    it("should fail with invalid signature", async function () {
        const tokenId = 0;
        const price = ethers.parseEther("1.0");
        const deadline = Math.floor(Date.now() / 1000) + 3600;

        const listing = {
            seller: seller.address,
            nftContract: await mockNFT.getAddress(),
            tokenId: tokenId,
            price: price,
            deadline: deadline,
        };

        // Sign with WRONG signer (buyer)
        const signature = await buyer.signTypedData(domain, types, listing);
        const { v, r, s } = ethers.Signature.from(signature);

        await expect(
            marketplace.connect(buyer).buyItem(listing, v, r, s, { value: price })
        ).to.be.revertedWith("Invalid signature or unauthorized seller");
    });

    it("should fail if price is insufficient", async function () {
        const tokenId = 0;
        const price = ethers.parseEther("1.0");
        const deadline = Math.floor(Date.now() / 1000) + 3600;

        const listing = {
            seller: seller.address,
            nftContract: await mockNFT.getAddress(),
            tokenId: tokenId,
            price: price,
            deadline: deadline,
        };

        const signature = await seller.signTypedData(domain, types, listing);
        const { v, r, s } = ethers.Signature.from(signature);

        await expect(
            marketplace.connect(buyer).buyItem(listing, v, r, s, { value: ethers.parseEther("0.5") })
        ).to.be.revertedWith("Insufficient funds sent");
    });

    it("should fail if deadline passed", async function () {
        const tokenId = 0;
        const price = ethers.parseEther("1.0");
        const deadline = Math.floor(Date.now() / 1000) - 3600; // Passed

        const listing = {
            seller: seller.address,
            nftContract: await mockNFT.getAddress(),
            tokenId: tokenId,
            price: price,
            deadline: deadline,
        };

        const signature = await seller.signTypedData(domain, types, listing);
        const { v, r, s } = ethers.Signature.from(signature);

        await expect(
            marketplace.connect(buyer).buyItem(listing, v, r, s, { value: price })
        ).to.be.revertedWith("Listing expired");
    });
});
