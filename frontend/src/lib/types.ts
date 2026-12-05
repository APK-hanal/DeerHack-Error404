export type UserRole = "donor" | "receiver" | "admin" | "volunteer";
export type ListingCategory =
  | "prepared_meal"
  | "fresh_produce"
  | "bakery"
  | "dairy"
  | "packaged";
export type ListingUnit = "kg" | "portions" | "trays" | "loaves" | "liters";
export type ListingStatus =
  | "available"
  | "claimed"
  | "picked_up"
  | "expired"
  | "cancelled";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  org_name: string | null;
  verified: boolean;
  phone: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  daily_capacity_kg: number | null;
  accepted_categories: string[] | null;
  completed_pickups: number;
  total_claims: number;
  created_at: string;
}

export interface SafetyChecklist {
  temperature_held: boolean;
  sealed_packaging: boolean;
  allergens_labeled: boolean;
}

export interface MatchFactor {
  weight: number;
  score: number;
  weighted_score: number;
}

export type MatchBreakdown = Record<
  "urgency" | "distance" | "capacity_fit" | "category_match" | "past_reliability",
  MatchFactor
>;

export interface Listing {
  id: string;
  donor_id: string;
  title: string;
  category: ListingCategory;
  quantity: number;
  unit: ListingUnit;
  estimated_kg: number;
  prepared_at: string;
  best_before: string;
  pickup_start: string;
  pickup_end: string;
  lat: number;
  lng: number;
  address: string;
  status: ListingStatus;
  photo_url: string | null;
  safety_checklist: SafetyChecklist | string[] | null;
  created_at: string;
  updated_at: string;
  match_score: number;
  match_breakdown: MatchBreakdown | Record<string, never>;
  distance_km: number | null;
  effective_status: ListingStatus;
  is_urgent: boolean;
  minutes_remaining: number;
}

export interface Claim {
  id: string;
  listing_id: string;
  receiver_id: string;
  quantity_claimed: number;
  confirmed_kg: number | null;
  status: string;
  pickup_code: string;
  disclaimer_accepted: boolean;
  needs_volunteer: boolean;
  created_at: string;
  picked_up_at: string | null;
}

export interface Notification {
  id: string;
  user_id: string;
  message: string;
  channel: "in_app" | "sms_mock";
  read: boolean;
  created_at: string;
}

export interface ImpactRescue {
  id: string;
  listing_id: string;
  claim_id: string;
  title: string;
  receiver_id: string;
  receiver_name: string;
  kg_rescued: number;
  meals_estimated: number;
  co2e_estimated: number;
  created_at: string;
}

export interface ImpactSummary {
  total_kg_rescued: number;
  total_meals_estimated: number;
  total_co2e_avoided: number;
  organizations_served: number;
  total_rescues: number;
  recent_rescues: ImpactRescue[];
  assumptions: {
    unit_to_kg: Record<ListingUnit, number>;
    meals_per_kg: number;
    co2e_kg_per_kg_rescued: number;
  };
}

export interface AuditLog {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  actor_id: string | null;
  metadata_json: Record<string, unknown> | unknown[] | null;
  timestamp: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: "donor" | "receiver";
  org_name?: string;
  phone?: string;
  address?: string;
}

export interface CreateListingPayload {
  title: string;
  category: ListingCategory;
  quantity: number;
  unit: ListingUnit;
  prepared_at: string;
  best_before: string;
  pickup_start: string;
  pickup_end: string;
  lat: number;
  lng: number;
  address: string;
  safety_checklist: SafetyChecklist;
}

export interface ClaimPayload {
  quantity_claimed: number;
  disclaimer_accepted: boolean;
  needs_volunteer: boolean;
}

export interface ListingQuery {
  lat?: number;
  lng?: number;
  category?: ListingCategory | "";
  radius_km?: number;
  include_expired?: boolean;
  mine?: boolean;
}
