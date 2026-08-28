/**
 * Shared SWR fetcher utility.
 * Throws on non-OK responses so SWR surfaces them via the `error` key.
 */
export const fetcher = async <T = any>(url: string): Promise<T> => {
  const res = await fetch(url);
  if (!res.ok) {
    const errorInfo = await res.json().catch(() => ({ message: res.statusText }));
    const error = new Error(errorInfo.message || "An error occurred while fetching data.");
    throw error;
  }
  return res.json();
};
