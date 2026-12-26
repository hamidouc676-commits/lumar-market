// =========================================================
// LUMAR MARKET V1 CLIENT API SERVICE
// =========================================================

export const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const DEFAULT_TIMEOUT_MS = 15000;

const LEGACY_SENSITIVE_STORAGE_KEYS = [
  'lumar_token',
  'lumar_active_user',
  'lumar_client_session_v1',
  'lumar_pay_v1_txs',
  'lumar_pay_v1_escrow',
  'lumar_pay_v1_wallets',
  'lumar_pay_v1_refunds',
  'lumar_pay_v1_payouts',
  'lumar_pay_v1_ledger',
  'lumar_order_receipts_journal_v1',
  'lumar_qr_transactions_v2',
  'lumar_simulated_network_level'
];

export class ApiError extends Error {
  status: number;
  code: string;
  details?: any;

  constructor(message: string, status = 500, code = 'API_ERROR', details?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class LumarApiClient {
  // Security policy: JWT token is kept strictly in memory (never localStorage/sessionStorage).
  private static token: string | null = null;
  private static legacyCleaned = false;
  private static unauthorizedListeners = new Set<() => void>();

  static onUnauthorized(listener: () => void): () => void {
    this.unauthorizedListeners.add(listener);
    return () => {
      this.unauthorizedListeners.delete(listener);
    };
  }

  private static notifyUnauthorized() {
    this.unauthorizedListeners.forEach((listener) => {
      try {
        listener();
      } catch {
        // Ignore listener errors during session reset
      }
    });
  }

  private static purgeLegacyStorage() {
    if (this.legacyCleaned || typeof window === 'undefined') return;
    this.legacyCleaned = true;
    try {
      for (const key of LEGACY_SENSITIVE_STORAGE_KEYS) {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
      }
    } catch {
      // Ignore storage access errors in restricted webviews
    }
  }

  static setToken(token: string | null) {
    this.purgeLegacyStorage();
    if (!token || token === 'demo_token' || token === 'courier_token' || token === 'lumar_jwt_token') {
      this.token = null;
      return;
    }
    this.token = token;
  }

  static getToken(): string | null {
    this.purgeLegacyStorage();
    return this.token;
  }

  public static async request<T = any>(
    endpoint: string,
    options: RequestInit & { timeoutMs?: number } = {}
  ): Promise<T> {
    this.purgeLegacyStorage();

    const { timeoutMs = DEFAULT_TIMEOUT_MS, signal: externalSignal, ...fetchOptions } = options;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(fetchOptions.headers as Record<string, string> || {})
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        ...fetchOptions,
        headers,
        signal: controller.signal
      });

      const contentType =
        typeof response.headers?.get === 'function'
          ? (response.headers.get('content-type') || '').toLowerCase()
          : '';

      if (contentType && !contentType.includes('application/json') && !contentType.includes('+json')) {
        if (response.ok || contentType.includes('text/html')) {
          throw new ApiError(
            'Backend Supabase LUMAR SERVICE non connecté.',
            response.ok ? 503 : response.status,
            'BACKEND_NOT_CONNECTED'
          );
        }
      }

      let parseFailed = false;
      const data = await response.json().catch(() => {
        parseFailed = true;
        return {};
      });

      if (parseFailed && response.ok) {
        throw new ApiError(
          'Backend Supabase LUMAR SERVICE non connecté.',
          503,
          'BACKEND_NOT_CONNECTED'
        );
      }

      if (!response.ok) {
        if (response.status === 401 && this.token && !endpoint.startsWith('/auth/')) {
          this.setToken(null);
          this.notifyUnauthorized();
        }
        throw new ApiError(
          data.message || data.error || `Erreur serveur (${response.status})`,
          response.status,
          data.error || `HTTP_${response.status}`,
          data
        );
      }

      return data;
    } catch (err: any) {
      if (err instanceof ApiError) throw err;
      if (err?.name === 'AbortError') {
        if (externalSignal?.aborted) {
          throw err;
        }
        throw new ApiError('La requête a expiré (délai dépassé). Vérifiez votre connexion.', 408, 'TIMEOUT');
      }
      throw new ApiError(err?.message || 'Erreur réseau. Serveur inaccessible.', 0, 'NETWORK_ERROR');
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }
  }

  // 1. Health
  static async getHealth() {
    return this.request<{ success: boolean; service?: string; status: string }>('/health');
  }

  static async getHealthDb() {
    return this.request<{ success: boolean; database: string; time?: string }>('/health/db');
  }

  // 2. Auth
  static async login(payload: { phone: string; password: string }) {
    const res = await this.request<{ success: boolean; message?: string; token?: string; accessToken?: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const jwt = res.token || res.accessToken;
    if (jwt) this.setToken(jwt);
    return res;
  }

  static async register(payload: {
    phone: string;
    password: string;
    name?: string;
    fullName?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    city?: string;
    district?: string;
    street_details?: string;
    repere?: string;
  }) {
    const res = await this.request<{ success: boolean; message: string; token?: string; accessToken?: string; user?: any }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const jwt = res.token || res.accessToken;
    if (jwt) this.setToken(jwt);
    return res;
  }

  static async sendOtp(phone: string, purpose: string = 'LOGIN') {
    return this.request<{ success: boolean; message: string; phone?: string; expires_in_seconds?: number }>('/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, purpose })
    });
  }

  static async verifyOtp(phone: string, otp: string) {
    const res = await this.request<{ success: boolean; token?: string; accessToken?: string; user: any }>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, otp, code: otp })
    });
    const jwt = res.token || res.accessToken;
    if (jwt) this.setToken(jwt);
    return res;
  }

  static async forgotPassword(phone: string) {
    return this.request<{ success: boolean; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ phone })
    });
  }

  static async resetPassword(payload: { phone: string; code: string; new_password: string }) {
    return this.request<{ success: boolean; message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async changePassword(payload: { current_password: string; new_password: string }) {
    return this.request<{ success: boolean; message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async requestPhoneChange(new_phone: string) {
    return this.request<{ success: boolean; message: string; phone: string }>('/auth/request-phone-change', {
      method: 'POST',
      body: JSON.stringify({ new_phone })
    });
  }

  static async confirmPhoneChange(new_phone: string, code: string) {
    return this.request<{ success: boolean; message: string; user: any }>('/auth/confirm-phone-change', {
      method: 'POST',
      body: JSON.stringify({ new_phone, code })
    });
  }

  static async getMe() {
    return this.request<{ success: boolean; user: any }>('/auth/me');
  }

  static async updateProfile(payload: { name?: string; first_name?: string; last_name?: string; email?: string; city?: string }) {
    return this.request<{ success: boolean; message: string; user: any }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  static async logout() {
    try {
      if (this.token) {
        await this.request('/auth/logout', { method: 'POST' });
      }
    } finally {
      this.setToken(null);
    }
  }

  // 2b. Addresses
  static async getAddresses() {
    return this.request<{ success: boolean; count: number; addresses: any[] }>('/addresses');
  }

  static async createAddress(payload: {
    label?: string;
    recipient_name?: string;
    country?: string;
    city: string;
    district: string;
    street_details?: string;
    house_number?: string;
    instructions?: string;
    repere?: string;
    contact_phone?: string;
    is_default?: boolean;
  }) {
    return this.request<{ success: boolean; message: string; address: any }>('/addresses', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async updateAddress(id: string, payload: {
    label?: string;
    recipient_name?: string;
    country?: string;
    city?: string;
    district?: string;
    street_details?: string;
    house_number?: string;
    instructions?: string;
    repere?: string;
    contact_phone?: string;
    is_default?: boolean;
  }) {
    return this.request<{ success: boolean; message: string; address: any }>(`/addresses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  static async deleteAddress(id: string) {
    return this.request<{ success: boolean; message: string }>(`/addresses/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }

  static async setDefaultAddress(id: string) {
    return this.request<{ success: boolean; message: string; address: any }>(`/addresses/${encodeURIComponent(id)}/default`, {
      method: 'POST'
    });
  }

  // 3. Products & Categories & Search Intelligence
  static async getProducts(params?: { search?: string; category?: string; min_price?: number; max_price?: number; sort?: string; in_stock?: boolean; published_only?: boolean }) {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.category) query.set('category', params.category);
    if (params?.min_price !== undefined) query.set('min_price', String(params.min_price));
    if (params?.max_price !== undefined) query.set('max_price', String(params.max_price));
    if (params?.sort) query.set('sort', params.sort);
    if (params?.in_stock) query.set('in_stock', 'true');
    if (params?.published_only) query.set('published_only', 'true');

    const qs = query.toString();
    return this.request<{ success: boolean; count: number; search_meta?: any; products: any[] }>(`/products${qs ? `?${qs}` : ''}`);
  }

  static async searchIntelligence(payload: {
    query: string;
    language?: string;
    country?: string;
    currency?: string;
    filters?: { category?: string; minPrice?: number; maxPrice?: number; inStockOnly?: boolean };
    page?: number;
    limit?: number;
  }) {
    return this.request<{
      success: boolean;
      query: { original: string; normalized: string; corrected: string; confidence: number; hasCorrection: boolean; correctionType: string };
      interpretation: any;
      ambiguity: { is_ambiguous: boolean; message?: string; suggestions: string[] };
      confidence: number;
      fallback_message?: string | null;
      pagination: { page: number; limit: number; total_results: number; total_pages: number };
      results: Array<{ product: any; relevance_score: number; matched_reasons: string[] }>;
    }>('/v1/search', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async getProductById(id: string) {
    return this.request<{ success: boolean; product: any }>(`/products/${encodeURIComponent(id)}`);
  }

  static async getProductReviews(id: string) {
    return this.request<{
      success: boolean;
      count: number;
      rating: number;
      reviewsCount: number;
      reviews: any[];
    }>(`/products/${encodeURIComponent(id)}/reviews`);
  }

  static async addProductReview(
    id: string,
    payload: { rating: number; comment: string; variantLabel?: string }
  ) {
    return this.request<{
      success: boolean;
      review: any;
      rating: number;
      reviewsCount: number;
    }>(`/products/${encodeURIComponent(id)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async searchByImage(
    payload: { imageBase64: string; mimeType?: string },
    signal?: AbortSignal
  ): Promise<{
    success: true;
    provider: 'gemini';
    model: string;
    analysis: {
      productName: string;
      productType: string;
      probableCategory: string | null;
      visualFeatures: string[];
      visibleBrand: string | null;
      confidence: number | null;
      searchKeywords: string[];
    };
    detectedItem: string;
    productIds: string[];
    matches: Array<{
      id: string;
      name: string;
      description: string;
      price: number;
      currency: 'XOF';
      stock: number;
      inStock: boolean;
      category: string;
      rating: number;
      imageUrl: string;
      images: string[];
      tags: string[];
      vendorName: string;
      isVerified: boolean;
    }>;
    hasMatches: boolean;
    noMatchMessage: string | null;
  }> {
    return this.request('/search-by-image', {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
      timeoutMs: 55000
    });
  }

  static async getImageSearchStatus() {
    return this.request<{
      success: boolean;
      available: boolean;
      maxImageSizeBytes: number;
      allowedMimeTypes: string[];
      message: string;
    }>('/search-by-image/status');
  }

  static async getCategories() {
    return this.request<{ success: boolean; categories: any[] }>('/categories');
  }

  // 4. Cart
  static async getCart() {
    return this.request<{ success: boolean; cart: any }>('/cart');
  }

  static async addToCart(
    productId: string,
    quantity: number = 1,
    variant?: {
      variant_id?: string;
      variant_label?: string;
      selected_variants?: Record<string, string>;
      size?: string;
      color?: string;
    }
  ) {
    return this.request<{ success: boolean; message: string; cart_items_count: number; item_variant?: any }>('/cart/items', {
      method: 'POST',
      body: JSON.stringify({
        product_id: productId,
        quantity,
        ...(variant || {})
      })
    });
  }

  static async updateCartQuantity(itemId: string, quantity: number) {
    return this.updateCartItem(itemId, { quantity });
  }

  static async updateCartItem(
    itemId: string,
    payload: {
      quantity?: number;
      variant_id?: string;
      variant_label?: string;
      selected_variants?: Record<string, string>;
      size?: string;
      color?: string;
    }
  ) {
    return this.request<{ success: boolean; message: string; item?: any }>(`/cart/items/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async removeFromCart(itemId: string) {
    return this.request<{ success: boolean; message: string }>(`/cart/items/${encodeURIComponent(itemId)}`, {
      method: 'DELETE'
    });
  }

  static async clearCart() {
    return this.request<{ success: boolean; message: string; cart_items_count: number }>('/cart', {
      method: 'DELETE'
    });
  }

  // 4b. Favorites & Banner
  static async getFavorites() {
    return this.request<{ success: boolean; count: number; favorites: string[]; products: any[] }>('/favorites');
  }

  static async toggleFavorite(productId: string) {
    return this.request<{ success: boolean; isFavorite: boolean; favorites: string[] }>(`/favorites/${encodeURIComponent(productId)}/toggle`, {
      method: 'POST'
    });
  }

  static async syncFavorites(favorites: string[]) {
    return this.request<{ success: boolean; count: number; favorites: string[] }>('/favorites', {
      method: 'PUT',
      body: JSON.stringify({ favorites })
    });
  }

  static async getPromoBanner() {
    return this.request<{ success: boolean; banner: any }>('/banner');
  }

  static async getAdminBanner() {
    return this.request<{ success: boolean; banner: any }>('/admin/banner');
  }

  static async updatePromoBanner(payload: {
    kicker?: string;
    title?: string;
    subtitle?: string;
    ctaLabel?: string;
    targetCategoryId?: string;
    highlightProductIds?: string[];
    isActive?: boolean;
  }) {
    return this.request<{ success: boolean; banner: any }>('/admin/banner', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  // 5. Orders
  static async createOrder(payload: {
    address_id?: string;
    payment_method?: string;
    delivery_mode_id?: string;
    delivery_address_custom?: string;
    phone_custom?: string;
    idempotency_key?: string;
    items?: Array<{
      product_id: string;
      quantity: number;
      variant_id?: string;
      variant_label?: string;
      selected_variants?: Record<string, string>;
      size?: string;
      color?: string;
    }>;
    delivery_address?: {
      label?: string;
      recipient_name?: string;
      recipient_phone?: string;
      country?: string;
      city?: string;
      district?: string;
      street_details?: string;
      house_number?: string;
      instructions?: string;
      repere?: string;
    };
  }) {
    return this.request<{ success: boolean; message: string; is_idempotent_replay?: boolean; order: any }>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async getOrders() {
    return this.request<{ success: boolean; count: number; orders: any[] }>('/orders');
  }

  static async getOrderById(id: string) {
    return this.request<{ success: boolean; order: any; delivery?: any }>(`/orders/${encodeURIComponent(id)}`);
  }

  static async cancelOrder(id: string, reason?: string) {
    return this.request<{ success: boolean; message: string; order: any }>(`/orders/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  }

  static async getOrderClaims(orderId: string) {
    return this.request<{ success: boolean; count: number; claims: any[] }>(`/orders/${encodeURIComponent(orderId)}/claims`);
  }

  static async createOrderClaim(
    orderId: string,
    payload: {
      category: 'DELIVERY_DELAY' | 'MISSING_ITEM' | 'WRONG_ITEM' | 'DAMAGED' | 'PAYMENT' | 'OTHER';
      subject: string;
      description: string;
    }
  ) {
    return this.request<{ success: boolean; message: string; claim: any }>(`/orders/${encodeURIComponent(orderId)}/claims`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // 6. Payments & Shield
  static async getPaymentMethods() {
    return this.request<{ success: boolean; currency: string; count: number; methods: any[] }>('/payments/methods');
  }

  static async createPayment(payload: { order_id: string; method: string; phone_number?: string; idempotency_key?: string }) {
    return this.request<{ success: boolean; message: string; is_idempotent_replay?: boolean; payment: any }>('/payments', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async getPaymentById(id: string) {
    return this.request<{ success: boolean; payment: any }>(`/payments/${encodeURIComponent(id)}`);
  }

  static async evaluateShield(payload: { action?: string; amount?: number; order_id?: string }) {
    return this.request<{ success: boolean; evaluation: { riskScore: number; decision: 'ALLOW' | 'REVIEW' | 'BLOCK'; flags: string[]; evaluatedAt: string } }>('/shield/evaluate', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async submitRefundRequest(payload: { order_id: string; reason: string }) {
    return this.request<{ success: boolean; refund: any }>('/shield/refund-request', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // 7. Deliveries
  static async getDeliveryModes() {
    return this.request<{ success: boolean; modes: any[] }>('/deliveries/modes');
  }

  static async listDeliveries(params?: { status?: string; courier_id?: string }) {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.append('status', params.status);
    if (params?.courier_id) searchParams.append('courier_id', params.courier_id);
    const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<{ success: boolean; count: number; deliveries: any[] }>(`/deliveries${qs}`);
  }

  static async getDelivery(id: string) {
    return this.request<{ success: boolean; delivery: any }>(`/deliveries/${encodeURIComponent(id)}`);
  }

  static async getDeliveryLocation(id: string) {
    return this.request<{
      success: boolean;
      delivery_id: string;
      latitude: number;
      longitude: number;
      accuracy: number;
      recorded_at: string;
      freshness_seconds: number;
      is_fresh: boolean;
      status: string;
    }>(`/deliveries/${encodeURIComponent(id)}/location`);
  }

  static async updateDeliveryLocation(id: string, payload: { latitude: number; longitude: number; heading?: number; speed?: number }) {
    return this.request<{ success: boolean; message: string; latitude: number; longitude: number; recorded_at: string }>(`/deliveries/${encodeURIComponent(id)}/location`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async acceptDelivery(id: string, courierId?: string) {
    return this.request<{ success: boolean; message: string; delivery: any }>(`/deliveries/${encodeURIComponent(id)}/accept`, {
      method: 'POST',
      body: JSON.stringify({ courier_id: courierId })
    });
  }

  static async arriveAtPickup(id: string) {
    return this.request<{ success: boolean; message: string; delivery: any }>(`/deliveries/${encodeURIComponent(id)}/pickup`, {
      method: 'POST'
    });
  }

  static async confirmPickedUpDelivery(id: string) {
    return this.request<{ success: boolean; message: string; delivery: any }>(`/deliveries/${encodeURIComponent(id)}/picked-up`, {
      method: 'POST'
    });
  }

  static async startDeliveryTransit(id: string) {
    return this.request<{ success: boolean; message: string; delivery: any }>(`/deliveries/${encodeURIComponent(id)}/in-transit`, {
      method: 'POST'
    });
  }

  static async markDeliveryArrived(id: string) {
    return this.request<{ success: boolean; message: string; delivery: any }>(`/deliveries/${encodeURIComponent(id)}/arrived`, {
      method: 'POST'
    });
  }

  static async signAndDeliver(id: string, recipientName: string, signature: string) {
    return this.request<{ success: boolean; message: string; delivery: any; order: any }>(`/deliveries/${encodeURIComponent(id)}/sign-and-deliver`, {
      method: 'POST',
      body: JSON.stringify({ recipient_name: recipientName, signature })
    });
  }

  static async reportDeliveryIssue(deliveryId: string, issueType: string, description: string) {
    return this.request<{ success: boolean; message: string; issue: any; delivery: any }>(`/deliveries/${encodeURIComponent(deliveryId)}/issues`, {
      method: 'POST',
      body: JSON.stringify({ issue_type: issueType, description })
    });
  }

  // 8. Notifications
  static async getNotifications() {
    return this.request<{ success: boolean; count: number; unread_count: number; notifications: any[] }>('/notifications');
  }

  static async markNotificationRead(id: string) {
    return this.request<{ success: boolean; message: string }>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH'
    });
  }

  static async markAllNotificationsRead() {
    return this.request<{ success: boolean; message: string }>('/notifications/read-all', {
      method: 'PATCH'
    });
  }

  // 9. Lumar Business (Vendeurs / Partenaires)
  static async getSellerOrders(sellerId?: string) {
    const query = sellerId ? `?seller_id=${encodeURIComponent(sellerId)}` : '';
    return this.request<{ success: boolean; seller_id: string; count: number; orders: any[] }>(`/business/orders${query}`);
  }

  static async getSellerOrderById(id: string) {
    return this.request<{ success: boolean; seller_order: any }>(`/business/orders/${encodeURIComponent(id)}`);
  }

  static async acceptSellerOrder(id: string) {
    return this.request<{ success: boolean; message: string; seller_order: any }>(`/business/orders/${encodeURIComponent(id)}/accept`, {
      method: 'POST'
    });
  }

  static async setSellerOrderPreparing(id: string) {
    return this.request<{ success: boolean; message: string; seller_order: any }>(`/business/orders/${encodeURIComponent(id)}/preparing`, {
      method: 'POST'
    });
  }

  static async markSellerOrderReady(id: string, eventId?: string) {
    return this.request<{ success: boolean; message: string; all_ready_for_delivery: boolean; seller_order: any }>(`/business/orders/${encodeURIComponent(id)}/ready`, {
      method: 'POST',
      body: JSON.stringify({ event_id: eventId })
    });
  }

  static async reportSellerOrderIssue(id: string, reason: string) {
    return this.request<{ success: boolean; message: string; seller_order: any }>(`/business/orders/${encodeURIComponent(id)}/issue`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  }

  static async getBusinessProducts() {
    return this.request<{ success: boolean; count: number; products: any[] }>('/business/products');
  }

  static async createBusinessProduct(payload: {
    name: string;
    price: number;
    stock: number;
    category_id: string;
    description?: string;
    images?: string[];
  }) {
    return this.request<{ success: boolean; product: any }>('/business/products', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async updateBusinessProductStock(productId: string, stock: number) {
    return this.request<{ success: boolean; product: any }>(`/business/products/${encodeURIComponent(productId)}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ stock })
    });
  }

  // 10. Lumar Admin
  static async getAdminOverview() {
    return this.request<{ success: boolean; overview: any }>('/admin/overview');
  }

  static async getAdminUsers() {
    return this.request<{ success: boolean; count: number; users: any[] }>('/admin/users');
  }

  static async updateAdminUserStatus(id: string, status: 'ACTIVE' | 'SUSPENDED') {
    return this.request<{ success: boolean; user: any }>(`/admin/users/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  }

  static async updateAdminUserRole(id: string, role: 'CLIENT' | 'SELLER' | 'COURIER' | 'ADMIN' | 'PROFESSIONAL') {
    return this.request<{ success: boolean; user: any }>(`/admin/users/${encodeURIComponent(id)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role })
    });
  }

  static async getAdminSellers() {
    return this.request<{ success: boolean; sellers: any[] }>('/admin/sellers');
  }

  static async updateAdminSellerStatus(id: string, status: 'PENDING' | 'ACTIVE' | 'SUSPENDED') {
    return this.request<{ success: boolean; seller: any }>(`/admin/sellers/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  }

  static async getAdminOrders() {
    return this.request<{ success: boolean; count: number; orders: any[] }>('/admin/orders');
  }

  static async getAdminEscrow() {
    return this.request<{ success: boolean; count: number; escrow: any[] }>('/admin/escrow');
  }

  static async releaseAdminEscrow(id: string) {
    return this.request<{ success: boolean; message?: string; escrow: any }>(`/admin/escrow/${encodeURIComponent(id)}/release`, {
      method: 'POST'
    });
  }

  static async getAdminRefunds() {
    return this.request<{ success: boolean; refunds: any[] }>('/admin/refunds');
  }

  static async decideAdminRefund(id: string, decision: 'APPROVED' | 'REJECTED') {
    return this.request<{ success: boolean; refund: any }>(`/admin/refunds/${encodeURIComponent(id)}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision })
    });
  }

  static async updateAdminConfig(payload: { commissionRate?: number; deliveryFee?: number; maintenanceMode?: boolean }) {
    return this.request<{ success: boolean; platformConfig: any }>('/admin/config', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async getAdminAuditLogs(limit: number = 50) {
    return this.request<{ success: boolean; count: number; logs: any[] }>(`/admin/audit-logs?limit=${limit}`);
  }

  static async getAdminWebhooksStatus() {
    return this.request<{ success: boolean; webhooks: any }>('/admin/webhooks/status');
  }
}

export const ApiService = LumarApiClient;
