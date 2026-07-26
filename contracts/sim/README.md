# Simulation Directory

This directory contains AgentForge simulation configurations.

## Structure

- `scenarios/` - Simulation scenario definitions
- `agents/` - Custom agent implementations
- `packs/` - Protocol-specific packs
- `metrics/` - Metric definitions
- `results/` - Simulation output (gitignored)
- `generated/` - Generated types (gitignored)

## Quick Start

1. Run the example scenario:
   ```bash
   forge-sim run sim/scenarios/example.ts
   ```

2. Or run the built-in toy scenario:
   ```bash
   forge-sim run --toy
   ```

## Results

Each simulation run produces:
- `summary.json` - Run metadata and final metrics
- `metrics.csv` - Time-series data
- `actions.ndjson` - All agent actions
- `config_resolved.json` - Resolved configuration

## Documentation

See https://github.com/wkyleg/agentforge for full documentation.
