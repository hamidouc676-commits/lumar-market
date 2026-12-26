# lumar-market
Marketplace Lumar pour l'Afrique de l'Ouest
import React, { useState, useEffect, useMemo, useCallback, useRef, Suspense, lazy } from 'react';
import {
  Product,
  CartItem,
  Order,
  User as UserType,
  Notification,
  ProductVariantCombination,
  BackendCategory,
  PromoBannerConfig,
  UserAddress
} from './types';
import { LumarApiClient } from './services/api';
import { isProductEligibleForStorefront } from './utils/forYouRecommendations';
import { resolveProductImageUrl, resolveProductImages } from './utils/productMedia';
import { areAllRequiredDimensionsSelected, extractVariantAttributes } from './utils/variantEngine';
import { mapBackendOrderToUi } from './utils/orderSystem';
import type { CartVariantUpdatePayload } from './components/core/LumarCartView';

export { mapBackendOrderToUi };

import LumarHeader from './components/core/LumarHeader';
import LumarHome from './components/core/LumarHome';
import LumarProductDetailModal from './components/core/LumarProductDetailModal';
import BottomNav from './components/BottomNav';

const LumarChopik = lazy(() => import('./components/core/LumarChopik'));
const LumarSearch = lazy(() => import('./components/core/LumarSearch'));
const LumarCategoriesView = lazy(() => import('./components/core/LumarCategoriesView'));
const LumarCartView = lazy(() => import('./components/core/LumarCartView'));
const LumarCheckoutFlow = lazy(() => import('./components/core/LumarCheckoutFlow'));
const LumarDeliveryTracking = lazy(() => import('./components/core/LumarDeliveryTracking'));
const LumarOrderDetailView = lazy(() => import('./components/core/LumarOrderDetailView'));
const LumarAccountView = lazy(() => import('./components/core/LumarAccountView'));
const LumarSellerSpace = lazy(() => import('./components/core/LumarSellerSpace'));
const LumarAdminSpace = lazy(() => import('./components/core/LumarAdminSpace'));
const LumarLivraisonCockpit = lazy(() =>
  import('./components/LumarLivraisonCockpit').then((m) => ({ default: m.LumarLivraisonCockpit }))
);
const LumarAuthModal = lazy(() => import('./components/core/LumarAuthModal'));
const LumarNotificationsModal = lazy(() => import('./components/core/LumarNotificationsModal'));
const LumarQrModal = lazy(() => import('./components/core/LumarQrModal'));
const LumarPhotoRecognitionModal = lazy(() => import('./components/core/LumarPhotoRecognitionModal'));
const ImageSearch = lazy(() => import('./components/ImageSearch'));
const LumarDemandesHub = lazy(() =>
  import('./components/core/LumarDemandesHub').then((m) => ({ default: m.LumarDemandesHub }))
);
const LumarProductRequestModal = lazy(() =>
  import('./components/core/LumarProductRequestModal').then((m) => ({ default: m.LumarProductRequestModal }))
);

const LazyViewFallback = () => (
  <div className="max-w-3xl mx-auto my-8 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#E5EBE7] dark:border-slate-800 flex items-center justify-center gap-3 text-xs font-bold text-[#0B5D39] dark:text-emerald-400">
    <span className="w-4 h-4 rounded-full border-2 border-[#0B5D39] border-t-transparent animate-spin" />
    <span>Chargement...</span>
  </div>
);

function mapBackendAddressToUi(a: any): UserAddress {
  return {
    id: a.id,
    title: a.label,
    nom: a.label,
    recipient_name: a.recipient_name || '',
    fullName: a.recipient_name || '',
    pays: a.country || "Côte d'Ivoire",
    country: a.country || "Côte d'Ivoire",
    city: a.city,
    ville: a.city,
    district: a.district,
    commune: a.district,
    street: a.street_details,
    neighborhood: a.street_details,
    house_number: a.house_number || '',
    houseNumber: a.house_number || '',
    details: a.instructions || a.repere || a.street_details,
    instructions: a.instructions || a.repere || '',
    repere: a.repere || a.instructions || '',
    phone: a.contact_phone,
    telephone: a.contact_phone,
    isDefault: Boolean(a.is_default)
  };
}

