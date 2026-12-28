/* Finding a word, copying a line, and which heading is being read. */
(() => {
	const field = document.getElementById('find');
	const list = document.getElementById('found');
	const entries = window.GUIDE ?? [];
	const SHOWN = 12;
	let chosen = -1;

	/** Lower is better: the whole word, its beginning, anywhere in the name, anywhere in what is said. */
	const rank = ([name, says], asked) => {
		const own = name.toLowerCase();
		if (own === asked) return 0;
		if (own.startsWith(asked)) return 1;
		if (own.includes(asked)) return 2;
		const all = `${own} ${says.toLowerCase()}`;
		return asked.split(/\s+/).every((word) => all.includes(word)) ? 3 : Infinity;
	};
	const choose = (index) => {
		const items = [...list.children];
		chosen = items.length ? (index + items.length) % items.length : -1;
		items.forEach((item, at) => item.setAttribute('aria-selected', String(at === chosen)));
		const item = items[chosen];
		// the list alone: `scrollIntoView` moves the page under it too
		if (item && item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
		else if (item && item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight)
			list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
		if (items[chosen]) field.setAttribute('aria-activedescendant', items[chosen].id);
	};
	const show = () => {
		const asked = field.value.trim().toLowerCase();
		const found = asked
			? entries
					.map((entry) => ({ entry, at: rank(entry, asked) }))
					.filter(({ at }) => at < Infinity)
					.sort((a, b) => a.at - b.at)
					.slice(0, SHOWN)
			: [];
		list.replaceChildren(
			...found.map(({ entry: [name, says, href] }, at) => {
				const item = document.createElement('li');
				item.id = `found-${at}`;
				item.setAttribute('role', 'option');
				const link = document.createElement('a');
				link.href = href;
				link.tabIndex = -1;
				const title = document.createElement('b');
				title.textContent = name;
				const about = document.createElement('span');
				about.textContent = says;
				link.append(title, about);
				item.append(link);
				return item;
			}),
		);
		if (asked && !found.length) {
			const none = document.createElement('li');
			none.className = 'none';
			none.textContent =
				'Nothing by that name. Try a word from the rule itself: "resistance", "Short Rest".';
			list.append(none);
		}
		list.hidden = !asked;
		field.setAttribute('aria-expanded', String(!list.hidden));
		choose(0);
	};
	field.addEventListener('input', show);
	field.addEventListener('focus', show);
	field.addEventListener('keydown', (event) => {
		if (event.code === 'ArrowDown') choose(chosen + 1);
		else if (event.code === 'ArrowUp') choose(chosen - 1);
		else if (event.code === 'Escape') {
			field.value = '';
			close();
		} else return;
		event.preventDefault();
	});
	// Enter, and the search key of a phone's keyboard, which names no physical key to a `keydown`
	field.form.addEventListener('submit', (event) => {
		event.preventDefault();
		const link = list.children[chosen]?.querySelector('a');
		if (!link) return;
		close();
		// or the phone's keyboard stays over what was opened
		field.blur();
		location.href = link.href;
	});
	const close = () => {
		list.hidden = true;
		field.setAttribute('aria-expanded', 'false');
	};
	document.addEventListener('click', (event) => {
		if (!event.target.closest('.find') || event.target.closest('#found a')) close();
		const button = event.target.closest('.copy');
		if (!button) return;
		navigator.clipboard.writeText(button.dataset.copy).then(
			() => (button.textContent = 'Copied'),
			() => (button.textContent = 'Not copied'),
		);
		setTimeout(() => (button.textContent = 'Copy'), 1500);
	});
	document.addEventListener('keydown', (event) => {
		const isPalette =
			event.code === 'KeyK' && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey;
		if (!isPalette && (event.key !== '/' || event.target.closest('input, textarea'))) return;
		event.preventDefault();
		field.focus({ preventScroll: true });
		field.select();
	});
	if (/Mac|iPhone|iPad/.test(navigator.platform))
		document.querySelector('.find kbd').textContent = '⌘ K';

	const root = document.documentElement;
	const themeButton = document.querySelector('.theme');
	const systemDark = matchMedia('(prefers-color-scheme: dark)');
	const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : systemDark.matches);
	const nameTheme = () => {
		const offered = isDark() ? 'Light theme' : 'Dark theme';
		themeButton.setAttribute('aria-label', offered);
		themeButton.title = offered;
	};
	themeButton.addEventListener('click', () => {
		root.dataset.theme = isDark() ? 'light' : 'dark';
		try {
			localStorage.setItem('guide-theme', root.dataset.theme);
		} catch {
			// a browser that keeps nothing still changes this page
		}
		nameTheme();
	});
	systemDark.addEventListener('change', nameTheme);
	nameTheme();

	const nav = document.querySelector('.nav');
	// under a finger the pages are a sheet over the bar at the bottom: a press beside it or Escape folds it
	const finger = matchMedia('(pointer: coarse)');
	const folds = matchMedia('(pointer: coarse), (max-width: 60rem)');
	const showCurrent = () => {
		const sheet = nav.querySelector('nav');
		const current = nav.querySelector('[aria-current]');
		const box = finger.matches ? sheet : nav;
		if (nav.open && current)
			box.scrollTop +=
				current.getBoundingClientRect().top -
				box.getBoundingClientRect().top -
				box.clientHeight / 2;
	};
	folds.addEventListener('change', () => (nav.open = !folds.matches));
	nav.addEventListener('toggle', showCurrent);
	showCurrent();
	document.addEventListener('click', (event) => {
		if (finger.matches && !event.target.closest('.nav')) nav.open = false;
	});
	nav.addEventListener('keydown', (event) => {
		if (!finger.matches || event.code !== 'Escape') return;
		nav.open = false;
		nav.querySelector('summary').focus();
	});

	// an on-screen keyboard that lies over the page, as on iOS, would lie over the bar as well
	const seen = window.visualViewport;
	const overKeyboard = () => {
		const hidden = seen.scale > 1 ? 0 : Math.max(0, innerHeight - seen.height - seen.offsetTop);
		root.style.setProperty('--keyboard', `${hidden}px`);
		root.style.setProperty('--seen', `${seen.height}px`);
	};
	if (seen) {
		seen.addEventListener('resize', overKeyboard);
		seen.addEventListener('scroll', overKeyboard);
		overKeyboard();
	}

	const links = [...document.querySelectorAll('.here a')];
	const headings = links.map((link) =>
		document.getElementById(decodeURIComponent(link.hash.slice(1))),
	);
	let frame = 0;
	const mark = () => {
		frame = 0;
		let active = 0;
		headings.forEach((heading, at) => {
			if (heading && heading.getBoundingClientRect().top < innerHeight * 0.25) active = at;
		});
		if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4)
			active = links.length - 1;
		links.forEach((link, at) =>
			at === active
				? link.setAttribute('aria-current', 'location')
				: link.removeAttribute('aria-current'),
		);
	};
	if (links.length) {
		addEventListener('scroll', () => (frame ||= requestAnimationFrame(mark)), { passive: true });
		mark();
	}
})();
