"use client";

import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { Address, formatUnits, parseUnits } from "viem";
import {
  useContractOwner,
  useContracts,
  useFeeCollector,
  useAllowSelfDealing,
  useConvictionPointsAddress,
  useTrustedAttestor,
  useMinUmaStake,
  usePaused,
  useAdapterEnabled,
  useSetFeeCollector,
  useSetAllowSelfDealing,
  useSetConvictionPoints,
  useSetTrustedAttestor,
  useSetMinUmaStake,
  useSetAdapterEnabled,
  usePauseContract,
  useUnpauseContract,
} from "@/hooks/useConvictionMarket";
import {
  useSubgraphProtocolStats,
  useSubgraphDailyStats,
  useSubgraphRecentEvents,
} from "@/hooks/useSubgraph";
import { formatUSDC, formatAddress } from "@/lib/utils";

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-gray-800 rounded-lg p-4 sm:p-6 border border-gray-700">
      <p className="text-gray-400 text-sm mb-1">{label}</p>
      <p className="text-white text-xl sm:text-2xl font-bold">{value}</p>
      {sub && <p className="text-gray-500 text-xs mt-1">{sub}</p>}
    </div>
  );
}

function TxLink({ hash }: { hash: string }) {
  return (
    <a
      href={`https://amoy.polygonscan.com/tx/${hash}`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-blue-400 hover:text-blue-300 font-mono text-xs ml-2"
    >
      {hash.slice(0, 10)}...
    </a>
  );
}

function AddressLink({ addr }: { addr: string }) {
  return (
    <a
      href={`https://amoy.polygonscan.com/address/${addr}`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-blue-400 hover:text-blue-300 font-mono text-sm"
    >
      {formatAddress(addr)}
    </a>
  );
}

function SettingRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-4 border-b border-gray-700/50 last:border-b-0">
      {children}
    </div>
  );
}

