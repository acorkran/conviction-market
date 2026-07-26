"use client";

import { useState, useEffect, useCallback } from "react";
import { useAccount } from "wagmi";
import { backendApi, StakerInfo, StakerQualification, SignedAttestation } from "@/lib/backend-api";

/**
 * Hook to check UMA staker status
 */
export function useUmaStakerInfo() {
  const { address } = useAccount();
  const [stakerInfo, setStakerInfo] = useState<StakerInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStakerInfo = useCallback(async () => {
    if (!address) {
      setStakerInfo(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const info = await backendApi.getStakerInfo(address);
      setStakerInfo(info);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch staker info");
      setStakerInfo(null);
    } finally {
      setIsLoading(false);
    }
  }, [address]);

  useEffect(() => {
    fetchStakerInfo();
  }, [fetchStakerInfo]);

  return {
    stakerInfo,
    isLoading,
    error,
    refetch: fetchStakerInfo,
    isStaker: stakerInfo?.isStaker || false,
    stake: stakerInfo?.stake || "0",
  };
}

/**
 * Hook to check UMA staker qualification for bonus
 */
export function useUmaStakerQualification(minStake?: string) {
  const { address } = useAccount();
  const [qualification, setQualification] = useState<StakerQualification | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkQualification = useCallback(async () => {
    if (!address) {
      setQualification(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await backendApi.checkStakerQualification(address, minStake);
      setQualification(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to check qualification");
      setQualification(null);
    } finally {
      setIsLoading(false);
    }
  }, [address, minStake]);

  useEffect(() => {
    checkQualification();
  }, [checkQualification]);

  return {
    qualification,
    isLoading,
    error,
    refetch: checkQualification,
    isQualified: qualification?.isQualified || false,
  };
}

/**
 * Hook to get UMA staker attestation for claiming
 */
export function useUmaAttestation() {
  const { address } = useAccount();
  const [attestation, setAttestation] = useState<SignedAttestation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAttestation = useCallback(async (
    bountyId: number,
    contractAddress: string,
    minStakeRequired?: string,
  ) => {
    if (!address) {
      setError("No wallet connected");
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await backendApi.getStakerAttestation(address, bountyId, contractAddress, minStakeRequired);
      setAttestation(result);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to get attestation";
      setError(errorMessage);
      setAttestation(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [address]);

  const clearAttestation = useCallback(() => {
    setAttestation(null);
    setError(null);
  }, []);

  return {
    attestation,
    isLoading,
    error,
    fetchAttestation,
    clearAttestation,
    isQualified: attestation?.attestation.isQualified || false,
    contractData: attestation?.contractData || null,
  };
}

/**
 * Hook to check if a market was disputed
 */
export function useMarketDisputeStatus(questionId: string | null) {
  const [isDisputed, setIsDisputed] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkDispute = useCallback(async () => {
    if (!questionId) {
      setIsDisputed(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const status = await backendApi.checkDisputeStatus(questionId);
      setIsDisputed(status.isDisputed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to check dispute status");
      setIsDisputed(null);
    } finally {
      setIsLoading(false);
    }
  }, [questionId]);

  useEffect(() => {
    checkDispute();
  }, [checkDispute]);

  return {
    isDisputed,
    isLoading,
    error,
    refetch: checkDispute,
  };
}
