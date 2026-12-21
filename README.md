# DarkMode

A MediaWiki extension to add a toggleable dark mode for the MediaWiki user interface, modified by [_Qiuwen Baike_][qiuwenbaike] Contributors.

[qiuwenbaike]: https://www.qiuwenbaike.cn/

## Theme preference and caching

The active theme is stored in the `usedarkmode` cookie (`1` for dark, `0` for
light) and can be forced for a single request with the `usedarkmode` query
parameter. When no preference is stored, the theme follows the operating
system.

Because the rendered HTML depends on the preference, the extension:

- registers `usedarkmode` through the `GetCacheVaryCookies` hook, so responses
  for requests carrying the cookie are not publicly cached;
- disables `HTMLFileCache` for requests carrying a preference
  (`HTMLFileCache::useFileCache` hook);
- reconciles the server-rendered theme with the stored preference in
  `resources/scripts/main.js`, so a page served from a shared cache still
  displays the chosen theme.

When a reverse proxy cache such as nginx `fastcgi_cache` is in use, make sure
requests carrying the `usedarkmode` cookie bypass it, for example:

```nginx
fastcgi_cache_bypass $cookie_usedarkmode;
fastcgi_no_cache $cookie_usedarkmode;
```

After upgrading, purge previously cached HTML pages (both `$wgFileCacheDirectory`
and any proxy cache), since older entries may contain the wrong theme.
