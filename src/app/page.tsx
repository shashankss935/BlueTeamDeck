import { redirect } from "next/navigation";

/**
 * CyberShield SOC Simulator v3.6 — single entry point.
 *
 * The whole simulator lives in `public/cybershield-soc-simulator.html`
 * (kept byte-identical with `download/cybershield-soc-simulator.html`).
 * Anyone opening "/" is sent straight to it — ONE product, no second app.
 */
export default function Home() {
  redirect("/cybershield-soc-simulator.html");
}
