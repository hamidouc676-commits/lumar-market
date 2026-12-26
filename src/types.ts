export interface UserAddress {
  id: string;
  nom?: string;
  title?: string;
  fullName?: string;
  recipient_name?: string;
  telephone?: string;
  phone?: string;
  pays?: string;
  country?: string;
  ville?: string;
  city?: string;
  commune?: string;
  district?: string;
  street?: string;
  neighborhood?: string;
  house_number?: string;
  houseNumber?: string;
  details?: string;
  instructions?: string;
  repere?: string;
  gpsCoords?: string;
  isDefault?: boolean;
}

export interface DeliveryMode {
  id: string;
  label: string;
  description: string;
  fee: number;
  estimated_delay: string;
  icon: string;
  is_active: boolean;
}

export interface BackendPaymentMethod {
  id: string;
  name: string;
  badge: string;
  tagline: string;
  icon: string;
  type: 'mobile_money' | 'card' | 'paypal' | 'aggregator' | string;
  requires_phone: boolean;
  gateway_mode: 'LIVE' | 'SANDBOX' | string;
  configured: boolean;
}

export interface OrderClaim {
  id: string;
  order_id: string;
  order_number: string;
  user_id: string;
  category: 'DELIVERY_DELAY' | 'MISSING_ITEM' | 'WRONG_ITEM' | 'DAMAGED' | 'PAYMENT' | 'OTHER' | string;
  subject: string;
  description: string;
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | string;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  accountCode?: string; // Code Compte officiel (ex: 'LM-USR-001')
  codeCompte?: string;  // Alias code de compte en français
  nom?: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  telephone?: string;
  phone?: string;
  email: string;
  city?: string;
  adresses?: UserAddress[];
  addresses?: UserAddress[];
  role?: 'CLIENT' | 'VENDEUR' | 'SELLER' | 'BUSINESS' | 'COURIER' | 'LIVREUR' | 'ADMIN' | 'PROFESSIONAL' | string;
  status?: 'ACTIVE' | 'SUSPENDED' | string;
  avatar?: string;
  isPhoneVerified?: boolean;
  phone_verified?: boolean;
  phoneVerifiedAt?: string;
  createdAt?: string;
}

export interface Seller {
  id: string;
  nom: string;
  boutique: string;
  telephone: string;
  statut: 'ACTIF' | 'VERIFIE' | 'EN_ATTENTE';
  rating: number;
  localisation: string;
  logo?: string;
  produitsCount?: number;
}

export interface ProductVariantOption {
  id: string; // e.g., 'opt-noir', 'opt-taille-l'
  value: string; // e.g., 'Noir', 'Blanc', 'L', '128 Go', '42'
  label?: string; // Display label
  colorHex?: string; // Optional hex for swatches (#000000, #ffffff, etc.)
  priceAdjustment?: number; // +/- FCFA adjustment (e.g. +30000 for 256 Go)
}

export interface ProductVariantDimension {
  id: string; // 'color', 'size', 'storage', 'ram', 'material', 'dimension', 'flavor', etc.
  name: string; // 'Couleur', 'Taille', 'Pointure', 'Capacité', 'RAM', 'Dimensions', 'Matière', 'Parfum'
  required: boolean;
  options: ProductVariantOption[];
}

export interface ProductVariantCombination {
  id: string; // e.g., 'comb-noir-m'
  sku?: string;
  selectedOptions: Record<string, string>; // { 'Couleur': 'Noir', 'Taille': 'M' }
  stock: number; // Stock spécifique à cette combinaison exacte
  price?: number; // Prix spécifique override (ou base + adjustment)
  priceAdjustment?: number;
  imageUrl?: string;
  label?: string;
}

export interface ProductSellerDetails {
  id: string;
  name: string;
  storeName?: string;
  city?: string;
  rating?: number;
  isVerified?: boolean;
  productsCount?: number;
  responseTime?: string;
}

export interface ProductDeliveryInfo {
  fee: number;
  freeDeliveryThreshold?: number | null;
  estimatedDelivery: string;
  mode?: string;
  zones?: string;
  signatureRequired?: boolean;
}

export interface ProductReturnPolicy {
  eligible: boolean;
  windowDays: number;
  summary: string;
  conditions: string[];
  refundMethods: string[];
}

export interface ProductReview {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
  isVerifiedPurchase?: boolean;
  variantLabel?: string;
}