function ContractSettings() {
  const contracts = useContracts();

  // Read hooks
  const { data: feeCollector, refetch: refetchFeeCollector } = useFeeCollector();
  const { data: allowSelfDealing, refetch: refetchAllowSelfDealing } = useAllowSelfDealing();
  const { data: convictionPointsAddr, refetch: refetchCP } = useConvictionPointsAddress();
  const { data: trustedAttestor, refetch: refetchAttestor, isError: attestorError } = useTrustedAttestor();
  const { data: minUmaStake, refetch: refetchMinStake, isError: minStakeError } = useMinUmaStake();
  const { data: paused, refetch: refetchPaused } = usePaused();
  const { data: polyAdapterEnabled, refetch: refetchPolyAdapter } = useAdapterEnabled(contracts.polymarketAdapter);

  // Write hooks
  const pauseHook = usePauseContract();
  const unpauseHook = useUnpauseContract();
  const setFeeCollectorHook = useSetFeeCollector();
  const setAllowSelfDealingHook = useSetAllowSelfDealing();
  const setCPHook = useSetConvictionPoints();
  const setAttestorHook = useSetTrustedAttestor();
  const setMinStakeHook = useSetMinUmaStake();
  const setAdapterHook = useSetAdapterEnabled();

  // Edit state
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editFeeCollector, setEditFeeCollector] = useState("");
  const [editCP, setEditCP] = useState("");
  const [editAttestor, setEditAttestor] = useState("");
  const [editMinStake, setEditMinStake] = useState("");
  const [customAdapter, setCustomAdapter] = useState("");
  const { data: customAdapterEnabled, refetch: refetchCustomAdapter } = useAdapterEnabled(
    customAdapter && customAdapter.startsWith("0x") && customAdapter.length === 42
      ? (customAdapter as Address)
      : undefined
  );

  // Refetch on success
  useEffect(() => { if (pauseHook.isSuccess) refetchPaused(); }, [pauseHook.isSuccess]);
  useEffect(() => { if (unpauseHook.isSuccess) refetchPaused(); }, [unpauseHook.isSuccess]);
  useEffect(() => { if (setFeeCollectorHook.isSuccess) { refetchFeeCollector(); setEditingField(null); } }, [setFeeCollectorHook.isSuccess]);
  useEffect(() => { if (setAllowSelfDealingHook.isSuccess) refetchAllowSelfDealing(); }, [setAllowSelfDealingHook.isSuccess]);
  useEffect(() => { if (setCPHook.isSuccess) { refetchCP(); setEditingField(null); } }, [setCPHook.isSuccess]);
  useEffect(() => { if (setAttestorHook.isSuccess) { refetchAttestor(); setEditingField(null); } }, [setAttestorHook.isSuccess]);
  useEffect(() => { if (setMinStakeHook.isSuccess) { refetchMinStake(); setEditingField(null); } }, [setMinStakeHook.isSuccess]);
  useEffect(() => { if (setAdapterHook.isSuccess) { refetchPolyAdapter(); refetchCustomAdapter(); } }, [setAdapterHook.isSuccess]);

  const isPauseLoading = pauseHook.isPending || pauseHook.isConfirming;
  const isUnpauseLoading = unpauseHook.isPending || unpauseHook.isConfirming;

  return (
    <section>
      <h2 className="text-lg font-semibold text-white mb-4">Contract Settings</h2>
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 sm:p-6">
        {/* Protocol Paused */}
        <SettingRow>
          <div>
            <p className="text-gray-400 text-sm">Protocol Status</p>
            <p className="mt-1">
              {paused === true ? (
                <span className="text-red-400 font-semibold">Paused</span>
              ) : paused === false ? (
                <span className="text-green-400 font-semibold">Active</span>
              ) : (
                <span className="text-gray-500">Loading...</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {paused === false && (
              <button
                onClick={() => pauseHook.pause()}
                disabled={isPauseLoading}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm rounded transition-colors"
              >
                {isPauseLoading ? "Confirming..." : "Pause"}
              </button>
            )}
            {paused === true && (
              <button
                onClick={() => unpauseHook.unpause()}
                disabled={isUnpauseLoading}
                className="px-3 py-1.5 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-sm rounded transition-colors"
              >
                {isUnpauseLoading ? "Confirming..." : "Unpause"}
              </button>
            )}
            {pauseHook.hash && <TxLink hash={pauseHook.hash} />}
            {unpauseHook.hash && <TxLink hash={unpauseHook.hash} />}
          </div>
        </SettingRow>

        {/* Fee Collector */}
        <SettingRow>
          <div>
            <p className="text-gray-400 text-sm">Fee Collector</p>
            {feeCollector ? (
              <AddressLink addr={feeCollector as string} />
            ) : (
              <span className="text-gray-500 text-sm">Loading...</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {editingField === "feeCollector" ? (
              <>
                <input
                  type="text"
                  value={editFeeCollector}
                  onChange={(e) => setEditFeeCollector(e.target.value)}
                  placeholder="0x..."
                  className="bg-gray-700 border border-gray-600 rounded px-2 py-1 text-white text-sm font-mono w-48 sm:w-80"
                />
                <button
                  onClick={() => {
                    if (editFeeCollector.startsWith("0x") && editFeeCollector.length === 42) {
                      setFeeCollectorHook.setFeeCollector(editFeeCollector as Address);
                    }
                  }}
                  disabled={setFeeCollectorHook.isPending || setFeeCollectorHook.isConfirming}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm rounded transition-colors"
                >
                  {setFeeCollectorHook.isPending || setFeeCollectorHook.isConfirming ? "Confirming..." : "Update"}
                </button>
                <button onClick={() => setEditingField(null)} className="text-gray-400 hover:text-white text-sm">Cancel</button>
              </>
            ) : (
              <button
                onClick={() => { setEditFeeCollector((feeCollector as string) || ""); setEditingField("feeCollector"); }}
                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded transition-colors"
              >
                Edit
              </button>
            )}
            {setFeeCollectorHook.hash && <TxLink hash={setFeeCollectorHook.hash} />}
          </div>
        </SettingRow>

        {/* Allow Self-Dealing */}
        <SettingRow>
          <div>
            <p className="text-gray-400 text-sm">Allow Self-Dealing</p>
            <p className="mt-1">
              {allowSelfDealing === true ? (
                <span className="text-green-400 font-semibold">Yes</span>
              ) : allowSelfDealing === false ? (
                <span className="text-red-400 font-semibold">No</span>
              ) : (
                <span className="text-gray-500">Loading...</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAllowSelfDealingHook.setAllowSelfDealing(!allowSelfDealing)}
              disabled={setAllowSelfDealingHook.isPending || setAllowSelfDealingHook.isConfirming}
              className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-sm rounded transition-colors"
            >
              {setAllowSelfDealingHook.isPending || setAllowSelfDealingHook.isConfirming
                ? "Confirming..."
                : allowSelfDealing ? "Disable" : "Enable"}
            </button>
            {setAllowSelfDealingHook.hash && <TxLink hash={setAllowSelfDealingHook.hash} />}
          </div>
        </SettingRow>

        {/* Conviction Points */}
        <SettingRow>
          <div>
            <p className="text-gray-400 text-sm">Conviction Points</p>
            {convictionPointsAddr ? (
              <AddressLink addr={convictionPointsAddr as string} />
            ) : (
              <span className="text-gray-500 text-sm">Loading...</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {editingField === "cp" ? (
              <>
                <input
                  type="text"
                  value={editCP}
                  onChange={(e) => setEditCP(e.target.value)}
                  placeholder="0x..."
                  className="bg-gray-700 border border-gray-600 rounded px-2 py-1 text-white text-sm font-mono w-48 sm:w-80"
                />
                <button
                  onClick={() => {
                    if (editCP.startsWith("0x") && editCP.length === 42) {
                      setCPHook.setConvictionPoints(editCP as Address);
                    }
                  }}
                  disabled={setCPHook.isPending || setCPHook.isConfirming}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm rounded transition-colors"
                >
                  {setCPHook.isPending || setCPHook.isConfirming ? "Confirming..." : "Update"}
                </button>
                <button onClick={() => setEditingField(null)} className="text-gray-400 hover:text-white text-sm">Cancel</button>
              </>
            ) : (
              <button
                onClick={() => { setEditCP((convictionPointsAddr as string) || ""); setEditingField("cp"); }}
                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded transition-colors"
              >
                Edit
              </button>
            )}
            {setCPHook.hash && <TxLink hash={setCPHook.hash} />}
          </div>
        </SettingRow>

        {/* Trusted Attestor — only show if function exists on deployed contract */}
        {!attestorError && (
        <SettingRow>
          <div>
            <p className="text-gray-400 text-sm">Trusted Attestor</p>
            <p className="text-gray-500 text-xs">UMA attestation signer</p>
            {trustedAttestor ? (
              <AddressLink addr={trustedAttestor as string} />
            ) : (
              <span className="text-gray-500 text-sm">Loading...</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {editingField === "attestor" ? (
              <>
                <input
                  type="text"
                  value={editAttestor}
                  onChange={(e) => setEditAttestor(e.target.value)}
                  placeholder="0x..."
                  className="bg-gray-700 border border-gray-600 rounded px-2 py-1 text-white text-sm font-mono w-48 sm:w-80"
                />
                <button
                  onClick={() => {
                    if (editAttestor.startsWith("0x") && editAttestor.length === 42) {
                      setAttestorHook.setTrustedAttestor(editAttestor as Address);
                    }
                  }}
                  disabled={setAttestorHook.isPending || setAttestorHook.isConfirming}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm rounded transition-colors"
                >
                  {setAttestorHook.isPending || setAttestorHook.isConfirming ? "Confirming..." : "Update"}
                </button>
                <button onClick={() => setEditingField(null)} className="text-gray-400 hover:text-white text-sm">Cancel</button>
              </>
            ) : (
              <button
                onClick={() => { setEditAttestor((trustedAttestor as string) || ""); setEditingField("attestor"); }}
                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded transition-colors"
              >
                Edit
              </button>
            )}
            {setAttestorHook.hash && <TxLink hash={setAttestorHook.hash} />}
          </div>
        </SettingRow>
        )}

        {/* Min UMA Stake — only show if function exists on deployed contract */}
        {!minStakeError && (
        <SettingRow>
          <div>
            <p className="text-gray-400 text-sm">Min UMA Stake</p>
            <p className="text-white text-sm font-mono mt-1">
              {minUmaStake !== undefined ? formatUnits(minUmaStake as bigint, 18) : "Loading..."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {editingField === "minStake" ? (
              <>
                <input
                  type="text"
                  value={editMinStake}
                  onChange={(e) => setEditMinStake(e.target.value)}
                  placeholder="e.g. 100"
                  className="bg-gray-700 border border-gray-600 rounded px-2 py-1 text-white text-sm font-mono w-32"
                />
                <button
                  onClick={() => {
                    try {
                      const parsed = parseUnits(editMinStake, 18);
                      setMinStakeHook.setMinUmaStake(parsed);
                    } catch {}
                  }}
                  disabled={setMinStakeHook.isPending || setMinStakeHook.isConfirming}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm rounded transition-colors"
                >
                  {setMinStakeHook.isPending || setMinStakeHook.isConfirming ? "Confirming..." : "Update"}
                </button>
                <button onClick={() => setEditingField(null)} className="text-gray-400 hover:text-white text-sm">Cancel</button>
              </>
            ) : (
              <button
                onClick={() => {
                  setEditMinStake(minUmaStake !== undefined ? formatUnits(minUmaStake as bigint, 18) : "");
                  setEditingField("minStake");
                }}
                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded transition-colors"
              >
                Edit
              </button>
            )}
            {setMinStakeHook.hash && <TxLink hash={setMinStakeHook.hash} />}
          </div>
        </SettingRow>
        )}

        {/* Polymarket Adapter */}
        <SettingRow>
          <div>
            <p className="text-gray-400 text-sm">Adapter: Polymarket</p>
            <div className="flex items-center gap-2 mt-1">
              <AddressLink addr={contracts.polymarketAdapter} />
              {polyAdapterEnabled === true ? (
                <span className="text-green-400 text-xs font-semibold">Enabled</span>
              ) : polyAdapterEnabled === false ? (
                <span className="text-red-400 text-xs font-semibold">Disabled</span>
              ) : (
                <span className="text-gray-500 text-xs">Loading...</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAdapterHook.setAdapterEnabled(contracts.polymarketAdapter, !polyAdapterEnabled)}
              disabled={setAdapterHook.isPending || setAdapterHook.isConfirming}
              className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-sm rounded transition-colors"
            >
              {setAdapterHook.isPending || setAdapterHook.isConfirming
                ? "Confirming..."
                : polyAdapterEnabled ? "Disable" : "Enable"}
            </button>
            {setAdapterHook.hash && <TxLink hash={setAdapterHook.hash} />}
          </div>
        </SettingRow>

        {/* Custom Adapter */}
        <SettingRow>
          <div>
            <p className="text-gray-400 text-sm">Add / Check Adapter</p>
            <p className="text-gray-500 text-xs mt-1">Enter an adapter address to check or toggle its status</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              value={customAdapter}
              onChange={(e) => setCustomAdapter(e.target.value)}
              placeholder="0x..."
              className="bg-gray-700 border border-gray-600 rounded px-2 py-1 text-white text-sm font-mono w-48 sm:w-80"
            />
            {customAdapter && customAdapter.startsWith("0x") && customAdapter.length === 42 && (
              <>
                <span className={customAdapterEnabled ? "text-green-400 text-xs font-semibold" : "text-red-400 text-xs font-semibold"}>
                  {customAdapterEnabled ? "Enabled" : "Disabled"}
                </span>
                <button
                  onClick={() => setAdapterHook.setAdapterEnabled(customAdapter as Address, !customAdapterEnabled)}
                  disabled={setAdapterHook.isPending || setAdapterHook.isConfirming}
                  className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-sm rounded transition-colors"
                >
                  {setAdapterHook.isPending || setAdapterHook.isConfirming
                    ? "Confirming..."
                    : customAdapterEnabled ? "Disable" : "Enable"}
                </button>
              </>
            )}
          </div>
        </SettingRow>
      </div>
    </section>
  );
}

export default function AdminDashboard() {
  const { address } = useAccount();
  const { data: owner, isLoading: ownerLoading } = useContractOwner();

  const isOwner =
    !!address &&
    !!owner &&
    address.toLowerCase() === (owner as string).toLowerCase();

  // Always call hooks (React rules), data just won't render if not owner
  const { data: stats, isLoading: statsLoading } = useSubgraphProtocolStats();
  const { data: dailyStats, isLoading: dailyLoading } = useSubgraphDailyStats(30);
  const { data: events, isLoading: eventsLoading } = useSubgraphRecentEvents(20);

  // Loading state
  if (ownerLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white" />
      </div>
    );
  }

  // Access denied
  if (!isOwner) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="bg-gray-800 rounded-lg p-6 sm:p-8 border border-gray-700 max-w-md text-center">
          <div className="text-red-400 text-4xl mb-4">&#x26D4;</div>
          <h1 className="text-white text-xl font-bold mb-2">Access Denied</h1>
          <p className="text-gray-400 text-sm">
            This page is restricted to the contract owner.
            {!address && " Please connect your wallet."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Admin Dashboard</h1>
          <p className="text-gray-400 text-sm mt-1">Protocol analytics and contract settings</p>
        </div>

        {/* Contract Settings */}
        <ContractSettings />

        {/* Protocol Overview */}
        <section>
          <h2 className="text-lg font-semibold text-white mb-4">Protocol Overview</h2>
          {statsLoading || !stats ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-gray-800 rounded-lg p-4 sm:p-6 border border-gray-700 animate-pulse h-24" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <StatCard
                label="Total Bounties"
                value={stats.totalBounties}
                sub={`${stats.totalBountiesCompleted} completed / ${stats.totalBountiesCancelled} cancelled / ${stats.totalBountiesExpired} expired`}
              />
              <StatCard
                label="Total Volume"
                value={`$${formatUSDC(BigInt(stats.totalVolume))}`}
              />
              <StatCard
                label="Fees Collected"
                value={`$${formatUSDC(BigInt(stats.totalFees))}`}
              />
              <StatCard
                label="Total Payouts"
                value={`$${formatUSDC(BigInt(stats.totalPayouts))}`}
              />
              <StatCard
                label="Unique Sponsors"
                value={stats.uniqueSponsors}
              />
              <StatCard
                label="Unique Expressors"
                value={stats.uniqueExpressors}
              />
            </div>
          )}
        </section>

        {/* Daily Trends */}
        <section>
          <h2 className="text-lg font-semibold text-white mb-4">Daily Trends (Last 30 Days)</h2>
          {dailyLoading || !dailyStats ? (
            <div className="bg-gray-800 rounded-lg border border-gray-700 animate-pulse h-64" />
          ) : dailyStats.length === 0 ? (
            <div className="bg-gray-800 rounded-lg p-6 border border-gray-700 text-center text-gray-500">
              No daily stats available yet.
            </div>
          ) : (
            <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-700">
                    <th className="text-left text-gray-400 font-medium px-4 py-3">Date</th>
                    <th className="text-right text-gray-400 font-medium px-4 py-3">Created</th>
                    <th className="text-right text-gray-400 font-medium px-4 py-3">Completed</th>
                    <th className="text-right text-gray-400 font-medium px-4 py-3">Vol. Created</th>
                    <th className="text-right text-gray-400 font-medium px-4 py-3">Vol. Completed</th>
                    <th className="text-right text-gray-400 font-medium px-4 py-3">Fees</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyStats.map((day) => {
                    const date = new Date(parseInt(day.date) * 86400 * 1000);
                    return (
                      <tr key={day.id} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                        <td className="px-4 py-3 text-gray-300">
                          {date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                        </td>
                        <td className="px-4 py-3 text-right text-white">{day.bountiesCreated}</td>
                        <td className="px-4 py-3 text-right text-white">{day.bountiesCompleted}</td>
                        <td className="px-4 py-3 text-right text-white">${formatUSDC(BigInt(day.volumeCreated))}</td>
                        <td className="px-4 py-3 text-right text-white">${formatUSDC(BigInt(day.volumeCompleted))}</td>
                        <td className="px-4 py-3 text-right text-white">${formatUSDC(BigInt(day.feesCollected))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Events */}
        <section>
          <h2 className="text-lg font-semibold text-white mb-4">Recent Events</h2>
          {eventsLoading || !events ? (
            <div className="bg-gray-800 rounded-lg border border-gray-700 animate-pulse h-48" />
          ) : (
            <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-700">
                    <th className="text-left text-gray-400 font-medium px-4 py-3">Type</th>
                    <th className="text-left text-gray-400 font-medium px-4 py-3">Bounty</th>
                    <th className="text-left text-gray-400 font-medium px-4 py-3">User</th>
                    <th className="text-right text-gray-400 font-medium px-4 py-3">Amount</th>
                    <th className="text-left text-gray-400 font-medium px-4 py-3">Time</th>
                    <th className="text-left text-gray-400 font-medium px-4 py-3">Tx</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    // Merge and sort events by timestamp descending
                    const merged = [
                      ...events.bountyCreatedEvents.map((e) => ({
                        type: "Created" as const,
                        bountyId: e.bountyId,
                        user: e.sponsor,
                        amount: e.bountyAmount,
                        timestamp: e.timestamp,
                        tx: e.transactionHash,
                      })),
                      ...events.bountyCompletedEvents.map((e) => ({
                        type: "Completed" as const,
                        bountyId: e.bountyId,
                        user: e.expressor,
                        amount: e.payout,
                        timestamp: e.timestamp,
                        tx: e.transactionHash,
                      })),
                    ].sort((a, b) => parseInt(b.timestamp) - parseInt(a.timestamp));

                    if (merged.length === 0) {
                      return (
                        <tr>
                          <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                            No events recorded yet.
                          </td>
                        </tr>
                      );
                    }

                    return merged.map((evt, i) => (
                      <tr key={`${evt.type}-${evt.bountyId}-${i}`} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                        <td className="px-4 py-3">
                          <span className={evt.type === "Created" ? "text-blue-400" : "text-green-400"}>
                            {evt.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-white font-mono">#{evt.bountyId}</td>
                        <td className="px-4 py-3 text-gray-300 font-mono">{formatAddress(evt.user)}</td>
                        <td className="px-4 py-3 text-right text-white">${formatUSDC(BigInt(evt.amount))}</td>
                        <td className="px-4 py-3 text-gray-400">
                          {new Date(parseInt(evt.timestamp) * 1000).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="px-4 py-3">
                          <a
                            href={`https://amoy.polygonscan.com/tx/${evt.tx}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:text-blue-300 font-mono text-xs"
                          >
                            {evt.tx.slice(0, 10)}...
                          </a>
                        </td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
