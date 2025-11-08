# Architecture (Legacy - V1)

**Note: This document describes the legacy V1 architecture. For the current V2 implementation, see [architecture-v2.md](./architecture-v2.md) and [process-flow.md](./process-flow.md).**

## V1 Components (Deprecated)

- PaymentContract (Solidity): Simple payment processing with fixed payment/reward tokens
- Equal referrer splits
- Single reward token per payment
- Basic oracle interface

## V2 Architecture

See [architecture-v2.md](./architecture-v2.md) for the current order-based architecture with:
- Order lifecycle management
- USD pricing with oracle validation
- Multi-token reward schedules per order
- Hierarchical referrer distribution via on-chain registry