export interface Product {
  id: string;
  seller_id?: string;
  name: string;
  nom?: string;
  price: number; // in FCFA
  prix?: number;
  category: string;
  categorie?: string;
  description: string;
  imageUrl: string;
  images?: string[];
  tags: string[];
  rating: number;
  reviewsCount?: number;
  salesCount?: number;
  stock?: number;
  inStock?: boolean;
  vendorName?: string;
  location?: string;
  brand?: string;
  deliveryType?: 'free' | 'today' | 'pickup' | string;
  isVerified: boolean;
  isPremium?: boolean;
  isTrending?: boolean;
  isPromo: boolean;
  originalPrice?: number;
  discountPercent?: number | null;
  discountAmount?: number | null;
  cardTheme?: 'luxury' | 'organic' | 'tech' | 'cyber' | 'sport' | 'classic' | 'minimal';
  badgeText?: string;
  customAccent?: string;
  estimatedDelivery?: string;
  caracteristiques?: Record<string, string>;
  sellerDetails?: ProductSellerDetails;
  deliveryInfo?: ProductDeliveryInfo;
  returnPolicy?: ProductReturnPolicy;
  reviews?: ProductReview[];
  // Support avancé des variantes Lumar Market
  hasVariants?: boolean;
  variantDimensions?: ProductVariantDimension[];
  variantCombinations?: ProductVariantCombination[];
}

export interface CartItem {
  id?: string;
  product: Product;
  quantity: number;
  variantId?: string;
  selectedVariantCombination?: ProductVariantCombination;
  selectedVariants?: Record<string, string>; // e.g. { 'Couleur': 'Noir', 'Taille': 'L' }
  variantLabel?: string; // e.g. "Noir — L"
  size?: string; // Taille ou pointure sélectionnée
  color?: string; // Couleur sélectionnée
  unitPrice?: number; // Prix unitaire effectif selon la variante
}

export interface Cart {
  user_id?: string;
  items: CartItem[];
}

export interface PromoBannerConfig {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetCategoryId: string;
  highlightProductIds: string[];
  isActive: boolean;
  updatedAt?: string;
  highlightProducts?: Product[];
}

export interface BackendCategory {
  id: string;
  name: string;
  icon: string;
  slug: string;
  product_count?: number;
}

export type PaymentStatus = 
  | 'PENDING'
  | 'PROCESSING'
  | 'PAID'
  | 'FAILED'
  | 'REFUNDING'
  | 'REFUNDED'
  | 'pending'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'refunding'
  | 'refunded';

export type CanonicalOrderStatus =
  // Parcours principal canonique V1
  | 'RECUE'
  | 'VALIDEE'
  | 'EN_PREPARATION'
  | 'PRETE_LIVRAISON'
  | 'EN_LIVRAISON'
  | 'LIVREE'
  // Branches secondaires & incidents
  | 'REJETEE'
  | 'ANNULEE'
  | 'RUPTURE_STOCK'
  | 'ECHEC_LIVRAISON'
  | 'EN_LITIGE';

export type OrderStatus = 
  // --- Machine à états canonique V1 (Chantier n°1) ---
  | CanonicalOrderStatus

  // --- Aliases et états hérités pour compatibilité ---
  | 'PANIER'              // Produit dans le panier
  | 'EN_ATTENTE_PAIEMENT' // Commande créée, paiement attendu
  | 'PAYE'                // Paiement certifié reçu par Lumar Pay
  | 'A_PREPARER'          // Vendeur Lumar Business doit préparer
  | 'PRET'                // Colis prêt pour expédition
  | 'EN_RECUPERATION'     // Lumar Livraison récupère le colis
  | 'EN_TRANSIT'          // Colis en route vers le client
  | 'LIVRE'               // Livraison confirmée avec preuve
  | 'PROTECTION'          // Période de protection acheteur
  | 'TERMINE'             // Fonds libérés au vendeur, commande terminée
  | 'ANNULE'              // Commande annulée
  | 'LITIGE'              // Problème nécessitant intervention Lumar Admin / Shield
  | 'REMBOURSE'           // Remboursement validé et exécuté

  // Compatibilité anglaise & minuscules
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'SHIPPED'
  | 'DELIVERY_ISSUE'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'PENDING'
  | 'PREPARATION'
  | 'EN_ROUTE'
  | 'REFUNDED'
  | 'pending'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  product_id: string;
  name: string;
  imageUrl: string;
  price: number;
  quantity: number;
  vendorName?: string;
  product?: Product;
}

