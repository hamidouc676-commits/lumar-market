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