function mapBackendUserToUi(u: any, addresses: UserAddress[] = []): UserType {
  const displayName =
    `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.name || u.nom || 'Client Lumar';
  return {
    id: u.id,
    nom: displayName,
    name: displayName,
    first_name: u.first_name,
    last_name: u.last_name,
    telephone: u.phone || u.telephone || '',
    phone: u.phone || u.telephone || '',
    email: u.email || '',
    role: String(u.role || 'CLIENT').toUpperCase(),
    status: u.status,
    city: u.city || '',
    avatar: u.avatar,
    isPhoneVerified: Boolean(u.phone_verified ?? u.is_phone_verified),
    phone_verified: Boolean(u.phone_verified ?? u.is_phone_verified),
    addresses: addresses.length > 0 ? addresses : u.addresses,
    adresses: addresses.length > 0 ? addresses : u.addresses
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('home');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);

  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [accessDeniedMessage, setAccessDeniedMessage] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => Boolean(LumarApiClient.getToken()));
  const [currentUser, setCurrentUser] = useState<UserType | null>(null);

  const [isQrModalOpen, setIsQrModalOpen] = useState<boolean>(false);
  const [qrModalInitialMode, setQrModalInitialMode] = useState<'scan' | 'receive'>('scan');
  const [isPhotoRecognitionOpen, setIsPhotoRecognitionOpen] = useState<boolean>(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [backendCategories, setBackendCategories] = useState<BackendCategory[]>([]);
  const [promoBanner, setPromoBanner] = useState<PromoBannerConfig | null>(null);
  const [deliveryAddresses, setDeliveryAddresses] = useState<UserAddress[]>([]);
  const [deliveryZoneLabel, setDeliveryZoneLabel] = useState<string>(() => {
    try {
      return localStorage.getItem('lumar_delivery_zone') || '';
    } catch {
      return '';
    }
  });

  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('lumar_guest_cart');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage read error
    }
    return [];
  });

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('lumar_guest_favorites');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.map(String);
      }
    } catch {
      // ignore storage read error
    }
    return [];
  });

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState<boolean>(false);
  const [requestModalInitialQuery, setRequestModalInitialQuery] = useState<string>('');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [checkoutItems, setCheckoutItems] = useState<CartItem[]>([]);
  const [checkoutMode, setCheckoutMode] = useState<'cart' | 'buy_now'>('cart');
  const [accountSubTabRequest, setAccountSubTabRequest] = useState<{
    tab: 'overview' | 'orders' | 'favorites' | 'addresses' | 'payments' | 'notifications' | 'settings' | 'shield';
    key: number;
  } | undefined>(undefined);

  const cartItemsRef = useRef<CartItem[]>(cartItems);
  const favoritesRef = useRef<string[]>(favorites);
  const productsRef = useRef<Product[]>(products);
  const activeTabRef = useRef<string>(activeTab);
  const tabHistoryRef = useRef<string[]>([]);
  const isPopNavigatingRef = useRef<boolean>(false);
  const skipNextPopRef = useRef<number>(0);

  useEffect(() => {
    cartItemsRef.current = cartItems;
  }, [cartItems]);

  useEffect(() => {
    favoritesRef.current = favorites;
  }, [favorites]);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const availableProducts = useMemo(() => {
    return products.filter(isProductEligibleForStorefront);
  }, [products]);

  const mapApiProductToUi = useCallback((p: any): Product => {
    const resolvedStock =
      typeof p.stock_available === 'number'
        ? p.stock_available
        : typeof p.stock === 'number'
        ? p.stock
        : undefined;
    const isActiveFlag =
      p.is_active !== false && String(p.status || '').toUpperCase() !== 'INACTIVE';

    const resolvedImage = resolveProductImageUrl({
      id: p.id,
      imageUrl: p.imageUrl,
      images: p.images
    });
    const normalizedImages = resolveProductImages({
      id: p.id,
      imageUrl: resolvedImage,
      images: p.images
    });

    const sellerDetails = p.seller
      ? {
          id: p.seller.id || p.seller_id || '',
          name: p.seller.name || p.vendorName || 'Boutique Lumar',
          storeName: p.seller.storeName || p.seller.name || p.vendorName,
          city: p.seller.city || p.location,
          rating: typeof p.seller.rating === 'number' ? p.seller.rating : undefined,
          isVerified: typeof p.seller.isVerified === 'boolean' ? p.seller.isVerified : p.isVerified !== false,
          productsCount: typeof p.seller.productsCount === 'number' ? p.seller.productsCount : undefined,
          responseTime: p.seller.responseTime
        }
      : p.sellerDetails;

    return {
      ...p,
      imageUrl: resolvedImage,
      images: normalizedImages,
      tags: Array.isArray(p.tags) ? p.tags : [],
      rating: typeof p.rating === 'number' ? p.rating : 0,
      reviewsCount: typeof p.reviewsCount === 'number' ? p.reviewsCount : p.reviews_count,
      salesCount: typeof p.salesCount === 'number' ? p.salesCount : p.sales_count,
      vendorName: p.vendorName || p.seller?.name,
      sellerDetails,
      deliveryInfo: p.deliveryInfo,
      returnPolicy: p.returnPolicy,
      reviews: Array.isArray(p.reviews) ? p.reviews : undefined,
      caracteristiques: p.caracteristiques && typeof p.caracteristiques === 'object' ? p.caracteristiques : undefined,
      discountPercent: typeof p.discountPercent === 'number' ? p.discountPercent : undefined,
      discountAmount: typeof p.discountAmount === 'number' ? p.discountAmount : undefined,
      stock: resolvedStock,
      isVerified: p.isVerified !== false,
      isTrending: Boolean(p.isTrending ?? p.is_trending),
      isPromo: Boolean(p.isPromo || (p.originalPrice && p.originalPrice > p.price)),
      inStock: isActiveFlag && p.inStock !== false && (resolvedStock === undefined || resolvedStock > 0)
    };
  }, []);

  const refreshCatalog = useCallback(async () => {
    setIsCatalogLoading(true);
    setCatalogError(null);
    try {
      const prodRes = await LumarApiClient.getProducts({ published_only: true });
      if (prodRes?.success && Array.isArray(prodRes.products)) {
        const liveProducts: Product[] = prodRes.products.map(mapApiProductToUi);
        productsRef.current = liveProducts;
        setProducts(liveProducts);
        return liveProducts;
      }
      setCatalogError('Backend Supabase LUMAR SERVICE non connecté.');
    } catch (err: any) {
      setCatalogError(err?.message || 'Backend Supabase LUMAR SERVICE non connecté.');
    } finally {
      setIsCatalogLoading(false);
    }
    return productsRef.current;
  }, [mapApiProductToUi]);

  const refreshOrders = useCallback(async (catalogProducts: Product[] = productsRef.current) => {
    if (!LumarApiClient.getToken()) {
      setOrders([]);
      return;
    }
    try {
      setOrdersError(null);
      const ordRes = await LumarApiClient.getOrders();
      if (ordRes?.success && Array.isArray(ordRes.orders)) {
        const mapped = ordRes.orders.map((o: any) => mapBackendOrderToUi(o, catalogProducts));
        setOrders(mapped);
        setSelectedOrderId((prev) => prev || mapped[0]?.id || null);
      }
    } catch (err: any) {
      setOrdersError(err?.message || 'Impossible de charger vos commandes.');
    }
  }, []);

  const mapRawCartItems = useCallback((rawItems: any[], catalogProducts: Product[]): CartItem[] => {
    return rawItems
      .map((it: any) => {
        const fullProduct = catalogProducts.find((p) => p.id === it.product_id) || it.product;
        if (!fullProduct) return null;
        const unitPrice = Number(it.unit_price ?? it.product?.price ?? fullProduct.price ?? 0);
        const matchedComb =
          it.variant_id && Array.isArray(fullProduct.variantCombinations)
            ? fullProduct.variantCombinations.find((c: any) => c.id === it.variant_id)
            : undefined;
        return {
          id: it.id,
          product: {
            ...fullProduct,
            price: fullProduct.price,
            stock: typeof it.variant_stock === 'number' ? it.variant_stock : it.product?.stock ?? fullProduct.stock
          },
          quantity: it.quantity,
          variantId: it.variant_id,
          variantLabel: it.variant_label || [it.color, it.size].filter(Boolean).join(' — ') || undefined,
          selectedVariants: it.selected_variants,
          selectedVariantCombination: matchedComb,
          size: it.size,
          color: it.color,
          unitPrice
        } as CartItem;
      })
      .filter((it: CartItem | null): it is CartItem => it !== null);
  }, []);

  const loadAuthenticatedUserData = useCallback(async (catalogProducts: Product[], options?: { mergeGuest?: boolean }) => {
    if (!LumarApiClient.getToken()) return;
    const guestCartSnapshot = options?.mergeGuest ? [...cartItemsRef.current] : [];
    const guestFavSnapshot = options?.mergeGuest ? [...favoritesRef.current] : [];

    try {
      const meRes = await LumarApiClient.getMe();
      if (!meRes?.success || !meRes.user) {
        setIsAuthenticated(false);
        setCurrentUser(null);
        return;
      }
      setIsAuthenticated(true);

      const [cartRes, favRes, notifRes, addrRes, ordRes] = await Promise.allSettled([
        LumarApiClient.getCart(),
        LumarApiClient.getFavorites(),
        LumarApiClient.getNotifications(),
        LumarApiClient.getAddresses(),
        LumarApiClient.getOrders()
      ]);

      let mappedAddresses: UserAddress[] = [];
      if (addrRes.status === 'fulfilled' && addrRes.value?.success && Array.isArray(addrRes.value.addresses)) {
        mappedAddresses = addrRes.value.addresses.map(mapBackendAddressToUi);
        setDeliveryAddresses(mappedAddresses);
        const defaultAddr = mappedAddresses.find((a) => a.isDefault) || mappedAddresses[0];
        if (defaultAddr?.city) {
          setDeliveryZoneLabel(defaultAddr.city);
        }
      }

      setCurrentUser(mapBackendUserToUi(meRes.user, mappedAddresses));

      let serverCartItems =
        cartRes.status === 'fulfilled' && cartRes.value?.success && Array.isArray(cartRes.value.cart?.items)
          ? cartRes.value.cart.items
          : [];

      if (options?.mergeGuest && guestCartSnapshot.length > 0 && LumarApiClient.getToken()) {
        const missingGuestItems = guestCartSnapshot.filter((gi) => {
          const isLocal = !gi.id || String(gi.id).startsWith('cart_');
          if (!isLocal) return false;
          return !serverCartItems.some(
            (si: any) =>
              si.product_id === gi.product.id &&
              String(si.variant_id || '') === String(gi.variantId || '') &&
              String(si.variant_label || '') === String(gi.variantLabel || '')
          );
        });
        if (missingGuestItems.length > 0) {
          await Promise.allSettled(
            missingGuestItems.map((gi) =>
              LumarApiClient.addToCart(gi.product.id, gi.quantity, {
                variant_id: gi.variantId,
                variant_label: gi.variantLabel || undefined,
                selected_variants: gi.selectedVariants,
                size: gi.size,
                color: gi.color
              })
            )
          );
          try {
            const refreshedCart = await LumarApiClient.getCart();
            if (refreshedCart?.success && Array.isArray(refreshedCart.cart?.items)) {
              serverCartItems = refreshedCart.cart.items;
            }
          } catch {
            // keep existing serverCartItems
          }
        }
      }

      if (cartRes.status === 'fulfilled' && cartRes.value?.success) {
        setCartItems(mapRawCartItems(serverCartItems, catalogProducts));
      }

      let serverFavs: string[] =
        favRes.status === 'fulfilled' && favRes.value?.success && Array.isArray(favRes.value.favorites)
          ? favRes.value.favorites.map(String)
          : [];

      if (options?.mergeGuest && guestFavSnapshot.length > 0 && LumarApiClient.getToken()) {
        const missingFavs = guestFavSnapshot.filter((fid) => !serverFavs.includes(String(fid)));
        if (missingFavs.length > 0) {
          await Promise.allSettled(missingFavs.map((fid) => LumarApiClient.toggleFavorite(fid)));
          try {
            const refreshedFavs = await LumarApiClient.getFavorites();
            if (refreshedFavs?.success && Array.isArray(refreshedFavs.favorites)) {
              serverFavs = refreshedFavs.favorites.map(String);
            }
          } catch {
            serverFavs = Array.from(new Set([...serverFavs, ...missingFavs]));
          }
        }
      }

      if (favRes.status === 'fulfilled' && favRes.value?.success) {
        setFavorites(serverFavs);
      }

      if (notifRes.status === 'fulfilled' && notifRes.value?.success && Array.isArray(notifRes.value.notifications)) {
        setNotifications(notifRes.value.notifications);
      }

      if (ordRes.status === 'fulfilled' && ordRes.value?.success && Array.isArray(ordRes.value.orders)) {
        const mappedOrders = ordRes.value.orders.map((o: any) => mapBackendOrderToUi(o, catalogProducts));
        setOrders(mappedOrders);
        setSelectedOrderId((prev) => prev || mappedOrders[0]?.id || null);
      }
    } catch {
      setIsAuthenticated(false);
      setCurrentUser(null);
    }
  }, [mapRawCartItems]);

  useEffect(() => {
    let cancelled = false;
    async function bootstrapStorefront() {
      let liveProducts: Product[] = [];
      setIsCatalogLoading(true);
      setCatalogError(null);
      try {
        const [prodRes, catRes, bannerRes] = await Promise.allSettled([
          LumarApiClient.getProducts({ published_only: true }),
          LumarApiClient.getCategories(),
          LumarApiClient.getPromoBanner()
        ]);

        if (!cancelled && prodRes.status === 'fulfilled' && prodRes.value?.success && Array.isArray(prodRes.value.products)) {
          liveProducts = prodRes.value.products.map(mapApiProductToUi);
          setProducts(liveProducts);
        } else if (!cancelled) {
          const reasonMsg = prodRes.status === 'rejected' ? prodRes.reason?.message : undefined;
          setCatalogError(reasonMsg || 'Backend Supabase LUMAR SERVICE non connecté.');
        }

        if (!cancelled && catRes.status === 'fulfilled' && catRes.value?.success && Array.isArray(catRes.value.categories)) {
          setBackendCategories(catRes.value.categories);
        }

        if (!cancelled && bannerRes.status === 'fulfilled' && bannerRes.value?.success && bannerRes.value.banner) {
          setPromoBanner(bannerRes.value.banner);
        }
      } catch (err: any) {
        if (!cancelled) {
          setCatalogError(err?.message || 'Backend Supabase LUMAR SERVICE non connecté.');
        }
      } finally {
        if (!cancelled) {
          setIsCatalogLoading(false);
        }
      }

      if (!cancelled && LumarApiClient.getToken()) {
        await loadAuthenticatedUserData(liveProducts);
      }
    }

    bootstrapStorefront();
    return () => {
      cancelled = true;
    };
  }, [loadAuthenticatedUserData, mapApiProductToUi]);

  useEffect(() => {
    try {
      localStorage.setItem('lumar_guest_cart', JSON.stringify(cartItems));
    } catch {
      // ignore
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem('lumar_guest_favorites', JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  const showFeedbackError = useCallback((msg: string) => {
    setAccessDeniedMessage(msg);
    setTimeout(() => {
      setAccessDeniedMessage((curr) => (curr === msg ? null : curr));
    }, 5000);
  }, []);

  const handleSelectDeliveryZone = (zoneLabel: string, _city?: string) => {
    setDeliveryZoneLabel(zoneLabel);
    try {
      if (zoneLabel) {
        localStorage.setItem('lumar_delivery_zone', zoneLabel);
      } else {
        localStorage.removeItem('lumar_delivery_zone');
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const pushBrowserHistory = useCallback((kind: 'tab' | 'modal', value: string) => {
    if (typeof window === 'undefined' || !window.history || isPopNavigatingRef.current) return;
    try {
      const state =
        kind === 'tab'
          ? { lumarKind: 'tab', tab: value, ts: Date.now() }
          : { lumarKind: 'modal', modal: value, ts: Date.now() };
      window.history.pushState(state, '');
    } catch {
      // Ignore history restrictions in sandboxed environments
    }
  }, []);

  const syncHistoryOnUiModalClose = useCallback(() => {
    if (typeof window === 'undefined' || !window.history) return;
    try {
      if (window.history.state?.lumarKind === 'modal') {
        skipNextPopRef.current += 1;
        window.history.back();
      }
    } catch {
      // Ignore history restrictions in sandboxed environments
    }
  }, []);

  const closeAllTransientModals = useCallback(() => {
    setIsNotificationsOpen(false);
    setIsQrModalOpen(false);
    setIsPhotoRecognitionOpen(false);
    setIsRequestModalOpen(false);
    setRequestModalInitialQuery('');
    setIsDetailOpen(false);
    setSelectedProduct(null);
    setIsAuthModalOpen(false);
  }, []);

  const modalAndTabRef = useRef({
    activeTab,
    isDetailOpen,
    isAuthModalOpen,
    isNotificationsOpen,
    isQrModalOpen,
    isPhotoRecognitionOpen,
    isRequestModalOpen
  });

  useEffect(() => {
    modalAndTabRef.current = {
      activeTab,
      isDetailOpen,
      isAuthModalOpen,
      isNotificationsOpen,
      isQrModalOpen,
      isPhotoRecognitionOpen,
      isRequestModalOpen
    };
  }, [
    activeTab,
    isDetailOpen,
    isAuthModalOpen,
    isNotificationsOpen,
    isQrModalOpen,
    isPhotoRecognitionOpen,
    isRequestModalOpen
  ]);

  const handleNavigate = useCallback((tab: string, categoryId?: string) => {
    const s = modalAndTabRef.current;
    const hadOpenModal =
      s.isDetailOpen ||
      s.isAuthModalOpen ||
      s.isNotificationsOpen ||
      s.isQrModalOpen ||
      s.isPhotoRecognitionOpen ||
      s.isRequestModalOpen;

    closeAllTransientModals();
    if (categoryId !== undefined) {
      setSelectedCategory(categoryId);
    } else if (tab === 'categories') {
      setSelectedCategory(null);
    }

    const prevTab = activeTabRef.current;
    if (prevTab !== tab) {
      if (!isPopNavigatingRef.current) {
        tabHistoryRef.current.push(prevTab);
        if (hadOpenModal && typeof window !== 'undefined' && window.history?.state?.lumarKind === 'modal') {
          try {
            window.history.replaceState({ lumarKind: 'tab', tab, ts: Date.now() }, '');
          } catch {
            pushBrowserHistory('tab', tab);
          }
        } else {
          pushBrowserHistory('tab', tab);
        }
      }
      activeTabRef.current = tab;
      setActiveTab(tab);
    } else if (hadOpenModal) {
      syncHistoryOnUiModalClose();
    }

    if (typeof window !== 'undefined' && window.scrollTo) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [closeAllTransientModals, pushBrowserHistory, syncHistoryOnUiModalClose]);

  const handleOpenProduct = useCallback((product: Product) => {
    const s = modalAndTabRef.current;
    const wasPhotoOpen = s.isPhotoRecognitionOpen;
    const wasDetailOpen = s.isDetailOpen;
    if (wasPhotoOpen) {
      setIsPhotoRecognitionOpen(false);
    }
    setSelectedProduct(product);
    setIsDetailOpen(true);

    if (wasPhotoOpen && typeof window !== 'undefined' && window.history?.state?.lumarKind === 'modal') {
      try {
        window.history.replaceState({ lumarKind: 'modal', modal: `product:${product.id}`, ts: Date.now() }, '');
      } catch {
        // Ignore history restrictions
      }
    } else if (!wasDetailOpen) {
      pushBrowserHistory('modal', `product:${product.id}`);
    }
  }, [pushBrowserHistory]);

  const handleOpenAuthModal = useCallback(() => {
    const wasOpen = modalAndTabRef.current.isAuthModalOpen;
    setIsAuthModalOpen(true);
    if (!wasOpen) {
      pushBrowserHistory('modal', 'modal:auth');
    }
  }, [pushBrowserHistory]);

  const handleOpenQrModal = useCallback((mode: 'scan' | 'receive' = 'scan') => {
    const wasOpen = modalAndTabRef.current.isQrModalOpen;
    setQrModalInitialMode(mode);
    setIsQrModalOpen(true);
    if (!wasOpen) {
      pushBrowserHistory('modal', `modal:qr:${mode}`);
    }
  }, [pushBrowserHistory]);

  const handleOpenPhotoModal = useCallback(() => {
    const wasOpen = modalAndTabRef.current.isPhotoRecognitionOpen;
    setIsPhotoRecognitionOpen(true);
    if (!wasOpen) {
      pushBrowserHistory('modal', 'modal:photo');
    }
  }, [pushBrowserHistory]);

  const handleOpenNotificationsModal = useCallback(() => {
    const wasOpen = modalAndTabRef.current.isNotificationsOpen;
    setIsNotificationsOpen(true);
    if (!wasOpen) {
      pushBrowserHistory('modal', 'modal:notifications');
    }
  }, [pushBrowserHistory]);

  const handleOpenRequestModal = useCallback((initialQuery?: string) => {
    const wasOpen = modalAndTabRef.current.isRequestModalOpen;
    setRequestModalInitialQuery(initialQuery || '');
    setIsRequestModalOpen(true);
    if (!wasOpen) {
      pushBrowserHistory('modal', 'modal:request');
    }
  }, [pushBrowserHistory]);

  const handleAddToCart = (
    product: Product,
    quantity: number = 1,
    variantInfo?: {
      variantId?: string;
      combination?: ProductVariantCombination;
      selectedVariants?: Record<string, string>;
      variantLabel?: string;
      size?: string;
      color?: string;
      unitPrice?: number;
    }
  ) => {
    const requiresVariantSelection = Boolean(
      product.hasVariants && product.variantDimensions?.some((d) => d.required)
    );
    const hasCompleteSelection = requiresVariantSelection
      ? Boolean(
          variantInfo?.selectedVariants &&
            areAllRequiredDimensionsSelected(product.variantDimensions, variantInfo.selectedVariants)
        )
      : true;

    if (requiresVariantSelection && !hasCompleteSelection) {
      handleOpenProduct(product);
      return;
    }

    const attrs = extractVariantAttributes(variantInfo?.selectedVariants);
    const resolvedSize = variantInfo?.size || attrs.size;
    const resolvedColor = variantInfo?.color || attrs.color;
    const resolvedVariantId = variantInfo?.variantId || variantInfo?.combination?.id;
    const vLabel = variantInfo?.variantLabel || '';
    const stockCap =
      typeof variantInfo?.combination?.stock === 'number'
        ? variantInfo.combination.stock
        : typeof product.stock === 'number'
        ? product.stock
        : undefined;

    const prevCartSnapshot = cartItemsRef.current;
    const existing = prevCartSnapshot.find(
      (item) =>
        item.product.id === product.id &&
        (item.variantId || '') === (resolvedVariantId || '') &&
        (item.variantLabel || '') === vLabel
    );
    const nextCartItems: CartItem[] = existing
      ? prevCartSnapshot.map((item) => {
          if (
            item.product.id === product.id &&
            (item.variantId || '') === (resolvedVariantId || '') &&
            (item.variantLabel || '') === vLabel
          ) {
            const nextQty =
              typeof stockCap === 'number' && stockCap > 0
                ? Math.min(stockCap, item.quantity + quantity)
                : item.quantity + quantity;
            return { ...item, quantity: nextQty };
          }
          return item;
        })
      : [
          ...prevCartSnapshot,
          {
            id: `cart_${product.id}_${vLabel ? vLabel.replace(/\s+/g, '_') : 'default'}_${Date.now()}`,
            product: variantInfo?.unitPrice ? { ...product, price: variantInfo.unitPrice } : product,
            quantity:
              typeof stockCap === 'number' && stockCap > 0
                ? Math.min(stockCap, quantity)
                : quantity,
            variantId: resolvedVariantId,
            selectedVariantCombination: variantInfo?.combination,
            selectedVariants: variantInfo?.selectedVariants,
            variantLabel: variantInfo?.variantLabel,
            size: resolvedSize,
            color: resolvedColor,
            unitPrice: variantInfo?.unitPrice ?? product.price
          }
        ];

    cartItemsRef.current = nextCartItems;
    setCartItems(nextCartItems);

    if (isAuthenticated && LumarApiClient.getToken()) {
      LumarApiClient.addToCart(product.id, quantity, {
        variant_id: resolvedVariantId,
        variant_label: vLabel || undefined,
        selected_variants: variantInfo?.selectedVariants,
        size: resolvedSize,
        color: resolvedColor
      })
        .then(() => LumarApiClient.getCart())
        .then((cartRes) => {
          if (cartRes?.success && cartRes.cart?.items) {
            const mapped = mapRawCartItems(cartRes.cart.items, productsRef.current);
            cartItemsRef.current = mapped;
            setCartItems(mapped);
          }
        })
        .catch(async (err: any) => {
          showFeedbackError(err?.message || 'Impossible d’ajouter cet article au panier serveur.');
          try {
            const serverCart = await LumarApiClient.getCart();
            if (serverCart?.success && serverCart.cart?.items) {
              const mapped = mapRawCartItems(serverCart.cart.items, productsRef.current);
              cartItemsRef.current = mapped;
              setCartItems(mapped);
              return;
            }
          } catch {
            // fallback to previous snapshot
          }
          cartItemsRef.current = prevCartSnapshot;
          setCartItems(prevCartSnapshot);
        });
    }
  };

  const handleUpdateCartQuantity = (productId: string, delta: number, variantLabel?: string) => {
    const prevCartSnapshot = cartItemsRef.current;
    const matchIndex = prevCartSnapshot.findIndex(
      (item) =>
        item.product.id === productId &&
        (variantLabel === undefined || (item.variantLabel || '') === variantLabel)
    );
    if (matchIndex === -1) return;

    const matchedItem = prevCartSnapshot[matchIndex];
    const stockCap =
      typeof matchedItem.selectedVariantCombination?.stock === 'number'
        ? matchedItem.selectedVariantCombination.stock
        : typeof matchedItem.product.stock === 'number'
        ? matchedItem.product.stock
        : undefined;
    const rawNewQty = matchedItem.quantity + delta;
    const computedQty =
      delta > 0 && typeof stockCap === 'number' && stockCap > 0
        ? Math.min(stockCap, rawNewQty)
        : rawNewQty;
    const targetItemId =
      matchedItem.id && !matchedItem.id.startsWith('cart_') ? matchedItem.id : productId;

    const nextItems = prevCartSnapshot
      .map((item, idx) => {
        if (idx !== matchIndex) return item;
        return computedQty > 0 ? { ...item, quantity: computedQty } : null;
      })
      .filter((item): item is CartItem => item !== null);

    cartItemsRef.current = nextItems;
    setCartItems(nextItems);

    if (isAuthenticated && LumarApiClient.getToken()) {
      if (computedQty > 0 && computedQty === matchedItem.quantity) {
        return;
      }
      const req =
        computedQty <= 0
          ? LumarApiClient.removeFromCart(targetItemId)
          : LumarApiClient.updateCartQuantity(targetItemId, computedQty);
      req.catch(async (err: any) => {
        showFeedbackError(err?.message || 'Impossible de mettre à jour la quantité sur le serveur.');
        try {
          const serverCart = await LumarApiClient.getCart();
          if (serverCart?.success && serverCart.cart?.items) {
            const mapped = mapRawCartItems(serverCart.cart.items, productsRef.current);
            cartItemsRef.current = mapped;
            setCartItems(mapped);
            return;
          }
        } catch {
          // fallback to previous snapshot
        }
        cartItemsRef.current = prevCartSnapshot;
        setCartItems(prevCartSnapshot);
      });
    }
  };

  const handleRemoveFromCart = (productId: string, variantLabel?: string) => {
    const prevCartSnapshot = cartItemsRef.current;
    const matched = prevCartSnapshot.find(
      (item) =>
        item.product.id === productId &&
        (variantLabel === undefined || (item.variantLabel || '') === variantLabel)
    );
    const nextItems = prevCartSnapshot.filter((item) => {
      if (variantLabel !== undefined) {
        return !(item.product.id === productId && (item.variantLabel || '') === variantLabel);
      }
      return item.product.id !== productId;
    });
    cartItemsRef.current = nextItems;
    setCartItems(nextItems);

    if (isAuthenticated && LumarApiClient.getToken()) {
      const targetId = matched?.id && !matched.id.startsWith('cart_') ? matched.id : productId;
      LumarApiClient.removeFromCart(targetId).catch(async (err: any) => {
        showFeedbackError(err?.message || 'Impossible de supprimer cet article du panier serveur.');
        try {
          const serverCart = await LumarApiClient.getCart();
          if (serverCart?.success && serverCart.cart?.items) {
            const mapped = mapRawCartItems(serverCart.cart.items, productsRef.current);
            cartItemsRef.current = mapped;
            setCartItems(mapped);
            return;
          }
        } catch {
          // fallback to previous snapshot
        }
        cartItemsRef.current = prevCartSnapshot;
        setCartItems(prevCartSnapshot);
      });
    }
  };

  const handleUpdateCartVariant = (targetItem: CartItem, nextVariant: CartVariantUpdatePayload) => {
    const prevCartSnapshot = cartItemsRef.current;
    const nextLabel = nextVariant.variantLabel || '';
    const nextVariantId = nextVariant.variantId || nextVariant.combination?.id || '';
    const stockCap =
      typeof nextVariant.combination?.stock === 'number'
        ? nextVariant.combination.stock
        : typeof targetItem.product.stock === 'number'
        ? targetItem.product.stock
        : undefined;

    const syncedQuantity = Math.max(
      1,
      typeof stockCap === 'number' ? Math.min(stockCap, targetItem.quantity) : targetItem.quantity
    );

    const targetIndex = prevCartSnapshot.findIndex(
      (item) =>
        item.product.id === targetItem.product.id &&
        (item.id ? item.id === targetItem.id : (item.variantLabel || '') === (targetItem.variantLabel || ''))
    );

    if (targetIndex !== -1) {
      const updated = [...prevCartSnapshot];
      const current = updated[targetIndex];
      const duplicateIdx = updated.findIndex(
        (item, idx) =>
          idx !== targetIndex &&
          item.product.id === targetItem.product.id &&
          (item.variantId || '') === nextVariantId &&
          (item.variantLabel || '') === nextLabel
      );

      if (duplicateIdx >= 0) {
        const mergedQty = current.quantity + updated[duplicateIdx].quantity;
        const cappedQty = typeof stockCap === 'number' ? Math.min(stockCap, mergedQty) : mergedQty;
        updated[duplicateIdx] = {
          ...updated[duplicateIdx],
          quantity: Math.max(1, cappedQty),
          unitPrice: nextVariant.unitPrice ?? updated[duplicateIdx].unitPrice
        };
        updated.splice(targetIndex, 1);
      } else {
        const cappedQty = typeof stockCap === 'number' ? Math.min(stockCap, current.quantity) : current.quantity;
        updated[targetIndex] = {
          ...current,
          quantity: Math.max(1, cappedQty),
          variantId: nextVariant.variantId,
          selectedVariantCombination: nextVariant.combination,
          selectedVariants: nextVariant.selectedVariants,
          variantLabel: nextVariant.variantLabel,
          size: nextVariant.size,
          color: nextVariant.color,
          unitPrice: nextVariant.unitPrice ?? current.unitPrice ?? current.product.price
        };
      }
      cartItemsRef.current = updated;
      setCartItems(updated);
    }

    if (isAuthenticated && LumarApiClient.getToken() && targetItem.id && !targetItem.id.startsWith('cart_')) {
      LumarApiClient.updateCartItem(targetItem.id, {
        quantity: syncedQuantity,
        variant_id: nextVariant.variantId,
        variant_label: nextVariant.variantLabel,
        selected_variants: nextVariant.selectedVariants,
        size: nextVariant.size,
        color: nextVariant.color
      })
        .then(() => LumarApiClient.getCart())
        .then((cartRes) => {
          if (cartRes?.success && cartRes.cart?.items) {
            const mapped = mapRawCartItems(cartRes.cart.items, productsRef.current);
            cartItemsRef.current = mapped;
            setCartItems(mapped);
          }
        })
        .catch(async (err: any) => {
          showFeedbackError(err?.message || 'Impossible de modifier la variante sur le serveur.');
          try {
            const serverCart = await LumarApiClient.getCart();
            if (serverCart?.success && serverCart.cart?.items) {
              const mapped = mapRawCartItems(serverCart.cart.items, productsRef.current);
              cartItemsRef.current = mapped;
              setCartItems(mapped);
              return;
            }
          } catch {
            // fallback to previous snapshot
          }
          cartItemsRef.current = prevCartSnapshot;
          setCartItems(prevCartSnapshot);
        });
    }
  };

  const handleClearCart = () => {
    const prevCartSnapshot = cartItemsRef.current;
    cartItemsRef.current = [];
    setCartItems([]);
    if (isAuthenticated && LumarApiClient.getToken()) {
      LumarApiClient.clearCart().catch(async (err: any) => {
        showFeedbackError(err?.message || 'Impossible de vider le panier serveur.');
        try {
          const serverCart = await LumarApiClient.getCart();
          if (serverCart?.success && serverCart.cart?.items) {
            const mapped = mapRawCartItems(serverCart.cart.items, productsRef.current);
            cartItemsRef.current = mapped;
            setCartItems(mapped);
            return;
          }
        } catch {
          // fallback to previous snapshot
        }
        cartItemsRef.current = prevCartSnapshot;
        setCartItems(prevCartSnapshot);
      });
    }
  };

  const handleCheckoutUpdateQuantity = (productId: string, delta: number, variantLabel?: string) => {
    setCheckoutItems((prev) =>
      prev
        .map((item) => {
          const match =
            item.product.id === productId &&
            (variantLabel === undefined || (item.variantLabel || '') === variantLabel);
          if (!match) return item;
          const nextQty = item.quantity + delta;
          return nextQty > 0 ? { ...item, quantity: nextQty } : null;
        })
        .filter((item): item is CartItem => item !== null)
    );
    const inCart = cartItemsRef.current.some(
      (item) =>
        item.product.id === productId &&
        (variantLabel === undefined || (item.variantLabel || '') === variantLabel)
    );
    if (inCart) {
      handleUpdateCartQuantity(productId, delta, variantLabel);
    }
  };

  const handleCheckoutRemoveItem = (productId: string, variantLabel?: string) => {
    setCheckoutItems((prev) =>
      prev.filter((item) => {
        if (variantLabel !== undefined) {
          return !(item.product.id === productId && (item.variantLabel || '') === variantLabel);
        }
        return item.product.id !== productId;
      })
    );
    const inCart = cartItemsRef.current.some(
      (item) =>
        item.product.id === productId &&
        (variantLabel === undefined || (item.variantLabel || '') === variantLabel)
    );
    if (inCart) {
      handleRemoveFromCart(productId, variantLabel);
    }
  };

  const handleBuyNow = (
    product: Product,
    quantity: number = 1,
    variantInfo?: {
      variantId?: string;
      combination?: ProductVariantCombination;
      selectedVariants?: Record<string, string>;
      variantLabel?: string;
      size?: string;
      color?: string;
      unitPrice?: number;
    }
  ) => {
    const requiresVariantSelection = Boolean(
      product.hasVariants && product.variantDimensions?.some((d) => d.required)
    );
    const hasCompleteSelection = requiresVariantSelection
      ? Boolean(
          variantInfo?.selectedVariants &&
            areAllRequiredDimensionsSelected(product.variantDimensions, variantInfo.selectedVariants)
        )
      : true;

    if (requiresVariantSelection && !hasCompleteSelection) {
      handleOpenProduct(product);
      return;
    }

    const attrs = extractVariantAttributes(variantInfo?.selectedVariants);
    const resolvedSize = variantInfo?.size || attrs.size;
    const resolvedColor = variantInfo?.color || attrs.color;
    const resolvedVariantId = variantInfo?.variantId || variantInfo?.combination?.id;
    const vLabel = variantInfo?.variantLabel || '';
    setCheckoutMode('buy_now');
    setCheckoutItems([
      {
        id: `buy_${product.id}_${vLabel ? vLabel.replace(/\s+/g, '_') : 'default'}_${Date.now()}`,
        product: variantInfo?.unitPrice ? { ...product, price: variantInfo.unitPrice } : product,
        quantity,
        variantId: resolvedVariantId,
        selectedVariantCombination: variantInfo?.combination,
        selectedVariants: variantInfo?.selectedVariants,
        variantLabel: variantInfo?.variantLabel,
        size: resolvedSize,
        color: resolvedColor,
        unitPrice: variantInfo?.unitPrice ?? product.price
      }
    ]);
    handleNavigate('checkout');
  };

  const handleProceedToCheckoutFromCart = () => {
    setCheckoutMode('cart');
    setCheckoutItems(cartItemsRef.current);
    handleNavigate('checkout');
  };

  const handleToggleFavorite = (productId: string) => {
    const prevFavorites = favoritesRef.current;
    setFavorites((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
    if (isAuthenticated && LumarApiClient.getToken()) {
      LumarApiClient.toggleFavorite(productId)
        .then((res) => {
          if (res?.success && Array.isArray(res.favorites)) {
            setFavorites(res.favorites);
          }
        })
        .catch((err: any) => {
          setFavorites(prevFavorites);
          showFeedbackError(err?.message || 'Impossible de mettre à jour vos favoris sur le serveur.');
        });
    }
  };

  const handleReorderItems = async (items: CartItem[]) => {
    if (isAuthenticated && LumarApiClient.getToken()) {
      try {
        await Promise.all(
          items.map((it) =>
            LumarApiClient.addToCart(it.product.id, it.quantity, {
              variant_id: it.variantId,
              variant_label: it.variantLabel || undefined,
              selected_variants: it.selectedVariants,
              size: it.size,
              color: it.color
            })
          )
        );
        const serverCart = await LumarApiClient.getCart();
        if (serverCart?.success && serverCart.cart?.items) {
          const mapped = mapRawCartItems(serverCart.cart.items, productsRef.current);
          cartItemsRef.current = mapped;
          setCartItems(mapped);
        }
        handleNavigate('cart');
      } catch (err: any) {
        showFeedbackError(err?.message || 'Impossible de réajouter ces articles au panier serveur.');
      }
      return;
    }

    const updated = [...cartItemsRef.current];
    items.forEach((it) => {
      const existingIdx = updated.findIndex(
        (c) =>
          c.product.id === it.product.id &&
          (c.variantId || '') === (it.variantId || '') &&
          (c.variantLabel || '') === (it.variantLabel || '')
      );
      if (existingIdx >= 0) {
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + it.quantity
        };
      } else {
        updated.push({
          product: it.product,
          quantity: it.quantity,
          variantId: it.variantId,
          variantLabel: it.variantLabel,
          selectedVariants: it.selectedVariants,
          selectedVariantCombination: it.selectedVariantCombination,
          size: it.size,
          color: it.color,
          unitPrice: it.unitPrice
        });
      }
    });
    cartItemsRef.current = updated;
    setCartItems(updated);
    handleNavigate('cart');
  };

  const handleOrderCompleted = async (newOrder: Order, options?: { keepInConfirmation?: boolean }) => {
    setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)]);
    const orderedItems = checkoutItems;
    const prevCart = cartItemsRef.current;
    let nextCart: CartItem[] = [];
    if (orderedItems.length > 0) {
      nextCart = [...prevCart];
      for (const ord of orderedItems) {
        const idx = nextCart.findIndex(
          (ci) =>
            ci.product.id === ord.product.id &&
            (ci.variantId || '') === (ord.variantId || '') &&
            (ci.variantLabel || '') === (ord.variantLabel || '')
        );
        if (idx !== -1) {
          const rem = nextCart[idx].quantity - ord.quantity;
          if (rem > 0) {
            nextCart[idx] = { ...nextCart[idx], quantity: rem };
          } else {
            nextCart.splice(idx, 1);
          }
        }
      }
    }
    cartItemsRef.current = nextCart;
    setCartItems(nextCart);
    setSelectedOrderId(newOrder.id);
    if (!options?.keepInConfirmation) {
      setCheckoutItems([]);
      handleNavigate('order_detail');
    }
    await Promise.allSettled([
      refreshCatalog(),
      refreshOrders(productsRef.current),
      LumarApiClient.getNotifications().then((r) => {
        if (r?.success && Array.isArray(r.notifications)) setNotifications(r.notifications);
      })
    ]);
  };

  const handleCancelOrder = async (orderId: string, reason?: string) => {
    try {
      const res = await LumarApiClient.cancelOrder(orderId, reason);
      if (res?.success) {
        await refreshOrders(productsRef.current);
      }
    } catch (err: any) {
      setAccessDeniedMessage(err?.message || 'Annulation impossible.');
      setTimeout(() => setAccessDeniedMessage(null), 5000);
      throw err;
    }
  };

  // Synchronize 401 token revocation with React state
  useEffect(() => {
    return LumarApiClient.onUnauthorized(() => {
      setIsAuthenticated(false);
      setCurrentUser(null);
      setOrders([]);
      setNotifications([]);
      setDeliveryAddresses([]);
      setSelectedOrderId(null);
      if (['checkout', 'seller', 'livraison', 'admin', 'order_detail', 'delivery_tracking', 'orders'].includes(activeTabRef.current)) {
        tabHistoryRef.current = [];
        activeTabRef.current = 'home';
        setActiveTab('home');
      }
      setAccessDeniedMessage('Votre session a expiré. Veuillez vous reconnecter.');
      handleOpenAuthModal();
    });
  }, [handleOpenAuthModal]);

  // Android hardware Back (popstate) and Escape key modal/view stack handler
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (!window.history.state || (!window.history.state.lumarKind && !window.history.state.lumarTag)) {
        window.history.replaceState({ lumarKind: 'tab', tab: activeTabRef.current, ts: Date.now() }, '');
      }
    } catch {
      // Ignore history restrictions in sandboxed environments
    }

    const closeTopModalIfAny = (): boolean => {
      const s = modalAndTabRef.current;
      if (s.isPhotoRecognitionOpen) {
        setIsPhotoRecognitionOpen(false);
        return true;
      }
      if (s.isRequestModalOpen) {
        setIsRequestModalOpen(false);
        setRequestModalInitialQuery('');
        return true;
      }
      if (s.isQrModalOpen) {
        setIsQrModalOpen(false);
        return true;
      }
      if (s.isNotificationsOpen) {
        setIsNotificationsOpen(false);
        return true;
      }
      if (s.isAuthModalOpen) {
        setIsAuthModalOpen(false);
        return true;
      }
      if (s.isDetailOpen) {
        setIsDetailOpen(false);
        setSelectedProduct(null);
        return true;
      }
      return false;
    };

    const handlePopState = () => {
      if (skipNextPopRef.current > 0) {
        skipNextPopRef.current -= 1;
        return;
      }
      if (closeTopModalIfAny()) {
        return;
      }
      const currentTab = activeTabRef.current;
      if (tabHistoryRef.current.length > 0) {
        const previousTab = tabHistoryRef.current.pop() || 'home';
        isPopNavigatingRef.current = true;
        activeTabRef.current = previousTab;
        setActiveTab(previousTab);
        setTimeout(() => {
          isPopNavigatingRef.current = false;
        }, 0);
      } else if (currentTab !== 'home') {
        isPopNavigatingRef.current = true;
        activeTabRef.current = 'home';
        setActiveTab('home');
        setTimeout(() => {
          isPopNavigatingRef.current = false;
        }, 0);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (closeTopModalIfAny()) {
          syncHistoryOnUiModalClose();
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [syncHistoryOnUiModalClose]);

  const handleViewOrderDetail = (orderId: string) => {
    if (!isAuthenticated) {
      handleOpenAuthModal();
      return;
    }
    setSelectedOrderId(orderId);
    handleNavigate('order_detail');
  };

  const handleTrackDelivery = (orderId: string) => {
    if (!isAuthenticated) {
      handleOpenAuthModal();
      return;
    }
    setSelectedOrderId(orderId);
    handleNavigate('delivery_tracking');
  };

  const handleAuthSuccess = (authenticatedUser: any) => {
    const rawAddresses = authenticatedUser.addresses || authenticatedUser.adresses || [];
    const mappedUser = mapBackendUserToUi(authenticatedUser, rawAddresses);
    setCurrentUser(mappedUser);
    setIsAuthenticated(true);
    setIsAuthModalOpen(false);
    syncHistoryOnUiModalClose();
    setAccessDeniedMessage(null);
    loadAuthenticatedUserData(productsRef.current, { mergeGuest: true });
  };

  const handleUpdateUser = (updated: Partial<UserType>) => {
    setCurrentUser((prev) => (prev ? { ...prev, ...updated } : prev));
  };

  const handleLogout = () => {
    LumarApiClient.logout().catch(() => {});
    setIsAuthenticated(false);
    setCurrentUser(null);
    setOrders([]);
    setNotifications([]);
    setDeliveryAddresses([]);
    setSelectedOrderId(null);
    if (['checkout', 'seller', 'livraison', 'admin', 'order_detail', 'delivery_tracking', 'orders'].includes(activeTabRef.current)) {
      tabHistoryRef.current = [];
      activeTabRef.current = 'home';
      setActiveTab('home');
    }
  };

  const roleUpper = String(currentUser?.role || '').toUpperCase();
  const canAccessSeller = isAuthenticated && ['SELLER', 'BUSINESS', 'VENDEUR', 'ADMIN'].includes(roleUpper);
  const canAccessCourier = isAuthenticated && ['COURIER', 'LIVREUR', 'ADMIN'].includes(roleUpper);
  const canAccessAdmin = isAuthenticated && roleUpper === 'ADMIN';

  const currentOrder = orders.find((o) => o.id === selectedOrderId || o.orderNumber === selectedOrderId) || orders[0];

  const renderProtectedFallback = (title: string, requiredRoleLabel: string) => (
    <div className="max-w-lg mx-auto my-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 text-center space-y-4 shadow-xs">
      <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center font-black text-xl">
        🔒
      </div>
      <h2 className="text-lg font-black text-slate-900 dark:text-white">{title}</h2>
      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
        {!isAuthenticated
          ? `Connectez-vous avec un compte autorisé (${requiredRoleLabel}) pour accéder à cet espace.`
          : `Votre compte actuel (${roleUpper || 'CLIENT'}) ne dispose pas des droits requis (${requiredRoleLabel}) côté serveur.`}
      </p>
      <div className="flex items-center justify-center gap-3 pt-2">
        {!isAuthenticated && (
          <button
            type="button"
            onClick={handleOpenAuthModal}
            className="px-5 py-2.5 rounded-xl bg-[#0B5D39] hover:bg-[#074328] text-white text-xs font-extrabold cursor-pointer"
          >
            Se connecter
          </button>
        )}
        <button
          type="button"
          onClick={() => handleNavigate('home')}
          className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
        >
          Retour à l’accueil
        </button>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950 text-white' : 'bg-[#FAFBF9] text-[#17231D]'} font-sans flex flex-col transition-colors duration-200`}>
      {accessDeniedMessage && (
        <div className="fixed top-20 right-4 left-4 sm:left-auto sm:w-96 z-50 p-4 rounded-2xl bg-rose-600 text-white shadow-2xl flex items-center justify-between text-xs font-black animate-in fade-in duration-200">
          <span>⚠️ {accessDeniedMessage}</span>
          <button type="button" onClick={() => setAccessDeniedMessage(null)} className="p-1 text-white/80 hover:text-white cursor-pointer">
            ✕
          </button>
        </div>
      )}

      <LumarHeader
        activeTab={activeTab}
        onNavigate={handleNavigate}
        cartItems={cartItems}
        favoritesCount={favorites.length}
        ordersCount={orders.length}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={(q) => {
          setSearchQuery(q);
          handleNavigate('search');
        }}
        onOpenSearch={() => handleNavigate('search')}
        products={availableProducts}
        onSelectProduct={handleOpenProduct}
        onOpenPhotoSearch={handleOpenPhotoModal}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
        deliveryZoneLabel={deliveryZoneLabel}
        deliveryAddresses={deliveryAddresses}
        onSelectDeliveryZone={handleSelectDeliveryZone}
        onOpenAuthModal={handleOpenAuthModal}
        onOpenNotifications={handleOpenNotificationsModal}
        unreadNotificationsCount={notifications.filter((n) => !n.read_at && !n.read).length}
        onOpenQrModal={() => handleOpenQrModal('scan')}
        onOpenSettings={() => {
          setAccountSubTabRequest({ tab: 'settings', key: Date.now() });
          handleNavigate('account');
        }}
      />

      <main className={`flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 ${activeTab === 'home' ? 'pt-3.5 sm:pt-5' : 'pt-5 sm:pt-6'} pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-10`}>
        {activeTab === 'home' && (
          <LumarHome
            products={availableProducts}
            backendCategories={backendCategories}
            promoBanner={promoBanner}
            favorites={favorites}
            cartItems={cartItems}
            isCatalogLoading={isCatalogLoading}
            catalogError={catalogError}
            onRetryCatalog={refreshCatalog}
            onViewAllForYou={() => {
              setSelectedCategory(null);
              setSearchQuery('');
              handleNavigate('search');
            }}
            onToggleFavorite={handleToggleFavorite}
            onSelectProduct={handleOpenProduct}
            onAddToCart={handleAddToCart}
            onNavigate={handleNavigate}
            onSelectCategory={setSelectedCategory}
            isDarkMode={isDarkMode}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSearchSubmit={(q) => {
              setSearchQuery(q);
              handleNavigate('search');
            }}
            onOpenQrModal={() => handleOpenQrModal('scan')}
            onOpenPhotoSearch={handleOpenPhotoModal}
          />
        )}

        <Suspense fallback={<LazyViewFallback />}>
          {activeTab === 'chopik' && (
            <LumarChopik
              products={availableProducts}
              favorites={favorites}
              cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)}
              onToggleFavorite={handleToggleFavorite}
              onSelectProduct={handleOpenProduct}
              onAddToCart={handleAddToCart}
              onNavigate={handleNavigate}
              currentLocation={deliveryZoneLabel || currentUser?.city || 'Côte d’Ivoire'}
              isDarkMode={isDarkMode}
            />
          )}

          {activeTab === 'search' && (
            <LumarSearch
              products={availableProducts}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              onSelectProduct={handleOpenProduct}
              onAddToCart={handleAddToCart}
              isDarkMode={isDarkMode}
              onOpenProductRequest={(q) => handleOpenRequestModal(q)}
              onNavigateToDemandes={() => handleNavigate('demandes')}
              onOpenPhotoSearch={handleOpenPhotoModal}
            />
          )}

          {activeTab === 'categories' && (
            <LumarCategoriesView
              products={availableProducts}
              backendCategories={backendCategories}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              onSelectProduct={handleOpenProduct}
              onAddToCart={handleAddToCart}
              isDarkMode={isDarkMode}
              cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)}
              onNavigate={handleNavigate}
              isAuthenticated={isAuthenticated}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'cart' && (
            <LumarCartView
              cartItems={cartItems}
              allProducts={availableProducts}
              onUpdateQuantity={handleUpdateCartQuantity}
              onUpdateVariant={handleUpdateCartVariant}
              onRemoveItem={handleRemoveFromCart}
              onClearCart={handleClearCart}
              onProceedToCheckout={handleProceedToCheckoutFromCart}
              onContinueShopping={() => handleNavigate('home')}
              isDarkMode={isDarkMode}
            />
          )}

          {activeTab === 'checkout' && (
            isAuthenticated && currentUser ? (
              <LumarCheckoutFlow
                cartItems={checkoutMode === 'buy_now' ? checkoutItems : cartItems}
                currentUser={currentUser}
                defaultZoneCity={deliveryZoneLabel}
                onUpdateQuantity={handleCheckoutUpdateQuantity}
                onRemoveItem={handleCheckoutRemoveItem}
                onAddressesSynced={(addrs) => {
                  setDeliveryAddresses(addrs);
                  setCurrentUser((prev) => (prev ? { ...prev, addresses: addrs, adresses: addrs } : prev));
                }}
                onOrderCompleted={handleOrderCompleted}
                onTrackDelivery={(orderId) => {
                  setCheckoutItems([]);
                  setCheckoutMode('cart');
                  handleTrackDelivery(orderId);
                }}
                onViewAllOrders={() => {
                  setCheckoutItems([]);
                  setCheckoutMode('cart');
                  handleNavigate('account');
                }}
                onCancel={() => {
                  setCheckoutItems([]);
                  setCheckoutMode('cart');
                  handleNavigate('cart');
                }}
                isDarkMode={isDarkMode}
              />
            ) : (
              renderProtectedFallback('Connexion requise pour commander', 'CLIENT')
            )
          )}

          {activeTab === 'order_detail' && (
            isAuthenticated ? (
              currentOrder ? (
                <LumarOrderDetailView
                  order={currentOrder}
                  onBack={() => handleNavigate('account')}
                  onTrackDelivery={() => handleTrackDelivery(currentOrder.id)}
                  onCancelOrder={(orderId, reason) => handleCancelOrder(orderId, reason)}
                  onRefreshOrder={() => refreshOrders(productsRef.current)}
                  onReorder={handleReorderItems}
                  isDarkMode={isDarkMode}
                />
              ) : (
                <div className="max-w-lg mx-auto my-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 text-center space-y-3">
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    {ordersError || 'Aucune commande sélectionnée.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNavigate('account')}
                    className="px-4 py-2 rounded-xl bg-[#0B5D39] text-white text-xs font-bold cursor-pointer"
                  >
                    Voir mes commandes
                  </button>
                </div>
              )
            ) : (
              renderProtectedFallback('Accès à vos commandes', 'CLIENT')
            )
          )}

          {(activeTab === 'delivery_tracking' || activeTab === 'orders') && (
            isAuthenticated ? (
              <LumarDeliveryTracking
                orders={orders}
                selectedOrderId={selectedOrderId}
                onBackToOrders={() => handleNavigate('account')}
                isDarkMode={isDarkMode}
              />
            ) : (
              renderProtectedFallback('Suivi de livraison', 'CLIENT')
            )
          )}

          {activeTab === 'account' && (
            <LumarAccountView
              currentUser={currentUser}
              isAuthenticated={isAuthenticated}
              requestedSubTab={accountSubTabRequest}
              orders={orders}
              favorites={favorites}
              allProducts={availableProducts}
              notificationsList={notifications}
              unreadNotificationsCount={notifications.filter((n) => !n.read_at && !n.read).length}
              onMarkAllNotificationsRead={() => {
                if (isAuthenticated && LumarApiClient.getToken()) {
                  LumarApiClient.markAllNotificationsRead()
                    .then(() => {
                      setNotifications((prev) => prev.map((n) => ({ ...n, read_at: new Date().toISOString(), read: true })));
                    })
                    .catch((err: any) => {
                      showFeedbackError(err?.message || 'Impossible de marquer les notifications comme lues.');
                    });
                }
              }}
              onTrackOrder={handleViewOrderDetail}
              onTrackDelivery={handleTrackDelivery}
              onNavigateToProduct={handleOpenProduct}
              onAddToCart={handleAddToCart}
              onToggleFavorite={handleToggleFavorite}
              onSelectDeliveryZone={handleSelectDeliveryZone}
              onUpdateUser={handleUpdateUser}
              onLogout={handleLogout}
              onOpenAuthModal={handleOpenAuthModal}
              isDarkMode={isDarkMode}
              onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
              onOpenQrModal={() => handleOpenQrModal('receive')}
            />
          )}

          {activeTab === 'seller' && (
            canAccessSeller ? (
              <LumarSellerSpace
                products={products}
                orders={orders}
                currentUser={currentUser}
                onBackToMarket={() => handleNavigate('home')}
                onRefreshCatalog={refreshCatalog}
                onNavigateToDemandes={() => handleNavigate('demandes')}
                isDarkMode={isDarkMode}
              />
            ) : (
              renderProtectedFallback('Espace Vendeur Lumar Business', 'SELLER / ADMIN')
            )
          )}

          {activeTab === 'livraison' && (
            canAccessCourier ? (
              <LumarLivraisonCockpit currentUser={currentUser} />
            ) : (
              renderProtectedFallback('Cockpit Lumar Livraison', 'COURIER / ADMIN')
            )
          )}

          {activeTab === 'admin' && (
            canAccessAdmin ? (
              <LumarAdminSpace
                products={products}
                orders={orders}
                promoBanner={promoBanner}
                onBannerUpdated={(updatedBanner) => setPromoBanner(updatedBanner)}
                onBackToMarket={() => handleNavigate('home')}
                onRefreshCatalog={refreshCatalog}
                isDarkMode={isDarkMode}
              />
            ) : (
              renderProtectedFallback('Console Lumar Admin', 'ADMIN')
            )
          )}

          {activeTab === 'demandes' && (
            <LumarDemandesHub
              currentUser={currentUser}
              onBackToMarket={() => handleNavigate('home')}
              onOpenNewRequest={() => handleOpenRequestModal('')}
              isDarkMode={isDarkMode}
            />
          )}

          {activeTab === 'photo_search' && (
            <div className="max-w-5xl mx-auto py-4 px-2 sm:px-4">
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-xs border border-slate-200 dark:border-slate-800">
                <ImageSearch
                  onSelectProduct={handleOpenProduct}
                  onAddToCart={handleAddToCart}
                  allProducts={availableProducts}
                  onManualSearch={(query) => {
                    if (query) setSearchQuery(query);
                    handleNavigate('search');
                  }}
                />
              </div>
            </div>
          )}
        </Suspense>
      </main>

      <Suspense fallback={null}>
        {isDetailOpen && (
          <LumarProductDetailModal
            product={selectedProduct}
            allProducts={availableProducts}
            isOpen={isDetailOpen}
            onClose={() => {
              setIsDetailOpen(false);
              setSelectedProduct(null);
              syncHistoryOnUiModalClose();
            }}
            isFavorite={selectedProduct ? favorites.includes(selectedProduct.id) : false}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            isDarkMode={isDarkMode}
            onSelectProduct={(p) => setSelectedProduct(p)}
            cartCount={cartItems.reduce((acc, item) => acc + item.quantity, 0)}
            onOpenCart={() => {
              handleNavigate('cart');
            }}
            isAuthenticated={isAuthenticated}
            onOpenAuthModal={handleOpenAuthModal}
          />
        )}

        {isAuthModalOpen && (
          <LumarAuthModal
            isOpen={isAuthModalOpen}
            onClose={() => {
              setIsAuthModalOpen(false);
              syncHistoryOnUiModalClose();
            }}
            onAuthSuccess={handleAuthSuccess}
            isDarkMode={isDarkMode}
          />
        )}

        {isNotificationsOpen && (
          <LumarNotificationsModal
            isOpen={isNotificationsOpen}
            onClose={() => {
              setIsNotificationsOpen(false);
              syncHistoryOnUiModalClose();
            }}
            onNavigate={handleNavigate}
            notifications={notifications}
            onSelectOrder={(orderId) => {
              handleViewOrderDetail(orderId);
            }}
            onMarkAllAsRead={() => {
              if (isAuthenticated && LumarApiClient.getToken()) {
                LumarApiClient.markAllNotificationsRead()
                  .then(() => {
                    setNotifications((prev) => prev.map((n) => ({ ...n, read_at: new Date().toISOString(), read: true })));
                  })
                  .catch((err: any) => {
                    showFeedbackError(err?.message || 'Impossible de marquer les notifications comme lues.');
                  });
              }
            }}
            isDarkMode={isDarkMode}
          />
        )}

        {isQrModalOpen && (
          <LumarQrModal
            isOpen={isQrModalOpen}
            onClose={() => {
              setIsQrModalOpen(false);
              syncHistoryOnUiModalClose();
            }}
            currentUser={currentUser}
            initialMode={qrModalInitialMode}
            isDarkMode={isDarkMode}
          />
        )}

        {isRequestModalOpen && (
          <LumarProductRequestModal
            isOpen={isRequestModalOpen}
            onClose={() => {
              setIsRequestModalOpen(false);
              setRequestModalInitialQuery('');
              syncHistoryOnUiModalClose();
            }}
            currentUser={currentUser}
            initialQuery={requestModalInitialQuery}
            isDarkMode={isDarkMode}
          />
        )}

        {isPhotoRecognitionOpen && (
          <LumarPhotoRecognitionModal
            isOpen={isPhotoRecognitionOpen}
            onClose={() => {
              setIsPhotoRecognitionOpen(false);
              syncHistoryOnUiModalClose();
            }}
            onSelectProduct={handleOpenProduct}
            onAddToCart={handleAddToCart}
            allProducts={availableProducts}
            onManualSearch={(query) => {
              if (query) setSearchQuery(query);
              handleNavigate('search');
            }}
            isDarkMode={isDarkMode}
          />
        )}
      </Suspense>

      <BottomNav
        activeTab={activeTab}
        setActiveTab={handleNavigate}
        cartCount={cartItems.reduce((acc, item) => acc + item.quantity, 0)}
        ordersCount={orders.length}
        onOpenPhotoSearch={handleOpenPhotoModal}
        onOpenQrModal={() => handleOpenQrModal('scan')}
      />
    </div>
  );
}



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


