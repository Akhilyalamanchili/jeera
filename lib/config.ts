export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const configured = Boolean(supabaseUrl && supabaseKey);

function trimOrigin(value?: string) {
  return value?.trim().replace(/\/+$/, "") || "";
}

export const appUrl = () => {
  const configuredUrl = trimOrigin(process.env.APP_URL);
  if (configuredUrl) return configuredUrl;
  const vercelProduction = trimOrigin(
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  );
  if (vercelProduction)
    return vercelProduction.startsWith("http")
      ? vercelProduction
      : "https://" + vercelProduction;
  const vercelUrl = trimOrigin(process.env.VERCEL_URL);
  if (vercelUrl)
    return vercelUrl.startsWith("http") ? vercelUrl : "https://" + vercelUrl;
  return "http://localhost:3000";
};
