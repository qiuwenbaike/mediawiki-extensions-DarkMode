/**
 * @name DarkMode.js
 * @description add dark mode to MediaWiki sites
 * @author 安忆 <i@anyi.in>, WaitSpring
 * @license GPL-3.0
 */
(() => {
	const skin = mw.config.get('skin');
	if (skin === 'vector-2022') {
		return;
	}
	const bodyElement = document.body || document.documentElement;
	const COOKIE_NAME = 'usedarkmode',
		ICON =
			"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='50' height='50' viewBox='0 0 13.229 13.229'%3E%3Ccircle cx='6.614' cy='6.614' fill='%23fff' stroke='%2336c' stroke-width='1.322' r='5.953'/%3E%3Cpath d='M6.88 11.377a4.762 4.762 0 0 1-4.125-7.144 4.762 4.762 0 0 1 4.124-2.38v4.762z' fill='%2336c' paint-order='markers stroke fill'/%3E%3C/svg%3E",
		message = function (key) {
			return mw.message('darkmode-' + key).plain();
		};

	const checkSystemDarkModeIsOn = function () {
		return matchMedia('( prefers-color-scheme: dark )').matches;
	};
	const checkThemeDarkModeIsOn = function () {
		return document.documentElement.classList.contains('client-darkmode');
	};

	const button = document.createElement('img');
	button.id = 'darkmode-button';
	button.src = ICON;
	button.draggable = false;
	button.alt = checkThemeDarkModeIsOn()
		? message('default-link')
		: message('link');
	button.title = checkThemeDarkModeIsOn()
		? message('default-link-tooltip')
		: message('link-tooltip');
	button.style.opacity = '0.7';
	button.style.bottom = '127px';
	/* add EventListener to button */
	const hoverListener = function (event) {
		button.style.opacity = event.type === 'mouseenter' ? '1' : '0.7';
	};
	button.addEventListener('mouseenter', hoverListener);
	button.addEventListener('mouseleave', hoverListener);
	bodyElement.appendChild(button);

	const scrollListener = () => {
		let buttonBottom;

		if (
			document.querySelector('#proveit') ||
			document.querySelector('.gadget-cat_a_lot-container') ||
			document.querySelector('#gadget-word_count-tip')
		) {
			buttonBottom = '169px';
		} else {
			buttonBottom = '127px';
		}

		button.style.bottom = buttonBottom;
	};
	const scrollListenerWithThrottle = mw.util.throttle(scrollListener, 200);
	window.addEventListener('scroll', scrollListenerWithThrottle);
	window.addEventListener('selectionchange', scrollListenerWithThrottle);

	const getCookie = function (name) {
		const cookies = document.cookie ? document.cookie.split(';') : [];
		for (const cookie of cookies) {
			const separator = cookie.indexOf('=');
			if (separator === -1) {
				continue;
			}
			if (cookie.slice(0, separator).trim() === name) {
				return decodeURIComponent(cookie.slice(separator + 1).trim());
			}
		}
		return '';
	};

	const setCookie = function (object) {
		const name = object.name,
			value = object.value,
			hour = object.hour || 0,
			path = object.path || '/',
			isSecure =
				object.isSecure !== undefined
					? object.isSecure
					: window.location.protocol === 'https:';

		if (!name || !value || !path) {
			return;
		}

		const base = ''
			.concat(name, '=')
			.concat(encodeURIComponent(value), ';path=')
			.concat(path)
			.concat(';SameSite=Lax')
			.concat(isSecure ? ';Secure' : '');

		const date = new Date();

		if (hour === 0) {
			document.cookie = base;
		} else {
			date.setTime(date.getTime() + hour * 60 * 60 * 1000);
			document.cookie = ''
				.concat(base, ';expires=')
				.concat(date.toGMTString());
		}
	};

	const setMetaContent = function (metaContent) {
		const colorSchemeMeta = document.querySelector(
			'meta[name="color-scheme"]',
		);
		if (colorSchemeMeta) {
			colorSchemeMeta.setAttribute('content', metaContent);
		} else {
			const meta = document.createElement('meta');
			meta.name = 'color-scheme';
			meta.content = metaContent;
			document.head.appendChild(meta);
		}
	};

	const getStoredPreference = function () {
		const value = getCookie(COOKIE_NAME);
		return value === '0' || value === '1' ? value : '';
	};

	const getQueryPreference = function () {
		const value = new URLSearchParams(window.location.search).get(
			COOKIE_NAME,
		);
		return value === '0' || value === '1' ? value : '';
	};

	const applyMode = function (isDark) {
		document.documentElement.classList.toggle('client-darkmode', isDark);
		document.documentElement.classList.toggle('client-lightmode', !isDark);
		setMetaContent(isDark ? 'dark' : 'light');
		button.alt = isDark ? message('default-link') : message('link');
		button.title = isDark
			? message('default-link-tooltip')
			: message('link-tooltip');
	};

	const savePreference = function (isDark) {
		setCookie({
			name: COOKIE_NAME,
			value: isDark ? '1' : '0',
			hour: 24 * 365 * 1000,
		});
	};

	const modeSwitcher = function () {
		const isDark = !checkThemeDarkModeIsOn();
		applyMode(isDark);
		savePreference(isDark);

		// Drop a forcing `usedarkmode` query parameter, which would otherwise
		// win over the stored preference on the next page load.
		const url = new URL(window.location.href);
		if (url.searchParams.has(COOKIE_NAME)) {
			url.searchParams.delete(COOKIE_NAME);
			window.history.replaceState(null, '', url.toString());
		}
	};
	button.addEventListener('click', modeSwitcher);

	const syncMode = function () {
		const queryPreference = getQueryPreference();
		if (queryPreference !== '') {
			// A `usedarkmode` query parameter forces the theme for this page and
			// becomes the stored preference, mirroring the server-side logic.
			savePreference(queryPreference === '1');
			applyMode(queryPreference === '1');
			return;
		}

		const storedPreference = getStoredPreference();
		if (storedPreference !== '') {
			// The stored preference always wins; the server-rendered markup may
			// carry a different theme when it came from a shared cache.
			applyMode(storedPreference === '1');
			return;
		}

		applyMode(checkSystemDarkModeIsOn());
	};

	const handleSystemThemeChange = function () {
		// An explicit choice (stored preference) is never overridden by the
		// system theme; only visitors without one follow the system.
		if (getStoredPreference() === '') {
			applyMode(checkSystemDarkModeIsOn());
		}
	};

	matchMedia('( prefers-color-scheme: dark )').addEventListener(
		'change',
		handleSystemThemeChange,
	);
	matchMedia('( prefers-color-scheme: light )').addEventListener(
		'change',
		handleSystemThemeChange,
	);

	syncMode(); // Entry function
})();
