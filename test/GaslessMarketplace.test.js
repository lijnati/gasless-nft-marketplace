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
                { name: "nonce", type: "uint256" }, // Added nonce
            ],
        };

        // Mint NFT to seller
        const tx = await mockNFT.connect(seller).mint(); // ID 0
        await tx.wait();

        // Approve marketplace
        await mockNFT.connect(seller).setApprovalForAll(await marketplace.getAddress(), true);
    });

    it("should buy item with valid signature and nonce", async function () {
        const tokenId = 0;
        const price = ethers.parseEther("1.0");
        const deadline = Math.floor(Date.now() / 1000) + 3600;
        const nonce = 123;

        const listing = {
            seller: seller.address,
            nftContract: await mockNFT.getAddress(),
            tokenId: tokenId,
            price: price,
            deadline: deadline,
            nonce: nonce,
        };

        const signature = await seller.signTypedData(domain, types, listing);
        const { v, r, s } = ethers.Signature.from(signature);

        await expect(marketplace.connect(buyer).buyItem(listing, v, r, s, { value: price }))
            .to.emit(marketplace, "ItemSold")
            .withArgs(seller.address, buyer.address, await mockNFT.getAddress(), tokenId, price);

        expect(await mockNFT.ownerOf(tokenId)).to.equal(buyer.address);
    });

    it("should prevent replay attacks (nonce used)", async function () {
        const tokenId = 0;
        const price = ethers.parseEther("1.0");
        const deadline = Math.floor(Date.now() / 1000) + 3600;
        const nonce = 456;

        const listing = {
            seller: seller.address,
            nftContract: await mockNFT.getAddress(),
            tokenId: tokenId,
            price: price,
            deadline: deadline,
            nonce: nonce,
        };

        const signature = await seller.signTypedData(domain, types, listing);
        const { v, r, s } = ethers.Signature.from(signature);

        // First buy - successful
        await marketplace.connect(buyer).buyItem(listing, v, r, s, { value: price });

        // Transfer NFT back to seller to simulate "replay" condition (seller has it again)
        await mockNFT.connect(buyer).transferFrom(buyer.address, seller.address, tokenId);

        // Second buy - should fail due to used nonce
        await expect(
            marketplace.connect(buyer).buyItem(listing, v, r, s, { value: price })
        ).to.be.revertedWith("Nonce already used or cancelled");
    });

    it("should allow seller to cancel listing", async function () {
        const nonce = 789;

        // Cancel logic
        await expect(marketplace.connect(seller).cancelListing(nonce))
            .to.emit(marketplace, "ListingCancelled")
            .withArgs(seller.address, nonce);

        // Verify state
        const isUsed = await marketplace.isNonceUsed(seller.address, nonce);
        expect(isUsed).to.be.true;
    });

    it("should fail buy if listing was cancelled", async function () {
        const tokenId = 0;
        const price = ethers.parseEther("1.0");
        const deadline = Math.floor(Date.now() / 1000) + 3600;
        const nonce = 999;

        const listing = {
            seller: seller.address,
            nftContract: await mockNFT.getAddress(),
            tokenId: tokenId,
            price: price,
            deadline: deadline,
            nonce: nonce,
        };

        // Cancel first
        await marketplace.connect(seller).cancelListing(nonce);

        const signature = await seller.signTypedData(domain, types, listing);
        const { v, r, s } = ethers.Signature.from(signature);

        // Attempt buy
        await expect(
            marketplace.connect(buyer).buyItem(listing, v, r, s, { value: price })
        ).to.be.revertedWith("Nonce already used or cancelled");
    });
});
