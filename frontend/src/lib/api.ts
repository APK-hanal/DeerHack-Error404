import type {
  AuditLog,
  Claim,
  ClaimPayload,
  CreateListingPayload,
  ImpactSummary,
  Listing,
  ListingQuery,
  Notification,
  RegisterPayload,
  User,
} from "@/lib/types";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers,
  });
  const contentType = response.headers.get("content-type") ?? "";
  const body: unknown = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "detail" in body &&
      typeof body.detail === "string"
        ? body.detail
        : typeof body === "string" && body
          ? body
          : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return body as T;
}

function queryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) search.set(key, String(value));
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

export const api = {
  login(email: string, password: string) {
    return request<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  register(payload: RegisterPayload) {
    return request<User>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return request<{ status: string }>("/api/auth/logout", { method: "POST" });
  },

  me() {
    return request<User>("/api/auth/me");
  },

  listListings(params: ListingQuery = {}) {
    return request<Listing[]>(
      `/api/listings${queryString({
        lat: params.lat,
        lng: params.lng,
        category: params.category || undefined,
        radius_km: params.radius_km,
        include_expired: params.include_expired,
        mine: params.mine,
      })}`,
    );
  },

  createListing(payload: CreateListingPayload) {
    return request<Listing>("/api/listings", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  claimListing(listingId: string, payload: ClaimPayload) {
    return request<Claim>(`/api/listings/${listingId}/claim`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  myClaims() {
    return request<Claim[]>("/api/claims/mine");
  },

  confirmPickup(claimId: string, pickupCode: string, confirmedKg: number) {
    return request<Claim>(`/api/claims/${claimId}/confirm-pickup`, {
      method: "POST",
      body: JSON.stringify({ pickup_code: pickupCode, confirmed_kg: confirmedKg }),
    });
  },

  impact() {
    return request<ImpactSummary>("/api/impact");
  },

  notifications() {
    return request<Notification[]>("/api/notifications");
  },

  markNotificationRead(notificationId: string) {
    return request<Notification>(`/api/notifications/${notificationId}/read`, {
      method: "POST",
    });
  },

  pendingOrganizations(includeVerified = false) {
    return request<User[]>(
      `/api/admin/pending-orgs${queryString({ include_verified: includeVerified || undefined })}`,
    );
  },

  setOrganizationVerified(userId: string, verified: boolean) {
    return request<User>(`/api/admin/verify-org/${userId}`, {
      method: "POST",
      body: JSON.stringify({ verified }),
    });
  },

  auditLogs(limit = 100, offset = 0) {
    return request<AuditLog[]>(`/api/admin/audit-logs${queryString({ limit, offset })}`);
  },
};
