<?php

namespace MediaWiki\Extension\DarkMode;

use IContextSource;
use MediaWiki\Hook\BeforePageDisplayHook;
use OutputPage;
use Skin;
use WebRequest;

class Hooks implements
	BeforePageDisplayHook
{
	/**
	 * Name of the query parameter and cookie holding the theme preference.
	 */
	private const PREFERENCE_NAME = 'usedarkmode';

	/**
	 * Skins that ship their own dark mode and are left untouched.
	 */
	private const SKINS_WITH_NATIVE_DARK_MODE = ['vector-2022'];

	/**
	 * Handler for BeforePageDisplay hook.
	 *
	 * @param OutputPage $out
	 * @param Skin $skin Skin being used.
	 */
	public function onBeforePageDisplay($out, $skin): void
	{
		if ($this->isNativeDarkModeSkin($skin)) {
			return;
		}

		$skinsHaveDarkModeCss = [];
		if (
			!in_array($skin->getSkinName(), $skinsHaveDarkModeCss)
		) {
			$out->addModuleStyles('ext.DarkMode.MainStyles');
		}

		$out->addModules(['ext.DarkMode', 'ext.DarkMode.EmojiWrap', /* 'ext.DarkMode.AddBackground' */]);
		$out->addModuleStyles('ext.DarkMode.ElementStyles');

		if ($this->isDarkModeActive($skin)) {
			// The class must be on the <html> element because the CSS filter creates a new stacking context.
			// If we use the <body> instead (OutputPage::addBodyClasses), any fixed-positioned content
			// will be hidden in accordance with the w3c spec: https://www.w3.org/TR/filter-effects-1/#FilterProperty
			// Fixed elements may still be hidden in Firefox due to https://bugzilla.mozilla.org/show_bug.cgi?id=1650522
			$out->addHtmlClasses('client-darkmode'); // Kept for backwards compatibility
			$out->addMeta('color-scheme', 'dark');
		} else {
			$out->addHtmlClasses('client-lightmode'); // Kept for backwards compatibility
			$out->addMeta('color-scheme', 'light');
		}
	}

	/**
	 * Handler for GetCacheVaryCookies hook.
	 *
	 * The rendered HTML depends on the theme preference, so a response
	 * generated for one preference must never be reused for a visitor using
	 * another one. Declaring the cookie here makes MediaWiki treat requests
	 * carrying it as non-publicly-cacheable (private `Cache-Control` when
	 * CDN caching would otherwise apply), which keeps reverse proxies from
	 * serving the wrong theme.
	 *
	 * @param OutputPage $out
	 * @param string[] &$cookies
	 * @return bool
	 */
	public function onGetCacheVaryCookies($out, &$cookies): bool
	{
		if (!in_array(self::PREFERENCE_NAME, $cookies, true)) {
			$cookies[] = self::PREFERENCE_NAME;
		}

		return true;
	}

	/**
	 * Handler for HTMLFileCache::useFileCache hook.
	 *
	 * HTMLFileCache keys its entries by page only, so a single cached copy is
	 * shared by every anonymous visitor regardless of the theme preference.
	 * Requests carrying an explicit preference therefore have to bypass the
	 * file cache. Requests without one may still use it: they render the
	 * default theme, which the client-side script corrects to the system
	 * theme on load.
	 *
	 * @param IContextSource $context
	 * @return bool
	 */
	public function onHTMLFileCache__useFileCache($context): bool
	{
		if ($this->isNativeDarkModeSkin($context->getSkin())) {
			// Nothing in the output depends on the preference.
			return true;
		}

		return $this->getPreference($context->getRequest()) === null;
	}

	/**
	 * Is the Dark Mode active?
	 *
	 * @param IContextSource $context
	 * @return bool
	 */
	private function isDarkModeActive(IContextSource $context): bool
	{
		return $this->getPreference($context->getRequest()) === '1';
	}

	/**
	 * Read the theme preference from the request.
	 *
	 * The query parameter wins over the cookie, so that a link may force a
	 * theme; the client-side script stores that choice in the cookie.
	 *
	 * @param WebRequest $request
	 * @return string|null '0' or '1' when a preference is set, null otherwise
	 */
	private function getPreference(WebRequest $request): ?string
	{
		$value = $request->getVal(self::PREFERENCE_NAME);
		if ($value === '0' || $value === '1') {
			return $value;
		}

		// The client-side script sets the cookie without the wiki prefix.
		$cookie = $request->getCookie(self::PREFERENCE_NAME, '');
		if ($cookie === '0' || $cookie === '1') {
			return $cookie;
		}

		return null;
	}

	/**
	 * Does the skin render the theme on its own?
	 *
	 * @param Skin $skin
	 * @return bool
	 */
	private function isNativeDarkModeSkin(Skin $skin): bool
	{
		return in_array($skin->getSkinName(), self::SKINS_WITH_NATIVE_DARK_MODE, true);
	}
}
