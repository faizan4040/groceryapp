import type { Metadata } from "next";
import { Toaster } from "react-hot-toast";
import "./globals.css";
import { Provider } from "@/Provider";
import localFont from "next/font/local";
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import StoreProvider from "@/redux/StoreProvider";
import { LoaderProvider } from "@/context/LoaderContext";
import InitUser from "@/InitUser";


// Fonts are self-hosted (src/app/fonts) so the build never depends on downloading from Google Fonts.
const geist = localFont({ src: "./fonts/geist.woff2", weight: "100 900", variable: "--font-sans", display: "swap" });
const display = localFont({ src: "./fonts/bricolage.woff2", weight: "600 800", variable: "--font-display-src", display: "swap" });
const hand = localFont({ src: "./fonts/caveat-brush.woff2", weight: "400", variable: "--font-hand-src", display: "swap" });
const serif = localFont({
  src: [
    { path: "./fonts/dm-serif-display.woff2", weight: "400", style: "normal" },
    { path: "./fonts/dm-serif-display-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-serif-src",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "LazzatBits | Pure Indian Masala & Spices",
    template: "%s | LazzatBits", // pages that set their own title get "… | LazzatBits"
  },
  description: "Freshly ground, pure Indian masalas and spices from LazzatBits — delivered to your door.",
  applicationName: "LazzatBits",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable, display.variable, hand.variable, serif.variable)}>
      <body className="w-full min-h-screen bg-brown-50 text-brown-900 antialiased">
        <LoaderProvider>
          <Provider>
            <TooltipProvider>
              <StoreProvider>
                <InitUser /> {/* ← ADD THIS — must be inside StoreProvider */}
                {children}
              </StoreProvider>

              <Toaster
                position="top-right"
                toastOptions={{
                  duration: 3000,
                  style: {
                    borderRadius: "12px",
                    background: "#fff",
                    color: "#1a1a1a",
                    boxShadow: "0 4px 24px rgba(0,0,0,0.10)",
                    fontSize: "14px",
                    fontWeight: 500,
                  },
                  success: {
                    iconTheme: { primary: "#16a34a", secondary: "#fff" },
                  },
                  error: {
                    iconTheme: { primary: "#ef4444", secondary: "#fff" },
                  },
                }}
              />
            </TooltipProvider>
          </Provider>
        </LoaderProvider>
      </body>
    </html>
  );
}








// import type { Metadata } from "next";
// import { Toaster } from "react-hot-toast";
// import "./globals.css";
// import { Provider } from "@/Provider";
// import { Geist } from "next/font/google";
// import { cn } from "@/lib/utils";
// import { TooltipProvider } from "@/components/ui/tooltip"; 
// import StoreProvider from "@/redux/StoreProvider";
// import { LoaderProvider } from "@/context/LoaderContext";

// const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

// export const metadata: Metadata = {
//   title: "FreshCart | 30 Minutes Grocery Delivery",
//   description: "Get fresh fruits, vegetables, dairy & more delivered in 30 minutes.",
// };

// export default function RootLayout({
//   children,
// }: {
//   children: React.ReactNode;
// }) {
//   return (
//     <html lang="en" className={cn("font-sans", geist.variable)}>
//       <body className="w-full min-h-screen bg-green-50 antialiased">
//         <LoaderProvider>
          
//         <Provider>
//           <TooltipProvider> 
            
//             <StoreProvider>
//               {children}
//             </StoreProvider>

//             <Toaster
//               position="top-right"
//               toastOptions={{
//                 duration: 3000,
//                 style: {
//                   borderRadius: "12px",
//                   background: "#fff",
//                   color: "#1a1a1a",
//                   boxShadow: "0 4px 24px rgba(0,0,0,0.10)",
//                   fontSize: "14px",
//                   fontWeight: 500,
//                 },
//                 success: {
//                   iconTheme: {
//                     primary: "#16a34a",
//                     secondary: "#fff",
//                   },
//                 },
//                 error: {
//                   iconTheme: {
//                     primary: "#ef4444",
//                     secondary: "#fff",
//                   },
//                 },
//               }}
//             />
//           </TooltipProvider>
//         </Provider>

//         </LoaderProvider>
//       </body>
//     </html>
//   );
// }