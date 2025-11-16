// Re-export typechain types for use in the frontend
// Note: Factories are classes, not types, so they're imported directly in the contract files
export type {
  Payment,
  ReferrerRegistry,
} from "../../typechain-types/contracts";

// Payment struct types are available via Payment namespace (e.g., Payment.ReferralConfigStruct)
// These are already included in the Payment type above
