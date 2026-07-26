// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title IUMAAttestation
/// @notice Interface for UMA staker attestation verification
/// @dev Backend signs attestations, contract verifies signatures
interface IUMAAttestation {
    /// @notice Attestation data for UMA staker verification
    /// @param stakerAddress The address being attested as a staker
    /// @param stakedAmount The amount of UMA staked (in wei)
    /// @param timestamp When the attestation was created
    /// @param expiresAt When the attestation expires
    struct StakerAttestation {
        address stakerAddress;
        uint256 stakedAmount;
        uint256 timestamp;
        uint256 expiresAt;
    }

    /// @notice Emitted when a trusted attestor is set
    event TrustedAttestorUpdated(address indexed oldAttestor, address indexed newAttestor);

    /// @notice Emitted when minimum UMA stake requirement is updated
    event MinUmaStakeUpdated(uint256 oldAmount, uint256 newAmount);

    /// @notice Emitted when UMA bonus is claimed
    event UmaBonusClaimed(
        uint256 indexed bountyId,
        address indexed expressor,
        uint256 baseAmount,
        uint256 bonusAmount,
        uint256 totalPayout
    );

    /// @notice Get the trusted attestor address
    function trustedAttestor() external view returns (address);

    /// @notice Get the minimum UMA stake required for bonus eligibility
    function minUmaStake() external view returns (uint256);

    /// @notice Verify an attestation signature
    /// @param attestation The attestation data
    /// @param signature The backend's signature
    /// @return valid Whether the attestation is valid
    function verifyStakerAttestation(
        StakerAttestation calldata attestation,
        bytes calldata signature
    ) external view returns (bool valid);
}
