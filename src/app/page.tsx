"use client";

import dynamic from "next/dynamic";

// Solo cliente: la página principal lee localStorage al iniciar
const Home = dynamic(() => import("./Home"), { ssr: false });

export default function Page() {
  return <Home />;
}
