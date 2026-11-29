/**
 * Archivo: src/app/layout.tsx
 * Responsabilidad: Es el contenedor raíz (Root Layout) de toda la aplicación.
 * Todo lo que se ponga aquí envolverá a todas las demás páginas (ej. el Header o Footer).
 */
import type { Metadata } from "next";
import { Inter, Archivo_Black } from "next/font/google";
import "./globals.css";
import { NavbarWrapper } from "@/components/NavbarWrapper";
import { CartDrawer } from "@/components/CartDrawer";
import { FooterWrapper } from "@/components/FooterWrapper";
import { getStoreSettings } from "@/actions/settings";
import { getSupplementBrands } from "@/actions/brands";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { hexToRgb } from "@/lib/utils";
import { Suspense } from "react";
import { RouteCurtainLoader, CurtainLoaderFallback } from "@/components/RouteCurtainLoader";
import { AuthListener } from "@/components/AuthListener";
import { MetaPixel } from "@/components/MetaPixel";
import NextTopLoader from 'nextjs-toploader';

// 1. Configuramos la fuente Inter que Next.js cargará automáticamente optimizada
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const archivoBlack = Archivo_Black({
  variable: "--font-display",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

import { getSiteUrl, OFFICIAL_SITE_URL } from "@/lib/site-url";

// 2. Metadatos globales (título y descripción por defecto para SEO)
export const metadata: Metadata = {
  metadataBase: new URL(OFFICIAL_SITE_URL),
  alternates: {
    canonical: './',
  },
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
  title: {
    template: "%s | KLONFARK",
    default: "KLONFARK | Suplementos, Ropa Deportiva y Urbana",
  },
  description: "Descubrí KLONFARK: tienda online de suplementos deportivos, creatina, proteínas, ropa deportiva e indumentaria urbana. Calidad, estilo y variedad para acompañar tu entrenamiento y tu día a día. Comprá online",
  keywords: ["suplementos", "ropa deportiva", "indumentaria urbana", "creatina", "proteinas", "klonfark", "ecommerce", "argentina", "fitness", "entrenamiento", "moda"],
  authors: [{ name: "KLONFARK" }],
  creator: "KLONFARK",
  openGraph: {
    title: "KLONFARK | Suplementos, Ropa Deportiva y Urbana",
    description: "Descubrí KLONFARK: tienda online de suplementos deportivos, creatina, proteínas, ropa deportiva e indumentaria urbana. Calidad, estilo y variedad para acompañar tu entrenamiento y tu día a día. Comprá online",
    url: OFFICIAL_SITE_URL,
    siteName: "KLONFARK",
    locale: "es_AR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "KLONFARK | Suplementos, Ropa Deportiva y Urbana",
    description: "Descubrí KLONFARK: tienda online de suplementos deportivos, creatina, proteínas, ropa deportiva e indumentaria urbana. Calidad, estilo y variedad para acompañar tu entrenamiento y tu día a día. Comprá online",
  },
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
      { url: "/icon.png", type: "image/png" },
    ],
    apple: [
      { url: "/apple-icon.png", type: "image/png" },
    ],
    shortcut: "/favicon.png",
  },
};

import Script from 'next/script';