/
├── .env.example
├── .gitignore
├── README.md
├── bun.lock
├── index.html
├── metadata.json
├── package-lock.json
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── .backups/
│   ├── checkpoint-pre-step2-photo-ai.tar.gz
│   └── pre-frontend-cleanup-2026-12-03.tar.gz
├── assets/
│   └── .aistudio/
│       └── .gitignore
├── public/
│   ├── lumar-icon.jpg
│   └── assets/
│       └── aistudio/
│           ├── Screenshot_20261121-222953_663636b1.png
│           ├── file_00000000352082439dc8166964b50384_892a7d73.png
│           └── file_000000008ccc824396db7dfdf4fd8668_5253464f.png
├── src/
│   ├── App.tsx
│   ├── data.ts
│   ├── index.css
│   ├── main.tsx
│   ├── types.ts
│   ├── vite-env.d.ts
│   ├── assets/
│   │   └── images/ (19 fichiers .jpg)
│   ├── components/
│   │   ├── BottomNav.tsx
│   │   ├── DeliverySignatureModal.tsx
│   │   ├── ImageSearch.tsx
│   │   ├── LumarLivraisonCockpit.tsx
│   │   └── core/
│   │       ├── LumarAccountView.tsx
│   │       ├── LumarAdminSpace.tsx
│   │       ├── LumarAppSettings.tsx
│   │       ├── LumarAuthModal.tsx
│   │       ├── LumarCartView.tsx
│   │       ├── LumarCategoriesView.tsx
│   │       ├── LumarCheckoutFlow.tsx
│   │       ├── LumarChopik.tsx
│   │       ├── LumarDeliveryTracking.tsx
│   │       ├── LumarDemandesHub.tsx
│   │       ├── LumarGpsMap.tsx
│   │       ├── LumarHeader.tsx
│   │       ├── LumarHome.tsx
│   │       ├── LumarMarketReceiptModal.tsx
│   │       ├── LumarNotificationsModal.tsx
│   │       ├── LumarOrderDetailView.tsx
│   │       ├── LumarPhotoRecognitionModal.tsx
│   │       ├── LumarProductDetail.tsx
│   │       ├── LumarProductDetailModal.tsx
│   │       ├── LumarProductRequestModal.tsx
│   │       ├── LumarProductVariantSelector.tsx
│   │       ├── LumarPromoHero.tsx
│   │       ├── LumarQrModal.tsx
│   │       ├── LumarRefundModal.tsx
│   │       ├── LumarSearch.tsx
│   │       ├── LumarSellerSpace.tsx
│   │       ├── LumarXofGuideModal.tsx
│   │       └── home/
│   │           ├── HomeCategoryGrid.tsx
│   │           ├── HomeProductCard.tsx
│   │           ├── HomeSearchBar.tsx
│   │           └── HomeVerifiedSellers.tsx
│   ├── context/
│   │   ├── CurrencyContext.tsx
│   │   └── LanguageContext.tsx
│   ├── services/
│   │   ├── api.ts
│   │   └── feexpayClientService.ts
│   └── utils/
│       ├── categoriesCatalog.ts
│       ├── forYouRecommendations.ts
│       ├── imageOptimizer.ts
│       ├── lumarCurrency.ts
│       ├── lumarQrEngine.ts
│       ├── lumarReceiptEngine.ts
│       ├── orderSystem.ts
│       ├── productMedia.ts
│       ├── variantEngine.ts
│       └── xofSpecifications.ts
└── tests/
├── categories_v1.test.ts
├── frontend_security_and_api.test.ts
├── image_search.test.ts
├── lot1_cart_variants_nav.test.ts
├── lot2_search_media_orders_addresses.test.ts
├── lot3_spaces_ergonomics.test.ts
├── product_detail_v1.test.ts
├── purchase_journey_v1.test.ts
└── variant_selection_v1.test.ts


