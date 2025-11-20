export type SearchParamKey = Array<[string, string]>;

export const buildSearchParamsKey = (params: URLSearchParams): SearchParamKey => {
  const entries = Array.from(params.entries())
    .map<[string, string]>(([key, value]) => [key, value]);

  entries.sort(([aKey, aValue], [bKey, bValue]) => {
    if (aKey === bKey) {
      return aValue.localeCompare(bValue);
    }
    return aKey.localeCompare(bKey);
  });

  return entries;
};

