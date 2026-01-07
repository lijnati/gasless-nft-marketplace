import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import Head from 'next/head';

const MARKETPLACE_ADDRESS = "0xE3D1924851455ec3E6Ce46e94d1AC64e993DF5a6";
const NFT_ADDRESS = "0x1406D89F4a2EF33dF9e299D8D687656887Ae5041";

const MARKETPLACE_ABI = [
  "function buyItem((address seller, address nftContract, uint256 tokenId, uint256 price, uint256 deadline, uint256 nonce) listing, uint8 v, bytes32 r, bytes32 s) external payable",
  "function cancelListing(uint256 nonce) external",
  "function isNonceUsed(address seller, uint256 nonce) external view returns (bool)"
];

const NFT_ABI = [
  "function mint() public returns (uint256)",
  "function ownerOf(uint256 tokenId) public view returns (address)",
  "function setApprovalForAll(address operator, bool approved) public",
  "function isApprovedForAll(address owner, address operator) public view returns (bool)"
];

export default function Home() {
  const [account, setAccount] = useState("");
  const [tokenId, setTokenId] = useState("");
  const [price, setPrice] = useState("");
  const [listings, setListings] = useState([]);
  const [status, setStatus] = useState("");

  const connectWallet = async () => {
    if (window.ethereum) {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      setAccount(accounts[0]);
    }
  };

  const createListing = async () => {
    try {
      setStatus("Preparing listing...");
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();

      const nftContract = new ethers.Contract(NFT_ADDRESS, NFT_ABI, signer);

      // 1. Check/Set Approval
      const isApproved = await nftContract.isApprovedForAll(account, MARKETPLACE_ADDRESS);
      if (!isApproved) {
        setStatus("Approving marketplace...");
        const tx = await nftContract.setApprovalForAll(MARKETPLACE_ADDRESS, true);
        await tx.wait();
      }

      // 2. Sign Listing
      const network = await provider.getNetwork();
      const domain = {
        name: "GaslessMarketplace",
        version: "1",
        chainId: network.chainId,
        verifyingContract: MARKETPLACE_ADDRESS,
      };

      const types = {
        Listing: [
          { name: "seller", type: "address" },
          { name: "nftContract", type: "address" },
          { name: "tokenId", type: "uint256" },
          { name: "price", type: "uint256" },
          { name: "deadline", type: "uint256" },
          { name: "nonce", type: "uint256" },
        ],
      };

      const deadline = Math.floor(Date.now() / 1000) + 3600; // 1 hour
      const nonce = Date.now(); // Simple nonce based on timestamp for demo

      const listing = {
        seller: account,
        nftContract: NFT_ADDRESS,
        tokenId: parseInt(tokenId),
        price: ethers.parseEther(price),
        deadline: deadline,
        nonce: nonce,
      };

      setStatus("Please sign the message in your wallet...");
      const signature = await signer.signTypedData(domain, types, listing);
      const sig = ethers.Signature.from(signature);

      const newListing = {
        ...listing,
        displayPrice: price,
        sigV: sig.v,
        sigR: sig.r,
        sigS: sig.s,
        id: nonce
      };

      setListings([...listings, newListing]);
      setStatus("Listing created successfully (Off-chain)!");
    } catch (err) {
      console.error(err);
      setStatus("Error: " + err.message);
    }
  };

  const buyItem = async (listing) => {
    try {
      setStatus("Processing purchase...");
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(MARKETPLACE_ADDRESS, MARKETPLACE_ABI, signer);

      
      const tx = await contract.buyItem(
        {
          seller: listing.seller,
          nftContract: listing.nftContract,
          tokenId: listing.tokenId,
          price: listing.price,
          deadline: listing.deadline,
          nonce: listing.nonce
        },
        listing.sigV,
        listing.sigR,
        listing.sigS,
        {
          value: listing.price,
          gasLimit: 300000 // Forced gas limit to bypass estimation alert
        }
      );

      setStatus("Transaction sent. Waiting for confirmation...");
      await tx.wait();
      setStatus("Purchase successful!");
      setListings(listings.filter(l => l.id !== listing.id));
    } catch (err) {
      console.error("Purchase Error Detail:", err);
      // Try to extract the revert reason
      const reason = err.reason || err.message;
      setStatus("Error: " + (reason.includes("user rejected") ? "Transaction Rejected" : reason));
    }
  };

  const mintNFT = async () => {
    try {
      setStatus("Minting NFT...");
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(NFT_ADDRESS, NFT_ABI, signer);
      const tx = await contract.mint();
      await tx.wait();
      setStatus("NFT Minted! Check your wallet.");
    } catch (err) {
      setStatus("Error: " + err.message);
    }
  };

  return (
    <div className="container">
      <Head>
        <title>Gasless NFT | Premium Marketplace</title>
      </Head>

      <nav className="nav">
        <h2 className="title-gradient">Gasless Market</h2>
        {account ? (
          <span className="badge">{account.slice(0, 6)}...{account.slice(-4)}</span>
        ) : (
          <button onClick={connectWallet}>Connect Wallet</button>
        )}
      </nav>

      <main>
        <div className="grid">
          <section className="glass-card">
            <h3>List Your NFT</h3>
            <p style={{ color: 'var(--text-dim)', marginBottom: '1.5rem' }}>Sell without paying gas fees</p>
            <input
              placeholder="Token ID"
              value={tokenId}
              onChange={(e) => setTokenId(e.target.value)}
            />
            <input
              placeholder="Price (ETH)"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
            <button onClick={createListing} disabled={!account}>Create Signed Listing</button>
            <div style={{ marginTop: '1rem' }}>
              <button onClick={mintNFT} style={{ background: 'var(--secondary-gradient)', width: '100%' }}>Mint Mock NFT First</button>
            </div>
          </section>

          <section>
            <h3>Live Listings</h3>
            {listings.length === 0 && <p style={{ color: 'var(--text-dim)', marginTop: '1rem' }}>No listings yet.</p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
              {listings.map((l) => (
                <div key={l.id} className="glass-card" style={{ padding: '1.2rem' }}>
                  <p><strong>NFT #{l.tokenId}</strong></p>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-dim)' }}>Seller: {l.seller.slice(0, 8)}...</p>
                  <p style={{ margin: '0.8rem 0' }}>Price: <span className="badge">{l.displayPrice} ETH</span></p>
                  <button onClick={() => buyItem(l)} style={{ padding: '0.5rem 1rem' }}>Buy Now (Pays Gas)</button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {status && (
          <div style={{
            position: 'fixed',
            bottom: '2rem',
            right: '2rem',
            background: 'rgba(0,0,0,0.8)',
            padding: '1rem 2rem',
            borderRadius: '12px',
            borderLeft: '4px solid var(--accent)',
            animation: 'slideIn 0.3s ease-out'
          }}>
            {status}
          </div>
        )}
      </main>

      <style jsx global>{`
        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
