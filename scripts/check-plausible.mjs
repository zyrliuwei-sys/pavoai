// Read-only deployment check. Do not send test pageviews: they pollute analytics.
import { pathToFileURL } from 'node:url';

function attribute(tag, name) {
  const value = tag.match(new RegExp(`(?:^|\\s)${name}=["']([^"']*)["']`, 'i'));
  return value?.[1].replaceAll('&amp;', '&');
}

export async function checkPlausible(siteUrl, expectedHost, fetchImpl = fetch) {
  if (!expectedHost) throw new Error('Expected analytics host is required');
  const get = async (url) => {
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(15_000),
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!response.ok)
      throw new Error(`${url.pathname}: HTTP ${response.status}`);
    return response;
  };
  const [homepage, configResponse] = await Promise.all([
    get(new URL('/', siteUrl)),
    get(new URL('/api/config/public', siteUrl)),
  ]);
  const config = await configResponse.json();
  if (config.code !== 0 || !config.data?.plausible_src) {
    throw new Error('Public config has no Plausible script URL');
  }
  const src = new URL(config.data.plausible_src.trim());
  if (src.protocol !== 'https:' || src.hostname !== expectedHost) {
    throw new Error(
      'Plausible script URL does not match the expected HTTPS host'
    );
  }
  const html = await homepage.text();
  const loader = [...html.matchAll(/<script\b[^>]*>/gi)].find(
    ([tag]) => attribute(tag, 'id') === 'plausible-loader'
  )?.[0];
  if (!loader || attribute(loader, 'src') !== src.href) {
    throw new Error(
      'Configured Plausible script is missing from homepage HTML; check PLAUSIBLE_SCRIPT_HOSTS'
    );
  }
  const script = await get(src);
  if (
    !script.headers.get('content-type')?.includes('javascript') ||
    !(await script.text()).trim()
  ) {
    throw new Error('Plausible script did not return JavaScript');
  }
  return { host: src.hostname };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const result = await checkPlausible(process.argv[2], process.argv[3]);
    console.log(
      `Plausible check passed: homepage loads script from ${result.host}`
    );
  } catch (error) {
    console.error(`Plausible check failed: ${error.message}`);
    process.exitCode = 1;
  }
}