export interface OrderDriver {
  id?: string;
  name: string;
  phone: string;
  vehicle: string; // e.g. "Moto Express TVS King #AB-492"
  photo?: string;
  rating?: number;
  currentLocation?: string;
  currentLocationName?: string;
  estimatedArrival?: string;
  lat?: number;
  lng?: number;
}

export interface TrackingStep {
  step: string;
  label: string;
  timestamp: string;
  completed: boolean;
}

export interface PaymentTransaction {
  id: string;
  order_id: string;
  user_id: string;
  method: 'WAVE' | 'ORANGE_MONEY' | 'MTN_MONEY' | 'MOOV_MONEY' | 'CARD' | string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  transaction_reference: string;
  payment_attempt: number;
  created_at: string;
  updated_at: string;
}

export interface DeliveryIssue {
  id: string;
  delivery_id: string;
  type: 'CLIENT_ABSENT' | 'INCORRECT_ADDRESS' | 'DAMAGED_PARCEL' | 'ACCESS_BLOCKED' | 'VEHICLE_BREAKDOWN' | 'OTHER' | string;
  description: string;
  created_at: string;
  resolved_at?: string | null;
}

export interface PriceChangeAlert {
  product_id: string;
  product_name: string;
  old_price: number;
  new_price: number;
}

export type TransitionReasonCode =
  | 'INVALID_TRANSITION'
  | 'UNAUTHORIZED_ACTOR'
  | 'VERSION_CONFLICT'
  | 'PRECONDITION_FAILED'
  | 'TRANSACTION_LOCKED'
  | 'REASON_REQUIRED'
  | 'RECOVERY_CONDITION_UNMET'
  | 'PAYMENT_NOT_CONFIRMED'
  | 'AMOUNT_MISMATCH'
  | 'PRODUCT_UNAVAILABLE'
  | 'INSUFFICIENT_STOCK'
  | 'PREPARATION_INCOMPLETE'
  | 'DELIVERY_NOT_ASSIGNED'
  | 'PARCEL_NOT_RECEIVED'
  | 'DELIVERY_PROOF_INVALID'
  | 'PROTECTION_ACTIVE'
  | 'OPEN_DISPUTE'
  | 'REFUND_NOT_AUTHORIZED'
  | 'SECURITY_BLOCK';

export type PolicyActorRole = 
  | 'CLIENT' 
  | 'VENDEUR' 
  | 'LIVREUR' 
  | 'LUMAR_PAY' 
  | 'LUMAR_SHIELD' 
  | 'ADMIN' 
  | 'SYSTEME_CORE'
  | 'LUMAR_CORE';

