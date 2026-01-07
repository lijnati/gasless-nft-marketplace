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
        uint256 nonce;
    }

    // keccak256("Listing(address seller,address nftContract,uint256 tokenId,uint256 price,uint256 deadline,uint256 nonce)")
    bytes32 private constant LISTING_TYPEHASH =
        0xd6a61de103aa4542a536891cb4b4ca305a7a1848539b78e0d73cde4d01e86083;

    mapping(address => mapping(uint256 => bool)) public isNonceUsed;

    event ItemSold(
        address indexed seller,
        address indexed buyer,
        address indexed nftContract,
        uint256 tokenId,
        uint256 price
    );
    event ListingCancelled(address indexed seller, uint256 nonce);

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
        require(
            !isNonceUsed[listing.seller][listing.nonce],
            "Nonce already used or cancelled"
        );

        // Verify signature
        bytes32 digest = _hashTypedDataV4(
            keccak256(
                abi.encode(
                    LISTING_TYPEHASH,
                    listing.seller,
                    listing.nftContract,
                    listing.tokenId,
                    listing.price,
                    listing.deadline,
                    listing.nonce
                )
            )
        );

        address signer = ECDSA.recover(digest, v, r, s);
        require(
            signer == listing.seller,
            "Invalid signature or unauthorized seller"
        );
        require(signer != address(0), "Invalid signer");

        // Mark nonce as used to prevent replay
        isNonceUsed[listing.seller][listing.nonce] = true;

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

    function cancelListing(uint256 nonce) external {
        require(
            !isNonceUsed[msg.sender][nonce],
            "Nonce already used or cancelled"
        );
        isNonceUsed[msg.sender][nonce] = true;
        emit ListingCancelled(msg.sender, nonce);
    }
}
