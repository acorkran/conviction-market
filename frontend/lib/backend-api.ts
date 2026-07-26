/**
 * Backend API client for UMA attestation service
 */

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:7200';

export interface StakerInfo {
  address: string;
  stake: string;
  stakeWei: string;
  isStaker: boolean;
  delegate: string | null;
  lastUpdated: number;
}

export interface StakerQualification {
  isQualified: boolean;
  stake: string;
  required: string;
  deficit: string;
}

export interface StakerAttestation {
  type: 'uma_staker';
  address: string;
  contractAddress: string;
  bountyId: number;
  stake: string;
  isQualified: boolean;
  timestamp: number;
  expiresAt: number;
  chainId: number;
}

export interface SignedAttestation {
  attestation: StakerAttestation;
  signature: string;
  contractData: {
    stakedAmount: string;
    attestationTimestamp: number;
    expiresAt: number;
    signature: string;
  };
  attestorAddress: string;
}

export interface DisputeStatus {
  questionId: string;
  isDisputed: boolean;
  disputeCount: number;
  isResolved: boolean;
}

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'error';
  services: {
    ethereum: { status: string; blockNumber?: number };
    polygon: { status: string; blockNumber?: number };
    subgraph: { status: string };
    attestor: { status: string; address?: string };
  };
}

export interface BackendConfig {
  attestorAddress: string;
  minUmaStake: {
    wei: string;
    formatted: string;
  };
  attestationValiditySeconds: number;
}

class BackendApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = BACKEND_URL) {
    this.baseUrl = baseUrl;
  }

  private async fetch<T>(path: string, options?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Unknown error' }));
      throw new Error(error.message || `API error: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
  }

  // Staker endpoints
  async getStakerInfo(address: string): Promise<StakerInfo> {
    return this.fetch<StakerInfo>(`/api/v1/staker/${address}`);
  }

  async checkStakerQualification(address: string, minStake?: string): Promise<StakerQualification> {
    const params = minStake ? `?minStake=${minStake}` : '';
    return this.fetch<StakerQualification>(`/api/v1/staker/${address}/qualified${params}`);
  }

  async getStakerAttestation(
    address: string,
    bountyId: number,
    contractAddress: string,
    minStakeRequired?: string,
  ): Promise<SignedAttestation> {
    return this.fetch<SignedAttestation>(`/api/v1/staker/${address}/attestation`, {
      method: 'POST',
      body: JSON.stringify({ bountyId, contractAddress, minStakeRequired }),
    });
  }

  // Market endpoints
  async getMarketStatus(questionId: string): Promise<{
    questionId: string;
    questionData: any;
    disputeStatus: DisputeStatus;
  }> {
    return this.fetch(`/api/v1/market/${questionId}`);
  }

  async checkDisputeStatus(questionId: string): Promise<DisputeStatus> {
    return this.fetch<DisputeStatus>(`/api/v1/market/${questionId}/disputed`);
  }

  // Health endpoints
  async getHealth(): Promise<HealthStatus> {
    const response = await fetch(`${this.baseUrl}/api/v1/health/detailed`);
    return response.json();
  }

  async getConfig(): Promise<BackendConfig> {
    return this.fetch<BackendConfig>('/api/v1/dashboard/config');
  }
}

// Export singleton instance
export const backendApi = new BackendApiClient();

// Export class for custom instances
export { BackendApiClient };