export interface OrderTransitionEvent {
  id: string;
  order_id: string;
  from_state: OrderStatus;
  requested_state: OrderStatus;
  result: 'ACCEPTED' | 'REJECTED';
  reason_code?: TransitionReasonCode;
  message: string;
  actor: string;
  actor_role: PolicyActorRole;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface DeliveryEntity {
  id: string;
  order_id: string;
  courier_id?: string;
  courier_name?: string;
  address: string;
  customer_phone: string;
  status: 'READY' | 'SHIPPED' | 'IN_TRANSIT' | 'ARRIVING' | 'DELIVERED' | 'DELIVERY_ISSUE' | string;
  picked_up_at?: string;
  delivered_at?: string;
  proof?: string;
  driver?: OrderDriver;
  currentLocation?: string;
  estimatedArrival?: string;
  delivery_issue?: DeliveryIssue;
}

export interface GpsCoordinate {
  latitude: number;
  longitude: number;
  recorded_at: string;
  accuracy_meters?: number;
  speed_kmh?: number;
  heading_deg?: number;
  address_hint?: string;
}

export type GpsConnectionQuality = 
  | 'NORMAL'            // 0–60 s : Normal
  | 'UNSTABLE'          // 1–5 min : Connexion instable
  | 'OPERATIONAL_ALERT' // 5–15 min : Alerte opérationnelle
  | 'CRITICAL_CHECK';   // >15 min : Vérification nécessaire

export interface VendorSubDelivery {
  id: string;
  subOrderNumber: string;
  vendorId: string;
  vendorName: string;
  vendorCity: string;
  status: 'PREPARING' | 'READY' | 'IN_TRANSIT' | 'ARRIVING' | 'DELIVERED' | 'DELIVERY_ISSUE';
  items: CartItem[];
  courier?: {
    id: string;
    name: string;
    phone: string;
    vehicle: string;
    rating: number;
  };
  pickupAddress: string;
  destinationAddress: string;
  estimatedArrival: string;
  estimatedMinutesRemaining: number;
  distanceKmRemaining: number;
  isGpsActive: boolean;
  gpsOffline: boolean;
  offlineDurationSeconds: number;
  lastKnownLocation?: GpsCoordinate;
  currentLocation?: GpsCoordinate;
  routeCoordinates: Array<{ latitude: number; longitude: number; label?: string }>;
  routeProgressPercent: number;
  bufferedPointsCount: number;
  proximityAlertTriggered: boolean;
  deliveredAt?: string;
  signatureProof?: string;
}

export interface DeliveryDetails {
  id?: string;
  orderId?: string;
  order_id?: string;
  mode?: 'STANDARD' | 'EXPRESS' | 'RELAIS' | string;
  frais?: number;
  delaiEstime?: string;
  adresse?: UserAddress;
  livreur?: OrderDriver;
  driver?: OrderDriver;
  statut?: 'EN_ATTENTE' | 'PREPARATION' | 'EN_ROUTE' | 'LIVRE' | 'DELIVERY_ISSUE' | string;
  status?: string;
  currentLocation?: string;
  estimatedArrival?: string;
  trackingSteps?: TrackingStep[];
  picked_up_at?: string;
  delivered_at?: string;
  proof?: string;
  delivery_issue?: DeliveryIssue;
  subDeliveries?: VendorSubDelivery[];
}

export interface PaymentDetails {
  id: string;
  order_id: string;
  methode: 'wave' | 'orange_money' | 'mtn' | 'moov' | 'cb' | 'paypal' | string;
  montant: number;
  statut: 'EN_ATTENTE' | 'EN_COURS' | 'VALIDE' | 'ECHOUE' | string;
  reference?: string;
  date: string;
}

export interface OrderRating {
  score: number; // 1 to 5
  comment?: string;
  date?: string;
  vendorScore?: number;
}

export interface OrderReturnRequest {
  id: string;
  reason: string;
  details?: string;
  status: 'pending' | 'approved' | 'rejected';
  amount: number;
  date: string;
  proofImageUrl?: string;
}

export interface Order {
  id: string; // UUID internal or unique id
  orderNumber?: string; // #LM-000001, #LM-000002
  version?: number; // Version optimiste incrémentale (Chantier n°1)
  user_id?: string;
  userId?: string;
  client_name?: string;
  customerName?: string;
  items: CartItem[];
  produits?: CartItem[];
  subtotal: number;
  delivery_fee?: number;
  shippingFee?: number;
  delivery_mode_id?: string;
  delivery_mode_label?: string;
  estimated_delivery?: string;
  total: number;
  totalAmount?: number;
  totalPrice?: number;
  delivery_address?: string;
  shippingAddress?: string;
  delivery_address_snapshot?: string;
  shipping_address_object?: UserAddress;
  phone_snapshot?: string;
  phone?: string;
  customerPhone?: string;
  payment_method?: string;
  paymentMethod?: string;
  payment_status?: PaymentStatus;
  paymentStatus?: string;
  refund_status?: 'NONE' | 'REFUNDING' | 'REFUNDED' | string;
  cancellation_reason?: string;
  idempotency_key?: string;
  transaction_id?: string;
  transactionId?: string;
  order_status?: OrderStatus;
  status: OrderStatus;
  created_at?: string;
  createdAt?: string;
  updated_at?: string;
  notes?: string;
  montant?: {
    sousTotal: number;
    fraisLivraison: number;
    reduction: number;
    total: number;
  };
  paymentDetails?: PaymentDetails;
  shippingMethod?: string;
  address?: {
    fullName: string;
    phone: string;
    city: string;
    neighborhood: string;
    gpsCoordinates?: string;
    details?: string;
    repere?: string;
  };
  delivery?: DeliveryDetails;
  subDeliveries?: VendorSubDelivery[];
  date?: string;
  vendorName?: string;
  vendorPhone?: string;
  trackingCode?: string;
  estimatedDeliveryTime?: string;
  driver?: OrderDriver;
  rating?: OrderRating;
  returnRequest?: OrderReturnRequest;
  unusualAlert?: string;
  events?: OrderTransitionEvent[];
  receipt?: LumarPurchaseReceipt;
}

export interface LumarReceiptItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  vendorName: string;
  category?: string;
  sku?: string;
  variantLabel?: string;
  size?: string;
  color?: string;
}