// 3. El componente asíncrono principal que recibe "children" (la página activa)
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // a. Consultamos configuración y marcas públicas cacheadas (sin cookies para habilitar ISR en toda la tienda)
  const [settings, supplementBrands] = await Promise.all([
    getStoreSettings(),
    getSupplementBrands(),
  ]);

  const rawGoogleVerification = settings?.google_site_verification || process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  const googleSiteVerification = (() => {
    if (!rawGoogleVerification) return null;
    let val = String(rawGoogleVerification).trim();
    const metaMatch = val.match(/content=["']([^"']+)["']/i);
    if (metaMatch && metaMatch[1]) val = metaMatch[1].trim();
    if (val.toLowerCase().startsWith('google-site-verification=')) {
      val = val.substring('google-site-verification='.length).trim();
    }
    val = val.replace(/^["']|["']$/g, '').trim();
    return val || null;
  })();

  const rawGoogleTagId = settings?.google_tag_id || process.env.NEXT_PUBLIC_GOOGLE_TAG_ID;
  const googleTagId = rawGoogleTagId ? String(rawGoogleTagId).trim() : null;

  const baseUrl = getSiteUrl();

  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'KLONFARK',
    url: baseUrl,
    logo: settings?.store_logo_url || `${baseUrl}/logo.png`,
    sameAs: [
      settings?.instagram_url,
      settings?.facebook_url,
      settings?.tiktok_url,
    ].filter(Boolean),
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: settings?.whatsapp_number ? `+${settings.whatsapp_number}` : undefined,
      contactType: 'customer service',
    },
  };

  // b. Retornamos la estructura HTML fundamental
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {settings?.favicon_url ? (
          <>
            <link rel="icon" href={settings.favicon_url} sizes="any" />
            <link rel="shortcut icon" href={settings.favicon_url} />
            <link rel="apple-touch-icon" href={settings.favicon_url} />
          </>
        ) : (
          <link rel="icon" href="/favicon.ico" sizes="any" />
        )}
        {googleSiteVerification && (
          <meta name="google-site-verification" content={googleSiteVerification} />
        )}
        <meta name="facebook-domain-verification" content="bgr660n7szyrpdwvv5uk4x1641fs3h" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <script
          id="merchantWidgetScript"
          src="https://www.gstatic.com/shopping/merchant/merchantwidget.js"
          defer
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var widgetScript = document.getElementById('merchantWidgetScript');
                if (widgetScript) {
                  widgetScript.addEventListener('load', function () {
                    if (window.merchantwidget) {
                      window.merchantwidget.start({
                        merchant_id: 5884819397,
                        position: 'BOTTOM_LEFT',
                        region: 'AR'
                      });
                    }
                  });
                }
              })();
            `,
          }}
        />
        {googleTagId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${googleTagId}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics-init" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${googleTagId}', {
                  page_path: window.location.pathname,
                });
              `}
            </Script>
          </>
        )}
      </head>
      <body
        suppressHydrationWarning
        data-theme={settings?.theme_mode || 'light'}
        style={{
          '--gradient-from': settings?.gradient_color_from || '#18181b',
          '--gradient-to': settings?.gradient_color_to || '#09090b',
          '--gradient-text-primary': settings?.gradient_text_primary || '#ffffff',
          '--gradient-text-secondary': settings?.gradient_text_secondary || '#d4d4d8',
          '--card-glow-color': settings?.card_glow_color || '#10b981',
          '--card-glow-rgb': hexToRgb(settings?.card_glow_color || '#10b981'),
          colorScheme: (settings?.theme_mode === 'dark' || settings?.theme_mode === 'gradient') ? 'dark' : 'light',
        } as React.CSSProperties}
        className={`${inter.variable} ${archivoBlack.variable} min-h-screen flex flex-col font-sans antialiased selection:bg-shop-black selection:text-white transition-colors duration-300`}
      >
        <Suspense fallback={<CurtainLoaderFallback brandName={settings?.store_name || "KLONFARK"} />}>
          <RouteCurtainLoader brandName={settings?.store_name || "KLONFARK"} />
        </Suspense>
        <NextTopLoader
          color="#000000"
          initialPosition={0.08}
          crawlSpeed={200}
          height={3}
          crawl={true}
          showSpinner={true}
          easing="ease"
          speed={200}
          shadow="0 0 10px #000000,0 0 5px #000000"
        />
        <WhatsAppButton />
        <CartDrawer />
        <AuthListener />
        <Suspense fallback={null}>
          <MetaPixel />
        </Suspense>
        {/* Renderizamos el Navbar pasando configuración y marcas cacheadas; el usuario se resuelve en cliente si hay sesión */}
        <NavbarWrapper settings={settings} brands={supplementBrands} />
        
        {/* Renderizamos el contenido central de la página (el hijo) */}
        <main className="flex-1 flex flex-col">{children}</main>
        
        {/* Renderizamos el Footer */}
        <FooterWrapper settings={settings} />
      </body>
    </html>
  );
}
