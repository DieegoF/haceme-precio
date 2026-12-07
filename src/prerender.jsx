// Entrada del prerender (se compila con `vite build --ssr`). Arma el HTML de las páginas públicas
// para que buscadores y bots de IA lean el contenido sin ejecutar JavaScript.
// En el navegador, React reemplaza este HTML por la app de siempre (main.jsx no cambia).
import React from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { AuthProvider } from "./lib/auth.jsx";
import Landing from "./pages/Landing.jsx";
import Ayuda from "./pages/Ayuda.jsx";
import { Terminos, Privacidad } from "./pages/Legal.jsx";

const PAGES = { "/": Landing, "/ayuda": Ayuda, "/terminos": Terminos, "/privacidad": Privacidad };

export const paths = Object.keys(PAGES);

export function render(path) {
  const Page = PAGES[path];
  return renderToString(
    <AuthProvider>
      <StaticRouter location={path}>
        <Page />
      </StaticRouter>
    </AuthProvider>
  );
}
