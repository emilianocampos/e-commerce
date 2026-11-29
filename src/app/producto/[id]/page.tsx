import { createPublicClient } from '@/lib/supabase-public';
import { permanentRedirect } from 'next/navigation';
import Image from 'next/image';
import { formatCurrency } from '@/lib/utils';
import { Metadata } from 'next';
import { Star, Tag, Package } from 'lucide-react';
import Link from 'next/link';

import { ProductReviews } from '@/components/ProductReviews';
import { ProductGallery } from './ProductGallery';
import { ProductPurchaseSection } from './ProductPurchaseSection';
import { getSiteUrl } from '@/lib/site-url';
import { FLAT_SHIPPING_RATE_ARS } from '@/lib/shipping';
import { MetaViewContentTracker } from '@/components/MetaEcommerceTrackers';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const resolvedParams = await params;
  const supabase = createPublicClient();
  const { data: product } = await supabase.from('products').select('title, description, image').eq('id', resolvedParams.id).maybeSingle();

  if (!product) {
    permanentRedirect('/shop');
  }

  const title = product.title;
  const description = product.description || 'Detalles del producto en KLONFARK';
  const image = product.image || '';
  const baseUrl = getSiteUrl();
  const canonicalUrl = `${baseUrl}/producto/${resolvedParams.id}`;

  return {
    title,
    description,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${title} | KLONFARK`,
      description,
      url: canonicalUrl,
      images: image ? [{ url: image }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | KLONFARK`,
      description,
      images: image ? [image] : [],
    }
  };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const supabase = createPublicClient();

  let product: any = null;
  const { data: productData, error: productError } = await supabase
    .from('products')
    .select('*, brands(*), categories(*), supplement_information(*), product_images(*), product_variants(*)')
    .eq('id', resolvedParams.id)
    .maybeSingle();

  if (productData) {
    product = productData;
  } else if (!productError) {
    permanentRedirect('/shop');
  } else {
    console.error("Error al consultar producto con relaciones, ejecutando fallback:", productError);

    const { data: baseProduct } = await supabase
      .from('products')
      .select('*')
      .eq('id', resolvedParams.id)
      .maybeSingle();

    if (!baseProduct) {
      permanentRedirect('/shop');
    }

    const [brandsRes, suppRes, imagesRes, variantsRes] = await Promise.all([
      baseProduct.brand_id ? supabase.from('brands').select('*').eq('id', baseProduct.brand_id).maybeSingle() : Promise.resolve({ data: null }),
      baseProduct.type === 'SUPPLEMENT' ? supabase.from('supplement_information').select('*').eq('product_id', baseProduct.id).maybeSingle() : Promise.resolve({ data: null }),
      supabase.from('product_images').select('*').eq('product_id', baseProduct.id).order('order', { ascending: true }),
      supabase.from('product_variants').select('*').eq('product_id', baseProduct.id)
    ]);

    product = {
      ...baseProduct,
      brands: brandsRes.data || null,
      supplement_information: suppRes.data || null,
      product_images: imagesRes.data || [],
      product_variants: variantsRes.data || []
    };
  }

  const { data: reviews } = await supabase
    .from('reviews')
    .select('*, profiles(email)')
    .eq('product_id', product.id)
    .order('created_at', { ascending: false });

  const allImages: string[] = [];
  if (product.image) allImages.push(product.image);
  if (product.product_images && Array.isArray(product.product_images)) {
    product.product_images.forEach((pi: any) => {
      if (pi.url) allImages.push(pi.url);
    });
  }

  const reviewsList = reviews || [];
  const avgRating = reviewsList.length > 0
    ? (reviewsList.reduce((acc, r) => acc + r.rating, 0) / reviewsList.length)
    : 0;

  const suppInfo = product.supplement_information
    ? (Array.isArray(product.supplement_information) ? product.supplement_information[0] : product.supplement_information)
    : null;

  const hasDiscount = Boolean(product.sale_price && product.sale_price < product.price);
  const discountPercent = hasDiscount && product.sale_price
    ? Math.round(((product.price - product.sale_price) / product.price) * 100)
    : 0;

  const currentPrice = hasDiscount && product.sale_price ? product.sale_price : product.price;
  const originalPrice = hasDiscount ? product.price : null;

  const baseUrl = getSiteUrl();
  const productUrl = `${baseUrl}/producto/${product.id}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    image: allImages.length > 0 ? allImages : (product.image ? [product.image] : []),
    description: product.description || product.title,
    sku: product.sku || product.id,
    ...(product.barcode ? { gtin: product.barcode } : { mpn: product.sku || product.id }),
    brand: {
      '@type': 'Brand',
      name: product.brands?.name || 'KLONFARK',
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'ARS',
      price: currentPrice,
      priceValidUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      validFrom: product.created_at ? new Date(product.created_at).toISOString().split('T')[0] : '2026-01-01',
      itemCondition: 'https://schema.org/NewCondition',
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: {
        '@type': 'Organization',
        name: 'KLONFARK',
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'AR',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 10,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
        refundType: 'https://schema.org/FullRefund',
        merchantReturnLink: `${baseUrl}/ayuda/devoluciones`,
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: String(FLAT_SHIPPING_RATE_ARS),
          currency: 'ARS',
        },
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'AR',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 2,
            unitCode: 'DAY',
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 2,
            maxValue: 5,
            unitCode: 'DAY',
          },
        },
      },
    },
    ...(reviewsList.length > 0
      ? {
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: avgRating.toFixed(1),
          reviewCount: reviewsList.length,
        },
      }
      : {}),
  };

  return (
    <div className="w-full">
      {/* Meta Pixel + CAPI: ViewContent */}
      <MetaViewContentTracker
        productId={product.id}
        title={product.title}
        category={product.categories?.name || product.category || 'Productos'}
        price={Number(currentPrice || 0)}
        currency="ARS"
      />

      {/* Schema.org JSON-LD Structured Data for Google Shopping & Search Console */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumbs */}
      <div className="container mx-auto px-4 py-6 max-w-7xl">
        <div className="flex items-center text-sm text-zinc-400 gap-2">
          <Link href="/" className="hover:text-zinc-100 transition-colors">Home</Link>
          <span>&gt;</span>
          <Link href="/shop" className="hover:text-zinc-100 transition-colors">Shop</Link>
          <span>&gt;</span>
          <Link href={`/shop?category_name=${product.categories?.name?.toLowerCase() || ''}`} className="hover:text-zinc-100 capitalize transition-colors">
            {product.categories?.name || 'General'}
          </Link>
          <span>&gt;</span>
          <span className="font-semibold text-zinc-100 truncate max-w-[200px]">{product.title}</span>
        </div>
      </div>

      <div className="container mx-auto px-4 pb-24 max-w-7xl">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-12">

          {/* Left: Images */}
          <ProductGallery images={allImages} title={product.title} />

          {/* Right: Info */}
          <div className="w-full lg:w-1/2 flex flex-col">
            <h1 className="text-3xl lg:text-[40px] font-black tracking-tighter text-zinc-900 dark-title leading-tight mb-3 uppercase">
              {product.title}
            </h1>

            <div className="flex items-center gap-4 mb-4">
              <div className="flex gap-1 text-[#FFC633]">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    fill={i + 1 <= avgRating ? "currentColor" : (i + 0.5 <= avgRating ? "url(#half-grad)" : "transparent")}
                    color={i + 1 <= Math.ceil(avgRating) ? "currentColor" : "#71717a"}
                    size={20}
                  />
                ))}
                <svg width="0" height="0">
                  <defs>
                    <linearGradient id="half-grad">
                      <stop offset="50%" stopColor="currentColor" />
                      <stop offset="50%" stopColor="transparent" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
              <span className="text-sm font-semibold text-zinc-300">
                {avgRating.toFixed(1)}/5 <span className="text-zinc-400 font-normal">({reviewsList.length} reseñas)</span>
              </span>
            </div>

            <ProductPurchaseSection
              product={product}
              initialCurrentPrice={currentPrice}
              initialOriginalPrice={originalPrice}
              initialHasDiscount={hasDiscount}
              initialDiscountPercent={discountPercent}
            />

            <p className="text-zinc-300 mb-6 leading-relaxed pb-6 border-b border-zinc-200/20">
              {product.description || 'Producto de alta calidad seleccionado especialmente para acompañar tu rendimiento y estilo.'}
            </p>

            {/* SECCIÓN DETALLE DE COMBO */}
            {product.type === 'COMBO' && Array.isArray(product.combo_items) && product.combo_items.length > 0 && (
              <div className="mb-6 bg-gradient-to-br from-amber-500/10 via-zinc-900/80 to-zinc-900/90 border border-amber-500/30 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-zinc-800">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-amber-400 flex items-center gap-2">
                    <Package className="w-4 h-4 text-amber-400" />
                    Este Combo Incluye ({product.combo_items.length} productos)
                  </h3>
                  <span className="text-xs bg-amber-500/20 text-amber-300 font-bold px-2.5 py-0.5 rounded-full border border-amber-500/30">
                    Pack Especial
                  </span>
                </div>

                <div className="space-y-3">
                  {product.combo_items.map((item: any, idx: number) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 p-3 bg-zinc-950/70 border border-zinc-800/80 rounded-xl"
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative w-12 h-12 rounded-lg bg-zinc-900 overflow-hidden shrink-0 border border-zinc-800 flex items-center justify-center">
                          {item.image ? (
                            <Image src={item.image} alt={item.title || 'Producto del combo'} fill sizes="48px" className="object-cover" />
                          ) : (
                            <Package className="w-5 h-5 text-zinc-500" />
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-zinc-100 flex items-center gap-2 flex-wrap">
                            <span>{item.title}</span>
                            {item.flavor && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                Sabor: {item.flavor}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-400 mt-0.5 flex items-center gap-2">
                            <span className="text-amber-400 font-semibold">Cantidad: {item.quantity}</span>
                            {item.price && (
                              <>
                                <span>•</span>
                                <span>Valor indiv.: {formatCurrency(item.price)}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {item.id ? (
                        <Link
                          href={`/producto/${item.id}`}
                          className="text-xs text-zinc-400 hover:text-white font-medium underline shrink-0 transition-colors"
                        >
                          Ver producto &rarr;
                        </Link>
                      ) : (
                        <span className="text-[10px] text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded font-medium border border-amber-500/20 shrink-0">
                          Accesorio / Extra
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TABLA NUTRICIONAL PARA SUPLEMENTOS */}
            {product.type === 'SUPPLEMENT' && suppInfo && (
              <div className="mb-6 bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 shadow-sm">
                <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-100 mb-4 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-emerald-400" />
                  Información Nutricional
                </h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                  {suppInfo.flavor && (
                    <>
                      <dt className="text-zinc-400">Sabor</dt>
                      <dd className="font-semibold text-zinc-100">{suppInfo.flavor}</dd>
                    </>
                  )}
                  {suppInfo.servings && (
                    <>
                      <dt className="text-zinc-400">Servicios</dt>
                      <dd className="font-semibold text-zinc-100">{suppInfo.servings}</dd>
                    </>
                  )}
                  {suppInfo.net_weight && (
                    <>
                      <dt className="text-zinc-400">Peso Neto</dt>
                      <dd className="font-semibold text-zinc-100">{suppInfo.net_weight} g</dd>
                    </>
                  )}
                  {suppInfo.grams && (
                    <>
                      <dt className="text-zinc-400">Porción</dt>
                      <dd className="font-semibold text-zinc-100">{suppInfo.grams} g</dd>
                    </>
                  )}
                </dl>
              </div>
            )}
          </div>
        </div>

        {/* Tabs & Reviews Section */}
        <div className="mt-20">
          <div className="flex border-b border-zinc-200/20 mb-8">
            <button className="flex-1 pb-4 text-center text-zinc-100 font-bold border-b-2 border-zinc-100">
              Reseñas y Opiniones
            </button>
          </div>

          <ProductReviews productId={product.id} reviews={reviewsList as any} />
        </div>
      </div>
    </div>
  );
}
