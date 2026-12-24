import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false, // no generated AGENTS.md
  devIndicators: { position: "top-right" }, // the default corner covers the phrases
};

export default nextConfig;