export interface LumarReceiptRefund {
  isRefunded: boolean;
  refundedAmount: number;
  refundedAt: string;
  refundTransactionId: string;
  refundReason: string;
  refundMethod: string;
  refundType: 'FULL' | 'PARTIAL';
}

export interface LumarReceiptVendorInfo {
  name: string;
  storeName?: string;
  phone?: string;
  address?: string;
  subtotal: number;
  itemCount: number;
}

export interface LumarReceiptLegalMentions {
  companyName: string;
  rccm: string;
  nif: string;
  headquarters: string;
  ecommerceLaw: string;
  consumerCode: string;
  ohadaRetention: string;
  buyerProtectionTerm: string;
  electronicReceiptNotice: string;
  supportContact: string;
}

export interface LumarPurchaseReceipt {
  receiptNumber: string; // Ex: 'LM-2026-000001', 'LM-2026-002501'
  orderId: string;
  orderNumber: string; // Ex: '#LM-2501'
  createdAt: string; // Date et heure de l'achat
  paidAt: string; // Date et heure de confirmation paiement
  customerName: string;
  customerPhone: string;
  items: LumarReceiptItem[];
  subtotal: number;
  deliveryFee: number;
  platformCommission: number;
  commissionLabel: string;
  totalPaid: number;
  paymentMethod: string;
  transactionReference: string;
  deliveryAddress: string;
  vendors: LumarReceiptVendorInfo[];
  status: 'PAYÉ' | 'REMBOURSÉ' | 'PARTIELLEMENT REMBOURSÉ';
  isDefinitive: boolean;
  verificationQrData: string;
  verificationHash: string;
  mention: string; // « Reçu électronique — Lumar Market »
  refundDetails?: LumarReceiptRefund;
  legalMentions: LumarReceiptLegalMentions;
}

export interface Notification {
  id: string;
  user_id?: string;
  userId?: string;
  type: 'ORDER' | 'DELIVERY' | 'PAYMENT' | 'SYSTEM' | 'promotion' | 'info' | 'order';
  title: string;
  message: string;
  order_id?: string;
  orderId?: string;
  read_at?: string | null;
  read?: boolean;
  created_at?: string;
  date?: string;
}

export type PaymentMethodId = 'wave' | 'orange_money' | 'moov' | 'mtn' | 'cb' | 'delivery';

export interface PaymentMethod {
  id: PaymentMethodId;
  name: string;
  logo: string;
  color: string;
}

// ==================== CENTRE D'AMÉLIORATION CONTINUE IA TYPES ====================

export type SeverityLevel = 'CRITIQUE' | 'MAJEUR' | 'MINEUR';

export interface BugItem {
  id: string;
  title: string;
  module: string;
  severity: SeverityLevel;
  status: 'DETECTED' | 'ANALYZING' | 'TEAM_ASSIGNED' | 'FIXING' | 'TESTING' | 'DEPLOYED';
  isKnown: boolean;
  proposedFix: string;
  affectedDirector: string;
  detectedAt: string;
  resolvedAt?: string;
  temporaryTeamId?: string;
}

export interface ReviewAnalysisItem {
  id: string;
  clientName: string;
  comment: string;
  rating: number;
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  recurringDemand?: string;
  frictionPoint?: string;
  date: string;
}

export interface ImprovementSuggestion {
  id: string;
  title: string;
  category: 'NEW_FEATURE' | 'PERFORMANCE' | 'UI_SIMPLIFICATION' | 'OPTIMIZATION';
  impactScore: number; // 0-100
  securityScore: number; // 0-100
  affectedUsersCount: number;
  estimatedCostFcfa: number;
  estimatedDevDays: number;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  overallPriorityScore: number;
  status: 'PROPOSED' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED';
}

