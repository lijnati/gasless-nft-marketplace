// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";

contract GaslessMarketplace is EIP712 {
    using ECDSA for bytes32;

    struct Listing {
        address seller;
        address nftContract;
        uint256 tokenId;
        uint256 price;
        uint256 deadline;
    }

    // keccak256("Listing(address seller,address nftContract,uint256 tokenId,uint256 price,uint256 deadline)")
    bytes32 private constant LISTING_TYPEHASH =
        0x3e7ea13bf55fc00182609b85c2a61fc30ef068f41bbf36df862eeff3a290e2d8;

    event ItemSold(
        address indexed seller,
        address indexed buyer,
        address indexed nftContract,
        uint256 tokenId,
        uint256 price
    );

    constructor() EIP712("GaslessMarketplace", "1") {}

    function buyItem(
        Listing calldata listing,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external payable {
        // Function executed by the buyer, who pays the gas
        require(block.timestamp <= listing.deadline, "Listing expired");
        require(msg.value >= listing.price, "Insufficient funds sent");

        // Verify signature
        bytes32 digest = _hashTypedDataV4(
            keccak256(
                abi.encode(
                    LISTING_TYPEHASH,
                    listing.seller,
                    listing.nftContract,
                    listing.tokenId,
                    listing.price,
                    listing.deadline
                )
            )
        );

        address signer = ECDSA.recover(digest, v, r, s);
        require(
            signer == listing.seller,
            "Invalid signature or unauthorized seller"
        );
        require(signer != address(0), "Invalid signer");

        // Execute trade
        // 1. Transfer value to seller
        // Note: In production, consider PullPayment for security against reentrancy/DoS in transfer
        (bool sent, ) = payable(listing.seller).call{value: listing.price}("");
        require(sent, "Failed to send Ether to seller");

        // 2. Transfer NFT from seller to buyer
        // The seller must have approved the marketplace contract to spend this token
        IERC721(listing.nftContract).safeTransferFrom(
            listing.seller,
            msg.sender,
            listing.tokenId
        );

        emit ItemSold(
            listing.seller,
            msg.sender,
            listing.nftContract,
            listing.tokenId,
            listing.price
        );

        // Refund excess payment
        if (msg.value > listing.price) {
            (bool refunded, ) = payable(msg.sender).call{
                value: msg.value - listing.price
            }("");
            require(refunded, "Failed to refund excess Ether");
        }
    }
}