@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

@theme {
  --color-lumar-green: #0B5D39;
  --color-lumar-green-dark: #074328;
  --color-lumar-green-light: #0e7849;
  --color-lumar-gold: #C99A2E;
  --color-lumar-gold-light: #dfb249;
  --color-lumar-gold-dark: #a97e20;
  --color-lumar-canvas: #F7F9F7;
  --color-lumar-ink: #17231D;
  --color-lumar-muted: #748078;

  --font-sans: "DM Sans", ui-sans-serif, system-ui, sans-serif;
  --font-display: "Plus Jakarta Sans", "DM Sans", ui-sans-serif, system-ui, sans-serif;

  --animate-banner-progress: banner-progress 4s linear forwards;
  --animate-fade-in: fade-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  --animate-slide-up: slide-up 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  --animate-float: float 3s ease-in-out infinite;
  --animate-swing: swing 3s ease-in-out infinite;

  @keyframes banner-progress {
    0% { transform: scaleX(0); }
    100% { transform: scaleX(1); }
  }
  @keyframes fade-in {
    0% { opacity: 0; }
    100% { opacity: 1; }
  }
  @keyframes slide-up {
    0% { transform: translateY(12px); opacity: 0; }
    100% { transform: translateY(0); opacity: 1; }
  }
  @keyframes float {
    0%, 100% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(-6px) rotate(1.5deg); }
  }
  @keyframes swing {
    0%, 100% { transform: rotate(-6deg); }
    50% { transform: rotate(6deg); }
  }
}

@layer base {
  html, body {
    background-color: #F7F9F7;
    color: #17231D;
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
    overflow-x: clip;
  }

  html.dark, html.dark body {
    background-color: #020617;
    color: #f8fafc;
  }

  h1, h2, h3, h4 {
    font-family: var(--font-display);
  }
}

.scrollbar-none {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.scrollbar-none::-webkit-scrollbar {
  display: none;
}


import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { CurrencyProvider } from './context/CurrencyContext.tsx';
import { LanguageProvider } from './context/LanguageContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <CurrencyProvider>
        <App />
      </CurrencyProvider>
    </LanguageProvider>
  </StrictMode>,
);


/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_DEV_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}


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