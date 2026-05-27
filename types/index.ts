import type {
  UserRole,
  ApiStatus,
  SubscriptionStatus,
  RequestStatus,
  TransactionType,
  ActivityType,
  AdminActionType,
  PaymentStatus,
  PaymentMethod,
} from '@prisma/client';

export type {
  UserRole,
  ApiStatus,
  SubscriptionStatus,
  RequestStatus,
  TransactionType,
  ActivityType,
  AdminActionType,
  PaymentStatus,
  PaymentMethod,
};

// ============== Generic Response Types ==============

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  timestamp?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// ============== Auth Types ==============

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

// ============== API Key Types ==============

export interface ApiKeyResponse {
  id: string;
  name: string;
  keyPrefix: string;
  keyLastFour: string;
  isActive: boolean;
  lastUsedAt: Date | null;
  createdAt: Date;
  revokedAt: Date | null;
  subscriptionId: string;
  // rawKey is ONLY present in the initial creation response
  rawKey?: string;
}

export interface GenerateApiKeyInput {
  name: string;
  subscriptionId: string;
}

// ============== Subscription Types ==============

export interface SubscriptionInput {
  apiId: string;
}

export interface SubscriptionWithDetails {
  id: string;
  status: SubscriptionStatus;
  totalQuota: number;
  remainingQuota: number;
  originalQuota: number;
  // Quota is valid indefinitely — no expiresAt
  createdAt: Date;
  api: {
    id: string;
    name: string;
    slug: string;
    endpoint: string;
  };
}

// ============== Payment Types ==============

export interface PaymentInput {
  subscriptionId: string;
  amount: number;
  paymentMethod: 'CREDIT_CARD' | 'PAYPAL' | 'CRYPTO';
  cardDetails?: {
    number: string;
    expiry: string;
    cvv: string;
    name: string;
  };
}

export interface PaymentResponse {
  id: string;
  orderNumber: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod: PaymentMethod;
  createdAt: Date;
  completedAt?: Date | null;
}

// ============== Request Log Types ==============

export interface RequestLogWithDetails {
  id: string;
  endpoint: string;
  method: string;
  statusCode: number;
  status: RequestStatus;
  quotaConsumed: number;
  responseTimeMs: number;
  errorMessage: string | null;
  createdAt: Date;
  api: {
    name: string;
    slug: string;
  };
}

// ============== Dashboard Types ==============

export interface DashboardStats {
  totalQuota: number;
  remainingQuota: number;
  usedQuota: number;
  quotaPercentage: number;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  avgResponseTime: number;
  activeSubscriptions: number;
}

// ============== API Marketplace Types ==============

export interface ApiListItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: {
    id?: string;
    name: string;
    slug: string;
    icon?: string | null;
  };
  quotaPackSize: number;
  pricingLabel: string;
  status: ApiStatus;
  version: string;
  subscriberCount?: number;
  isSubscribed?: boolean;
}

export interface ApiDetails extends ApiListItem {
  endpoint: string;
  mockResponse: unknown;
  publishedAt: Date | null;
}

// ============== Metering Types ==============

export interface MeteringResult {
  success: boolean;
  statusCode: number;
  quotaConsumed: number;
  responseTimeMs: number;
  error?: string;
  requestLogId?: string;
}

export interface InvokeApiInput {
  apiKey: string;
  endpoint: string;
  method?: string;
  body?: unknown;
}

// ============== Admin Types ==============

export interface AdminStatsResponse {
  totalApis: number;
  totalUsers: number;
  totalApiCalls: number;
  activeSubscriptions: number;
  revenue: number;
  apis: AdminApiStat[];
  recentActions: AdminActionItem[];
}

export interface AdminApiStat {
  id: string;
  name: string;
  status: ApiStatus;
  subscriberCount: number;
  callCount: number;
  errorCount: number;
  avgResponseTime: number;
}

export interface AdminActionItem {
  id: string;
  admin: string;
  action: string;
  target: string;
  details: string;
  timestamp: string;
}

export interface QuotaAdjustInput {
  adjustmentType: 'ADD' | 'REMOVE' | 'SET' | 'RESET';
  amount?: number;
  reason: string;
  notifyUser?: boolean;
}