export interface TemporaryTeam {
  id: string;
  missionName: string;
  triggerReason: 'CRITICAL_BUG' | 'MULTI_TEAM_COLLAB' | 'WEEKEND_DEPLOYMENT' | 'MULTI_DIRECTION_FEATURE';
  assignedAgents: Array<{
    agentId: string;
    agentName: string;
    originalDirector: string;
    assignedRole: string;
  }>;
  status: 'FORMED' | 'DEVELOPING' | 'TESTING' | 'DISSOLVED';
  createdAt: string;
}

export interface ImprovementStats {
  totalBugsDetected: number;
  bugsResolved: number;
  bugsInProgress: number;
  averageCorrectionTimeMinutes: number;
  userSatisfactionScore: number; // e.g., 96.8
  totalImprovementsImplemented: number;
  performanceGainPercentage: number;
}

// ==================== 🛡️ LUMAR SHIELD V1 ARCHITECTURE TYPES ====================

export type ShieldRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ShieldDecision = 'ALLOW' | 'VERIFY' | 'BLOCK';
export type ShieldActorType = 'CLIENT' | 'VENDEUR' | 'LIVREUR' | 'ADMIN' | 'AI_AGENT';
export type ShieldServiceTarget = 'LUMAR_MARKET' | 'LUMAR_PAY' | 'LUMAR_BLACK' | 'LUMAR_CORE' | 'LUMAR_LIVRAISON' | 'LUMAR_BUSINESS';

export interface ShieldStepResult {
  stepIndex: number;
  shieldName: string;
  shieldIcon: string;
  title: string;
  status: 'PASSED' | 'WARNING' | 'FAILED';
  summary: string;
  signals: Record<string, any>;
  durationMs: number;
}

export interface ShieldActionRequest {
  id?: string;
  actor: {
    id: string;
    name: string;
    type: ShieldActorType;
    role: string;
    email?: string;
    phone?: string;
    isVerified?: boolean;
    authLevel?: 'BASIC' | '2FA' | 'BIOMETRIC' | 'HARDWARE_KEY';
  };
  device: {
    deviceId: string;
    os: string;
    appVersion: string;
    ip: string;
    city: string;
    country: string;
    isKnownDevice: boolean;
    isRootedOrEmulator: boolean;
    vpnDetected: boolean;
  };
  action: {
    type: string; // e.g., 'PURCHASE_ORDER', 'UPDATE_PRODUCT', 'AI_MODIFY_ORDER', 'PAY_ESCROW_RELEASE', 'ADMIN_POLICY_CHANGE'
    targetService: ShieldServiceTarget;
    resourceId?: string;
    amountFcfa?: number;
    destination?: string;
    payload?: any;
  };
  aiContext?: {
    agentId: string;
    agentName: string;
    agentRole: string;
    authorizedTools: string[];
    requestedTool: string;
    isDirectAdminSupervised: boolean;
  };
}

export interface ShieldEvaluationResult {
  requestId: string;
  timestamp: string;
  overallRiskLevel: ShieldRiskLevel;
  riskScore: number; // 0 to 100
  decision: ShieldDecision;
  decisionReason: string;
  requiredExtraVerification?: '2FA_SMS' | 'BIOMETRIC_PUSH' | 'ADMIN_MANUAL_APPROVAL' | 'NONE';
  steps: ShieldStepResult[];
  postCheckResult: {
    passed: boolean;
    details: string;
  };
  auditEntry: ShieldAuditLogEntry;
}

export interface ShieldAuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorType: ShieldActorType;
  actionType: string;
  targetService: ShieldServiceTarget;
  sessionId: string;
  deviceId: string;
  ipAddress: string;
  location: string;
  amountFcfa?: number;
  riskLevel: ShieldRiskLevel;
  riskScore: number;
  decision: ShieldDecision;
  agentId?: string;
  resultStatus: 'EXECUTED' | 'CHALLENGED_2FA' | 'BLOCKED_FRAUD' | 'AWAITING_ADMIN';
  securityEngineNotes: string;
}

export interface ShieldModuleStatus {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  category: 'CORE' | 'DOMAIN' | 'ANALYTICS' | 'POLICY' | 'AUDIT';
  status: 'ONLINE' | 'ACTIVE_MONITORING' | 'ELEVATED_SCRUTINY';
  processedCount24h: number;
  threatsBlocked24h: number;
  avgLatencyMs: number;
  description: string;
}
